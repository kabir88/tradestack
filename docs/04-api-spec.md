# 04 — API Specification

## Base URL
`https://api.tradestack.app/v1`

## Authentication header
All authenticated routes require:
```
Authorization: Bearer <jwt_token>
```

## Standard response shapes
```typescript
// Success (single item)
{ "success": true, "data": T }

// Success (list)
{ "success": true, "data": T[], "pagination": { "page": number, "per_page": number, "total": number, "total_pages": number } }

// Error
{ "success": false, "error": "Human-readable message", "code": "MACHINE_CODE" }
```

---

## AUTH ROUTES

### POST /auth/register-tenant
Register a new wholesaler (creates tenant + owner user).
No auth required.

**Request:**
```json
{
  "businessName": "string",
  "slug": "string",        // becomes subdomain, validated: lowercase, alphanumeric, hyphens only
  "ownerName": "string",
  "email": "string",
  "password": "string"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "tenant": { "id": "uuid", "slug": "string", "name": "string" },
    "user": { "id": "uuid", "email": "string", "role": "WHOLESALER" },
    "token": "jwt_string"
  }
}
```

### POST /auth/login
```json
// Request
{ "email": "string", "password": "string" }

// Response
{ "success": true, "data": { "token": "jwt", "user": UserShape, "tenant": TenantShape } }
```

### POST /auth/invite-staff
Requires: `WHOLESALER` role.
Sends an invitation email/WhatsApp to a new staff member.
```json
// Request
{ "email": "string", "name": "string", "permissions": ["inventory:write", "photos:write"] }
```

### POST /auth/buyer-otp-request
No auth. Initiates WhatsApp OTP for buyer login.
```json
// Request
{ "whatsappNumber": "string", "tenantSlug": "string" }
```

### POST /auth/buyer-otp-verify
```json
// Request
{ "whatsappNumber": "string", "otp": "string", "tenantSlug": "string" }
// Response — short-lived buyer session token
{ "success": true, "data": { "token": "string", "buyer": BuyerShape } }
```

---

## INVENTORY ROUTES

### GET /inventory/pairs
Requires: `inventory:read`
Query params: `status`, `brandId`, `modelId`, `colorwayId`, `conditionGrade`, `sizeUs`, `page`, `per_page`, `sort` (`days_held_desc`, `cost_price_asc`, `asking_price_desc`)

**Response data shape:**
```typescript
{
  id: string
  internalRef: string
  sizeUs: number
  conditionGrade: string
  conditionScore: number
  costPrice: number
  askingPrice: number
  status: PairStatus
  daysHeld: number
  boxIncluded: boolean
  acquiredAt: string
  colorway: {
    id: string
    name: string
    officialSku: string
    model: { name: string; brand: { name: string } }
  }
  source: { id: string; name: string }
  photos: { id: string; url: string; angle: string; isAuthPhoto: boolean }[]
  _computed: {
    latestMarketPrice: number | null   // from most recent PriceSnapshot
    unrealisedProfit: number | null    // latestMarketPrice - costPrice
    marginPercent: number | null
  }
}
```

### POST /inventory/pairs
Requires: `inventory:write`
Creates a new pair.

**Request:**
```json
{
  "colorwayId": "uuid",
  "sourceId": "uuid",
  "sizeUs": 10.0,
  "conditionGrade": "DS",
  "conditionScore": 100,
  "boxIncluded": true,
  "extraLaces": true,
  "conditionNotes": "optional string",
  "costPrice": 185000,
  "askingPrice": 240000,
  "acquiredAt": "2025-01-15T00:00:00Z"
}
```

`internalRef` is generated server-side. Never accept it from the client.

### GET /inventory/pairs/:id
Requires: `inventory:read`
Returns full pair detail including all photos, full condition log, sale info if sold, certificate if issued.

### PATCH /inventory/pairs/:id
Requires: `inventory:write`
Partial update. Only these fields are patchable:
`askingPrice`, `status`, `conditionGrade`, `conditionScore`, `conditionNotes`, `boxIncluded`, `extraLaces`

When `conditionGrade` or `conditionScore` is patched, automatically create a `ConditionLog` entry.

### DELETE /inventory/pairs/:id
Requires: `inventory:delete`
Soft delete only (set `status = RETURNED`, never hard delete). Returns 400 if pair has a sale record.

### POST /inventory/pairs/:id/photos
Requires: `inventory:write`
Upload photos for a pair. Accepts multipart form data.

**Form fields:**
- `photos` — array of image files (max 10, max 5MB each, jpeg/png/webp)
- `angles` — JSON array of `PhotoAngle` enum values matching each photo
- `isAuthPhoto` — JSON array of booleans

Returns the created photo records with Supabase Storage URLs.

### DELETE /inventory/pairs/:id/photos/:photoId
Requires: `inventory:write`
Deletes from Supabase Storage and removes the record.

---

## CATALOGUE ROUTES (Buyer-facing)

### GET /catalogue/:tenantSlug
No auth required. Returns available pairs for a tenant's buyer portal.
Query params: `brandId`, `modelId`, `sizeUs`, `conditionGrade`, `maxPrice`, `page`, `per_page`

Returns: subset of pair fields (no `costPrice`, no `sourceId`, no internal financials).

