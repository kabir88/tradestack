# 07 — Tech Stack

## Every technology choice, with its reason

### Monorepo: Turborepo + pnpm workspaces

**Why Turborepo:** Three apps share code (types, UI components, DB client). Without a monorepo you either copy code (it drifts) or publish internal npm packages (heavyweight at this stage). Turborepo caches build outputs and runs tasks in parallel — `turbo run build` builds all three apps simultaneously, only rebuilding what changed.

**Why pnpm:** Faster installs than npm, strict dependency isolation (packages can only use what they declare), and workspace support is first-class. Turborepo recommends pnpm.

**Alternative considered:** Nx — more powerful but significantly more configuration overhead for a team starting fresh.

---

### Language: TypeScript (strict mode, everywhere)

**Why:** Types flow from Prisma schema → `packages/types` → API route handlers → frontend hooks. A breaking API change is caught at compile time across all three apps before it reaches production. The `no-any` rule means you cannot hide bugs behind `any`.

**Setup:** `"strict": true` in every `tsconfig.json`. The root `tsconfig.json` provides base config that all apps extend.

---

### Frontend: Next.js 14 with App Router

**Why Next.js:** Server-side rendering for fast first load on Nigerian mobile connections. The App Router enables nested layouts — the dashboard layout (sidebar + topbar wrapping all dashboard pages) is defined once in `(dashboard)/layout.tsx` and applies everywhere inside. React Server Components mean the inventory table renders on the server and sends HTML — no loading spinner for the initial page load.

**Why App Router over Pages Router:** Parallel routes, nested layouts, server components, and streaming are all App Router features that map directly to this product's needs.

**Deployment:** Vercel. The monorepo config tells Vercel which app to build for which subdomain.

---

### API: Node.js + Express + TypeScript

**Why Express over Fastify/Hapi/NestJS:** Express is the most understood Node.js framework. Every developer you hire will know it. For a team starting fresh with no existing codebase, explicit simplicity beats framework magic. Fastify is faster but the performance difference is irrelevant at early stage. NestJS adds significant boilerplate and a steep learning curve without commensurate benefit at this scale.

**Why not tRPC:** tRPC would eliminate the API layer entirely and let the frontend call server functions directly with full type safety. It is excellent but requires both apps to be in the same framework (Next.js). The buyer portal and dashboard share an API, but the API also handles webhooks, background jobs, and potentially a future mobile app. A standalone Express API is more flexible as the product grows.

---

### Database: PostgreSQL via Supabase

**Why PostgreSQL:** Relational data with complex relationships (brand → model → colorway → pair → sale). Joins across these tables are the core operation of the analytics and pricing modules. A document database (MongoDB) would require application-level joins, which are slower and harder to reason about.

**Why Supabase over raw Postgres on Railway/Render:**
1. Row-Level Security is built into Supabase's workflow — enabling it for every table is straightforward
2. Supabase Auth handles wholesaler/staff login out of the box — no need to build auth infrastructure
3. Supabase Storage handles pair photos — no separate S3/Cloudinary setup needed at launch
4. Managed backups, connection pooling (PgBouncer), and a web-based DB explorer are included
5. The free tier is generous enough to run the first 50 tenants without cost

**Migration:** Supabase is just Postgres. Migrating to dedicated Postgres (AWS RDS, Neon, Render) requires only updating the connection string.

---

### ORM: Prisma

**Why Prisma over raw SQL / Drizzle / TypeORM:**

Prisma generates TypeScript types from the schema automatically. `prisma.pair.findMany()` returns a fully typed result — the shape of the return value is inferred from the Prisma schema, and that same shape flows into the `packages/types` package. TypeORM uses decorators and is notoriously difficult to get right with TypeScript. Drizzle is excellent but newer with less community support.

The Prisma schema file (`schema.prisma`) is the single authoritative definition of the database model. Migrations are generated from schema diffs: `prisma migrate dev`.

---

### Auth: Supabase Auth + custom JWT claims

**Why Supabase Auth:** Handles the infrastructure of password hashing, session management, magic links, and OTP. The buyer portal uses WhatsApp OTP — Supabase's phone OTP flow handles this.

**Custom JWT claims:** Supabase allows adding custom data to the JWT via a Postgres function triggered on login. The `tenant_id`, `role`, and `permissions` array are added as custom claims so every API request carries complete tenant context without a DB lookup.

