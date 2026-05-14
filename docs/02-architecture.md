# 02 — Architecture

## System overview

```
┌─────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                      │
│                                                         │
│  app.kicksvault.com          [tenant].kicksvault.com    │
│  Admin Dashboard             Buyer Portal               │
│  Next.js 14 (App Router)     Next.js 14 (App Router)    │
│  Deployed on Vercel          Deployed on Vercel         │
└────────────────────┬────────────────────┬───────────────┘
                     │ HTTPS              │ HTTPS
                     ▼                    ▼
┌─────────────────────────────────────────────────────────┐
│                        API LAYER                         │
│                                                         │
│             api.kicksvault.com                          │
│             Node.js + Express + TypeScript              │
│             Deployed on Railway                         │
│                                                         │
│  Middleware chain:                                      │
│  auth.ts → tenant.ts → rbac.ts → route handler         │
└─────────┬────────────────────────────┬──────────────────┘
          │                            │
          ▼                            ▼
┌──────────────────┐        ┌──────────────────────────┐
│   DATA LAYER      │        │    EXTERNAL SERVICES      │
│                  │        │                          │
│  PostgreSQL       │        │  Paystack (payments)     │
│  via Supabase    │        │  Twilio/WhatsApp API      │
│  RLS enforced    │        │  Supabase Storage (photos)│
│                  │        │  StockX/GOAT (pricing)    │
│  Redis           │        │                          │
│  via Upstash     │        └──────────────────────────┘
│  (job queue)     │
└──────────────────┘
```

---

## Multi-tenancy implementation

### The tenancy model: shared database, row-level isolation

Every table in the database has a `tenant_id UUID NOT NULL` column. Every query is scoped to the authenticated user's tenant. This is enforced at two independent layers:

**Layer 1 — Application middleware (`tenant.ts`)**
```typescript
// Extracts tenant_id from JWT, attaches to request
export const tenantMiddleware = (req, res, next) => {
  const tenantId = req.user?.tenant_id;
  if (!tenantId) return res.status(401).json({ error: 'No tenant context' });
  req.tenant = { id: tenantId };
  next();
};
```

**Layer 2 — PostgreSQL Row-Level Security (Supabase)**
```sql
-- Applied to EVERY table
ALTER TABLE pair ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation" ON pair
  FOR ALL
  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);
```

Before every query, the API sets the session variable:
```typescript
await prisma.$executeRaw`
  SELECT set_config('app.current_tenant_id', ${req.tenant.id}, true)
`;
```

Even if application code has a bug that forgets to filter by tenant, the database refuses to return the wrong rows. Both layers must be defeated simultaneously for a cross-tenant data leak — that does not happen by accident.

### Tenant routing

Subdomains route requests to the correct surface:
- `app.kicksvault.com` → Admin Dashboard
- `*.kicksvault.com` → Buyer Portal (tenant slug extracted from subdomain)
- `admin.kicksvault.com` → Platform Admin (restricted)
- `api.kicksvault.com` → API server

Next.js middleware handles subdomain detection and passes the `tenantSlug` as a header/cookie to downstream components.

---

## Authentication and authorisation

### Who authenticates how

| User type | Auth method | Token type |
|---|---|---|
| Platform Admin | Email + password | JWT with `role: platform_admin` |
| Wholesaler | Email + password or magic link | JWT with `role: wholesaler`, `tenant_id` |
| Staff | Email + password (invited) | JWT with `role: staff`, `tenant_id`, `permissions[]` |
| Buyer | WhatsApp OTP (no password) | Short-lived session token scoped to tenant |

### JWT custom claims structure
```json
{
  "sub": "user-uuid",
  "role": "wholesaler",
  "tenant_id": "tenant-uuid",
  "tenant_slug": "yourfriend",
  "permissions": ["inventory:write", "buyers:read"],
  "exp": 1234567890
}
```

### RBAC permission matrix