### GET /catalogue/:tenantSlug/pairs/:id
No auth required. Returns public pair detail for buyer view.
Includes photos but excludes cost price and sourcing info.

### GET /catalogue/:tenantSlug/certificate/:shareToken
No auth required. Returns authentication certificate data for the share token.

---

## ORDER ROUTES

### POST /orders
Requires: buyer session token
Creates a new order.
```json
{
  "pairIds": ["uuid", "uuid"],
  "deliveryAddress": "string",
  "notes": "string"
}
```
Validates: all pairs belong to this tenant, all are `AVAILABLE` status, order total is within buyer's credit limit.
On success: sets all pairs to `RESERVED`, creates order with `PENDING` status.

### GET /orders
Requires: `inventory:read` (wholesaler sees all) or buyer session (buyer sees own).

### PATCH /orders/:id/confirm
Requires: `inventory:write`
Wholesaler confirms order. Sets status to `CONFIRMED`.

### PATCH /orders/:id/dispatch
Requires: `inventory:write`
Sets status to `DISPATCHED`. Accepts `{ "trackingInfo": "string" }`.

### POST /orders/:id/payment-link
Requires: buyer session
Generates a Paystack payment link for the order amount.
Returns `{ "paymentUrl": "string", "reference": "string" }`.

### POST /webhooks/paystack
No auth (verified by Paystack signature).
Handles `charge.success` event:
1. Finds order by payment reference
2. Sets order `status = PAID`, `paidAt = now()`
3. Sets all pair statuses to `SOLD`
4. Creates `Sale` records for each pair
5. Updates buyer `currentBalance` if paying off credit
6. Fires WhatsApp confirmation to buyer

---

## BUYER ROUTES

### GET /buyers
Requires: `buyers:read`
Returns all buyers for the tenant with their credit balances and order counts.

### POST /buyers
Requires: `buyers:write`
```json
{
  "name": "string",
  "whatsappNumber": "+2348012345678",
  "businessName": "string",
  "city": "string",
  "creditLimit": 500000,
  "tier": "STANDARD"
}
```

### PATCH /buyers/:id
Requires: `buyers:write`
Patchable: `name`, `creditLimit`, `tier`, `notes`, `isActive`.

### GET /buyers/:id/orders
Requires: `buyers:read`

### GET /buyers/:id/balance-history
Requires: `buyers:read`
Returns chronological credit/debit events for the buyer.

### POST /buyers/:id/wishlist
Requires: buyer session or `buyers:write`
```json
{ "colorwayId": "uuid", "sizeUs": 10.0, "maxPrice": 250000 }
```

---

## SOURCING ROUTES

### GET /sources
Requires: `sourcing:read`

### POST /sources
Requires: `sourcing:write`
```json
{
  "name": "string",
  "type": "IMPORTER",
  "contactInfo": "+2348012345678",
  "notes": "string"
}
```

### GET /sources/:id/performance
Requires: `sourcing:read`
Returns: `{ totalPairs, authenticFailures, reliabilityScore, avgDaysToSell, avgRoi }`

---

## PRICING ROUTES

### GET /pricing/market-price
Requires: `pricing:read`
Query params: `colorwayId`, `sizeUs`
Returns latest price snapshot with naira conversion.

### GET /pricing/inventory-valuation
Requires: `pricing:read`
Returns total unrealised profit across all available pairs in this tenant's inventory.

---

## ANALYTICS ROUTES

### GET /analytics/summary
Requires: `analytics:read`
Query params: `from`, `to` (date range)

Returns:
```json
{
  "totalRevenue": 0,
  "totalCost": 0,
  "grossProfit": 0,
  "grossMarginPercent": 0,
  "pairsSold": 0,
  "avgDaysToSell": 0,
  "capitalInInventory": 0,
  "topColorways": [],
  "topSources": []
}
```

### GET /analytics/inventory-aging
Requires: `analytics:read`
Returns pairs grouped by days_held buckets: 0-7, 8-14, 15-30, 31-60, 60+.

---

## CERTIFICATE ROUTES

### POST /certificates/generate/:pairId
Requires: `inventory:write`
Triggers background job to generate auth certificate PDF.
Returns `{ "jobId": "string" }` — poll for completion.

### GET /certificates/status/:jobId
Requires: `inventory:read`
Returns job status and certificate URL when complete.

### GET /certificates/:shareToken
No auth. Public endpoint. Returns certificate data for display.

---

## Error codes reference

| Code | HTTP | Meaning |
|---|---|---|
| `UNAUTHORIZED` | 401 | Missing or invalid token |
| `FORBIDDEN` | 403 | Valid token but insufficient permissions |
| `NOT_FOUND` | 404 | Resource does not exist in this tenant |
| `PAIR_NOT_AVAILABLE` | 409 | Pair is reserved or sold, cannot order |
| `CREDIT_LIMIT_EXCEEDED` | 409 | Order would exceed buyer's credit limit |
| `SLUG_TAKEN` | 409 | Tenant slug already in use |
| `VALIDATION_ERROR` | 422 | Request body failed validation, details in `fields` array |
| `PLAN_LIMIT_REACHED` | 402 | Action blocked by subscription plan limit |
| `INTERNAL_ERROR` | 500 | Unexpected server error |
