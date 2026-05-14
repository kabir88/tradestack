'use client';

import { useState } from 'react';
import { Topbar } from '@/components/layout/Topbar';
import { BuyerTable } from '@/components/buyers/BuyerTable';
import { AddBuyerModal } from '@/components/buyers/AddBuyerModal';
import { useBuyers } from '@/hooks/useBuyers';

export default function BuyersPage() {
  const { buyers, loading, error, refetch } = useBuyers();
  const [showAdd, setShowAdd] = useState(false);

  return (
    <>
      <Topbar title="Buyers" />
      <main className="flex-1 p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Buyers</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {loading ? 'Loading…' : `${buyers.length} buyer${buyers.length !== 1 ? 's' : ''} in your CRM`}
            </p>
          </div>
          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
          >
            + Add buyer
          </button>
        </div>

        <BuyerTable buyers={buyers} loading={loading} error={error} />

        {showAdd && (
          <AddBuyerModal
            onClose={() => setShowAdd(false)}
            onCreated={() => { setShowAdd(false); void refetch(); }}
          />
        )}
      </main>
    </>
  );
}
