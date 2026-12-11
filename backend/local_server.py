"""Local HTTP dev server wrapping lambda_function.lambda_handler for end-to-end testing."""

from __future__ import annotations

import json
import os
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, os.path.dirname(__file__))

import lambda_function as lf
from seed import get_seed_items
from test_lambda import InMemoryDynamoTable

USE_REAL_DYNAMODB = os.environ.get("USE_REAL_DYNAMODB", "false").lower() == "true"

if USE_REAL_DYNAMODB:
    TABLE = None
else:
    TABLE = InMemoryDynamoTable()
    for _item in get_seed_items():
        TABLE.put_item(Item=lf.to_ddb(_item))


class LambdaHTTPHandler(BaseHTTPRequestHandler):
    def _handle(self, method: str) -> None:
        parsed = urlparse(self.path)
        query_params = {k: v[0] for k, v in parse_qs(parsed.query).items() if v}
        content_len = int(self.headers.get("Content-Length", "0") or "0")
        body = self.rfile.read(content_len).decode("utf-8") if content_len > 0 else None

        event = {
            "requestContext": {"http": {"method": method}},
            "rawPath": parsed.path,
            "queryStringParameters": query_params,
            "body": body,
        }
        res = lf.lambda_handler(event, table=TABLE)
        self.send_response(res["statusCode"])
        for k, v in res.get("headers", {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(res["body"].encode("utf-8"))

    def do_OPTIONS(self) -> None:
        self._handle("OPTIONS")

    def do_GET(self) -> None:
        self._handle("GET")

    def do_POST(self) -> None:
        self._handle("POST")

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        print(f"[local-api] {self.address_string()} - {format % args}")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    mode = "REAL DynamoDB" if USE_REAL_DYNAMODB else "In-Memory DynamoDB Mock (seeded)"
    print(f"CAMPUSLOOP AI local Lambda server running at http://localhost:{port} [{mode}]")
    HTTPServer(("0.0.0.0", port), LambdaHTTPHandler).serve_forever()
