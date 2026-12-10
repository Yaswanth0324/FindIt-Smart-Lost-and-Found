# FindIt API Documentation

Base URL: `http://localhost:5000/api`

All protected routes accept either an HTTP `Authorization: Bearer <token>` header or an HTTP-only `token` cookie set on registration/login.

## Standard Error Format

```json
{
  "success": false,
  "message": "Descriptive error message",
  "errors": [
    {
      "field": "email",
      "message": "Please provide a valid email address"
    }
  ]
}
```

Common HTTP status codes:
- `200 OK`: Request succeeded.
- `201 Created`: Resource created successfully.
- `400 Bad Request`: Validation error, invalid ObjectId, or invalid state transition.
- `401 Unauthorized`: Missing, invalid, or expired JWT.
- `403 Forbidden`: Authenticated user does not own or have permission for the resource.
- `404 Not Found`: Resource does not exist.
- `409 Conflict`: Duplicate resource (email, active claim, approved claim, or handover).
- `429 Too Many Requests`: Rate limit exceeded.
- `500 Internal Server Error`: Unexpected server error.

---

## 1. Health Check

### `GET /api/health`
- **Auth**: Public
- **Response (`200`)**:
```json
{
  "success": true,
  "status": "ok",
  "environment": "development"
}
```

---

## 2. Authentication (`/api/auth`)

### `POST /api/auth/register`
- **Auth**: Public
- **Request Body (`application/json`)**:
```json
{
  "name": "Alice Finder",
  "email": "alice@example.com",
  "password": "password123",
  "phone": "+15550100"
}
```
- **Response (`201`)**:
```json
{
  "success": true,
  "message": "User registered successfully",
  "token": "<jwt-token>",
  "user": {
    "_id": "67580a...",
    "name": "Alice Finder",
    "email": "alice@example.com",
    "phone": "+15550100",
    "profileImage": { "url": "", "publicId": "" },
    "role": "USER",
    "isActive": true,
    "createdAt": "2026-12-10T06:00:00.000Z",
    "updatedAt": "2026-12-10T06:00:00.000Z"
  }
}
```
- **Errors**: `400` validation error, `409` duplicate email.

### `POST /api/auth/login`
- **Auth**: Public
- **Request Body (`application/json`)**:
```json
{
  "email": "alice@example.com",
  "password": "password123"
}
```
- **Response (`200`)**: Returns `{ success: true, message, token, user }`.
- **Errors**: `401` invalid credentials, `403` deactivated account.

### `GET /api/auth/me`
- **Auth**: Required (`Bearer <token>`)
- **Response (`200`)**: `{ "success": true, "user": { ... } }`
- **Errors**: `401` unauthorized.

### `POST /api/auth/logout`
- **Auth**: Required
- **Response (`200`)**: `{ "success": true, "message": "Logged out successfully" }`

### `PUT /api/auth/profile`
- **Auth**: Required
- **Content-Type**: `application/json` or `multipart/form-data` (optional `profileImage` file, JPEG/PNG/WebP max 2MB, stored as MongoDB `Buffer`)
- **Request Body**:
```json
{
  "name": "Alice Updated",
  "phone": "+15559999"
}
```
- **Response (`200`)**: `{ "success": true, "message": "Profile updated successfully", "user": { ... } }`

### `GET /api/auth/profile-image/:userId`
- **Auth**: Public
- **Response (`200`)**: Binary image stream with original `Content-Type`.

---

## 3. Item Reporting (`/api/items`)

Public listings **never** include `privateDetails` or `privateImages`. Only the authenticated item owner receives `privateDetails` and authorized `privateImages` URLs. All uploaded images are validated (MIME type, magic bytes, max 2MB) via Multer memory storage and stored directly in MongoDB `Buffer` fields.

### `POST /api/items/lost` & `POST /api/items/found`
- **Auth**: Required
- **Content-Type**: `application/json` or `multipart/form-data`
  - `publicImages`: up to 3 image files (JPEG/PNG/WebP, max 2MB each)
  - `privateImages`: up to 4 image files (JPEG/PNG/WebP, max 2MB each; protected by owner authorization)
