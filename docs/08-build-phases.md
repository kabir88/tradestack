# 08 — Build Phases

## Guiding principle

Build the minimum that your friend can use immediately. Let real usage drive what gets built next. Do not build Phase 3 features before Phase 1 data proves they are needed.

---

## Phase 1 — Inventory Vault (Weeks 1–3)

**Goal:** Your friend can log every pair he owns into the system. Nothing else.

**Success criteria:**
- Tenant registration works
- Wholesaler can add a pair (select brand/model/colorway, enter size, grade condition, upload photos)
- Internal ref is auto-generated and shown on screen
- Inventory list loads with correct pairs and is filterable
- Pair detail shows all photos and condition history
- Your friend has his first 20 real pairs in the system by end of Week 3

### Week 1 — Foundation

```
Day 1-2: Monorepo setup
  - Init Turborepo + pnpm workspaces
  - Create all app and package directories
  - Set up TypeScript config across all packages
  - Create .env.example files

Day 3-4: Database
  - Set up Supabase project
  - Write Prisma schema (packages/db/schema.prisma)
  - Run first migration: tenants, users, brands, models, colorways
  - Enable RLS on all tables
  - Write and run seed data: brands + models

Day 5: API foundation
  - Express server scaffold (apps/api/src/index.ts)
  - Auth middleware (verify JWT from Supabase)
  - Tenant middleware (attach tenant context + set session var)
  - Error middleware (global catch-all)
  - Health check route GET /health
```

### Week 2 — Auth + Core Inventory API

```
Day 1-2: Auth routes (apps/api/src/routes/auth.ts)
  - POST /auth/register-tenant
  - POST /auth/login
  - POST /auth/invite-staff
  - Custom JWT claims hook in Supabase

Day 3-4: Pair CRUD (apps/api/src/routes/pairs.ts)
  - GET /inventory/pairs (with filters + pagination)
  - POST /inventory/pairs (create pair, auto-generate internalRef)
  - GET /inventory/pairs/:id
  - PATCH /inventory/pairs/:id
  - pair.service.ts with all business logic

Day 5: Photo upload (apps/api/src/routes/photos.ts)
  - POST /inventory/pairs/:id/photos (multipart upload → Supabase Storage)
  - DELETE /inventory/pairs/:id/photos/:photoId
  - photo.service.ts
```

### Week 3 — Dashboard UI

```
Day 1-2: Dashboard scaffold
  - Next.js 14 app setup (apps/dashboard)
  - Root layout with font + providers
  - Auth pages: login, register
  - Protected route wrapper (redirect to login if no token)
  - Sidebar + topbar layout component

Day 3-4: Inventory pages
  - /inventory — PairTable with filters
  - /inventory/add — AddPairWizard (3 steps)
  - /inventory/[id] — PairDetail with photo gallery

Day 5: Polish + real data
  - Seed colorways (packages/db/seed/colorways.ts)
  - Your friend logs in and adds his first pairs
  - Fix whatever breaks with real usage
```

**Phase 1 is complete when:** Your friend can open his laptop, see all his pairs, and the internal refs match the labels he has stuck on his boxes.

---

## Phase 2 — Buyer Portal + Payments (Weeks 4–6)

**Goal:** Buyers can browse, order, and pay. First real transaction flows through the system.

**Success criteria:**
- Buyer portal live at `yourfriend.kicksvault.com`
- A buyer receives a WhatsApp link, browses the catalogue, and places an order
- Paystack payment completes and pair status updates to SOLD automatically
- Wholesaler sees confirmed order in dashboard

### Week 4 — Buyer Portal frontend

```
- Next.js setup for apps/portal
- Subdomain detection middleware
- Catalogue page (grid of available pairs)
- Pair detail page (buyer view — no cost price)
- Cart drawer (localStorage state)
- OTP input component
```

### Week 5 — Orders API + Buyer auth

```
- POST /auth/buyer-otp-request
- POST /auth/buyer-otp-verify
- GET /catalogue/:tenantSlug (public)
- POST /orders (create order, set pairs to RESERVED)
- PATCH /orders/:id/confirm
- Buyer CRM routes (GET/POST /buyers)
```

### Week 6 — Paystack integration + WhatsApp

```
- Paystack service (payment link generation)
- POST /orders/:id/payment-link
- POST /webhooks/paystack (charge.success handler)
  - Mark order PAID
  - Mark pairs SOLD
  - Create Sale records
  - Send WhatsApp confirmation to buyer
- WhatsApp service (Twilio)
- Order notifications (confirmation, dispatch)
```

