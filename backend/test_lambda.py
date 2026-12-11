"""Local unit/integration tests for multi-user JWT-authenticated CAMPUSLOOP AI lambda_function.py."""

from __future__ import annotations

import json
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))

import lambda_function as lf
from seed import get_seed_items


class InMemoryDynamoTable:
    def __init__(self) -> None:
        self.items: dict[str, dict] = {}

    def put_item(self, Item: dict) -> dict:
        self.items[Item["id"]] = dict(Item)
        return {"ResponseMetadata": {"HTTPStatusCode": 200}}

    def get_item(self, Key: dict) -> dict:
        item = self.items.get(Key["id"])
        return {"Item": dict(item)} if item else {}

    def update_item(self, Key: dict, UpdateExpression: str, ExpressionAttributeValues: dict, ExpressionAttributeNames: dict | None = None) -> dict:
        item = self.items[Key["id"]]
        names = ExpressionAttributeNames or {}
        expr = UpdateExpression.replace("SET ", "", 1)
        for part in expr.split(","):
            left, right = [p.strip() for p in part.split("=")]
            field = names.get(left, left)
            item[field] = ExpressionAttributeValues[right]
        return {"ResponseMetadata": {"HTTPStatusCode": 200}}

    def scan(self, FilterExpression=None, **kwargs) -> dict:
        all_items = [dict(v) for v in self.items.values()]
        if FilterExpression is not None:
            target = FilterExpression._values[1]
            all_items = [i for i in all_items if i.get("entityType") == target]
        return {"Items": all_items}


USER_A = {"sub": "sub-alice-111", "token_use": "access", "client_id": "2lejvp0nq2dlqab8bbcqd1hv2l", "email": "alice@campus.edu", "name": "Alice", "email_verified": "true"}
USER_B = {"sub": "sub-bob-222", "token_use": "access", "client_id": "2lejvp0nq2dlqab8bbcqd1hv2l", "email": "bob@campus.edu", "name": "Bob", "email_verified": "true"}


def invoke(table, method: str, path: str, body: dict | None = None, params: dict | None = None, claims: dict | None = None) -> tuple[int, dict]:
    req_ctx: dict = {"http": {"method": method}}
    if claims is not None:
        req_ctx["authorizer"] = {"jwt": {"claims": claims}}
    event = {
        "requestContext": req_ctx,
        "rawPath": path,
        "queryStringParameters": params or {},
        "body": json.dumps(body) if body is not None else None,
    }
    res = lf.lambda_handler(event, table=table)
    return res["statusCode"], json.loads(res["body"])


