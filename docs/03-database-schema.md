# 03 — Database Schema

## Prisma Schema

This is the canonical data model. Every field is intentional — do not add or remove fields without updating this document.

```prisma
// packages/db/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_DATABASE_URL")
}

// ─── PLATFORM ────────────────────────────────────────────

model Tenant {
  id          String   @id @default(uuid())
  slug        String   @unique // used in subdomain: slug.tradestack.app
  name        String   // wholesaler's business name
  plan        Plan     @default(FREE)
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  users       User[]
  pairs       Pair[]
  buyers      Buyer[]
  sources     Source[]
  orders      Order[]
  priceSnapshots PriceSnapshot[]

  @@map("tenant")
}

model User {
  id          String     @id @default(uuid())
  tenantId    String
  email       String
  name        String
  role        UserRole   @default(STAFF)
  permissions String[]   @default([]) // granular permissions array
  isActive    Boolean    @default(true)
  lastLoginAt DateTime?
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt

  tenant      Tenant     @relation(fields: [tenantId], references: [id])
  conditionLogs ConditionLog[]

  @@unique([tenantId, email])
  @@map("user")
}

// ─── PRODUCT CATALOGUE (shared across tenants, read-only) ─

model Brand {
  id     String  @id @default(uuid())
  name   String  @unique // "Nike", "Jordan Brand", "Adidas"
  slug   String  @unique // "nike", "jordan", "adidas"

  models Model[]

  @@map("brand")
}

model Model {
  id          String   @id @default(uuid())
  brandId     String
  name        String   // "Air Jordan 4", "Nike Dunk Low"
  silhouette  String   // "low", "mid", "high", "runner", "slide"
  skuBase     String   // Nike product code prefix e.g. "FQ8138"
  isActive    Boolean  @default(true)

  brand       Brand     @relation(fields: [brandId], references: [id])
  colorways   Colorway[]

  @@unique([brandId, name])
  @@map("model")
}

model Colorway {
  id           String        @id @default(uuid())
  modelId      String
  name         String        // "Thunder Re-Engineered", "Bred", "University Blue"
  officialSku  String        @unique // Full SKU e.g. "FQ8138-001"
  releaseYear  String        // "2024"
  category     ColorwayCategory @default(GENERAL_RELEASE)
  isActive     Boolean       @default(true)

  model        Model         @relation(fields: [modelId], references: [id])
  pairs        Pair[]
  priceSnapshots PriceSnapshot[]
  wishlists    WishlistItem[]

  @@map("colorway")
}

// ─── INVENTORY ───────────────────────────────────────────

model Pair {
  id              String      @id @default(uuid())
  tenantId        String
  colorwayId      String
  sourceId        String

  // Identity
  internalRef     String      // auto-generated: JD4-THUNDER-100-001
  sizeUs          Decimal     @db.Decimal(4, 1) // 9.0, 9.5, 10.0, 10.5
  sizeUk          Decimal?    @db.Decimal(4, 1)
  sizeEu          Decimal?    @db.Decimal(4, 1)

  // Condition
  conditionGrade  String      // "DS", "VNDS", "9/10", "8/10", "7/10"
  conditionScore  Int         // 100, 95, 90, 80, 70 — for price calculations
  boxIncluded     Boolean     @default(true)
  extraLaces      Boolean     @default(true)
  conditionNotes  String?

  // Financials
  costPrice       Decimal     @db.Decimal(12, 2) // in naira
  askingPrice     Decimal     @db.Decimal(12, 2) // wholesaler's set price

  // Status
  status          PairStatus  @default(AVAILABLE)
  isAuthenticated Boolean     @default(false)

  // Time tracking
  acquiredAt      DateTime    @default(now())
  daysHeld        Int         @default(0) // updated nightly by job

  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt

  tenant          Tenant      @relation(fields: [tenantId], references: [id])
  colorway        Colorway    @relation(fields: [colorwayId], references: [id])
  source          Source      @relation(fields: [sourceId], references: [id])
  photos          Photo[]
  conditionLogs   ConditionLog[]
  sale            Sale?
  orderItem       OrderItem?
  certificate     AuthCertificate?

  @@index([tenantId, status])
  @@index([tenantId, colorwayId])
  @@index([tenantId, internalRef])
  @@map("pair")
}

model Photo {
  id          String    @id @default(uuid())
  pairId      String
  angle       PhotoAngle
  url         String    // Supabase Storage URL
  thumbnailUrl String?  // auto-generated thumbnail
  isAuthPhoto Boolean   @default(false) // used in auth certificate
  sortOrder   Int       @default(0)
  uploadedAt  DateTime  @default(now())

  pair        Pair      @relation(fields: [pairId], references: [id], onDelete: Cascade)

  @@map("photo")
}

model ConditionLog {
  id          String   @id @default(uuid())
  pairId      String
  gradedById  String   // user who graded
  grade       String
  score       Int
  notes       String?
  loggedAt    DateTime @default(now())

  pair        Pair     @relation(fields: [pairId], references: [id], onDelete: Cascade)
  gradedBy    User     @relation(fields: [gradedById], references: [id])

  @@map("condition_log")
}

// ─── SOURCING ─────────────────────────────────────────────

model Source {
  id               String     @id @default(uuid())
  tenantId         String
  name             String
  type             SourceType
  contactInfo      String?    // WhatsApp number, email, etc.
  notes            String?
  reliabilityScore Decimal    @default(1.0) @db.Decimal(3, 2) // 0.00 to 1.00
  totalPairsReceived Int      @default(0)
  authenticFailures  Int      @default(0)
  isActive         Boolean    @default(true)
  createdAt        DateTime   @default(now())
  updatedAt        DateTime   @updatedAt

  tenant           Tenant     @relation(fields: [tenantId], references: [id])
  pairs            Pair[]

  @@map("source")
}

// ─── BUYERS ───────────────────────────────────────────────

model Buyer {
  id              String    @id @default(uuid())
  tenantId        String
  name            String
  whatsappNumber  String    // primary contact channel
  email           String?
  instagramHandle String?
  businessName    String?
  city            String?
  tier            BuyerTier @default(STANDARD) // STANDARD, VIP, WHOLESALE
  creditLimit     Decimal   @default(0) @db.Decimal(12, 2)
  currentBalance  Decimal   @default(0) @db.Decimal(12, 2) // amount owed
  totalPurchases  Decimal   @default(0) @db.Decimal(12, 2)
  notes           String?
  isActive        Boolean   @default(true)
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  tenant          Tenant    @relation(fields: [tenantId], references: [id])
  orders          Order[]
  wishlistItems   WishlistItem[]

  @@unique([tenantId, whatsappNumber])
  @@map("buyer")
}

model WishlistItem {
  id          String    @id @default(uuid())
  buyerId     String
  colorwayId  String
  sizeUs      Decimal   @db.Decimal(4, 1)
  maxPrice    Decimal?  @db.Decimal(12, 2) // buyer's max budget
  isActive    Boolean   @default(true)
  addedAt     DateTime  @default(now())

  buyer       Buyer     @relation(fields: [buyerId], references: [id])
  colorway    Colorway  @relation(fields: [colorwayId], references: [id])

  @@unique([buyerId, colorwayId, sizeUs])
  @@map("wishlist_item")
}

// ─── ORDERS ───────────────────────────────────────────────

model Order {
  id              String      @id @default(uuid())
  tenantId        String
  buyerId         String
  status          OrderStatus @default(PENDING)
  channel         OrderChannel @default(WHATSAPP)
  totalAmount     Decimal     @db.Decimal(12, 2)
  amountPaid      Decimal     @default(0) @db.Decimal(12, 2)
  paymentRef      String?     // Paystack reference
  notes           String?
  deliveryAddress String?
  placedAt        DateTime    @default(now())
  confirmedAt     DateTime?
  paidAt          DateTime?
  dispatchedAt    DateTime?
  deliveredAt     DateTime?
  updatedAt       DateTime    @updatedAt

  tenant          Tenant      @relation(fields: [tenantId], references: [id])
  buyer           Buyer       @relation(fields: [buyerId], references: [id])
  items           OrderItem[]

  @@index([tenantId, status])
  @@index([tenantId, buyerId])
  @@map("order")
}

model OrderItem {
  id          String  @id @default(uuid())
  orderId     String
  pairId      String  @unique // one pair can only be in one order
  price       Decimal @db.Decimal(12, 2) // locked price at order time

  order       Order   @relation(fields: [orderId], references: [id])
  pair        Pair    @relation(fields: [pairId], references: [id])
  sale        Sale?

  @@map("order_item")
}

// ─── SALES ────────────────────────────────────────────────

model Sale {
  id                  String    @id @default(uuid())
  pairId              String    @unique
  orderItemId         String    @unique
  salePrice           Decimal   @db.Decimal(12, 2)
  marketPriceAtSale   Decimal?  @db.Decimal(12, 2) // StockX price at time of sale
  costPrice           Decimal   @db.Decimal(12, 2)  // locked from pair at sale time
  grossProfit         Decimal   @db.Decimal(12, 2)  // salePrice - costPrice
  channel             String    // "whatsapp", "instagram", "portal", "physical"
  soldAt              DateTime  @default(now())

  pair                Pair      @relation(fields: [pairId], references: [id])
  orderItem           OrderItem @relation(fields: [orderItemId], references: [id])

  @@map("sale")
}

// ─── PRICING ──────────────────────────────────────────────

model PriceSnapshot {
  id          String   @id @default(uuid())
  tenantId    String
  colorwayId  String
  sizeUs      Decimal  @db.Decimal(4, 1)
  stockxPrice Decimal? @db.Decimal(12, 2) // in naira (converted)
  goatPrice   Decimal? @db.Decimal(12, 2)
  usdToNgn    Decimal  @db.Decimal(10, 2) // exchange rate at snapshot time
  snapshotAt  DateTime @default(now())

  tenant      Tenant   @relation(fields: [tenantId], references: [id])
  colorway    Colorway @relation(fields: [colorwayId], references: [id])

  @@index([tenantId, colorwayId, sizeUs, snapshotAt])
  @@map("price_snapshot")
}

// ─── AUTHENTICATION CERTIFICATES ─────────────────────────

model AuthCertificate {
  id            String   @id @default(uuid())
  pairId        String   @unique
  certificateUrl String  // publicly accessible PDF/page URL
  shareToken    String   @unique @default(uuid()) // in the shareable URL
  checklist     Json     // { laceTag: true, soleStitch: true, uvCheck: true, ... }
  issuedAt      DateTime @default(now())
  expiresAt     DateTime? // some wholesalers may set expiry

  pair          Pair     @relation(fields: [pairId], references: [id])

  @@map("auth_certificate")
}

// ─── ENUMS ────────────────────────────────────────────────

enum Plan {
  FREE
  GROWTH
  PRO
  ENTERPRISE
}

enum UserRole {
  PLATFORM_ADMIN
  WHOLESALER
  STAFF
}

enum ColorwayCategory {
  GENERAL_RELEASE
  LIMITED_RELEASE
  COLLABORATION
  RETRO
}

enum PairStatus {
  AVAILABLE
  RESERVED    // buyer expressed intent, not yet paid
  CONSIGNED   // at retail partner location
  SOLD
  RETURNED
}

enum PhotoAngle {
  BOX_LABEL
  TONGUE_TAG
  OUTSOLE
  MIDSOLE_PROFILE
  TOE_BOX
  HEEL
  LACE_TAG
  UV_INSOLE
  OVERVIEW_LEFT
  OVERVIEW_RIGHT
  DETAIL
}

enum SourceType {
  IMPORTER
  OVERSEAS_CONTACT
  LOCAL_RESELLER
  AUCTION_LOT
  DIRECT_BRAND
  OTHER
}

enum OrderStatus {
  PENDING
  CONFIRMED
  PAID
  DISPATCHED
  DELIVERED
  CANCELLED
  REFUNDED
}

enum OrderChannel {
  WHATSAPP
  PORTAL
  INSTAGRAM
  PHYSICAL
}

enum BuyerTier {
  STANDARD
  VIP
  WHOLESALE
}
```

