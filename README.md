# TradeStack (KicksVault)

Multi-tenant B2B SaaS for premium sneaker wholesalers. It tracks every pair as its own asset from sourcing to delivery, manages buyers and orders, and takes payments in naira.

**Live demo:** https://tradestack-dashboard.vercel.app/login

## Features

- Pair-level inventory with condition grading, photos and profit tracking
- Buyer management and a buyer-facing ordering portal
- Order lifecycle: ordered, paid, delivered, sold
- Paystack payments and WhatsApp messaging
- Background jobs with BullMQ
- Sales and inventory analytics dashboard

## Tech stack

- **Monorepo:** Turborepo, pnpm workspaces
- **Frontend:** Next.js 14 (App Router), React, TypeScript, Recharts
- **API:** Node.js, Express, JWT auth, BullMQ
- **Database:** PostgreSQL on Supabase, Prisma schema
- **Integrations:** Paystack, Twilio, Resend

## Structure

```
apps/
  api/        Express REST API
  dashboard/  Wholesaler dashboard (Next.js)
  portal/     Buyer portal (Next.js)
packages/
  db/         Prisma schema, migrations, seed data
  types/      Shared TypeScript types
  ui/         Shared UI components
docs/         Product, architecture and API specs
```

## Getting started

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/dashboard/.env.example apps/dashboard/.env.local
cp apps/portal/.env.example apps/portal/.env.local
pnpm db:migrate
pnpm db:seed
pnpm dev
```

See `docs/` for the architecture, database schema and API specification.