class TestMultiUserCampusLoop(unittest.TestCase):
    def setUp(self) -> None:
        os.environ["ALLOWED_EMAIL_DOMAINS"] = ""
        self.table = InMemoryDynamoTable()
        for item in get_seed_items():
            self.table.put_item(Item=lf.to_ddb(item))

    def test_unauthenticated_blocked_and_health_public(self) -> None:
        code, data = invoke(self.table, "GET", "/health")
        self.assertEqual(code, 200)
        self.assertEqual(data["authMode"], "COGNITO_JWT")

        code, err = invoke(self.table, "GET", "/listings")
        self.assertEqual(code, 401)
        self.assertEqual(err["code"], "UNAUTHORIZED")

        # Wrong token_use rejected
        code, err = invoke(self.table, "GET", "/listings", claims={"sub": "s1", "token_use": "id", "client_id": "2lejvp0nq2dlqab8bbcqd1hv2l"})
        self.assertEqual(code, 401)
        self.assertEqual(err["code"], "INVALID_TOKEN_USE")

        # Wrong client_id rejected
        code, err = invoke(self.table, "GET", "/listings", claims={"sub": "s1", "token_use": "access", "client_id": "wrong-client"})
        self.assertEqual(code, 401)
        self.assertEqual(err["code"], "INVALID_CLIENT_ID")

    def test_email_domain_allowlist(self) -> None:
        os.environ["ALLOWED_EMAIL_DOMAINS"] = "university.edu"
        code, err = invoke(self.table, "GET", "/listings", claims=USER_A)
        self.assertEqual(code, 403)
        self.assertEqual(err["code"], "DOMAIN_NOT_ALLOWED")

        os.environ["ALLOWED_EMAIL_DOMAINS"] = "campus.edu"
        code, data = invoke(self.table, "GET", "/listings", claims=USER_A)
        self.assertEqual(code, 200)
        self.assertEqual(data["count"], 6)

    def test_multi_user_isolation_interest_unlock_and_stats(self) -> None:
        # Account A creates listing
        code, lst_res = invoke(self.table, "POST", "/listings", {
            "title": "Arduino Uno R3",
            "description": "Clean microcontroller board with USB cable.",
            "category": "Electronics",
            "price": 500,
            "condition": "Like New",
            "listingType": "SALE",
        }, claims=USER_A)
        self.assertEqual(code, 201)
        lst_id = lst_res["listing"]["id"]
        self.assertEqual(lst_res["listing"]["sellerId"], "usr_sub-alice-111")

        # Account B sees listing in shared marketplace
        code, detail = invoke(self.table, "GET", f"/listings/{lst_id}", claims=USER_B)
        self.assertEqual(code, 200)
        self.assertFalse(detail["alreadyInterested"])

        # Account B cannot edit Account A's listing
        code, _ = invoke(self.table, "PUT", f"/listings/{lst_id}", {"price": 100}, claims=USER_B)
        self.assertEqual(code, 403)

        # Account B expresses interest
        code, con_res = invoke(self.table, "POST", "/connections", {
            "listingId": lst_id,
            "message": "Can I pick this up today?",
        }, claims=USER_B)
        self.assertEqual(code, 201)
        conn_id = con_res["connection"]["id"]
        self.assertFalse(con_res["connection"]["unlocked"])
        self.assertIsNone(con_res["connection"]["sellerContact"])

        # Account A receives notification; Account B cannot read or mark Account A's notification
        code, notifs_a = invoke(self.table, "GET", "/notifications", claims=USER_A)
        self.assertEqual(code, 200)
        self.assertGreaterEqual(notifs_a["unreadCount"], 1)
        notif_a_id = notifs_a["notifications"][0]["id"]

        code, _ = invoke(self.table, "POST", "/notifications/read", {"notificationId": notif_a_id}, claims=USER_B)
        self.assertEqual(code, 403)

        # Account B cannot unlock Account A's connection
        code, _ = invoke(self.table, "POST", "/connections/unlock", {"connectionId": conn_id}, claims=USER_B)
        self.assertEqual(code, 403)

        # Account A unlocks that specific buyer connection
        code, unlock_res = invoke(self.table, "POST", "/connections/unlock", {"connectionId": conn_id}, claims=USER_A)
        self.assertEqual(code, 200)
        self.assertTrue(unlock_res["connection"]["unlocked"])
        self.assertIsNotNone(unlock_res["connection"]["buyerContact"])

        # Verify completedExchanges is STILL 0 (unlocked connection != completed transaction)
        code, stats = invoke(self.table, "GET", "/stats", claims=USER_A)
        self.assertEqual(code, 200)
        self.assertEqual(stats["unlockedConnections"], 1)
        self.assertEqual(stats["completedExchanges"], 0)

        # Account A marks listing SOLD -> completedExchanges becomes 1 and Account B gets notification
        code, upd = invoke(self.table, "PUT", f"/listings/{lst_id}", {"status": "SOLD"}, claims=USER_A)
        self.assertEqual(code, 200)
        self.assertEqual(upd["listing"]["status"], "SOLD")

        code, stats2 = invoke(self.table, "GET", "/stats", claims=USER_A)
        self.assertEqual(stats2["completedExchanges"], 1)

        code, notifs_b = invoke(self.table, "GET", "/notifications", claims=USER_B)
        self.assertGreaterEqual(notifs_b["unreadCount"], 2)

    def test_loopmatch_nlp_queries(self) -> None:
        q1 = lf.rule_based_extract("Arduino Uno under 500")
        self.assertEqual(q1["maxBudget"], 500)
        self.assertNotIn("500", q1["keywords"])
        self.assertEqual(q1["category"], "Electronics")

        q2 = lf.rule_based_extract("Scientific calculator below 600")
        self.assertEqual(q2["maxBudget"], 600)
        self.assertNotIn("600", q2["keywords"])
        self.assertEqual(q2["category"], "Electronics")

        q3 = lf.rule_based_extract("Need a badminton racket for rent under 300")
        self.assertEqual(q3["maxBudget"], 300)
        self.assertEqual(q3["intent"], "RENT")
        self.assertEqual(q3["category"], "Sports & Fitness")
        self.assertNotIn("300", q3["keywords"])

        q4 = lf.rule_based_extract("Looking for a Java programming book")
        self.assertEqual(q4["category"], "Books & Notes")
        self.assertIn("java", q4["keywords"])

        q5 = lf.rule_based_extract("Need a study lamp urgently")
        self.assertEqual(q5["urgency"], "HIGH")
        self.assertEqual(q5["category"], "Hostel Essentials")
        self.assertIn("lamp", q5["keywords"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