- **Request Body**:
```json
{
  "itemName": "Black Leather Wallet",
  "category": "Accessories",
  "description": "Lost near the central library entrance.",
  "location": "Central Library",
  "date": "2026-12-01T10:00:00.000Z",
  "privateDetails": {
    "identifyingCharacteristics": "University ID ending in 4821",
    "ownershipInfo": "Purchased Oct 2025",
    "supportingEvidence": "Receipt photo stored privately",
    "exactLocationNote": "Bench near north staircase"
  }
}
```
- **Response (`201`)**:
```json
{
  "success": true,
  "message": "Lost item report created successfully",
  "item": {
    "_id": "67580b...",
    "type": "LOST",
    "itemName": "Black Leather Wallet",
    "category": "Accessories",
    "description": "Lost near the central library entrance.",
    "location": "Central Library",
    "date": "2026-12-01T10:00:00.000Z",
    "publicImages": [],
    "privateImages": [],
    "privateDetails": {
      "identifyingCharacteristics": "University ID ending in 4821",
      "ownershipInfo": "Purchased Oct 2025",
      "supportingEvidence": "Receipt photo stored privately",
      "exactLocationNote": "Bench near north staircase"
    },
    "status": "ACTIVE"
  }
}
```

### `GET /api/items`
- **Auth**: Public
- **Query Parameters**: `type` (`LOST|FOUND`), `category`, `location`, `status`, `dateFrom`, `dateTo`, `page` (default `1`), `limit` (default `12`, max `50`), `sortBy` (`createdAt|date|itemName`), `sortOrder` (`asc|desc`).
- **Response (`200`)**: `{ "success": true, "items": [...], "pagination": { "total": 1, "page": 1, "limit": 12, "totalPages": 1 } }`

### `GET /api/items/search`
- **Auth**: Public
- **Query Parameters**: `q` (keyword search across name, description, location, category), plus all `GET /api/items` filters.
- **Example**: `GET /api/items/search?q=Wallet&type=FOUND&location=Library`
- **Response (`200`)**: Same structure as `GET /api/items` (strictly public fields only).

### `GET /api/items/my-reports`
- **Auth**: Required
- **Query Parameters**: `type`, `status`, `page`, `limit`
- **Response (`200`)**: Returns the authenticated user's reports including `privateDetails` and authorized `privateImages` metadata/URLs.

### `GET /api/items/:id/public-images/:imageId`
- **Auth**: Public
- **Response (`200`)**: Binary image stream (`Content-Type: image/*`) served from MongoDB `Buffer`.

### `GET /api/items/:id/private-images/:imageId`
- **Auth**: Required (report owner only)
- **Response (`200`)**: Binary image stream (`Cache-Control: private, no-store`) served from MongoDB `Buffer`.
- **Errors**: `401` if unauthenticated, `403` if requester is not the item owner, `404` if not found.

### `GET /api/items/:id`
- **Auth**: Optional
- **Response (`200`)**: Returns public item fields; includes `privateDetails` and `privateImages` URLs **only** if authenticated as the report owner.
- **Errors**: `400` invalid ID, `404` not found.

### `PUT /api/items/:id`
- **Auth**: Required (report owner only)
- **Request Body**: Any editable fields (`itemName`, `category`, `description`, `location`, `date`, `status` [`ACTIVE|CLOSED`], `privateDetails`) plus optional new `publicImages`/`privateImages`.
- **Errors**: `403` forbidden if not owner, `404` not found.

### `DELETE /api/items/:id`
- **Auth**: Required (report owner only)
- **Response (`200`)**: `{ "success": true, "message": "Item report deleted successfully" }`
- **Errors**: `400` if status is `CLAIMED` or `RECOVERED`, `403` if not owner.

---

## 4. Smart Matching (`/api/matches`)

