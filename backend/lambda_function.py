"""CAMPUSLOOP AI — AWS Lambda Backend (Python 3.12, API Gateway HTTP API v2.0 + Cognito JWT, DynamoDB)."""

from __future__ import annotations

import base64
import json
import os
import re
import uuid
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from typing import Any

import boto3
from boto3.dynamodb.conditions import Attr

# ---------------------------------------------------------------------------
# Configuration (via Lambda environment variables)
# ---------------------------------------------------------------------------
TABLE_NAME = os.environ.get("TABLE_NAME", "CampusLoop")
AWS_REGION = os.environ.get("AWS_REGION", "ap-southeast-2")
AI_ENABLED = os.environ.get("AI_ENABLED", "false").lower() == "true"
MATCHING_MODE = os.environ.get("MATCHING_MODE", "rule_based").lower()
ALLOWED_EMAIL_DOMAINS = os.environ.get("ALLOWED_EMAIL_DOMAINS", "")
COGNITO_CLIENT_ID = os.environ.get("COGNITO_CLIENT_ID", "2lejvp0nq2dlqab8bbcqd1hv2l")

VALID_CATEGORIES = {
    "Academic",
    "Electronics",
    "Hostel Essentials",
    "Books & Notes",
    "Cycles & Mobility",
    "Lab & Engineering",
    "Sports & Fitness",
    "Other",
}
VALID_CONDITIONS = {"New", "Like New", "Good", "Fair"}
VALID_LISTING_TYPES = {"SALE", "RENT"}
VALID_STATUSES = {"AVAILABLE", "UNAVAILABLE", "SOLD", "RESERVED", "COMPLETED"}
VALID_URGENCIES = {"LOW", "MEDIUM", "HIGH"}

STOP_WORDS = {
    "a", "an", "the", "i", "need", "want", "looking", "for", "to", "buy",
    "rent", "get", "under", "below", "less", "than", "max", "budget", "rs",
    "inr", "rupees", "urgent", "urgently", "asap", "today", "tomorrow",
    "please", "campus", "hostel", "in", "on", "at", "with", "of", "and", "or",
}

SYNONYMS = {
    "bike": "cycle",
    "bicycle": "cycle",
    "calc": "calculator",
    "textbook": "book",
    "books": "book",
    "notes": "book",
    "notebook": "book",
    "coat": "apron",
    "racket": "badminton",
    "racquet": "badminton",
    "light": "lamp",
}

CATEGORY_KEYWORDS = {
    "Electronics": {
        "calculator", "scientific", "casio", "laptop", "charger", "mouse",
        "keyboard", "headphones", "earphones", "monitor", "extension", "powerbank",
        "speaker", "tablet", "ipad", "arduino", "raspberry", "multimeter", "esp32",
    },
    "Books & Notes": {
        "book", "textbook", "notes", "guide", "manual", "reference", "novel",
        "cormen", "clrs", "gate", "gre", "exam", "semester", "calculus", "physics",
        "java", "python", "algorithms", "mathematics", "cloud", "networks",
    },
    "Hostel Essentials": {
        "lamp", "kettle", "mattress", "pillow", "bucket", "fan", "cooler",
        "iron", "hanger", "curtain", "bedsheet", "table", "chair", "shelf",
        "organizer", "mirror", "fridge", "induction", "extension",
    },
    "Cycles & Mobility": {
        "cycle", "bicycle", "bike", "helmet", "lock", "pump", "scooter",
    },
    "Lab & Engineering": {
        "drafter", "drawing", "apron", "lab", "coat", "goggles", "compass",
        "breadboard", "soldering", "kit", "vernier", "caliper", "multimeter",
    },
    "Sports & Fitness": {
        "badminton", "racket", "cricket", "bat", "football", "basketball",
        "dumbbell", "yoga", "mat", "shoes", "tennis",
    },
    "Academic": {
        "bag", "backpack", "stationery", "whiteboard", "marker", "folder",
    },
}

_dynamodb_table = None


def get_table():
    global _dynamodb_table
    if _dynamodb_table is None:
        dynamodb = boto3.resource("dynamodb", region_name=os.environ.get("AWS_REGION", AWS_REGION))
        _dynamodb_table = dynamodb.Table(os.environ.get("TABLE_NAME", TABLE_NAME))
    return _dynamodb_table


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
class DecimalEncoder(json.JSONEncoder):
    def default(self, obj: Any) -> Any:
        if isinstance(obj, Decimal):
            return int(obj) if obj % 1 == 0 else float(obj)
        return super().default(obj)


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def to_ddb(value: Any) -> Any:
    if isinstance(value, float):
        return Decimal(str(round(value, 2)))
    if isinstance(value, dict):
        return {k: to_ddb(v) for k, v in value.items() if v is not None}
    if isinstance(value, list):
        return [to_ddb(v) for v in value]
    return value


def to_num(value: Any, default: float = 0.0) -> float:
    if value is None:
        return default
    try:
        return float(value)
    except (TypeError, ValueError, InvalidOperation):
        return default


def response(status_code: int, body: dict[str, Any]) -> dict[str, Any]:
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
        },
        "body": json.dumps(body, cls=DecimalEncoder),
    }


def error_response(status_code: int, message: str, code: str = "BAD_REQUEST") -> dict[str, Any]:
    return response(status_code, {"error": message, "code": code})


def parse_body(event: dict[str, Any]) -> dict[str, Any]:
    raw_body = event.get("body")
    if not raw_body:
        return {}
    if event.get("isBase64Encoded"):
        raw_body = base64.b64decode(raw_body).decode("utf-8")
    if isinstance(raw_body, dict):
        return raw_body
    try:
        parsed = json.loads(raw_body)
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError as exc:
        raise ValueError(f"Invalid JSON body: {exc}") from exc


def normalize_path(event: dict[str, Any]) -> str:
    path = event.get("rawPath") or event.get("path") or "/"
    stage = event.get("requestContext", {}).get("stage")
    if stage and stage != "$default" and path.startswith(f"/{stage}"):
        path = path[len(f"/{stage}"):] or "/"
    if len(path) > 1 and path.endswith("/"):
        path = path[:-1]
    return path


