# 06 — Project Structure

## Initialising the monorepo

Run these commands exactly in this order:

```bash
# 1. Create root directory
mkdir tradestack && cd tradestack

# 2. Initialise with Turborepo
npx create-turbo@latest . --package-manager pnpm

# 3. Delete the default apps Turbo creates
rm -rf apps/web apps/docs

# 4. Create our app directories
mkdir -p apps/dashboard apps/portal apps/api

# 5. Create our package directories
mkdir -p packages/ui packages/db packages/types

# 6. Initialise git
git init
echo "node_modules\n.env\n.env.local\n.next\ndist\n.turbo" > .gitignore
```

---

## Complete folder layout

```
tradestack/
│
├── apps/
│   │
│   ├── dashboard/                         Next.js 14 — admin dashboard
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── layout.tsx             root layout with font + providers
│   │   │   │   ├── (auth)/
│   │   │   │   │   ├── login/page.tsx
│   │   │   │   │   ├── register/page.tsx
│   │   │   │   │   └── invite/[token]/page.tsx
│   │   │   │   └── (dashboard)/
│   │   │   │       ├── layout.tsx         sidebar + topbar layout
│   │   │   │       ├── inventory/
│   │   │   │       │   ├── page.tsx
│   │   │   │       │   ├── add/page.tsx
│   │   │   │       │   └── [id]/
│   │   │   │       │       ├── page.tsx
│   │   │   │       │       └── edit/page.tsx
│   │   │   │       ├── sourcing/
│   │   │   │       │   ├── page.tsx
│   │   │   │       │   ├── add/page.tsx
│   │   │   │       │   └── [id]/page.tsx
│   │   │   │       ├── buyers/
│   │   │   │       │   ├── page.tsx
│   │   │   │       │   ├── add/page.tsx
│   │   │   │       │   └── [id]/page.tsx
│   │   │   │       ├── orders/
│   │   │   │       │   ├── page.tsx
│   │   │   │       │   └── [id]/page.tsx
│   │   │   │       ├── pricing/page.tsx
│   │   │   │       ├── analytics/page.tsx
│   │   │   │       └── settings/
│   │   │   │           ├── page.tsx
│   │   │   │           ├── staff/page.tsx
│   │   │   │           ├── subscription/page.tsx
│   │   │   │           └── whatsapp/page.tsx
│   │   │   ├── components/                dashboard-specific components
│   │   │   │   ├── inventory/
│   │   │   │   │   ├── PairTable.tsx
│   │   │   │   │   ├── PairFilters.tsx
│   │   │   │   │   ├── AddPairWizard.tsx
│   │   │   │   │   ├── PhotoUploader.tsx
│   │   │   │   │   └── ConditionSelector.tsx
│   │   │   │   ├── buyers/
│   │   │   │   │   ├── BuyerTable.tsx
│   │   │   │   │   └── CreditBalance.tsx
│   │   │   │   ├── analytics/
│   │   │   │   │   ├── ProfitChart.tsx
│   │   │   │   │   └── InventoryAgingChart.tsx
│   │   │   │   └── layout/
│   │   │   │       ├── Sidebar.tsx
│   │   │   │       └── Topbar.tsx
│   │   │   ├── hooks/
│   │   │   │   ├── usePairs.ts
│   │   │   │   ├── useBuyers.ts
│   │   │   │   ├── useOrders.ts
│   │   │   │   ├── usePricing.ts
│   │   │   │   └── useAnalytics.ts
│   │   │   └── lib/
│   │   │       ├── api.ts                 axios/fetch client with auth header
│   │   │       ├── auth.ts                token storage + refresh logic
│   │   │       └── format.ts              price, date, ref formatting utils
│   │   ├── .env.local                     (gitignored)
│   │   ├── .env.example
│   │   ├── next.config.js
│   │   ├── tailwind.config.js             extends packages/ui tailwind config
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   ├── portal/                            Next.js 14 — buyer portal
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── layout.tsx
│   │   │   │   ├── page.tsx               catalogue
│   │   │   │   ├── pair/[id]/page.tsx
│   │   │   │   ├── cart/page.tsx
│   │   │   │   ├── checkout/page.tsx
│   │   │   │   ├── orders/
│   │   │   │   │   ├── page.tsx
│   │   │   │   │   └── [id]/page.tsx
│   │   │   │   └── cert/[shareToken]/page.tsx
│   │   │   ├── components/
│   │   │   │   ├── CatalogueGrid.tsx
│   │   │   │   ├── PairDetailBuyer.tsx
│   │   │   │   ├── CartDrawer.tsx
│   │   │   │   ├── OtpInput.tsx
│   │   │   │   └── CertificateView.tsx
│   │   │   ├── hooks/
│   │   │   │   ├── useCatalogue.ts
│   │   │   │   ├── useCart.ts            cart state in localStorage
│   │   │   │   └── useBuyerSession.ts
│   │   │   └── lib/
│   │   │       ├── api.ts
│   │   │       └── tenant.ts             extract tenantSlug from subdomain
│   │   ├── middleware.ts                  subdomain → tenantSlug detection
│   │   ├── .env.example
│   │   ├── next.config.js
│   │   ├── tailwind.config.js
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   └── api/                               Node.js + Express API
│       ├── src/
│       │   ├── routes/
│       │   │   ├── auth.ts
│       │   │   ├── pairs.ts
│       │   │   ├── photos.ts
│       │   │   ├── buyers.ts
│       │   │   ├── orders.ts
│       │   │   ├── sources.ts
│       │   │   ├── pricing.ts
│       │   │   ├── analytics.ts
│       │   │   ├── certificates.ts
│       │   │   ├── catalogue.ts           public buyer-facing routes
│       │   │   └── webhooks.ts            Paystack webhook handler
│       │   ├── middleware/
│       │   │   ├── auth.ts               JWT verify + attach req.user
│       │   │   ├── tenant.ts             attach req.tenant + set DB session var
│       │   │   ├── rbac.ts               permission check factory
│       │   │   └── error.ts              global error handler
│       │   ├── services/
│       │   │   ├── pair.service.ts
│       │   │   ├── photo.service.ts
│       │   │   ├── buyer.service.ts
│       │   │   ├── order.service.ts
│       │   │   ├── pricing.service.ts
│       │   │   ├── certificate.service.ts
│       │   │   ├── whatsapp.service.ts
│       │   │   └── paystack.service.ts
│       │   ├── jobs/
│       │   │   ├── queues.ts              BullMQ queue definitions
│       │   │   ├── workers.ts             worker process entry point
│       │   │   ├── price-snapshot.job.ts
│       │   │   ├── days-held.job.ts
│       │   │   ├── whatsapp-reminder.job.ts
│       │   │   ├── wishlist-alert.job.ts
│       │   │   └── certificate-gen.job.ts
│       │   ├── lib/
│       │   │   ├── internal-ref.ts        auto-generate pair internal refs
│       │   │   ├── condition-score.ts     grade ↔ score mapping
│       │   │   └── naira-format.ts
│       │   └── index.ts                   Express app + server start
│       ├── .env                           (gitignored)
│       ├── .env.example
│       ├── tsconfig.json
│       └── package.json
│
├── packages/
│   │
│   ├── ui/                                shared component library
│   │   ├── src/
│   │   │   ├── components/
│   │   │   │   ├── Button.tsx
│   │   │   │   ├── Input.tsx
│   │   │   │   ├── Card.tsx
│   │   │   │   ├── Badge.tsx
│   │   │   │   ├── Table.tsx
│   │   │   │   ├── Modal.tsx
│   │   │   │   ├── Skeleton.tsx
│   │   │   │   ├── ErrorState.tsx
│   │   │   │   ├── EmptyState.tsx
│   │   │   │   ├── PairCard.tsx           sneaker-specific
│   │   │   │   ├── ConditionBadge.tsx     sneaker-specific
│   │   │   │   ├── PriceDisplay.tsx       ₦ formatting
│   │   │   │   └── StatusBadge.tsx
│   │   │   └── index.ts                   barrel export
│   │   ├── tailwind.config.js             source of truth for design tokens
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   ├── db/                                database client + schema
│   │   ├── migrations/
│   │   │   ├── 001_initial_schema.sql     tenants, users, brands, models
│   │   │   ├── 002_inventory.sql          pairs, photos, condition_logs
│   │   │   ├── 003_commerce.sql           buyers, orders, sales
│   │   │   └── 004_rls_policies.sql       all RLS policies
│   │   ├── seed/
│   │   │   ├── index.ts                   seed runner
│   │   │   ├── brands.ts                  Nike, Jordan, Adidas
│   │   │   ├── models.ts                  ~40 key models
│   │   │   └── colorways.ts               ~150 key colorways with official SKUs
│   │   ├── schema.prisma
│   │   ├── client.ts                      export prisma client singleton
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   └── types/                             shared TypeScript types
│       ├── src/
│       │   ├── pair.types.ts
│       │   ├── tenant.types.ts
│       │   ├── user.types.ts
│       │   ├── buyer.types.ts
│       │   ├── order.types.ts
│       │   ├── api.types.ts               request/response shapes
│       │   └── index.ts
│       ├── tsconfig.json
│       └── package.json
│
├── turbo.json
├── pnpm-workspace.yaml
├── package.json
└── .gitignore
```