---

## Row-Level Security policies

Run these SQL statements in Supabase after running migrations. Apply to **every table** that contains `tenant_id`.

```sql
-- Enable RLS on all tenant-scoped tables
ALTER TABLE pair ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user" ENABLE ROW LEVEL SECURITY;
ALTER TABLE source ENABLE ROW LEVEL SECURITY;
ALTER TABLE buyer ENABLE ROW LEVEL SECURITY;
ALTER TABLE "order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_snapshot ENABLE ROW LEVEL SECURITY;

-- Policy template (repeat for each table)
CREATE POLICY "tenant_isolation" ON pair
  FOR ALL
  USING (tenant_id::text = current_setting('app.current_tenant_id', true));

-- Photo and condition_log don't have tenant_id directly
-- They inherit isolation through the pair they belong to
-- The API enforces this in application code
```

---

## Key design decisions explained

### Why `conditionScore` (integer) alongside `conditionGrade` (string)
The grade (`DS`, `VNDS`, `9/10`) is for display and buyer communication. The score (`100`, `95`, `90`) is for computation. The pricing engine calculates `suggesting_price = market_price × (conditionScore / 100)`. Two fields, two purposes, never conflated.

### Why `salePrice` is duplicated in `Sale` (copied from `OrderItem.price`)
At the moment of sale, the price is locked. If the wholesaler later changes the asking price on the pair (for other potential sales), the historical sale record must reflect what was actually charged. Never reference the pair's current price from a historical sale record.

### Why `costPrice` is duplicated in `Sale` (copied from `Pair.costPrice`)
Same reason. The pair record might be updated (e.g. if cost data was entered incorrectly and corrected). The profit calculation on a completed sale must always show what was actually paid, not the current value on the pair record.

### Why `daysHeld` is a stored integer, not computed on read
Computing `daysHeld = NOW() - acquiredAt` on every inventory query across thousands of pairs would be expensive. A nightly job updates it once. The stored value is fast to query and sort on. It is correct to within 24 hours — sufficient for the use case.

### Why `shareToken` on `AuthCertificate`
Certificates are shared with buyers who are not logged in. The share token is a random UUID embedded in a public URL: `cert.tradestack.app/[shareToken]`. The token is unguessable and not tied to authentication — it is a capability URL. The pair's identity is never in the URL itself.

### Why `PriceSnapshot` stores the exchange rate at snapshot time
The NGN/USD rate fluctuates daily. A pair bought when $1 = ₦1,500 has a different profit profile than the same pair when $1 = ₦1,800. Storing the rate at snapshot time means historical margin calculations are accurate and comparable across time.