**Phase 2 is complete when:** First paid order goes through end-to-end — buyer orders via portal, pays via Paystack, wholesaler sees the sale in dashboard.

---

## Phase 3 — Intelligence Layer (Weeks 7–10)

**Goal:** Add the features that justify a paid subscription. Market pricing, authentication certificates, sourcing intelligence.

### Week 7 — Market pricing engine

```
- PriceSnapshot model already in schema
- Background job: daily StockX/GOAT price fetch
  (start with scraper, migrate to API if available)
- Currency conversion: USD → NGN at live rate
- GET /pricing/market-price
- Pricing panel on pair detail page (show market vs asking)
- Inventory list: unrealised profit column
```

### Week 8 — Authentication certificates

```
- AuthCertificate model already in schema
- certificate.service.ts: generate PDF from pair data + photos
- POST /certificates/generate/:pairId (triggers background job)
- GET /certificates/:shareToken (public endpoint)
- Certificate view page on buyer portal
- "Generate Certificate" button on pair detail in dashboard
- "View Authentication" button on buyer pair detail
```

### Week 9 — Sourcing intelligence

```
- Source CRUD routes
- Source performance endpoint (reliability score, avg ROI)
- Sourcing page in dashboard
- Auto-update reliability score after each pair sale
  (if pair sold quickly at good margin → boost source score)
- Add source selector to pair add wizard
```

### Week 10 — Credit + collections

```
- Buyer credit limit enforcement in order creation
- WhatsApp payment reminders (BullMQ scheduled job)
  - 3 days before due
  - On due date
  - 7 days overdue
  - 14 days overdue
- Buyer balance history page in dashboard
- Receivables summary in analytics
```

---

## Phase 4 — Multi-tenant SaaS (Weeks 11–14)

**Goal:** Second wholesaler onboarded and paying. SaaS business begins.

### Week 11 — Subscription billing

```
- Paystack subscription integration
- Plan limits enforcement in RBAC middleware
  - Free: max 50 pairs, max 10 buyers, no broadcasts
  - Growth: unlimited pairs/buyers, broadcasts, credit
  - Pro: + pricing engine, certificates, sourcing
- Subscription management page in dashboard settings
- Upgrade prompts when plan limits hit
```

### Week 12 — Self-serve onboarding

```
- Registration flow redesign for new wholesalers
- Onboarding wizard (after registration):
  Step 1: Add your first source
  Step 2: Add your first pair
  Step 3: Add your first buyer
  Step 4: Send them your portal link
- Welcome WhatsApp to new wholesaler after registration
- Admin dashboard for platform (admin.kicksvault.com)
```

### Week 13 — Second wholesaler

```
- Onboard second paying wholesaler
- Fix every problem that comes up with real multi-tenant usage
- Verify RLS is working correctly (security audit)
- Monitor performance — add DB indexes where needed
```

### Week 14 — Stabilisation

```
- Error tracking (Sentry)
- Uptime monitoring
- Performance profiling of slow queries
- Documentation for wholesaler onboarding
- Support workflow (how do wholesalers get help)
```

---

## Phase 5 — Scale + Polish (Weeks 15+)

**Goal:** Grow to 20 paying tenants. Add features that drive upsell to Pro/Enterprise.

```
- Analytics dashboard (profit charts, inventory aging heatmap)
- Staff roles and permissions UI
- Wishlist alerts (notify buyers when their wishlist pair arrives)
- WhatsApp broadcast (new arrivals to all buyers)
- Weekly P&L summary to wholesaler via WhatsApp
- Custom domain support for Enterprise tier
- API access for Enterprise tier (third-party integrations)
- Mobile app (React Native) — evaluate based on user demand
```

---

## What NOT to build in Phase 1

These are real features that will be needed eventually. Do not build them before Phase 1 is complete:

- Anything involving payments (Phase 2)
- WhatsApp integration (Phase 2)
- Market pricing (Phase 3)
- Authentication certificates (Phase 3)
- Analytics charts (Phase 5)
- Mobile app (Phase 5)
- Multi-currency support
- Custom domain support
- API access for third parties
- Staff permission granularity beyond read/write
- Email notifications (WhatsApp is the channel, not email)

If you find yourself building any of these before Phase 1 is done, stop and refocus.