def scan_by_entity(table: Any, entity_type: str) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    kwargs: dict[str, Any] = {"FilterExpression": Attr("entityType").eq(entity_type)}
    while True:
        res = table.scan(**kwargs)
        items.extend(res.get("Items", []))
        last_key = res.get("LastEvaluatedKey")
        if not last_key:
            break
        kwargs["ExclusiveStartKey"] = last_key
    return items


def tokenize(text: str) -> list[str]:
    words = re.findall(r"[a-z0-9]+", (text or "").lower())
    normalized = []
    for w in words:
        if len(w) <= 1 or w in STOP_WORDS:
            continue
        normalized.append(SYNONYMS.get(w, w))
    return normalized


# ---------------------------------------------------------------------------
# Cognito JWT Authentication & University Domain Validation
# ---------------------------------------------------------------------------
def get_allowed_domains() -> list[str]:
    raw = os.environ.get("ALLOWED_EMAIL_DOMAINS", ALLOWED_EMAIL_DOMAINS)
    return [d.strip().lower() for d in raw.split(",") if d.strip()]


def extract_auth_user(event: dict[str, Any]) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    claims = (
        event.get("requestContext", {})
        .get("authorizer", {})
        .get("jwt", {})
        .get("claims")
    )
    if not isinstance(claims, dict) or not claims.get("sub"):
        return None, error_response(401, "Authentication required. Valid Cognito JWT missing.", "UNAUTHORIZED")

    token_use = str(claims.get("token_use") or "").strip().lower()
    if token_use and token_use != "access":
        return None, error_response(401, "Invalid token_use. Expected Cognito access token.", "INVALID_TOKEN_USE")

    expected_client_id = os.environ.get("COGNITO_CLIENT_ID", COGNITO_CLIENT_ID).strip()
    token_client_id = str(claims.get("client_id") or claims.get("aud") or "").strip()
    if expected_client_id and token_client_id != expected_client_id:
        return None, error_response(401, "Invalid client_id in Cognito token.", "INVALID_CLIENT_ID")

    sub = str(claims["sub"]).strip()
    email = str(claims.get("email") or "").strip().lower()
    email_verified = str(claims.get("email_verified", "true")).lower() == "true"

    allowed_domains = get_allowed_domains()
    if allowed_domains and email:
        domain = email.split("@")[-1] if "@" in email else ""
        if not domain or domain not in allowed_domains:
            return None, error_response(
                403,
                f"Email domain '{domain or 'unknown'}' is not in the authorized university allowlist.",
                "DOMAIN_NOT_ALLOWED",
            )

    display_name = (
        str(claims.get("name") or "").strip()
        or (email.split("@")[0] if "@" in email else "")
        or "Campus Student"
    )
    campus = str(claims.get("custom:campus") or "Main Campus").strip()

    return {
        "sub": sub,
        "userId": f"usr_{sub}",
        "email": email,
        "emailVerified": email_verified,
        "name": display_name,
        "campus": campus,
    }, None


def ensure_user_profile(table: Any, auth_user: dict[str, Any]) -> dict[str, Any]:
    user_id = auth_user["userId"]
    existing = table.get_item(Key={"id": user_id}).get("Item")
    if existing:
        return existing

    ts = now_iso()
    profile = {
        "id": user_id,
        "entityType": "USER",
        "sub": auth_user["sub"],
        "name": auth_user["name"],
        "email": auth_user["email"],
        "emailVerified": auth_user["emailVerified"],
        "campus": auth_user["campus"],
        "contact": f"{auth_user['email']} (Verified Campus Email)",
        "createdAt": ts,
        "updatedAt": ts,
    }
    table.put_item(Item=to_ddb(profile))
    return profile


def sanitize_public_listing(item: dict[str, Any]) -> dict[str, Any]:
    """Strip any private contact fields from public marketplace listing responses."""
    cleaned = dict(item)
    cleaned.pop("sellerEmail", None)
    cleaned.pop("sellerContact", None)
    cleaned.pop("sellerPhone", None)
    return cleaned


# ---------------------------------------------------------------------------
# Python NLP Rule-Based Extraction & Deterministic Matching
# ---------------------------------------------------------------------------
def rule_based_extract(query: str) -> dict[str, Any]:
    q_lower = (query or "").lower()

    intent = "ANY"
    if any(w in q_lower for w in ("rent", "borrow", "semester", "month", "week", "lease")):
        intent = "RENT"
    elif any(w in q_lower for w in ("buy", "purchase", "own", "second hand", "secondhand")):
        intent = "SALE"

    max_budget = None
    budget_span = None
    budget_match = re.search(
        r"(?:under|below|max|budget|upto|up to|less than|<=?|rs\.?|₹)\s*(\d{2,6})",
        q_lower,
    )
    if not budget_match:
        budget_match = re.search(r"(\d{2,6})\s*(?:rs|inr|rupees|budget|max)", q_lower)
    if budget_match:
        max_budget = int(budget_match.group(1))
        budget_span = budget_match.span()

    urgency = "MEDIUM"
    if any(w in q_lower for w in ("urgent", "urgently", "asap", "today", "tomorrow", "exam", "immediately")):
        urgency = "HIGH"
    elif any(w in q_lower for w in ("whenever", "next week", "next month", "no rush")):
        urgency = "LOW"

    # Remove the matched budget phrase so budget numbers don't pollute product name/keywords,
    # while preserving legitimate model numbers (e.g. R3, 991EX, ESP32, Pi 4).
    query_for_tokens = q_lower
    if budget_span:
        query_for_tokens = (q_lower[:budget_span[0]] + " " + q_lower[budget_span[1]:]).strip()
    tokens = list(dict.fromkeys(tokenize(query_for_tokens)))

    detected_category = None
    best_cat_hits = 0
    for cat, kw_set in CATEGORY_KEYWORDS.items():
        hits = sum(1 for t in tokens if t in kw_set)
        if hits > best_cat_hits:
            best_cat_hits = hits
            detected_category = cat

    item_phrase = " ".join(tokens[:4]) if tokens else query.strip()[:50]
    return {
        "item": item_phrase or "campus item",
        "keywords": tokens[:8],
        "category": detected_category,
        "maxBudget": max_budget,
        "urgency": urgency,
        "intent": intent,
    }


