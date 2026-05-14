# 10 — Seed Data

## Purpose

Seed data pre-populates the shared product catalogue (Brand, Model, Colorway tables) so wholesalers never have to type brand/model names manually. This data is shared across all tenants — it is read-only reference data, not tenant-specific.

Run once after initial migration: `pnpm db:seed`

---

## Seed runner — `packages/db/seed/index.ts`

```typescript
import { PrismaClient } from '@prisma/client';
import { brands } from './brands';
import { models } from './models';
import { colorways } from './colorways';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding brands...');
  for (const brand of brands) {
    await prisma.brand.upsert({
      where: { slug: brand.slug },
      update: {},
      create: brand,
    });
  }

  console.log('Seeding models...');
  for (const model of models) {
    const brand = await prisma.brand.findUniqueOrThrow({
      where: { slug: model.brandSlug },
    });
    await prisma.model.upsert({
      where: { brandId_name: { brandId: brand.id, name: model.name } },
      update: {},
      create: {
        brandId: brand.id,
        name: model.name,
        silhouette: model.silhouette,
        skuBase: model.skuBase,
      },
    });
  }

  console.log('Seeding colorways...');
  for (const colorway of colorways) {
    const model = await prisma.model.findFirstOrThrow({
      where: {
        name: colorway.modelName,
        brand: { slug: colorway.brandSlug },
      },
    });
    await prisma.colorway.upsert({
      where: { officialSku: colorway.officialSku },
      update: {},
      create: {
        modelId: model.id,
        name: colorway.name,
        officialSku: colorway.officialSku,
        releaseYear: colorway.releaseYear,
        category: colorway.category,
      },
    });
  }

  console.log('Seed complete.');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

---

## Brands — `packages/db/seed/brands.ts`

```typescript
export const brands = [
  { name: 'Nike', slug: 'nike' },
  { name: 'Jordan Brand', slug: 'jordan' },
  { name: 'Adidas', slug: 'adidas' },
  { name: 'New Balance', slug: 'new-balance' },
  { name: 'ASICS', slug: 'asics' },
  { name: 'Puma', slug: 'puma' },
];
```

---

## Models — `packages/db/seed/models.ts`

```typescript
// Each entry: { brandSlug, name, silhouette, skuBase }
// skuBase is the Nike/Adidas product code prefix used for authentication

