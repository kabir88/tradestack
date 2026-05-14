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
        <p className="text-5xl mb-4">👟</p>
        <h1 className="text-xl font-bold text-gray-900 mb-2">KicksVault</h1>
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

  return (
    <div className="min-h-screen bg-gray-50">
      <StorefrontHeader tenantName={tenant.name} tenantSlug={tenant.slug} />

      <main className="max-w-2xl mx-auto px-4 py-5">
        {/* Stats bar */}
        <div className="flex items-center justify-between mb-5">
          <p className="text-sm text-gray-500">
            <span className="font-semibold text-gray-900">{pairs.length}</span> pairs available
          </p>
        </div>

        {pairs.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <p className="text-5xl mb-4">📦</p>
            <p className="font-medium text-gray-600">No pairs available right now</p>
            <p className="text-sm mt-1">Check back soon</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {pairs.map((pair) => (
              <PairCard key={pair.id} pair={pair} tenantSlug={tenant.slug} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
