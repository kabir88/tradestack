# TradeStack revamp plan: from sneaker tool to global inventory and sales platform

Status: **draft for approval**. Nothing below has been built yet. Phase 0 starts once this plan is approved.

## Goal

TradeStack becomes an inventory and sales platform that any business, in any country, can use: shops, wholesalers, resellers and distributors. Sneakers become one optional template, not an assumption built into the code.

## What the audit found

### 1. Every item must be a sneaker (the main blocker)

- `pair` rows must reference `colorway` → `model` → `brand`. These come from a shared, read-only sneaker catalogue (6 brands, 50 models, 46 colorways in `packages/db/seed`). A business cannot add a product that isn't in that catalogue.
- Sizes are hard-coded columns: `sizeUs`, `sizeUk`, `sizeEu` on `pair`, `wishlist_item` and `price_snapshot` (109 references across 31 files).
- One row = one physical unit. There is no quantity, so a business selling 240 tins of milk would need 240 rows.
- `order_item.pairId` and `sale.pairId` are unique. Each order line is exactly one unit.
- `price_snapshot` tracks StockX/GOAT prices and a `usdToNgn` rate. These are sneaker-resale and Nigeria specific.
- `PhotoAngle` enum values are sneaker parts (TONGUE_TAG, OUTSOLE, UV_INSOLE…). `SourceType` is sneaker sourcing (IMPORTER, AUCTION_LOT…).
- The word "pair" appears in 556 lines across 64 files, and "colorway" in 233 lines across 41 files (API routes, services, dashboard, portal, assistant tools).

### 2. Nigeria and Naira are hard-coded

- A `formatNGN` helper is copied into 16 separate files (10 in the dashboard, 1 in the API, 5 in the portal). The `₦` symbol appears in 8 files and `en-NG` formatting in 16.
- Phone numbers are normalised by replacing a leading `0` with `234` (`routes/buyers.ts`, `services/buyer-auth.service.ts`). The portal checkout shows a fixed `+234` prefix.
- Payments only go through Paystack, which always charges in `NGN` (`lib/paystack.ts`).
- The AI assistant is told to "quote prices in NGN" (`services/assistant/agent.ts`, `tools.ts`, `ingestion.service.ts`).
- WhatsApp message templates say "pair(s)" and format money as NGN.
- Placeholders say "Lagos".

### 3. Already generic, worth keeping