def score_listing_against_requirement(
    listing: dict[str, Any],
    extracted: dict[str, Any],
    campus: str | None = None,
) -> tuple[int, list[str]]:
    if listing.get("status", "AVAILABLE") != "AVAILABLE":
        return 0, []

    if campus and listing.get("campus") and listing["campus"].lower() != campus.lower():
        return 0, []

    intent = extracted.get("intent", "ANY")
    if intent in VALID_LISTING_TYPES and listing.get("listingType") != intent:
        return 0, []

    price = to_num(listing.get("price"), 0)
    max_budget = extracted.get("maxBudget")
    if max_budget is not None and price > float(max_budget):
        return 0, []

    title = (listing.get("title") or "").lower()
    desc = (listing.get("description") or "").lower()
    listing_cat = listing.get("category")
    req_cat = extracted.get("category")

    keywords = extracted.get("keywords") or tokenize(extracted.get("item", ""))
    matched_kws: list[str] = []
    kw_score = 0
    for kw in keywords:
        if kw in title:
            kw_score += 30
            matched_kws.append(kw)
        elif kw in desc:
            kw_score += 15
            matched_kws.append(kw)

    cat_score = 20 if (req_cat and listing_cat == req_cat) else 0

    if kw_score == 0 and not (cat_score > 0 and not keywords):
        return 0, []

    reasons: list[str] = []
    if matched_kws:
        reasons.append(f"Matches keywords: {', '.join(dict.fromkeys(matched_kws))}")
    if cat_score > 0:
        reasons.append(f"Category: {listing_cat}")
    if max_budget is not None:
        reasons.append(f"Within budget ₹{int(max_budget)}")
    if listing.get("listingType") == "RENT":
        reasons.append(f"Available for rent ({listing.get('rentalDuration') or 'Flexible'})")

    total_score = min(100, 30 + kw_score + cat_score)
    return total_score, reasons


def create_match_and_notification(
    table: Any,
    req_item: dict[str, Any],
    listing: dict[str, Any],
    score: int,
    reasons: list[str],
) -> dict[str, Any]:
    req_id = req_item["id"]
    lst_id = listing["id"]
    match_id = f"mat_{req_id}_{lst_id}"
    notif_id = f"ntf_{req_id}_{lst_id}"
    timestamp = now_iso()

    # Prevent duplicate match notifications
    existing_match = table.get_item(Key={"id": match_id}).get("Item")
    if existing_match:
        return {
            "matchId": match_id,
            "requestId": req_id,
            "buyerId": req_item["userId"],
            "score": score,
            "reason": "; ".join(reasons),
        }

    match_record = {
        "id": match_id,
        "entityType": "MATCH",
        "requestId": req_id,
        "listingId": lst_id,
        "buyerId": req_item["userId"],
        "sellerId": listing["sellerId"],
        "score": score,
        "reasons": reasons,
        "status": "MATCHED",
        "createdAt": timestamp,
    }
    table.put_item(Item=to_ddb(match_record))

    notif_record = {
        "id": notif_id,
        "entityType": "NOTIFICATION",
        "userId": req_item["userId"],
        "type": "AUTO_MATCH",
        "title": f"Match found: {listing['title']}",
        "message": (
            f"A new {listing['listingType'].lower()} listing matches your requirement "
            f"'{req_item.get('item', req_item.get('query', ''))}' at ₹{int(to_num(listing['price']))}."
        ),
        "listingId": lst_id,
        "requestId": req_id,
        "matchId": match_id,
        "read": False,
        "createdAt": timestamp,
    }
    table.put_item(Item=to_ddb(notif_record))

    existing_ids = list(req_item.get("matchedListingIds") or [])
    if lst_id not in existing_ids:
        existing_ids.append(lst_id)
    table.update_item(
        Key={"id": req_id},
        UpdateExpression="SET #s = :s, matchedListingIds = :m, updatedAt = :u",
        ExpressionAttributeNames={"#s": "status"},
        ExpressionAttributeValues=to_ddb({
            ":s": "MATCHED",
            ":m": existing_ids,
            ":u": timestamp,
        }),
    )
    return {
        "matchId": match_id,
        "requestId": req_id,
        "buyerId": req_item["userId"],
        "score": score,
        "reason": "; ".join(reasons),
    }


def redact_connection(conn: dict[str, Any]) -> dict[str, Any]:
    cleaned = dict(conn)
    if not cleaned.get("unlocked"):
        cleaned["buyerContact"] = None
        cleaned["sellerContact"] = None
    return cleaned


def lookup_user_contact(table: Any, user_id: str, fallback_name: str) -> str:
    user = table.get_item(Key={"id": user_id}).get("Item")
    if user and user.get("contact"):
        return str(user["contact"])
    if user and user.get("email"):
        return str(user["email"])
    slug = re.sub(r"[^a-z0-9]", "", fallback_name.lower()) or "student"
    return f"{slug}@campusloop.demo"


# ---------------------------------------------------------------------------
# Route Handlers
# ---------------------------------------------------------------------------
def handle_health() -> dict[str, Any]:
    allowed_domains = get_allowed_domains()
    return response(200, {
        "status": "ok",
        "service": "campusloop-api",
        "authMode": "COGNITO_JWT",
        "allowedEmailDomainsConfigured": len(allowed_domains) > 0,
        "tableName": os.environ.get("TABLE_NAME", TABLE_NAME),
        "region": os.environ.get("AWS_REGION", AWS_REGION),
        "aiEnabled": os.environ.get("AI_ENABLED", str(AI_ENABLED)).lower() == "true",
        "matchingMode": os.environ.get("MATCHING_MODE", MATCHING_MODE),
        "timestamp": now_iso(),
    })


