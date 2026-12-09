# 05 — Frontend Specification

## Two applications, one design system

### Admin Dashboard — `app.tradestack.app`
Built with Next.js 14 App Router. Authenticated. Used by wholesaler, staff, platform admin.

### Buyer Portal — `[tenant].tradestack.app`
Built with Next.js 14 App Router. No login required to browse. Mobile-first (375px baseline width). Used by buyers.

### Shared package — `packages/ui`
Both apps import from here. Contains: base components (Button, Input, Card, Badge, Table), sneaker-specific components (PairCard, ConditionBadge, PriceDisplay), and Tailwind config with shared design tokens.

---

## Admin Dashboard — Route Structure

```
app.tradestack.app/
├── (auth)/
│   ├── login/                    — Login page
│   ├── register/                 — New tenant registration
│   └── invite/[token]/           — Staff invitation acceptance
│
├── (dashboard)/                  — Protected layout with sidebar
│   ├── inventory/
│   │   ├── page.tsx              — Pair list with filters
│   │   ├── add/page.tsx          — Add new pair wizard
│   │   └── [id]/
│   │       ├── page.tsx          — Pair detail
│   │       └── edit/page.tsx     — Edit pair
│   │
│   ├── sourcing/
│   │   ├── page.tsx              — Source list
│   │   ├── add/page.tsx          — Add source
│   │   └── [id]/page.tsx         — Source detail + performance
│   │
│   ├── buyers/
│   │   ├── page.tsx              — Buyer CRM list
│   │   ├── add/page.tsx          — Add buyer
│   │   └── [id]/
│   │       ├── page.tsx          — Buyer profile + order history
│   │       └── orders/page.tsx   — Buyer orders
│   │
│   ├── orders/
│   │   ├── page.tsx              — All orders (filterable by status)
│   │   └── [id]/page.tsx         — Order detail
│   │
│   ├── pricing/
│   │   └── page.tsx              — Market pricing view
│   │
│   ├── analytics/
│   │   └── page.tsx              — P&L dashboard
│   │
│   └── settings/
│       ├── page.tsx              — General settings
│       ├── staff/page.tsx        — Staff management
│       ├── subscription/page.tsx — Plan + billing
│       └── whatsapp/page.tsx     — WhatsApp API config
```

---

## Admin Dashboard — Key Page Specs

### /inventory (Pair List)

**Layout:** Full-width table with sticky header. Sidebar filters on the left (desktop) or bottom sheet (mobile).

**Filters:**
- Brand (multi-select pills: Nike / Jordan / Adidas / All)
- Status (Available / Reserved / Consigned / All)
- Condition (DS / VNDS / 9/10 / 8/10 / 7/10 / All)
- Size (slider range)
- Days held (0–14 / 15–30 / 30+ / All)

**Table columns:**
- Internal ref
- Pair (colorway name + model thumbnail)
- Size
- Condition badge (colour-coded)
- Cost / Asking / Market price (3 columns)
- Unrealised profit (green if positive)
- Days held (amber if >30, red if >60)
- Status badge
- Actions (View, Quick edit asking price)

**Default sort:** Days held descending (longest-held pairs first — forces attention on slow stock)

**Bulk actions:** Select multiple pairs → Update status / Update asking price

---

### /inventory/add (Add Pair Wizard)

3-step wizard. No single long form.

**Step 1 — Identity**
- Brand selector (large brand logo buttons)
- Model search/select (dropdown seeded from DB)
- Colorway search/select (shows official SKU once selected)
- Size input (US, auto-converts to UK/EU shown as hint)