- Multi-tenancy (`tenant` + `tenantMiddleware`, RLS policies in `004_rls_policies.sql`).
- Staff, roles and permission presets.
- `tenant.productSchema`, with presets for sneakers, handbags, watches, streetwear and electronics. This is a good base for business templates.
- Buyers (customers) with credit limit, balance and tier.
- Order status flow, the buyer portal with cart and checkout, and the catalogue assistant (RAG over the business's own documents).

### 4. Smaller bugs found along the way

- Settings › Subscription "Pairs used — / 100" is hard-coded and never reads real data.
- `packages/ui/src/components/` is empty, but `packages/ui/src/index.ts` exports from it, so the package fails type-check.
- The assistant replies "not configured" because the AI key is not set in the environment.

### Live data that must survive the migration

Checked 9 Dec 2026 on Supabase project `kicksvault`: 5 tenants, 6 users, 2 pairs, 0 photos, 2 buyers, 1 order, 0 sales, 2 sources, 0 documents. This is small, so the migration is low-risk and can be verified row by row.

## Target data model

```
tenant ── settings: country, currency, timezone, locale, tax_mode, default_tax_rate, units
  │
  ├─ location            (default "Main location" per tenant)
  ├─ product             name, description, category, brand?, tracking_mode, unit, tax_rate?,
  │   │                  attributes JSON (driven by the tenant's product schema), images
  │   └─ product_variant SKU, barcode, variant attributes JSON (e.g. size, colour),
  │       │              cost_price, selling_price, reorder_level, is_active
  │       └─ serialized_item   (only for tracking_mode = SERIALIZED) serial / unique code,
  │                            condition grade, photos, status, cost, price
  ├─ stock_movement      variant, location, serialized_item?, qty (+/-), type, unit_cost,
  │                      reference (sale / purchase / adjustment), user, note, created_at
  │   └─ view: stock_on_hand(variant, location) = SUM(qty)
  ├─ customer            (renamed from buyer) name, phone E.164, email, social handle, city,
  │                      tier, credit limit, balance
  ├─ sale_order          (generalised order) channel, status, totals, tax, discount, currency
  │   ├─ sale_line       variant, serialized_item?, qty, unit_price, discount, tax, cost at sale
  │   └─ payment         amount, method, provider, provider_ref, paid_at (many per order)
  ├─ supplier            (renamed from source)
  └─ purchase_order / purchase_line   (phase 3)
```

Key rules:

- **Two tracking modes per product.** `QUANTITY` (the default) holds stock as a number per variant per location. `SERIALIZED` gives each unit its own row, for electronics, luxury goods, cars and resale. Today's sneaker pairs become serialized items.
- **All stock changes go through `stock_movement`.** Stock on hand, stock value, ageing and capital-at-risk are all calculated from it. Nothing edits a stock count directly.
- **Money is stored with the tenant's currency (ISO 4217)** and formatted with `Intl` using the tenant's locale. One shared `formatMoney` helper replaces every `formatNGN`.
- **Phones are stored in E.164**, with the tenant's country as the default dialling code.
- **The sneaker catalogue (brand/model/colorway) stops being required.** It stays available as an optional "quick add" catalogue for the sneaker template, along with StockX/GOAT pricing.

## Phases

Each phase is shipped as a PR, merged to `master`, then pulled and checked in Replit.

### Phase 0: global foundations (small, no data-model change)
1. Add tenant settings: `country`, `currency`, `timezone`, `locale`, `taxMode`, `defaultTaxRate`. Existing tenants get NG / NGN / Africa/Lagos / en-NG, so nothing changes for them.
2. Shared `formatMoney`, `formatDate` and `normalisePhone` helpers in `@tradestack/types`. Replace every `formatNGN`, `₦` and `en-NG`.
3. Phone input with a country selector in place of the fixed `+234`.
4. Assistant prompt, tools and WhatsApp templates use the tenant's currency and item names.
5. Rename user-facing words: Pairs → Products / Items, Buyers → Customers, Colorways → Variants, Sources → Suppliers. Use the product schema labels where they exist.
6. Fix the plan usage counter, and fix or remove the empty `packages/ui` exports.

### Phase 1: products, variants and the stock ledger
1. Migration that adds `location`, `product`, `product_variant`, `serialized_item` and `stock_movement`, the `stock_on_hand` view, and RLS policies on every new table.
2. Data migration: each existing `pair` becomes a SERIALIZED product + variant + serialized item + an `OPENING` stock movement. Cost, price, condition, source, photos and certificates are kept. Each row is checked against the original count.
3. API: `/v1/products`, `/v1/variants`, `/v1/stock` (adjust, transfer, history), `/v1/locations`. The `/v1/inventory/pairs` routes stay as a thin compatibility layer until the portal is moved over, then they are removed.
4. Dashboard: a Products list (search, category / status / low-stock filters, stock on hand, stock value), an Add Product flow (tracking mode → details → variants generator → pricing → opening stock → photos), and a product page with variants, stock per location, movement history and Adjust stock.
5. Portal: browse products and variants, with quantity in the cart.

### Phase 2: selling
1. `sale_order` / `sale_line` / `payment` replace the one-unit-per-line `order` / `order_item` / `sale`. Existing orders are migrated.
2. A point-of-sale screen for quick sales: search or scan, cart, discount, tax, take payment, receipt by print, PDF or WhatsApp.
3. Invoices and receipts with the business logo and a number sequence.
4. Multiple payments per order (part-payments update customer balance), and returns and refunds that put stock back.
5. Payment providers chosen by country: Stripe as the global default, with Paystack and Flutterwave for Africa. Each charges in the tenant's currency.

### Phase 3: buying
Suppliers, purchase orders, receiving stock at cost, reorder levels and low-stock alerts.

### Phase 4: reports
Sales, profit, top products, stock valuation, stock ageing (generalised "capital at risk") and customer balances, all read from the ledger and sales tables and shown in the tenant's currency.

### Phase 5: onboarding and templates
A business-type picker at sign-up (General retail, Fashion, Electronics, Grocery / FMCG, Beauty, Sneakers / resale, Watches, Handbags). It presets the product schema, the default tracking mode, units and photo angles. This builds on `SCHEMA_PRESETS`. Language strings are moved into one file so translation is possible later.

## Decisions that need your sign-off

1. **Default tracking mode = QUANTITY.** Serialized stays available per product. *Recommended.*
2. **The sneaker catalogue becomes optional** (sneaker template only), not deleted. *Recommended.*
3. **Rename `buyer` → `customer` and `source` → `supplier`** in the database as well as on screen, since the data is small enough to do now. *Recommended.*
4. **Payments: Stripe as default plus Paystack/Flutterwave by region.** This needs Stripe keys when Phase 2 starts.
5. **Order of work: Phase 0 → 1 → 2**, then 3–5.

## Risks and how they're handled

- **Live data:** every migration is a new SQL file in `packages/db/migrations`, tested on a copy first (a Supabase branch if the plan allows it, otherwise a local database) before it touches the main project. The old tables are kept (renamed `legacy_*`) until the new ones are verified.
- **Buyer portal breakage:** the compatibility routes in Phase 1 keep the current portal working until it is moved over.
- **Scope creep:** each phase ships on its own, so the app stays usable between phases.