export const models = [
  // ─── NIKE ───────────────────────────────────────────────
  { brandSlug: 'nike', name: 'Air Force 1 Low',   silhouette: 'low',    skuBase: '315122' },
  { brandSlug: 'nike', name: 'Air Force 1 High',  silhouette: 'high',   skuBase: '315121' },
  { brandSlug: 'nike', name: 'Dunk Low',          silhouette: 'low',    skuBase: 'DD1391' },
  { brandSlug: 'nike', name: 'Dunk High',         silhouette: 'high',   skuBase: 'DD1399' },
  { brandSlug: 'nike', name: 'Dunk SB Low',       silhouette: 'low',    skuBase: 'BQ6817' },
  { brandSlug: 'nike', name: 'Air Max 1',         silhouette: 'low',    skuBase: '319986' },
  { brandSlug: 'nike', name: 'Air Max 90',        silhouette: 'low',    skuBase: 'CN8490' },
  { brandSlug: 'nike', name: 'Air Max 95',        silhouette: 'low',    skuBase: 'AT2865' },
  { brandSlug: 'nike', name: 'Air Max 97',        silhouette: 'low',    skuBase: 'DM0027' },
  { brandSlug: 'nike', name: 'Air Max 270',       silhouette: 'low',    skuBase: 'AH8050' },
  { brandSlug: 'nike', name: 'Air Max Plus',      silhouette: 'low',    skuBase: 'DC9334' },
  { brandSlug: 'nike', name: 'Blazer Mid 77',     silhouette: 'mid',    skuBase: 'CI1172' },
  { brandSlug: 'nike', name: 'Cortez',            silhouette: 'low',    skuBase: 'DZ2795' },

  // ─── JORDAN BRAND ────────────────────────────────────────
  { brandSlug: 'jordan', name: 'Air Jordan 1 Low',     silhouette: 'low',  skuBase: '553558' },
  { brandSlug: 'jordan', name: 'Air Jordan 1 Mid',     silhouette: 'mid',  skuBase: '554724' },
  { brandSlug: 'jordan', name: 'Air Jordan 1 High',    silhouette: 'high', skuBase: '555088' },
  { brandSlug: 'jordan', name: 'Air Jordan 1 High OG', silhouette: 'high', skuBase: 'DZ5485' },
  { brandSlug: 'jordan', name: 'Air Jordan 2',         silhouette: 'high', skuBase: 'DX2454' },
  { brandSlug: 'jordan', name: 'Air Jordan 3',         silhouette: 'mid',  skuBase: 'CT8532' },
  { brandSlug: 'jordan', name: 'Air Jordan 4',         silhouette: 'mid',  skuBase: 'FQ8138' },
  { brandSlug: 'jordan', name: 'Air Jordan 5',         silhouette: 'mid',  skuBase: 'DD0587' },
  { brandSlug: 'jordan', name: 'Air Jordan 6',         silhouette: 'mid',  skuBase: 'CT8529' },
  { brandSlug: 'jordan', name: 'Air Jordan 6 Rings',   silhouette: 'high', skuBase: '322992' },
  { brandSlug: 'jordan', name: 'Air Jordan 11',        silhouette: 'high', skuBase: 'CT8012' },
  { brandSlug: 'jordan', name: 'Air Jordan 11 Low',    silhouette: 'low',  skuBase: 'AH7860' },
  { brandSlug: 'jordan', name: 'Air Jordan 12',        silhouette: 'mid',  skuBase: 'CT8013' },
  { brandSlug: 'jordan', name: 'Air Jordan 13',        silhouette: 'mid',  skuBase: '414571' },
  { brandSlug: 'jordan', name: 'Air Jordan 14',        silhouette: 'mid',  skuBase: '487471' },
  { brandSlug: 'jordan', name: 'Air Jordan 18',        silhouette: 'high', skuBase: 'AA2494' },
  { brandSlug: 'jordan', name: 'Air Jordan 23',        silhouette: 'high', skuBase: '374185' },

  // ─── ADIDAS ──────────────────────────────────────────────
  { brandSlug: 'adidas', name: 'Yeezy Boost 350 V2',  silhouette: 'low',    skuBase: 'HQ4540' },
  { brandSlug: 'adidas', name: 'Yeezy Boost 700',     silhouette: 'low',    skuBase: 'HQ6979' },
  { brandSlug: 'adidas', name: 'Yeezy Boost 700 V2',  silhouette: 'low',    skuBase: 'GY7924' },
  { brandSlug: 'adidas', name: 'Yeezy Foam Runner',   silhouette: 'slide',  skuBase: 'GV7905' },
  { brandSlug: 'adidas', name: 'Yeezy Slide',         silhouette: 'slide',  skuBase: 'GZ5554' },
  { brandSlug: 'adidas', name: 'NMD R1',              silhouette: 'low',    skuBase: 'GZ7946' },
  { brandSlug: 'adidas', name: 'Ultra Boost 1.0',     silhouette: 'low',    skuBase: 'HQ4199' },
  { brandSlug: 'adidas', name: 'Ultra Boost 22',      silhouette: 'low',    skuBase: 'GX5590' },
  { brandSlug: 'adidas', name: 'Samba OG',            silhouette: 'low',    skuBase: 'B75806' },
  { brandSlug: 'adidas', name: 'Gazelle',             silhouette: 'low',    skuBase: 'BB5476' },
  { brandSlug: 'adidas', name: 'Campus 00s',          silhouette: 'low',    skuBase: 'HQ8708' },
  { brandSlug: 'adidas', name: 'Forum 84 Low',        silhouette: 'low',    skuBase: 'FY7755' },
  { brandSlug: 'adidas', name: 'Forum 84 High',       silhouette: 'high',   skuBase: 'FY4976' },

  // ─── NEW BALANCE ─────────────────────────────────────────
  { brandSlug: 'new-balance', name: '550',    silhouette: 'low', skuBase: 'BB550' },
  { brandSlug: 'new-balance', name: '990v3',  silhouette: 'low', skuBase: 'M990' },
  { brandSlug: 'new-balance', name: '2002R',  silhouette: 'low', skuBase: 'M2002' },
  { brandSlug: 'new-balance', name: '1906R',  silhouette: 'low', skuBase: 'M1906' },
  { brandSlug: 'new-balance', name: '327',    silhouette: 'low', skuBase: 'MS327' },

  // ─── ASICS ───────────────────────────────────────────────
  { brandSlug: 'asics', name: 'Gel-Kayano 14',  silhouette: 'low', skuBase: '1201A019' },
  { brandSlug: 'asics', name: 'Gel-1130',       silhouette: 'low', skuBase: '1201A255' },
];
```

---

## Colorways — `packages/db/seed/colorways.ts`

These are the highest-volume colorways in the Nigerian premium sneaker market. Expand this list as the market evolves.

```typescript
// Each entry: { brandSlug, modelName, name, officialSku, releaseYear, category }
// category: 'GENERAL_RELEASE' | 'LIMITED_RELEASE' | 'COLLABORATION' | 'RETRO'