Matching compares opposite-type active reports (`LOST` vs `FOUND`) using weighted scoring: Item Name (30%), Category (20%), Location (20%), Date Proximity (15%), Description (15%). Scores are suggestions only and never proof of ownership.

### `GET /api/matches/:lostItemId` & `GET /api/matches/:foundItemId`
*(Explicit aliases `/api/matches/lost/:lostItemId` and `/api/matches/found/:foundItemId` are also supported.)*
- **Auth**: Required (item report owner only)
- **Query Parameters**: `minScore` (default `30`, range `0-100`)
- **Response (`200`)**:
```json
{
  "success": true,
  "sourceItemId": "67580b...",
  "sourceItemType": "LOST",
  "disclaimer": "Matching scores are automated suggestions only and do not constitute proof of ownership.",
  "matches": [
    {
      "matchId": "67580c...",
      "score": 86,
      "breakdown": {
        "itemNameScore": 25.5,
        "categoryScore": 20,
        "locationScore": 17.5,
        "dateScore": 15,
        "descriptionScore": 8
      },
      "isSuggestionOnly": true,
      "matchedItem": {
        "_id": "67580d...",
        "type": "FOUND",
        "itemName": "Dark Leather Wallet",
        "category": "Accessories",
        "location": "Central Library Hall",
        "status": "ACTIVE"
      }
    }
  ]
}
```
- **Errors**: `403` if requester does not own the source item, `404` if item not found.

---

## 5. Ownership Claims & Contact Sharing (`/api/claims`)

### `POST /api/claims`
- **Auth**: Required
- **Content-Type**: `application/json` or `multipart/form-data`
  - `additionalImages`: up to 4 private image files (JPEG/PNG/WebP, max 2MB each)
  - `supportingDocuments`: up to 2 private JPEG/PNG/WebP/PDF files (max 2MB each)
- **Request Body**:
```json
{
  "lostItemId": "67580b...",
  "foundItemId": "67580d...",
  "lostLocation": "Central Library 2nd Floor",
  "ownershipDescription": "Contains my campus ID ending in 4821 and a receipt from Oct 2025.",
  "distinctiveInfo": "Small scratch on the lower-right corner"
}
```
  *(If `lostItemId` is omitted, a `LOST` report is automatically created and linked for the claimant.)*
- **Response (`201`)**: Returns created claim (`verificationStatus: "PENDING"`).
- **Errors**: `400` claiming own found report or inactive item, `403` lostItemId not owned by claimant, `409` duplicate active claim.

### `POST /api/claims/found-response`
- **Auth**: Required (any authenticated user except the lost item owner)
- **Request Body (`application/json` or `multipart/form-data`)**:
```json
{
  "lostItemId": "67580b...",
  "foundLocation": "Main Library entrance, Bangalore",
  "foundDate": "2026-12-10T12:00:00.000Z",
  "finderNote": "Keeping it safe at the reception desk.",
  "contactPhone": "+919876543210",
  "preferredHandoverLocation": "Main Library Security Desk"
}
```
- **Response (`201`)**: Creates a linked `FOUND` report, `APPROVED` `Claim` (`initiatedBy: "FINDER"`), and `Handover` (`status: "INITIATED"`), immediately sharing the finder's handover location and contact details with the lost item owner so they can mark `will-collect` and confirm receipt. No separate approval step is needed from the lost item owner.
- **Errors**: `400` if `lostItemId` is not a `LOST` item or belongs to caller, `404` not found, `409` if caller already submitted an active found response.

### `GET /api/claims/my`
- **Auth**: Required
- **Query Parameters**: `status`
- **Response (`200`)**: Claims submitted by the authenticated claimant.

### `GET /api/claims/received`
- **Auth**: Required
- **Query Parameters**: `status`
- **Response (`200`)**: Claims received on found items reported by the authenticated finder.

