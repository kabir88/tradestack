# 01 — Product Overview

## What TradeStack is

TradeStack is a vertical SaaS platform built exclusively for Nigerian premium sneaker wholesalers. It is not a generic inventory tool adapted for sneakers — it is built from the ground up around how the Nigerian premium sneaker wholesale market actually works.

The platform manages the full lifecycle of a premium sneaker pair:

```
Sourced → Received → Graded → Photographed → Listed → Ordered → Paid → Delivered → Sold
```

Every pair is tracked individually as its own asset. A Jordan 4 Thunder in size 10 DS and a Jordan 4 Thunder in size 10 VNDS are two different inventory records with different values, different condition histories, and different profit calculations.

---

## The market context

- Nigeria's apparel market is growing at 7.25% CAGR toward $13.23B by 2029
- The global sneaker resale market hit $6B in 2025, heading to $30B by 2030
- Nike and Jordan Brand collectively hold over 70% of resale market value
- Premium sneakers in Nigeria are sold primarily through WhatsApp, Instagram, and boutique stores
- The wholesale layer — importers and bulk resellers supplying those boutiques — is entirely undigitised
- No existing platform handles: naira-denominated pricing, WhatsApp-native ordering, Nigerian authentication standards, and pair-level inventory in one product

---

## The four user types

### 1. Platform Admin (you)
- Has god-mode access across all tenants
- Manages billing, onboarding, platform health
- Can impersonate any tenant for support purposes
- Sees aggregated platform metrics (total GMV, active tenants, MRR)
- Lives at: `admin.tradestack.app`

### 2. Wholesaler — Tenant Owner
- Every wholesaler is a tenant with a completely isolated workspace
- Owns their inventory, buyer relationships, sourcing data, and analytics
- Can invite staff members and set their permissions
- Subscribes to a plan (Free / Growth / Pro / Enterprise)
- Lives at: `app.tradestack.app` — authenticated

### 3. Staff — Warehouse Team
- Invited by the wholesaler to their tenant workspace
- Restricted permissions: can receive stock, photograph pairs, update condition grades
- Cannot view financials, buyer credit profiles, or sourcing costs
- Cannot delete records
- Lives at: `app.tradestack.app` — authenticated, restricted role

### 4. Buyer — Retailer or Reseller
- Boutique owners, Instagram resellers, market traders
- Does NOT need to create an account to browse
- Receives a unique link per wholesaler: `[tenant].tradestack.app`
- Submits OTP (via WhatsApp) to place an order — no password
- Can see: catalogue, live stock, authentication certificates, their order history
- Cannot see: other buyers, sourcing costs, wholesaler's financials

---

## The two surfaces

### Admin Dashboard — `app.tradestack.app`
Used by: Wholesaler, Staff, Platform Admin

Pages:
- Inventory Vault (pair list, add pair, pair detail)
- Sourcing Pipeline (sources, incoming shipments, POs)
- Buyer CRM (buyer profiles, orders, credit balances)
- Market Pricing (live rates, margin per pair)
- Analytics (profit/loss, velocity, capital intelligence)
- Settings (tenant profile, staff, subscription, WhatsApp config)

### Buyer Portal — `[tenant-slug].tradestack.app`
Used by: Buyers

Pages:
- Catalogue (browse available pairs with photos)
- Pair detail (photos, condition, authentication certificate)
- Cart and checkout (size selection, order submission)
- OTP verification (WhatsApp OTP to confirm order)
- Order confirmation and tracking
- My orders (past purchases)

---

## Subscription tiers

| Plan | Monthly (₦) | Key limits | Target |
|---|---|---|---|
| Free | ₦0 | 50 pairs, 10 buyers, no WhatsApp broadcasts | Getting started / validation |
| Growth | ₦15,000 | Unlimited pairs + buyers, WhatsApp broadcasts, credit tracking | Mid-tier wholesalers |
| Pro | ₦35,000 | + Market pricing engine, auth certificates, sourcing intelligence, analytics | High-volume operators |
| Enterprise | ₦80,000+ | + Custom domain, API access, dedicated onboarding, multi-location | Large distributors |

Additional revenue: 0.5% transaction fee on Paystack payments processed through the platform.

---

## Core domain concepts

### Tenant
The isolated workspace belonging to one wholesaler. Every piece of data in the system belongs to exactly one tenant. Tenants cannot see each other's data.

### Pair
A single physical sneaker unit tracked from acquisition to sale. The atomic unit of the inventory. Has its own cost price, condition grade, photos, internal reference code, and lifecycle status.

### Colorway
A specific colorway of a sneaker model — e.g. "Jordan 4 Thunder Re-Engineered". The level at which market pricing lives. A colorway has an official Nike/Adidas SKU.

### Condition Grade
The standard condition rating for a pair. Uses the industry-standard scale:
- `DS` — Deadstock (unworn, complete original packaging)
- `VNDS` — Very Near Deadstock (tried on only)
- `9/10` — Worn once or twice, minimal sole wear
- `8/10` — Lightly used, visible minor wear
- `7/10` — Moderate wear

### Internal Ref
A human-readable code assigned to each physical pair. Printed on the box label. Format: `JD4-THUNDER-100-001`. Used to locate physical pairs in the warehouse.

### Authentication Certificate
A shareable document (PDF or web link) generated for each pair showing: pair identity, condition grade, official SKU, photo documentation at all required angles, and the wholesaler's authentication checklist. Sent to buyers before payment.

### Source
A supply channel the wholesaler uses to acquire pairs — importer, overseas contact, local reseller, etc. Each source accumulates a reliability score based on authenticity pass rate and condition accuracy.

### Market Price Snapshot
A daily record of the StockX/GOAT resale price for a specific colorway and size. Used to calculate unrealised profit per pair and optimal sell timing.