def handle_get_me(profile: dict[str, Any]) -> dict[str, Any]:
    return response(200, {"user": profile})


def handle_update_me(table: Any, profile: dict[str, Any], body: dict[str, Any]) -> dict[str, Any]:
    name = str(body.get("name") or profile["name"]).strip()
    email = str(body.get("email") or profile.get("email") or "").strip().lower()
    contact = str(body.get("contact") or profile.get("contact") or (f"{email} (Verified)" if email else "")).strip()
    if len(name) < 2:
        return error_response(400, "Display name must be at least 2 characters.")

    allowed_domains = get_allowed_domains()
    if allowed_domains and email:
        domain = email.split("@")[-1] if "@" in email else ""
        if not domain or domain not in allowed_domains:
            return error_response(
                403,
                f"Email domain '{domain or 'unknown'}' is not in the authorized university allowlist.",
                "DOMAIN_NOT_ALLOWED",
            )

    ts = now_iso()
    table.update_item(
        Key={"id": profile["id"]},
        UpdateExpression="SET #n = :n, email = :e, contact = :c, updatedAt = :u",
        ExpressionAttributeNames={"#n": "name"},
        ExpressionAttributeValues={":n": name, ":e": email, ":c": contact, ":u": ts},
    )
    updated = dict(profile)
    updated["name"] = name
    updated["email"] = email
    updated["contact"] = contact
    updated["updatedAt"] = ts
    return response(200, {"user": updated})


def handle_get_listings(table: Any, profile: dict[str, Any], params: dict[str, str]) -> dict[str, Any]:
    listings = scan_by_entity(table, "LISTING")
    category = params.get("category")
    condition = params.get("condition")
    listing_type = (params.get("listingType") or "").upper()
    if listing_type == "BUY":
        listing_type = "SALE"
    search = (params.get("search") or "").strip().lower()
    mine = params.get("mine") == "true"
    status = (params.get("status") or "").upper()
    loop_kit = params.get("loopKit")
    semester_switch = params.get("semesterSwitch")
    min_price = to_num(params.get("minPrice"), -1) if params.get("minPrice") else None
    max_price = to_num(params.get("maxPrice"), -1) if params.get("maxPrice") else None
    sort_by = params.get("sort") or "newest"
    user_campus = (profile.get("campus") or "Main Campus").lower()

    filtered = []
    for item in listings:
        item_campus = (item.get("campus") or "Main Campus").lower()
        if item_campus != user_campus:
            continue
        if mine and item.get("sellerId") != profile["id"]:
            continue
        if category and category != "All" and item.get("category") != category:
            continue
        if condition and condition != "All" and item.get("condition") != condition:
            continue
        if listing_type and listing_type != "ALL" and item.get("listingType") != listing_type:
            continue
        if status and item.get("status") != status:
            continue
        if loop_kit == "true" and not item.get("loopKit"):
            continue
        if semester_switch == "true" and not item.get("semesterSwitch"):
            continue
        price = to_num(item.get("price"), 0)
        if min_price is not None and min_price >= 0 and price < min_price:
            continue
        if max_price is not None and max_price >= 0 and price > max_price:
            continue
        if search:
            haystack = f"{item.get('title', '')} {item.get('description', '')} {item.get('category', '')}".lower()
            if search not in haystack:
                continue
        filtered.append(sanitize_public_listing(item))

    if sort_by == "price_asc":
        filtered.sort(key=lambda x: to_num(x.get("price"), 0))
    elif sort_by == "price_desc":
        filtered.sort(key=lambda x: to_num(x.get("price"), 0), reverse=True)
    else:
        filtered.sort(key=lambda x: x.get("createdAt", ""), reverse=True)

    return response(200, {"listings": filtered, "count": len(filtered)})


def handle_get_listing_detail(table: Any, profile: dict[str, Any], listing_id: str) -> dict[str, Any]:
    item = table.get_item(Key={"id": listing_id}).get("Item")
    if not item or item.get("entityType") != "LISTING":
        return error_response(404, "Listing not found.", "NOT_FOUND")
    if (item.get("campus") or "Main Campus").lower() != (profile.get("campus") or "Main Campus").lower():
        return error_response(403, "Listing belongs to a different campus.", "FORBIDDEN")

    conn_id = f"con_{listing_id}_{profile['id']}"
    conn = table.get_item(Key={"id": conn_id}).get("Item")
    return response(200, {
        "listing": sanitize_public_listing(item),
        "alreadyInterested": bool(conn),
        "connection": redact_connection(conn) if conn else None,
    })