### `GET /api/claims/:id`
- **Auth**: Required (claimant or finder only)
- **Response (`200`)**: Full claim with authorized evidence URLs. `contactSharing.sharedPhone` is populated **only** when `verificationStatus === "APPROVED"` and `contactSharing.finderConsented === true`.
- **Errors**: `403` if accessed by any third party.

### `GET /api/claims/:id/evidence/images/:fileId` & `GET /api/claims/:id/evidence/documents/:fileId`
- **Auth**: Required (claimant or finder only)
- **Response (`200`)**: Binary evidence stream (`Cache-Control: private, no-store`) served from MongoDB `Buffer`.
- **Errors**: `401` if unauthenticated, `403` if requester is neither the claimant nor the finder, `404` if not found.

### `PATCH /api/claims/:id/review`
- **Auth**: Required (finder on Flow 1 claims; lost item owner on Flow 2 `found-response` claims)
- **Request Body**:
```json
{
  "verificationStatus": "APPROVED",
  "reviewRemarks": "Verified ID suffix and scratch location.",
  "shareContact": true,
  "preferredHandoverLocation": "University Security Desk"
}
```
- **Response (`200`)**: Updated claim (`UNDER_REVIEW`, `APPROVED`, or `REJECTED`). Approving automatically creates the `Handover` record (`claim.handover`) ready for finder ("Handover successful") and owner ("Item received successfully") confirmation.
- **Errors**: `403` if caller is not the authorized reviewer, `409` if another claim is already approved for this found item.

### `PATCH /api/claims/:id/share-contact`
- **Auth**: Required (finder only, claim must be `APPROVED`)
- **Request Body**:
```json
{
  "finderConsented": true,
  "contactPhone": "+15551112222",
  "preferredHandoverLocation": "Central Library Reception"
}
```
- **Response (`200`)**: Updated claim with consent state.

### `PATCH /api/claims/:id/cancel`
- **Auth**: Required (claimant only, while `PENDING` or `UNDER_REVIEW`)
- **Response (`200`)**: Updated claim with `verificationStatus: "CANCELLED"`.

---

## 6. Notifications (`/api/notifications`)

### `GET /api/notifications`
- **Auth**: Required
- **Query Parameters**: `page`, `limit`, `unreadOnly=true`
- **Response (`200`)**: `{ "success": true, "notifications": [...], "unreadCount": 2, "pagination": { ... } }`

### `PATCH /api/notifications/:id/read`
- **Auth**: Required (notification owner only)
- **Response (`200`)**: Marks notification as read.

### `PATCH /api/notifications/read-all`
- **Auth**: Required
- **Response (`200`)**: `{ "success": true, "message": "All notifications marked as read", "modifiedCount": 2 }`

---

## 7. Handover & Recovery Confirmation (`/api/handovers`)

### `POST /api/handovers`
- **Auth**: Required (finder or owner of an `APPROVED` claim)
- **Request Body**:
```json
{
  "claimId": "67580e...",
  "handoverLocation": "University Security Desk",
  "notes": "Meeting at 4:00 PM"
}
```
- **Response (`201`)**: Handover record (`status: "INITIATED"`).
- **Errors**: `400` claim not approved, `409` duplicate handover.

### `GET /api/handovers`
- **Auth**: Required
- **Response (`200`)**: Returns recovery history where user is `finderId` or `ownerId`.

### `GET /api/handovers/:id`
- **Auth**: Required (`finderId` or `ownerId` only)
- **Response (`200`)**: Handover details.

### `PATCH /api/handovers/:id/will-collect`
- **Auth**: Required (`ownerId` only)
- **Response (`200`)**: Marks `ownerWillCollect: true` and notifies the finder that the owner will come and collect the item.

### `PATCH /api/handovers/:id/confirm`
- **Auth**: Required (`finderId` or `ownerId` only)
- **Response (`200`)**: Sets `finderConfirmed` or `ownerConfirmed` to `true`. When **both** parties have confirmed, sets `status: "COMPLETED"`, `completedAt`, and marks both the found and lost items as `RECOVERED`.