| Permission | Platform Admin | Wholesaler | Staff | Buyer |
|---|---|---|---|---|
| `inventory:read` | all tenants | own tenant | own tenant | own tenant (available only) |
| `inventory:write` | all tenants | own tenant | own tenant | none |
| `inventory:delete` | all tenants | own tenant | none | none |
| `buyers:read` | all tenants | own tenant | none | own profile |
| `buyers:write` | all tenants | own tenant | none | none |
| `analytics:read` | all tenants | own tenant | none | none |
| `sourcing:read` | all tenants | own tenant | none | none |
| `sourcing:write` | all tenants | own tenant | none | none |
| `settings:write` | all tenants | own tenant | none | none |
| `pricing:read` | all tenants | own tenant | none | none |

---

## API design

### Base URL
`https://api.kicksvault.com/v1`

### Standard response envelope
```typescript
// Success
{ "success": true, "data": T }

// Error
{ "success": false, "error": "Human-readable message", "code": "MACHINE_READABLE_CODE" }

// Paginated list
{
  "success": true,
  "data": T[],
  "pagination": {
    "page": 1,
    "per_page": 20,
    "total": 143,
    "total_pages": 8
  }
}
```

### Middleware chain (applied to every authenticated route)
```
Request
  → cors()
  → helmet()
  → express.json()
  → authMiddleware      — verify JWT, attach req.user
  → tenantMiddleware    — attach req.tenant, set DB session var
  → rbacMiddleware      — check permission for this route
  → routeHandler
  → errorMiddleware     — catch all, return JSON error
```

---

## Background job system

Jobs run in BullMQ queues backed by Upstash Redis. Workers run as separate processes on Railway.

### Queues and their jobs

| Queue | Job | Schedule | Description |
|---|---|---|---|
| `pricing` | `snapshot-prices` | Daily 2am WAT | Fetch StockX/GOAT prices for all active colorways |
| `inventory` | `update-days-held` | Daily midnight WAT | Increment days_held on all non-sold pairs |
| `notifications` | `payment-reminder` | Triggered | Send WhatsApp reminder for overdue buyer balances |
| `notifications` | `wishlist-alert` | Triggered on stock add | Notify buyers whose wishlist has a new match |
| `documents` | `generate-certificate` | Triggered | Build PDF authentication certificate for a pair |
| `reports` | `weekly-summary` | Weekly Monday 8am | Send wholesaler's weekly P&L summary via WhatsApp |

### Job creation example
```typescript
// In pair.service.ts after a new pair is added
await notificationQueue.add('wishlist-alert', {
  tenantId: pair.tenantId,
  colorwayId: pair.colorwayId,
  size: pair.sizeUs,
  pairId: pair.id,
});
```

---

## Deployment architecture

### Frontend — Vercel
Both `apps/dashboard` and `apps/portal` deploy to Vercel from the monorepo. Vercel's monorepo support detects which app changed and only rebuilds that one.

Environment: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### API — Railway
`apps/api` and its BullMQ workers deploy as separate Railway services from the same repo. Railway runs:
- `npm run start` → API server on port 3001
- `npm run workers` → BullMQ worker processes

Environment: All server-side secrets (Supabase service key, Paystack secret, Twilio auth token, etc.)

### Database — Supabase
Managed PostgreSQL. Connection pooling via Supabase's built-in PgBouncer. Direct connection string used for Prisma migrations only. Pooled connection string used for all application queries.

### Redis — Upstash
Serverless Redis. BullMQ connects via Upstash's Redis-compatible endpoint. No persistent connections needed — Upstash handles connection management.

---

## Offline and connectivity considerations

Nigerian infrastructure reality: mobile internet is patchy, power cuts affect WiFi, and the buyer portal users may be in markets with poor signal.

Mitigations built into the architecture:
- Buyer portal uses Next.js static generation for the catalogue — pages load from CDN even with slow API response
- All forms have optimistic UI — the user sees their action reflected immediately; the API call happens in background
- Failed API calls are queued in localStorage and retried on next successful connection
- Images served from Supabase CDN with aggressive cache headers — pair photos load fast even on 3G
- The admin dashboard shows a "Last synced" timestamp and a manual refresh button — users know if they are seeing stale data
