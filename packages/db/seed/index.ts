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