```sql
CREATE OR REPLACE FUNCTION public.custom_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  claims          jsonb;
  user_tenant_id  text;
  user_role       text;
  user_permissions text[];
BEGIN
  claims := event->'claims';

  SELECT
    u.tenant_id::text,
    u.role::text,
    COALESCE(u.permissions, ARRAY[]::text[])
  INTO user_tenant_id, user_role, user_permissions
  FROM public."user" u
  WHERE u.id = event->>'user_id';

  IF user_tenant_id IS NOT NULL THEN
    claims := jsonb_set(claims, '{tenant_id}',  to_jsonb(user_tenant_id));
    claims := jsonb_set(claims, '{role}',        to_jsonb(user_role));
    claims := jsonb_set(claims, '{permissions}', to_jsonb(user_permissions));
  END IF;

  RETURN jsonb_set(event, '{claims}', claims);
END;
$$;

GRANT EXECUTE ON FUNCTION public.custom_access_token_hook TO supabase_auth_admin;
REVOKE EXECUTE ON FUNCTION public.custom_access_token_hook FROM PUBLIC, anon, authenticated;
```

---

### Background jobs: BullMQ + Redis (Upstash)

**Why BullMQ:** The most actively maintained Node.js job queue library. Built on Redis. Has a web dashboard (Bull Board) for monitoring job status. Supports priorities, retries, delayed jobs, and repeating cron jobs.

**Why Upstash:** Serverless Redis with a per-request billing model — costs nothing when jobs are not running. The free tier covers early stage. Upstash provides a Redis-compatible HTTP endpoint that BullMQ connects to.

**Worker deployment:** Separate Railway service running `npm run workers`. This process runs BullMQ workers that consume jobs from the queues. The API server only adds jobs to queues — it never processes them. This separation means the API server stays fast and responsive even if a batch job (e.g., pricing snapshot for 500 colorways) is running.

---

### Payments: Paystack

**Why Paystack over Stripe:** Paystack is built for Nigeria. It handles naira natively, accepts Nigerian debit cards and bank transfers, and its webhook system is reliable. Nigerian businesses cannot easily receive Stripe payouts. Paystack's API is well-documented and their SDK is well-maintained.

**Integration points:**
1. Checkout — generate a payment link for a buyer order
2. Webhook — `charge.success` event triggers order fulfillment
3. Subscriptions — wholesaler monthly plan billing (Phase 4)
4. Transfers — future feature: automatic payouts to wholesalers

---

### Messaging: WhatsApp Business API via Twilio

**Why WhatsApp:** Every buyer and every wholesaler in Nigeria uses WhatsApp. There is no competing messaging channel.

**Why Twilio over direct Meta API:** Twilio wraps the Meta WhatsApp Business API with better error handling, retry logic, delivery status webhooks, and Nigerian number support. The Twilio SDK is well-documented and actively maintained.

**Use cases:**
- Buyer OTP verification (order placement)
- Order confirmation to buyer
- Payment reminder to buyer (automated, 3/7/14 days overdue)
- New arrival broadcast to buyer wishlist matches
- Weekly P&L summary to wholesaler

---

### Photo storage: Supabase Storage

**Why Supabase Storage over Cloudinary:** Supabase Storage is included in the Supabase subscription already being paid. For Phase 1–3, it handles the load. Cloudinary adds $50–200/month for the transformation features that only matter at scale (automatic resizing, format conversion, CDN optimisation).

**Migration path:** When photos become a bottleneck (thousands of tenants, millions of photos), migrating to Cloudinary requires only updating the upload destination and URL references. The data model does not change.

**Storage structure:**
```
[tenantId]/pairs/[pairId]/[photoId].[ext]
```

Public bucket with authenticated upload. Photo URLs are permanent public CDN links.

---

### Deployment: Vercel (frontend) + Railway (API)

**Why Vercel for frontend:** Native Next.js support. Automatic preview deployments for every pull request. Edge network for fast global CDN. Monorepo support — Vercel detects the `apps/dashboard` and `apps/portal` directories and deploys both from one repo.

**Why Railway for API:** Simple Docker-based deployment. Environment variable management. Supports multiple services in one project (API server + BullMQ workers as separate processes). Automatic deploys from GitHub. Generous free tier for early stage.

**Why not a single platform:** Vercel is optimised for Next.js. Railway is optimised for long-running Node.js processes. Using each for its strength is better than forcing both onto one platform.

---

## What is NOT in the stack (and why)

| Not used | Why not |
|---|---|
| React Native / Expo | Buyer portal is a PWA — no app to install. Staff use the web dashboard. Native app is Phase 5+ |
| GraphQL | API complexity is not high enough to justify. REST with TypeScript types gives the same safety with less infrastructure |
| Docker (local dev) | pnpm workspaces + Turborepo handles local dev. Docker adds overhead without benefit until deployment needs change |
| Elasticsearch | Full-text search on pair descriptions is handled by Postgres `tsvector`. Good enough until tens of millions of pairs |
| Microservices | Single API monolith is correct at this stage. Extract services only when specific scaling bottlenecks are identified |
