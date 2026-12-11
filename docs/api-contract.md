# CAMPUSLOOP AI — API Contract

Base URL: `VITE_API_BASE_URL` (Amazon API Gateway HTTP API, payload format 2.0)  
All responses return `Content-Type: application/json` with CORS headers enabled.

## Standard Error Response
```json
{
  "error": "Validation error message",
  "code": "BAD_REQUEST"
}
```
HTTP Status Codes: `200` OK, `201` Created, `400` Bad Request, `403` Forbidden, `404` Not Found, `500` Internal Server Error.

---

## 1. `GET /health`
Health check and backend configuration status.
- **Response `200`**:
```json
{
  "status": "ok",
  "service": "campusloop-api",
  "tableName": "CampusLoop",
  "aiEnabled": true,
  "bedrockModelId": "apac.amazon.nova-micro-v1:0",
  "bedrockRegion": "ap-southeast-2",
  "timestamp": "2026-12-09T17:10:00Z"
}
```

## 2. `GET /listings`
Retrieve marketplace listings from DynamoDB.
- **Query Params**: `category`, `listingType` (`SALE` | `RENT`), `search`, `sellerId`, `status` (`AVAILABLE` | `RESERVED` | `COMPLETED`), `loopKit` (`true`), `semesterSwitch` (`true`).
- **Response `200`**:
```json
{
  "listings": [
    {
      "id": "lst_001",
      "entityType": "LISTING",
      "title": "Casio fx-991EX Scientific Calculator",
      "description": "Used for two semesters, mint condition with cover.",
      "category": "Electronics",
      "price": 650,
      "condition": "Like New",
      "listingType": "SALE",
      "status": "AVAILABLE",
      "campus": "Main Campus",
      "sellerId": "usr_aarav",
      "sellerName": "Aarav Sharma",
      "rentalDuration": null,
      "depositAmount": null,
      "depositNote": null,
      "loopKit": false,
      "semesterSwitch": false,
      "imageUrl": "...",
      "createdAt": "2026-12-09T10:00:00Z"
    }
  ],
  "count": 1
}
```

## 3. `POST /listings`
Create a new listing and automatically run demand-first matching against pending student requirements.
- **Request Body**:
```json
{
  "title": "Engineering Drawing Kit",
  "description": "Mini drafter, compass set, and sheet holder.",
  "category": "Academic",
  "price": 450,
  "condition": "Good",
  "listingType": "SALE",
  "campus": "Main Campus",
  "sellerId": "usr_aarav",
  "sellerName": "Aarav Sharma",
  "rentalDuration": "Per Semester",
  "depositAmount": 200,
  "loopKit": false,
  "semesterSwitch": true,
  "imageUrl": ""
}
```
- **Response `201`**:
```json
{
  "listing": { "...": "..." },
  "autoMatches": [
    {
      "matchId": "mat_req_001_lst_abc",
      "requestId": "req_001",
      "buyerId": "usr_priya",
      "score": 88,
      "reason": "Matches item 'drawing kit' within budget ₹500"
    }
  ],
  "autoMatchCount": 1
}
```

## 4. `POST /match`
LoopMatch AI natural-language requirement matching against real DynamoDB listings.
- **Request Body**:
```json
{
  "query": "Need a scientific calculator under 800 urgently for tomorrow's exam",
  "userId": "usr_priya",
  "userName": "Priya Nair",
  "campus": "Main Campus",
  "saveIfUnmatched": true,
  "budget": 800,
  "category": "Electronics",
  "listingType": "SALE"
}
```
- **Response `200`**:
```json
{
  "matchMethod": "BEDROCK_AI",
  "aiFallbackReason": null,
  "extracted": {
    "item": "scientific calculator",
    "keywords": ["scientific", "calculator"],
    "category": "Electronics",
    "maxBudget": 800,
    "urgency": "HIGH",
    "intent": "SALE"
  },
  "matches": [
    {
      "listing": { "...": "..." },
      "score": 95,
      "reasons": ["Keyword match: calculator, scientific", "Within budget ₹800"]
    }
  ],
  "savedRequest": null
}
```

## 5. `GET /requests`
List student requirements.
- **Query Params**: `userId`, `status` (`PENDING` | `MATCHED`).
- **Response `200`**: `{ "requests": [...], "count": 2 }`

## 6. `POST /requests`
Save a student requirement explicitly and check existing available listings.
- **Request Body**:
```json
{
  "userId": "usr_priya",
  "userName": "Priya Nair",
  "query": "Study lamp for hostel desk",
  "item": "Study lamp",
  "category": "Hostel Essentials",
  "maxBudget": 600,
  "urgency": "MEDIUM",
  "listingType": "SALE",
  "campus": "Main Campus"
}
```
- **Response `201`**: `{ "request": {...}, "instantMatches": [...] }`

## 7. `GET /notifications`
Retrieve persistent notifications for a user (polled every 10s by frontend).
- **Query Params**: `userId`.
- **Response `200`**:
```json
{
  "notifications": [...],
  "unreadCount": 2
}
```

## 8. `POST /notifications/read`
Mark one or all notifications for a user as read.
- **Request Body**: `{ "notificationId": "ntf_..." }` or `{ "userId": "usr_priya", "markAll": true }`
- **Response `200`**: `{ "updatedCount": 1 }`

## 9. `GET /connections`
Retrieve LoopConnect buyer-seller interest records. Contact fields (`buyerContact`, `sellerContact`) are redacted unless `unlocked === true`.
- **Query Params**: `userId`, `role` (`buyer` | `seller`), `listingId`.
- **Response `200`**: `{ "connections": [...], "count": 1 }`

## 10. `POST /connections`
Buyer expresses interest in a listing.
- **Request Body**: `{ "listingId": "lst_001", "buyerId": "usr_priya", "buyerName": "Priya Nair", "message": "Can I pick this up near the library today?" }`
- **Response `201`**: `{ "connection": { "...": "...", "unlocked": false } }`

## 11. `POST /connections/unlock`
Simulated seller-paid contact unlock. Reveals fictional contact details after seller confirmation.
- **Request Body**: `{ "connectionId": "con_lst_001_usr_priya", "sellerId": "usr_aarav" }`
- **Response `200`**: `{ "connection": { "...": "...", "unlocked": true, "sellerContact": "...", "buyerContact": "..." }, "simulatedNote": "Simulated unlock completed. No real payment processed." }`

## 12. `GET /stats`
Impact Dashboard metrics computed directly from stored DynamoDB records.
- **Response `200`**:
```json
{
  "activeListings": 8,
  "totalListings": 10,
  "saleListings": 6,
  "rentalListings": 4,
  "pendingRequests": 3,
  "matchedRequests": 2,
  "totalMatches": 4,
  "totalConnections": 3,
  "unlockedConnections": 2,
  "completedExchanges": 2,
  "categoryBreakdown": { "Academic": 3, "Electronics": 3, "Hostel Essentials": 4 },
  "computedAt": "2026-12-09T17:10:00Z"
}
```