def handle_post_listings(table: Any, profile: dict[str, Any], body: dict[str, Any]) -> dict[str, Any]:
    title = str(body.get("title") or "").strip()
    description = str(body.get("description") or "").strip()
    category = str(body.get("category") or "").strip()
    condition = str(body.get("condition") or "Good").strip()
    listing_type = str(body.get("listingType") or "SALE").upper().strip()

    # Always derive seller identity & campus from verified Cognito profile
    seller_id = profile["id"]
    seller_name = profile["name"]
    campus = profile.get("campus") or "Main Campus"

    if len(title) < 3:
        return error_response(400, "Title must be at least 3 characters.")
    if len(description) < 5:
        return error_response(400, "Description must be at least 5 characters.")
    if category not in VALID_CATEGORIES:
        return error_response(400, f"Invalid category. Must be one of {sorted(VALID_CATEGORIES)}.")
    if condition not in VALID_CONDITIONS:
        return error_response(400, f"Invalid condition. Must be one of {sorted(VALID_CONDITIONS)}.")
    if listing_type not in VALID_LISTING_TYPES:
        return error_response(400, "listingType must be SALE or RENT.")

    try:
        price = float(body.get("price", -1))
    except (TypeError, ValueError):
        return error_response(400, "Price must be a valid number.")
    if price <= 0:
        return error_response(400, "Price must be greater than 0.")

    rental_duration = None
    deposit_amount = None
    deposit_note = None
    if listing_type == "RENT":
        rental_duration = str(body.get("rentalDuration") or "Per Semester").strip()
        raw_dep = body.get("depositAmount")
        if raw_dep is not None and raw_dep != "":
            try:
                deposit_amount = float(raw_dep)
                if deposit_amount < 0:
                    return error_response(400, "Deposit amount cannot be negative.")
            except (TypeError, ValueError):
                return error_response(400, "Invalid depositAmount.")
        deposit_note = "Simulated refundable deposit (no real payment gateway)."

    listing_id = f"lst_{uuid.uuid4().hex[:8]}"
    listing = {
        "id": listing_id,
        "entityType": "LISTING",
        "title": title,
        "description": description,
        "category": category,
        "price": price,
        "condition": condition,
        "listingType": listing_type,
        "status": "AVAILABLE",
        "campus": campus,
        "sellerId": seller_id,
        "sellerName": seller_name,
        "rentalDuration": rental_duration,
        "depositAmount": deposit_amount,
        "depositNote": deposit_note,
        "loopKit": bool(body.get("loopKit", False)),
        "semesterSwitch": bool(body.get("semesterSwitch", False)),
        "imageUrl": str(body.get("imageUrl") or "").strip(),
        "createdAt": now_iso(),
    }
    table.put_item(Item=to_ddb(listing))

    pending_requests = [
        r for r in scan_by_entity(table, "REQUEST")
        if r.get("status") == "PENDING"
        and r.get("userId") != seller_id
        and (r.get("campus") or "Main Campus").lower() == campus.lower()
    ]
    auto_matches: list[dict[str, Any]] = []
    for req_item in pending_requests:
        extracted = {
            "item": req_item.get("item") or req_item.get("query", ""),
            "keywords": req_item.get("keywords") or tokenize(req_item.get("query", "")),
            "category": req_item.get("category"),
            "maxBudget": req_item.get("maxBudget"),
            "urgency": req_item.get("urgency", "MEDIUM"),
            "intent": req_item.get("listingType") or req_item.get("intent") or "ANY",
        }
        score, reasons = score_listing_against_requirement(listing, extracted, campus=campus)
        if score >= 45:
            auto_matches.append(create_match_and_notification(table, req_item, listing, score, reasons))

    return response(201, {
        "listing": listing,
        "autoMatches": auto_matches,
        "autoMatchCount": len(auto_matches),
    })


def handle_update_listing(table: Any, profile: dict[str, Any], listing_id: str, body: dict[str, Any]) -> dict[str, Any]:
    listing = table.get_item(Key={"id": listing_id}).get("Item")
    if not listing or listing.get("entityType") != "LISTING":
        return error_response(404, "Listing not found.", "NOT_FOUND")
    if listing.get("sellerId") != profile["id"]:
        return error_response(403, "You can only edit your own listings.", "FORBIDDEN")

    title = str(body.get("title") or listing["title"]).strip()
    description = str(body.get("description") or listing["description"]).strip()
    category = str(body.get("category") or listing["category"]).strip()
    condition = str(body.get("condition") or listing["condition"]).strip()
    status = str(body.get("status") or listing.get("status", "AVAILABLE")).upper().strip()

    if len(title) < 3:
        return error_response(400, "Title must be at least 3 characters.")
    if len(description) < 5:
        return error_response(400, "Description must be at least 5 characters.")
    if category not in VALID_CATEGORIES:
        return error_response(400, "Invalid category.")
    if condition not in VALID_CONDITIONS:
        return error_response(400, "Invalid condition.")
    if status not in VALID_STATUSES:
        return error_response(400, f"Invalid status. Must be one of {sorted(VALID_STATUSES)}.")

    try:
        price = float(body.get("price", listing["price"]))
    except (TypeError, ValueError):
        return error_response(400, "Invalid price.")
    if price <= 0:
        return error_response(400, "Price must be greater than 0.")

    old_status = listing.get("status", "AVAILABLE")
    ts = now_iso()
    updated = dict(listing)
    updated.update({
        "title": title,
        "description": description,
        "category": category,
        "condition": condition,
        "price": price,
        "status": status,
        "loopKit": bool(body.get("loopKit", listing.get("loopKit", False))),
        "semesterSwitch": bool(body.get("semesterSwitch", listing.get("semesterSwitch", False))),
        "imageUrl": str(body.get("imageUrl") if body.get("imageUrl") is not None else listing.get("imageUrl", "")).strip(),
        "updatedAt": ts,
    })
    table.put_item(Item=to_ddb(updated))

    # Notify interested buyers if status changed (e.g. SOLD or UNAVAILABLE)
    if old_status != status:
        conns = [c for c in scan_by_entity(table, "CONNECTION") if c.get("listingId") == listing_id]
        for c in conns:
            notif = {
                "id": f"ntf_lst_{listing_id}_{status}_{c['buyerId']}",
                "entityType": "NOTIFICATION",
                "userId": c["buyerId"],
                "type": "LISTING_STATUS",
                "title": f"Listing update: {title}",
                "message": f"'{title}' status changed from {old_status} to {status}.",
                "listingId": listing_id,
                "connectionId": c["id"],
                "read": False,
                "createdAt": ts,
            }
            table.put_item(Item=to_ddb(notif))

    return response(200, {"listing": updated})


