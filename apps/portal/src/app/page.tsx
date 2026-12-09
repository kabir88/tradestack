import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { StorefrontHeader } from '@/components/StorefrontHeader';
import { PairCard } from '@/components/PairCard';
import type { CataloguePair, TenantPublic } from '@/lib/types';

interface CatalogueResponse {
  tenant: TenantPublic;
  pairs: CataloguePair[];
}

export default async function CataloguePage() {
  const headersList = await headers();
  const tenantSlug = headersList.get('x-tenant-slug') ?? '';

  if (!tenantSlug) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="w-8 h-8 text-gray-400"><path d="M4 18h12a4 4 0 0 0 4-4v-1a4 4 0 0 0-4-4H8l-4 5v4z"/><path d="M8 9V7a3 3 0 0 1 6 0v2"/></svg>
      </div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">TradeStack</h1>
        <p className="text-gray-500 text-sm">Open your store link to browse the catalogue.</p>
      </div>
    );
  }

  let catalogue: CatalogueResponse;
  try {
    catalogue = await apiFetch<CatalogueResponse>(`/catalogue/${tenantSlug}`, {
      next: { revalidate: 30 },
    });
  } catch {
    notFound();
  }

  const { tenant, pairs } = catalogue;
  const schema = tenant.productSchema;
  const isSneakerMode = !schema || schema.variant_name === 'Colorway';
  const itemNamePlural = schema?.item_name_plural ?? 'Pairs';

  return (
    <div className="min-h-screen bg-gray-50">
      <StorefrontHeader tenantName={tenant.name} tenantSlug={tenant.slug} productSchema={schema ?? null} />

      <main className="max-w-screen-lg mx-auto px-4 py-5">
        {/* Stats bar */}
        <div className="flex items-center justify-between mb-5">
          <p className="text-sm text-gray-500">
            <span className="font-semibold text-gray-900">{pairs.length}</span> {itemNamePlural.toLowerCase()} available
          </p>
        </div>

        {pairs.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="w-8 h-8 text-gray-400"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
            </div>
            <p className="font-medium text-gray-600">No {itemNamePlural.toLowerCase()} available right now</p>
            <p className="text-sm mt-1">Check back soon</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
            {pairs.map((pair) => (
              <PairCard key={pair.id} pair={pair} tenantSlug={tenant.slug} isSneakerMode={isSneakerMode} settings={tenant.settings} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
