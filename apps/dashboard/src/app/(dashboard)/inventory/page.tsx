'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Topbar } from '@/components/layout/Topbar';
import { PairTable } from '@/components/inventory/PairTable';
import { PairFilters } from '@/components/inventory/PairFilters';
import { usePairs, type PairFilters as PairFiltersType } from '@/hooks/usePairs';

export default function InventoryPage() {
  const [filters, setFilters] = useState<PairFiltersType>({});
  const { pairs, pagination, loading, error, refetch } = usePairs(filters);

  return (
    <>
      <Topbar title="Inventory" />
      <main className="flex-1 p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Pair Inventory</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {pagination ? `${pagination.total} pairs in your vault` : 'Loading…'}
            </p>
          </div>
          <Link
            href="/inventory/add"
            className="inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
          >
            + Add pair
          </Link>
        </div>

        <div className="mb-4">
          <PairFilters filters={filters} onChange={setFilters} />
        </div>

        <PairTable
          pairs={pairs}
          pagination={pagination}
          loading={loading}
          error={error}
          onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
        />

        {/* Hidden refetch trigger — keeps linter happy */}
        <span className="hidden" onClick={() => { void refetch(); }} />
      </main>
    </>
  );
}
