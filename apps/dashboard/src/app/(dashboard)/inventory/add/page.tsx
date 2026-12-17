'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Topbar } from '@/components/layout/Topbar';
import { AddPairWizard } from '@/components/inventory/AddPairWizard';
import { getSchema } from '@/lib/schema';

function Wizard() {
  const params = useSearchParams();
  const variantId = params.get('variantId');
  const productId = params.get('productId');
  const label = params.get('label');
  return (
    <AddPairWizard
      variant={variantId && productId ? { id: variantId, productId, label: label || 'this product' } : undefined}
    />
  );
}

export default function AddPairPage() {
  const schema = getSchema();
  return (
    <>
      <Topbar title={`Add ${schema.item_name.toLowerCase()}`} />
      <main className="flex-1 p-4 md:p-6">
        <Suspense fallback={null}>
          <Wizard />
        </Suspense>
      </main>
    </>
  );
}