def handle_post_match(table: Any, profile: dict[str, Any], body: dict[str, Any]) -> dict[str, Any]:
    query = str(body.get("query") or "").strip()
    if len(query) < 2:
        return error_response(400, "Please describe what you need (at least 2 characters).")

    user_id = profile["id"]
    user_name = profile["name"]
    campus = profile.get("campus") or "Main Campus"
    save_if_unmatched = bool(body.get("saveIfUnmatched", True))

    extracted = rule_based_extract(query)
    match_method = "PYTHON_NLP_RULE_BASED"

    if body.get("budget") is not None and body.get("budget") != "":
        try:
            b_val = float(body["budget"])
            if b_val > 0:
                extracted["maxBudget"] = int(b_val)
        except (TypeError, ValueError):
            return error_response(400, "Invalid budget filter.")
    if body.get("category") and body["category"] in VALID_CATEGORIES:
        extracted["category"] = body["category"]
    if body.get("listingType") and str(body["listingType"]).upper() in VALID_LISTING_TYPES:
        extracted["intent"] = str(body["listingType"]).upper()

    listings = scan_by_entity(table, "LISTING")
    scored: list[dict[str, Any]] = []
    for item in listings:
        if item.get("sellerId") == user_id:
            continue
        score, reasons = score_listing_against_requirement(item, extracted, campus=campus)
        if score > 0:
            scored.append({"listing": sanitize_public_listing(item), "score": score, "reasons": reasons})

    scored.sort(key=lambda x: x["score"], reverse=True)

    saved_request = None
    if len(scored) == 0 and save_if_unmatched:
        req_id = f"req_{uuid.uuid4().hex[:8]}"
        saved_request = {
            "id": req_id,
            "entityType": "REQUEST",
            "userId": user_id,
            "userName": user_name,
            "query": query,
            "item": extracted["item"],
            "keywords": extracted["keywords"],
            "category": extracted["category"],
            "maxBudget": extracted["maxBudget"],
            "urgency": extracted["urgency"],
            "listingType": extracted["intent"],
            "campus": campus,
            "status": "PENDING",
            "matchedListingIds": [],
            "matchMethod": match_method,
            "createdAt": now_iso(),
        }
        table.put_item(Item=to_ddb(saved_request))

    return response(200, {
        "matchMethod": match_method,
        "aiFallbackReason": None,
        "extracted": extracted,
        "matches": scored,
        "savedRequest": saved_request,
    })


def handle_get_requests(table: Any, profile: dict[str, Any], params: dict[str, str]) -> dict[str, Any]:
    reqs = scan_by_entity(table, "REQUEST")
    status = (params.get("status") or "").upper()
    filtered = [
        r for r in reqs
        if r.get("userId") == profile["id"] and (not status or r.get("status") == status)
    ]
    filtered.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
    return response(200, {"requests": filtered, "count": len(filtered)})


def handle_post_requests(table: Any, profile: dict[str, Any], body: dict[str, Any]) -> dict[str, Any]:
    user_id = profile["id"]
    user_name = profile["name"]
    campus = profile.get("campus") or "Main Campus"

    query = str(body.get("query") or body.get("item") or "").strip()
    item_name = str(body.get("item") or query).strip()
    category = body.get("category")
    urgency = str(body.get("urgency") or "MEDIUM").upper()
    listing_type = str(body.get("listingType") or "ANY").upper()

    if len(query) < 2:
        return error_response(400, "Requirement description must be at least 2 characters.")
    if category and category not in VALID_CATEGORIES:
        return error_response(400, f"Invalid category. Must be one of {sorted(VALID_CATEGORIES)}.")
    if urgency not in VALID_URGENCIES:
        urgency = "MEDIUM"
    if listing_type not in {"SALE", "RENT", "ANY"}:
        listing_type = "ANY"

    max_budget = None
    if body.get("maxBudget") is not None and body.get("maxBudget") != "":
        try:
            max_budget = float(body["maxBudget"])
            if max_budget <= 0:
                return error_response(400, "maxBudget must be greater than 0.")
        except (TypeError, ValueError):
            return error_response(400, "Invalid maxBudget.")

    req_id = f"req_{uuid.uuid4().hex[:8]}"
    keywords = tokenize(f"{item_name} {query}")
    req_record = {
        "id": req_id,
        "entityType": "REQUEST",
        "userId": user_id,
        "userName": user_name,
        "query": query,
        "item": item_name,
        "keywords": keywords,
        "category": category or None,
        "maxBudget": int(max_budget) if max_budget is not None else None,
        "urgency": urgency,
        "listingType": listing_type,
        "campus": campus,
        "status": "PENDING",
        "matchedListingIds": [],
        "createdAt": now_iso(),
    }
    table.put_item(Item=to_ddb(req_record))

    extracted = {
        "item": item_name,
        "keywords": keywords,
        "category": req_record["category"],
        "maxBudget": req_record["maxBudget"],
        "urgency": urgency,
        "intent": listing_type,
    }
    listings = scan_by_entity(table, "LISTING")
    instant_matches: list[dict[str, Any]] = []
    for lst in listings:
        if lst.get("sellerId") == user_id:
            continue
        score, reasons = score_listing_against_requirement(lst, extracted, campus=campus)
        if score >= 45:
            instant_matches.append(create_match_and_notification(table, req_record, lst, score, reasons))
            req_record["status"] = "MATCHED"
            req_record["matchedListingIds"].append(lst["id"])

    return response(201, {"request": req_record, "instantMatches": instant_matches})


def handle_get_notifications(table: Any, profile: dict[str, Any]) -> dict[str, Any]:
    notifs = scan_by_entity(table, "NOTIFICATION")
    filtered = [n for n in notifs if n.get("userId") == profile["id"]]
    filtered.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
    unread = sum(1 for n in filtered if not n.get("read", False))
    return response(200, {"notifications": filtered, "unreadCount": unread})


def handle_post_notifications_read(table: Any, profile: dict[str, Any], body: dict[str, Any]) -> dict[str, Any]:
    notif_id = body.get("notificationId")
    mark_all = bool(body.get("markAll", False))

    if notif_id:
        item = table.get_item(Key={"id": notif_id}).get("Item")
        if not item or item.get("entityType") != "NOTIFICATION":
            return error_response(404, "Notification not found.", "NOT_FOUND")
        if item.get("userId") != profile["id"]:
            return error_response(403, "You cannot modify another user's notification.", "FORBIDDEN")
        table.update_item(
            Key={"id": notif_id},
            UpdateExpression="SET #r = :r",
            ExpressionAttributeNames={"#r": "read"},
            ExpressionAttributeValues={":r": True},
        )
        return response(200, {"updatedCount": 1})

    if mark_all:
        notifs = [
            n for n in scan_by_entity(table, "NOTIFICATION")
            if n.get("userId") == profile["id"] and not n.get("read", False)
        ]
        for n in notifs:
            table.update_item(
                Key={"id": n["id"]},
                UpdateExpression="SET #r = :r",
                ExpressionAttributeNames={"#r": "read"},
                ExpressionAttributeValues={":r": True},
            )
        return response(200, {"updatedCount": len(notifs)})

    return error_response(400, "Provide notificationId or markAll=true.")


