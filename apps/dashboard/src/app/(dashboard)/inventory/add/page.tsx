'use client';

import { Topbar } from '@/components/layout/Topbar';
import { AddPairWizard } from '@/components/inventory/AddPairWizard';
import { getSchema } from '@/lib/schema';

export default function AddPairPage() {
  const schema = getSchema();
  return (
    <>
      <Topbar title={`Add ${schema.item_name.toLowerCase()}`} />
      <main className="flex-1 p-4 md:p-6">
        <AddPairWizard />
      </main>
    </>
  );
}
