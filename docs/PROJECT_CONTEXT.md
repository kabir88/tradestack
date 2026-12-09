# TradeStack: Project Context

This document describes **TradeStack**, a multi-tenant SaaS platform for premium sneaker wholesalers in Nigeria. Read every file in this docs folder before writing any code. This file is the entry point.

---

## What this product is

TradeStack is the complete operating system for a Nigerian premium sneaker (Nike, Jordan, Adidas) wholesale business. It replaces WhatsApp voice notes, physical ledgers, and Excel sheets with a unified platform that handles:

- Per-pair inventory tracking with condition grading and photo documentation
- Authentication certificate generation for buyers
- Live market pricing from StockX/GOAT converted to naira
- WhatsApp-native buyer ordering portal (no app download needed)
- Embedded payments via Paystack
- Sourcing pipeline management
- Business intelligence and profit analytics

The founding customer is a real Nigerian sneaker wholesaler who is top of the market. He and his network are the first tenant cohort.

---

## Documents in this folder — read all of them

| File | What it contains |
|---|---|
| `PROJECT_CONTEXT.md` | This file: master context and rules |
| `01-product-overview.md` | Full product vision, user types, business model |
| `02-architecture.md` | System architecture, multi-tenancy model, deployment |
| `03-database-schema.md` | Complete Prisma schema with every field explained |
| `04-api-spec.md` | All API routes, request/response shapes, auth rules |
| `05-frontend-spec.md` | Dashboard and portal pages, components, routing |
| `06-project-structure.md` | Exact folder layout, monorepo config, package setup |
| `07-tech-stack.md` | Every technology choice with justification |
| `08-build-phases.md` | Phased build plan, Week-by-week sequence |
| `09-env-variables.md` | All environment variables across all apps |
| `10-seed-data.md` | Brand/Model/Colorway seed data for Nike, Jordan, Adidas |
| `11-catalogue-assistant.md` | AI catalogue assistant: pgvector, RLS role, ingestion queue, tools, setup |
| `security/prompt-injection-threat-model.md` | Threat model and controls for the assistant |

---

## Non-negotiable rules for all code written in this project

### Update Summary
- When summarising completed work or describing next steps, 
never reference phase numbers, week numbers, or day numbers. 
Describe what was built and what comes next in plain terms only.

### TypeScript
- TypeScript everywhere — no plain `.js` files anywhere in the codebase
- Strict mode enabled in all `tsconfig.json` files
- No `any` types — use `unknown` and narrow properly
- All types shared via `packages/types` — never redefine the same type in two places

### Multi-tenancy — the most critical rule
- Every database query MUST be scoped to the current tenant
- `tenant_id` is extracted from the JWT in the `tenant middleware` and attached to `req.tenant`
- Never pass `tenant_id` as a request body parameter — always read it from `req.tenant`
- Row-Level Security (RLS) is enabled on every table in Supabase as a second enforcement layer
- If you are writing a database query without a `tenant_id` filter, stop and add it

### API structure
- Routes live in `apps/api/src/routes/` — one file per resource
- Business logic lives in `apps/api/src/services/` — routes call services, never query the DB directly
- Middleware runs in order: `auth` → `tenant` → `rbac` → route handler
- All responses follow the shape: `{ success: boolean, data?: T, error?: string }`
- All errors are caught and returned as JSON — never let Express crash on unhandled errors

### Frontend
- No `fetch` calls directly in components — all API calls go through hooks in `hooks/`
- No hardcoded API URLs — use the `API_URL` environment variable via the `lib/api.ts` client
- Loading and error states are handled for every async operation — never leave UI in an indeterminate state
- The buyer portal is mobile-first — design for a 375px screen width, not desktop

### Database
- Never write raw SQL in application code — use Prisma client exclusively
- Every migration file is additive — never alter or drop existing columns in a migration; add new ones
- Seed data goes in `packages/db/seed/` — never hardcode reference data in application code

### Naming conventions
- Files: `kebab-case.ts`
- React components: `PascalCase.tsx`
- Database tables: `snake_case`
- TypeScript types/interfaces: `PascalCase`
- Environment variables: `SCREAMING_SNAKE_CASE`
- Internal refs for pairs: `[BRAND][MODEL][COLORWAY_CODE]-[SIZE_US×10]-[SEQ]` e.g. `JD4-THUNDER-100-001`

### Git
- Commit after every working unit — never commit broken code
- Branch naming: `feature/[phase]-[feature-name]` e.g. `feature/p1-pair-crud`
- Never commit `.env` files — use `.env.example` with placeholder values only

---

## The founding user — always build for him first

Your friend is a top-tier Lagos sneaker wholesaler. He currently runs his entire operation via WhatsApp, a physical notebook, and memory. His primary pain points in priority order:

1. No pair-level visibility — he does not know exactly what he has in stock by size and condition
2. No systematic pricing — he checks StockX manually and prices by feel
3. No authentication trail — buyers sometimes dispute condition; he has no documented proof
4. No credit tracking — some retailers owe him money with no automated follow-up
5. No sourcing intelligence — he does not know which supply sources are most profitable

Every feature you build should solve one of these five problems. If a feature does not map to this list, defer it.

---

## Current build phase

**Phase 1 — Inventory Vault**

Goals:
- Tenant registration and login working
- Wholesaler can add pairs (select brand/model/colorway, enter size, grade condition, upload photos)
- Internal ref auto-generated on pair creation
- Inventory list with filter by brand, condition, status
- Pair detail page with full photo gallery and condition log

Do not build Phase 2 features (buyer portal, payments, WhatsApp) until Phase 1 is complete and your friend has real inventory data in the system.