def handle_get_connections(table: Any, profile: dict[str, Any], params: dict[str, str]) -> dict[str, Any]:
    conns = scan_by_entity(table, "CONNECTION")
    user_id = profile["id"]
    role = (params.get("role") or "").lower()
    listing_id = params.get("listingId")

    filtered = []
    for c in conns:
        if listing_id and c.get("listingId") != listing_id:
            continue
        if role == "buyer" and c.get("buyerId") != user_id:
            continue
        if role == "seller" and c.get("sellerId") != user_id:
            continue
        if not role and c.get("buyerId") != user_id and c.get("sellerId") != user_id:
            continue
        filtered.append(redact_connection(c))

    filtered.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
    return response(200, {"connections": filtered, "count": len(filtered)})


def handle_post_connections(table: Any, profile: dict[str, Any], body: dict[str, Any]) -> dict[str, Any]:
    listing_id = str(body.get("listingId") or "").strip()
    buyer_id = profile["id"]
    buyer_name = profile["name"]
    message = str(body.get("message") or "Interested in this item!").strip()

    if not listing_id:
        return error_response(400, "listingId is required.")

    listing = table.get_item(Key={"id": listing_id}).get("Item")
    if not listing or listing.get("entityType") != "LISTING":
        return error_response(404, "Listing not found.", "NOT_FOUND")
    if listing.get("status", "AVAILABLE") != "AVAILABLE":
        return error_response(400, "This listing is no longer available.")
    if listing.get("sellerId") == buyer_id:
        return error_response(400, "You cannot express interest in your own listing.")

    conn_id = f"con_{listing_id}_{buyer_id}"
    existing = table.get_item(Key={"id": conn_id}).get("Item")
    if existing:
        return response(200, {"connection": redact_connection(existing), "alreadyExists": True})

    timestamp = now_iso()
    conn = {
        "id": conn_id,
        "entityType": "CONNECTION",
        "listingId": listing_id,
        "listingTitle": listing["title"],
        "listingPrice": listing["price"],
        "listingType": listing["listingType"],
        "buyerId": buyer_id,
        "buyerName": buyer_name,
        "sellerId": listing["sellerId"],
        "sellerName": listing.get("sellerName", "Seller"),
        "message": message[:300],
        "status": "INTEREST_SENT",
        "unlocked": False,
        "buyerContact": lookup_user_contact(table, buyer_id, buyer_name),
        "sellerContact": lookup_user_contact(table, listing["sellerId"], listing.get("sellerName", "Seller")),
        "createdAt": timestamp,
    }
    table.put_item(Item=to_ddb(conn))

    notif = {
        "id": f"ntf_{conn_id}",
        "entityType": "NOTIFICATION",
        "userId": listing["sellerId"],
        "type": "BUYER_INTEREST",
        "title": f"New interest in {listing['title']}",
        "message": f"{buyer_name} expressed interest: \"{message[:100]}\"",
        "listingId": listing_id,
        "connectionId": conn_id,
        "read": False,
        "createdAt": timestamp,
    }
    table.put_item(Item=to_ddb(notif))

    return response(201, {"connection": redact_connection(conn)})


def handle_post_connections_unlock(table: Any, profile: dict[str, Any], body: dict[str, Any]) -> dict[str, Any]:
    conn_id = str(body.get("connectionId") or "").strip()
    if not conn_id:
        return error_response(400, "connectionId is required.")

    conn = table.get_item(Key={"id": conn_id}).get("Item")
    if not conn or conn.get("entityType") != "CONNECTION":
        return error_response(404, "Connection not found.", "NOT_FOUND")
    if conn.get("sellerId") != profile["id"]:
        return error_response(403, "Only the listing seller can unlock this connection.", "FORBIDDEN")

    timestamp = now_iso()
    table.update_item(
        Key={"id": conn_id},
        UpdateExpression="SET unlocked = :u, #s = :s, unlockMethod = :m, unlockedAt = :t",
        ExpressionAttributeNames={"#s": "status"},
        ExpressionAttributeValues={
            ":u": True,
            ":s": "UNLOCKED",
            ":m": "SIMULATED_SELLER_UNLOCK",
            ":t": timestamp,
        },
    )
    conn["unlocked"] = True
    conn["status"] = "UNLOCKED"
    conn["unlockMethod"] = "SIMULATED_SELLER_UNLOCK"
    conn["unlockedAt"] = timestamp

    notif = {
        "id": f"ntf_unlock_{conn_id}",
        "entityType": "NOTIFICATION",
        "userId": conn["buyerId"],
        "type": "CONNECTION_UNLOCKED",
        "title": f"Contact unlocked for {conn['listingTitle']}",
        "message": f"{conn['sellerName']} unlocked contact details! Open My Connections to coordinate pickup.",
        "listingId": conn["listingId"],
        "connectionId": conn_id,
        "read": False,
        "createdAt": timestamp,
    }
    table.put_item(Item=to_ddb(notif))

    return response(200, {
        "connection": conn,
        "simulatedNote": "Simulated seller-paid contact unlock completed. No real payment gateway used.",
    })


