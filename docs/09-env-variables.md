# 09 — Environment Variables

## Overview

Never commit real `.env` files. Every app has an `.env.example` with placeholder values. Copy to `.env.local` (Next.js apps) or `.env` (API) and fill in real values.

---

## apps/api/.env

```env
# Server
NODE_ENV=development
PORT=3001
CORS_ORIGIN=http://localhost:3000,http://localhost:3002

# Database — from Supabase project settings → Database → Connection string
DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres?pgbouncer=true"
DIRECT_DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres"
# Use DATABASE_URL for all runtime queries (pooled via PgBouncer)
# Use DIRECT_DATABASE_URL for Prisma migrations only

# Supabase
SUPABASE_URL=https://[PROJECT_REF].supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...  # From Supabase → Settings → API → service_role key
# Data access always uses service_role. The anon key is used only for user sign-in calls.
SUPABASE_ANON_KEY=eyJ...  # From Supabase → Settings → API Keys → legacy anon key

# JWT — must match Supabase JWT secret
JWT_SECRET=your-supabase-jwt-secret  # From Supabase → Settings → API → JWT Secret

# Paystack
PAYSTACK_SECRET_KEY=sk_live_...     # From Paystack dashboard → Settings → API Keys
PAYSTACK_WEBHOOK_SECRET=whsk_...    # From Paystack dashboard → Settings → Webhooks

# Twilio (WhatsApp)
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886  # Twilio sandbox or verified number

# Upstash Redis (BullMQ)
UPSTASH_REDIS_URL=rediss://...
UPSTASH_REDIS_TOKEN=...

# App URLs
DASHBOARD_URL=http://localhost:3000
PORTAL_BASE_URL=http://localhost:3002

# Pricing scraper
# Leave blank in development — pricing jobs will skip gracefully
STOCKX_SESSION_COOKIE=
GOAT_API_KEY=

# Exchange rate API (for USD → NGN conversion)
# Free tier at exchangerate-api.com covers daily snapshots
EXCHANGE_RATE_API_KEY=
```

---

## apps/dashboard/.env.local

```env
# API
NEXT_PUBLIC_API_URL=http://localhost:3001/v1

# Supabase (public keys only — safe for client)
NEXT_PUBLIC_SUPABASE_URL=https://[PROJECT_REF].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...  # From Supabase → Settings → API → anon key

# App config
NEXT_PUBLIC_APP_NAME=KicksVault
NEXT_PUBLIC_PORTAL_BASE_URL=http://localhost:3002
```

---

## apps/portal/.env.local

```env
# API
NEXT_PUBLIC_API_URL=http://localhost:3001/v1

# Supabase (public keys only)
NEXT_PUBLIC_SUPABASE_URL=https://[PROJECT_REF].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...

# App config
NEXT_PUBLIC_APP_NAME=KicksVault
```

---

## Production environment setup

### Vercel (dashboard + portal)
Set all `NEXT_PUBLIC_*` variables in Vercel dashboard → Project → Settings → Environment Variables.

Production values:
```
NEXT_PUBLIC_API_URL=https://api.kicksvault.com/v1
NEXT_PUBLIC_SUPABASE_URL=https://[PROJECT_REF].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=[real anon key]
```

### Railway (API)
Set all server-side env vars in Railway → Service → Variables.

Production values differ from development:
```
NODE_ENV=production
PORT=3001
CORS_ORIGIN=https://app.kicksvault.com,https://*.kicksvault.com
DATABASE_URL=[production pooled URL]
DIRECT_DATABASE_URL=[production direct URL]
PAYSTACK_SECRET_KEY=sk_live_[real key]  # NOT sk_test_
```

---

## Variable naming rules

- `NEXT_PUBLIC_` prefix = safe to expose to browser. Use for API URLs and Supabase public keys only.
- No `NEXT_PUBLIC_` prefix = server-only. Never expose secret keys, DB passwords, or service role keys to the client.
- In the API, never log environment variables. Use `[REDACTED]` if you need to log config on startup.

---

## Local development setup checklist

```bash
# 1. Copy env examples
cp apps/api/.env.example apps/api/.env
cp apps/dashboard/.env.example apps/dashboard/.env.local
cp apps/portal/.env.example apps/portal/.env.local

# 2. Create Supabase project at supabase.com
#    Copy project URL, anon key, service role key, JWT secret into .env files

# 3. Run database migrations
pnpm db:migrate

# 4. Seed reference data
pnpm db:seed

# 5. Start all apps
pnpm dev
# dashboard runs on :3000
# portal runs on :3002
# api runs on :3001
```

---

## Secret rotation policy

- Rotate `PAYSTACK_SECRET_KEY` immediately if it appears in any log or public location
- Rotate `SUPABASE_SERVICE_ROLE_KEY` immediately if exposed — it has admin database access
- `JWT_SECRET` rotation requires all active sessions to be invalidated — coordinate carefully
- Never store secrets in code comments, git history, or Slack messages