**Step 2 — Condition**
- Condition grade selector (DS / VNDS / 9/10 / 8/10 / 7/10) — large clickable cards with descriptions
- Box included toggle
- Extra laces toggle
- Condition notes (optional textarea)
- Source selector (dropdown of tenant's saved sources)
- Cost price input (₦)
- Asking price input (₦) — pre-filled with `market_price × (conditionScore / 100)` if market data available, editable
- Acquisition date (defaults to today)

**Step 3 — Photos**
- Drag-and-drop photo upload area
- Shows angle labels (Box label, Tongue tag, Outsole, etc.)
- Each uploaded photo is assigned an angle — user taps the angle name
- Auth photos toggle (mark which photos go on the auth certificate)
- Minimum 3 photos required to save
- Progress bar shows upload progress per photo

**On submit:** Creates pair, auto-generates internal ref, shows success screen with the new internal ref prominently displayed (user prints this and attaches to physical box).

---

### /inventory/[id] (Pair Detail)

**Header:** Internal ref + brand/model/colorway name + condition badge + status badge

**Left column (60%):**
- Photo gallery — large main photo, thumbnails below, auth photos marked with a shield icon
- Condition history timeline (all ConditionLog entries)

**Right column (40%):**
- Financial summary card:
  - Cost price
  - Asking price (editable inline)
  - Market price (latest snapshot, sourced from StockX/GOAT)
  - Unrealised profit / margin %
  - Days held
- Pair details card: size, official SKU, source, box/laces status
- Actions: Generate certificate / Mark as sold / Change status / Add photos
- Certificate section (if generated): shareable link + preview

---

### /buyers/[id] (Buyer Profile)

**Header:** Buyer name + tier badge + city

**Stats row:** Total purchases / Current balance owed / Number of orders / Average order value

**Tabs:**
1. Overview — contact info, credit limit, wishlist
2. Orders — order history table
3. Balance — credit/debit log with dates

**Quick actions:** Send WhatsApp / Adjust credit limit / Add to VIP tier

---

## Buyer Portal — Route Structure

```
[tenant].tradestack.app/
├── page.tsx                — Catalogue (browse all available pairs)
├── pair/[id]/page.tsx      — Pair detail + order button
├── cart/page.tsx           — Cart review
├── checkout/page.tsx       — OTP verification + order submission
├── orders/page.tsx         — Buyer's order history (requires OTP auth)
├── orders/[id]/page.tsx    — Order detail + payment link
└── cert/[shareToken]/page.tsx — Public certificate view
```

---

## Buyer Portal — Key Page Specs

### / (Catalogue)

**Layout:** Mobile-first grid (2 columns on mobile, 3 on tablet, 4 on desktop).

**Each pair card shows:**
- Primary photo (square crop)
- Brand + model name
- Colorway name
- Size (US)
- Condition badge
- Asking price (₦ formatted)
- "Available" indicator (subtle green dot)

**Filters:** Sticky top bar — Brand / Size / Max price / Condition

**No pagination:** Infinite scroll (pairs load as buyer scrolls)

---

### /pair/[id] (Pair Detail — Buyer View)

**NEVER shows:** cost price, source info, internal ref, days held, unrealised profit

**Shows:**
- Full photo gallery (same as admin view)
- Brand / model / colorway / official SKU
- Size
- Condition grade + detailed description of what the grade means
- Box and laces status
- Asking price
- Authentication certificate link (if generated): "View Authentication" button
- "Add to Cart" button (if available) or "Sold" indicator

---

### /cert/[shareToken] (Public Certificate)

Completely public — no auth required. Designed to be screenshot-proof (buyer can share it, but it contains the pair's unique data making fakes obvious).

**Shows:**
- TradeStack certification header
- Wholesaler's business name and tenant slug
- Pair identity: brand, model, colorway, official SKU, size
- Condition grade (large, prominent)
- Authentication photos (auth-marked photos only, 6–8 images)
- Authentication checklist (each item checked/unchecked with icons)
- Issue date
- Unique certificate ID

---

## Shared components — `packages/ui`

### ConditionBadge
```tsx
<ConditionBadge grade="DS" />     // dark green
<ConditionBadge grade="VNDS" />   // green
<ConditionBadge grade="9/10" />   // teal
<ConditionBadge grade="8/10" />   // amber
<ConditionBadge grade="7/10" />   // orange
```

### PriceDisplay
```tsx
<PriceDisplay amount={185000} currency="NGN" />
// Renders: ₦185,000
// Always uses Intl.NumberFormat for comma formatting
```

### PairCard
Used on both inventory list (admin) and catalogue (buyer). Props:
- `pair: PairSummary`
- `variant: "admin" | "buyer"` — admin shows cost/margin, buyer shows only asking price
- `onClick`

### StatusBadge
```tsx
<StatusBadge status="AVAILABLE" />  // green
<StatusBadge status="RESERVED" />   // amber
<StatusBadge status="SOLD" />       // gray
```

---

## Data fetching conventions

All API calls go through `lib/api.ts` which wraps fetch with:
- Base URL from env
- Auth header injection
- Standard error handling
- Request/response TypeScript typing

All data fetching in components uses custom hooks from `hooks/`:
```typescript
// Example hook
export function usePairs(filters: PairFilters) {
  const [data, setData] = useState<PairSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // ...
  return { pairs: data, loading, error, refetch };
}
```

Never call `fetch` directly in a component. Always use a hook.

---

## Loading and error states

Every async component must implement all three states:

```tsx
if (loading) return <SkeletonTable rows={10} />;
if (error) return <ErrorState message={error} onRetry={refetch} />;
return <ActualContent data={data} />;
```

The `SkeletonTable`, `SkeletonCard`, `ErrorState`, and `EmptyState` components are in `packages/ui`.

---

## Mobile considerations for the buyer portal

- Touch targets minimum 44×44px — all buttons, links, and interactive elements
- Bottom navigation bar on mobile (not sidebar)
- Photos load lazily — `loading="lazy"` on all `<img>` tags
- OTP input is a single large input that auto-focuses and auto-submits at 6 digits
- Cart is a bottom sheet drawer, not a page — buyer never loses their place in the catalogue
- All prices shown in ₦ with full number formatting (₦185,000 not ₦185000)