export const colorways = [

  // ─── AIR JORDAN 4 ─────────────────────────────────────
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'Thunder Re-Engineered',      officialSku: 'FQ8138-001', releaseYear: '2023', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'Bred Reimagined',            officialSku: 'FV5029-006', releaseYear: '2024', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'Military Blue',              officialSku: 'DH6927-111', releaseYear: '2024', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'White Cement Reimagined',   officialSku: 'FJ0621-100', releaseYear: '2023', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'Oxidized Green',            officialSku: 'FQ8138-300', releaseYear: '2024', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'Red Cement',                officialSku: 'DH6927-600', releaseYear: '2023', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'SB Pine Green',             officialSku: 'DR5415-103', releaseYear: '2023', category: 'COLLABORATION' },

  // ─── AIR JORDAN 1 HIGH OG ─────────────────────────────
  { brandSlug: 'jordan', modelName: 'Air Jordan 1 High OG', name: 'Chicago Reimagined',  officialSku: 'DZ5485-612', releaseYear: '2022', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 1 High OG', name: 'Yellow Toe',          officialSku: 'DZ5485-701', releaseYear: '2023', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 1 High OG', name: 'UNC Toe',             officialSku: 'DZ5485-400', releaseYear: '2023', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 1 High OG', name: 'Black/White',         officialSku: 'DZ5485-010', releaseYear: '2022', category: 'GENERAL_RELEASE' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 1 High OG', name: 'Bred Patent',         officialSku: 'DZ5485-601', releaseYear: '2023', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 1 High OG', name: 'Lucky Green',         officialSku: 'DZ5485-031', releaseYear: '2023', category: 'GENERAL_RELEASE' },

  // ─── AIR JORDAN 11 ────────────────────────────────────
  { brandSlug: 'jordan', modelName: 'Air Jordan 11', name: 'Gratitude',       officialSku: 'CT8012-170', releaseYear: '2023', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 11', name: 'Cherry',          officialSku: 'CT8012-116', releaseYear: '2022', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 11', name: 'Bred',            officialSku: '378037-061', releaseYear: '2019', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 11', name: 'Velvet Heiress',  officialSku: 'CT8012-500', releaseYear: '2024', category: 'RETRO' },

  // ─── AIR JORDAN 3 ─────────────────────────────────────
  { brandSlug: 'jordan', modelName: 'Air Jordan 3', name: 'White Cement Reimagined',  officialSku: 'DN3707-100', releaseYear: '2023', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 3', name: 'Fear',                     officialSku: 'DN3707-001', releaseYear: '2023', category: 'LIMITED_RELEASE' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 3', name: 'Black Cat',                officialSku: 'CK9246-010', releaseYear: '2020', category: 'RETRO' },
  { brandSlug: 'jordan', modelName: 'Air Jordan 3', name: 'Lucky Green',              officialSku: 'DN3707-300', releaseYear: '2023', category: 'GENERAL_RELEASE' },

  // ─── NIKE DUNK LOW ────────────────────────────────────
  { brandSlug: 'nike', modelName: 'Dunk Low', name: 'Panda',           officialSku: 'DD1391-100', releaseYear: '2021', category: 'GENERAL_RELEASE' },
  { brandSlug: 'nike', modelName: 'Dunk Low', name: 'Court Purple',    officialSku: 'DD1391-500', releaseYear: '2021', category: 'GENERAL_RELEASE' },
  { brandSlug: 'nike', modelName: 'Dunk Low', name: 'Barely Green',    officialSku: 'DD1503-121', releaseYear: '2021', category: 'GENERAL_RELEASE' },
  { brandSlug: 'nike', modelName: 'Dunk Low', name: 'Iowa Hawkeyes',   officialSku: 'DD1391-700', releaseYear: '2021', category: 'GENERAL_RELEASE' },
  { brandSlug: 'nike', modelName: 'Dunk Low', name: 'Reverse Panda',   officialSku: 'DD1503-113', releaseYear: '2023', category: 'GENERAL_RELEASE' },
  { brandSlug: 'nike', modelName: 'Dunk Low', name: 'Triple Black',    officialSku: 'DD1503-002', releaseYear: '2023', category: 'GENERAL_RELEASE' },

  // ─── NIKE DUNK SB LOW ─────────────────────────────────
  { brandSlug: 'nike', modelName: 'Dunk SB Low', name: 'Travis Scott',        officialSku: 'DX9109-003', releaseYear: '2023', category: 'COLLABORATION' },
  { brandSlug: 'nike', modelName: 'Dunk SB Low', name: 'Grateful Dead Bears', officialSku: 'CJ5378-600', releaseYear: '2020', category: 'COLLABORATION' },
  { brandSlug: 'nike', modelName: 'Dunk SB Low', name: 'Staple NYC Pigeon',   officialSku: '304292-011', releaseYear: '2005', category: 'COLLABORATION' },

  // ─── NIKE AIR FORCE 1 ─────────────────────────────────
  { brandSlug: 'nike', modelName: 'Air Force 1 Low', name: 'Triple White',       officialSku: 'CW2288-111', releaseYear: '2020', category: 'GENERAL_RELEASE' },
  { brandSlug: 'nike', modelName: 'Air Force 1 Low', name: 'Triple Black',       officialSku: 'CW2288-001', releaseYear: '2020', category: 'GENERAL_RELEASE' },
  { brandSlug: 'nike', modelName: 'Air Force 1 Low', name: 'Louis Vuitton',      officialSku: 'DM0109-060', releaseYear: '2022', category: 'COLLABORATION' },
  { brandSlug: 'nike', modelName: 'Air Force 1 Low', name: 'Off-White MCA',      officialSku: 'AO4297-100', releaseYear: '2019', category: 'COLLABORATION' },
  { brandSlug: 'nike', modelName: 'Air Force 1 Low', name: 'Travis Scott Sail',  officialSku: 'AH7582-200', releaseYear: '2018', category: 'COLLABORATION' },

  // ─── ADIDAS YEEZY 350 V2 ──────────────────────────────
  { brandSlug: 'adidas', modelName: 'Yeezy Boost 350 V2', name: 'Zebra',      officialSku: 'CP9654',     releaseYear: '2017', category: 'LIMITED_RELEASE' },
  { brandSlug: 'adidas', modelName: 'Yeezy Boost 350 V2', name: 'Beluga',     officialSku: 'HQ4540',     releaseYear: '2022', category: 'LIMITED_RELEASE' },
  { brandSlug: 'adidas', modelName: 'Yeezy Boost 350 V2', name: 'Onyx',       officialSku: 'HQ4540',     releaseYear: '2022', category: 'LIMITED_RELEASE' },
  { brandSlug: 'adidas', modelName: 'Yeezy Boost 350 V2', name: 'Natural',    officialSku: 'FZ5246',     releaseYear: '2021', category: 'LIMITED_RELEASE' },
  { brandSlug: 'adidas', modelName: 'Yeezy Boost 350 V2', name: 'CMPCT Slate Blue', officialSku: 'GX3686', releaseYear: '2022', category: 'LIMITED_RELEASE' },

  // ─── ADIDAS SAMBA ──────────────────────────────────────
  { brandSlug: 'adidas', modelName: 'Samba OG', name: 'Black/White',   officialSku: 'B75807',     releaseYear: '2023', category: 'GENERAL_RELEASE' },
  { brandSlug: 'adidas', modelName: 'Samba OG', name: 'White/Black',   officialSku: 'B75806',     releaseYear: '2023', category: 'GENERAL_RELEASE' },
  { brandSlug: 'adidas', modelName: 'Samba OG', name: 'Wales Bonner Cream', officialSku: 'IE0580', releaseYear: '2023', category: 'COLLABORATION' },

  // ─── NEW BALANCE 550 ──────────────────────────────────
  { brandSlug: 'new-balance', modelName: '550', name: 'White/Green',    officialSku: 'BB550WT1', releaseYear: '2020', category: 'GENERAL_RELEASE' },
  { brandSlug: 'new-balance', modelName: '550', name: 'White/Red',      officialSku: 'BB550SE1', releaseYear: '2021', category: 'GENERAL_RELEASE' },
  { brandSlug: 'new-balance', modelName: '550', name: 'Aime Leon Dore Grey', officialSku: 'BB550LG1', releaseYear: '2021', category: 'COLLABORATION' },
];
```

---

## Adding new colorways

When a new major release drops that will be traded on the platform, add it to `colorways.ts` and run:

```bash
pnpm db:seed
```

The seed runner uses `upsert` — it will add new entries without touching existing data. Running it multiple times is safe.

For colorways that wholesalers add themselves (less common releases), they can be added through the admin dashboard in Settings → Catalogue (Phase 5 feature). For now, request additions by updating this seed file.