---

## Root configuration files

### `pnpm-workspace.yaml`
```yaml
packages:
  - "apps/*"
  - "packages/*"
```

### `turbo.json`
```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "dist/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {
      "dependsOn": ["^build"]
    },
    "type-check": {
      "dependsOn": ["^build"]
    }
  }
}
```

### Root `package.json`
```json
{
  "name": "tradestack",
  "private": true,
  "scripts": {
    "dev": "turbo run dev",
    "build": "turbo run build",
    "lint": "turbo run lint",
    "type-check": "turbo run type-check",
    "db:migrate": "pnpm --filter @tradestack/db migrate",
    "db:seed": "pnpm --filter @tradestack/db seed",
    "db:studio": "pnpm --filter @tradestack/db studio"
  },
  "devDependencies": {
    "turbo": "latest",
    "typescript": "^5.3.0"
  },
  "packageManager": "pnpm@8.15.0"
}
```

---

## Package naming convention

All internal packages use the `@tradestack/` scope:

| Package | Name in package.json |
|---|---|
| `packages/ui` | `@tradestack/ui` |
| `packages/db` | `@tradestack/db` |
| `packages/types` | `@tradestack/types` |

Import in apps:
```typescript
import { PairCard } from '@tradestack/ui';
import { prisma } from '@tradestack/db';
import type { PairSummary } from '@tradestack/types';
```

---

## Key config for each app

### `apps/dashboard/next.config.js`
```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@tradestack/ui'],
  images: {
    domains: ['your-supabase-project.supabase.co'],
  },
};
module.exports = nextConfig;
```

### `apps/portal/middleware.ts`
```typescript
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const hostname = request.headers.get('host') || '';
  const subdomain = hostname.split('.')[0];

  // Skip for app. and admin. subdomains
  if (['app', 'admin', 'www'].includes(subdomain)) {
    return NextResponse.next();
  }

  // Attach tenant slug to headers for use in pages
  const response = NextResponse.next();
  response.headers.set('x-tenant-slug', subdomain);
  return response;
}
```