def handle_post_connections_reject(table: Any, profile: dict[str, Any], body: dict[str, Any]) -> dict[str, Any]:
    conn_id = str(body.get("connectionId") or "").strip()
    if not conn_id:
        return error_response(400, "connectionId is required.")

    conn = table.get_item(Key={"id": conn_id}).get("Item")
    if not conn or conn.get("entityType") != "CONNECTION":
        return error_response(404, "Connection not found.", "NOT_FOUND")
    if conn.get("sellerId") != profile["id"]:
        return error_response(403, "Only the listing seller can reject this request.", "FORBIDDEN")

    timestamp = now_iso()
    table.update_item(
        Key={"id": conn_id},
        UpdateExpression="SET #s = :s, updatedAt = :t",
        ExpressionAttributeNames={"#s": "status"},
        ExpressionAttributeValues={":s": "REJECTED", ":t": timestamp},
    )
    conn["status"] = "REJECTED"
    conn["updatedAt"] = timestamp

    notif = {
        "id": f"ntf_reject_{conn_id}",
        "entityType": "NOTIFICATION",
        "userId": conn["buyerId"],
        "type": "INTEREST_REJECTED",
        "title": f"Request declined for {conn['listingTitle']}",
        "message": f"{conn['sellerName']} declined your interest request for '{conn['listingTitle']}'.",
        "listingId": conn["listingId"],
        "connectionId": conn_id,
        "read": False,
        "createdAt": timestamp,
    }
    table.put_item(Item=to_ddb(notif))

    return response(200, {"connection": redact_connection(conn)})


def handle_get_stats(table: Any) -> dict[str, Any]:
    listings = scan_by_entity(table, "LISTING")
    requests = scan_by_entity(table, "REQUEST")
    matches = scan_by_entity(table, "MATCH")
    connections = scan_by_entity(table, "CONNECTION")

    active_listings = sum(1 for l in listings if l.get("status") == "AVAILABLE")
    sale_listings = sum(1 for l in listings if l.get("listingType") == "SALE")
    rental_listings = sum(1 for l in listings if l.get("listingType") == "RENT")
    completed_listings = sum(1 for l in listings if l.get("status") in ("COMPLETED", "SOLD"))
    pending_reqs = sum(1 for r in requests if r.get("status") == "PENDING")
    matched_reqs = sum(1 for r in requests if r.get("status") == "MATCHED")
    unlocked_conns = sum(1 for c in connections if c.get("unlocked"))

    cat_breakdown: dict[str, int] = {}
    for l in listings:
        cat = l.get("category") or "Other"
        cat_breakdown[cat] = cat_breakdown.get(cat, 0) + 1

    return response(200, {
        "activeListings": active_listings,
        "totalListings": len(listings),
        "saleListings": sale_listings,
        "rentalListings": rental_listings,
        "pendingRequests": pending_reqs,
        "matchedRequests": matched_reqs,
        "totalMatches": len(matches),
        "totalConnections": len(connections),
        "unlockedConnections": unlocked_conns,
        "completedExchanges": completed_listings,
        "categoryBreakdown": cat_breakdown,
        "computedAt": now_iso(),
    })


# ---------------------------------------------------------------------------
# AWS Lambda Entrypoint (API Gateway HTTP API Payload Format 2.0 + Cognito JWT)
# ---------------------------------------------------------------------------
def lambda_handler(event: dict[str, Any], context: Any = None, table: Any = None) -> dict[str, Any]:
    method = (
        event.get("requestContext", {}).get("http", {}).get("method")
        or event.get("httpMethod")
        or "GET"
    ).upper()

    if method == "OPTIONS":
        return response(200, {"ok": True})

    path = normalize_path(event)
    params = event.get("queryStringParameters") or {}

    try:
        if method == "GET" and path == "/health":
            return handle_health()

        auth_user, auth_err = extract_auth_user(event)
        if auth_err is not None:
            return auth_err

        ddb_table = table if table is not None else get_table()
        profile = ensure_user_profile(ddb_table, auth_user)

        if method == "GET" and path == "/me":
            return handle_get_me(profile)
        if method == "POST" and path == "/me":
            return handle_update_me(ddb_table, profile, parse_body(event))
        if method == "GET" and path == "/listings":
            return handle_get_listings(ddb_table, profile, params)
        if method == "GET" and path.startswith("/listings/"):
            listing_id = path.split("/listings/", 1)[1]
            return handle_get_listing_detail(ddb_table, profile, listing_id)
        if method == "POST" and path == "/listings":
            return handle_post_listings(ddb_table, profile, parse_body(event))
        if method == "PUT" and path.startswith("/listings/"):
            listing_id = path.split("/listings/", 1)[1]
            return handle_update_listing(ddb_table, profile, listing_id, parse_body(event))
        if method == "POST" and path == "/listings/update":
            body = parse_body(event)
            return handle_update_listing(ddb_table, profile, str(body.get("id") or ""), body)
        if method == "POST" and path == "/match":
            return handle_post_match(ddb_table, profile, parse_body(event))
        if method == "GET" and path == "/requests":
            return handle_get_requests(ddb_table, profile, params)
        if method == "POST" and path == "/requests":
            return handle_post_requests(ddb_table, profile, parse_body(event))
        if method == "GET" and path == "/notifications":
            return handle_get_notifications(ddb_table, profile)
        if method == "POST" and path == "/notifications/read":
            return handle_post_notifications_read(ddb_table, profile, parse_body(event))
        if method == "GET" and path == "/connections":
            return handle_get_connections(ddb_table, profile, params)
        if method == "POST" and path == "/connections":
            return handle_post_connections(ddb_table, profile, parse_body(event))
        if method == "POST" and path == "/connections/unlock":
            return handle_post_connections_unlock(ddb_table, profile, parse_body(event))
        if method == "POST" and path == "/connections/reject":
            return handle_post_connections_reject(ddb_table, profile, parse_body(event))
        if method == "GET" and path == "/stats":
            return handle_get_stats(ddb_table)

        return error_response(404, f"Route not found: {method} {path}", "NOT_FOUND")
    except ValueError as exc:
        return error_response(400, str(exc), "BAD_REQUEST")
    except Exception as exc:  # noqa: BLE001
        return error_response(500, f"Internal server error: {exc}", "INTERNAL_ERROR")
