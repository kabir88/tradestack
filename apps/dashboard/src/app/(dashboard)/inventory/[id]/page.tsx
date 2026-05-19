'use client';

import { useParams } from 'next/navigation';
import { Topbar } from '@/components/layout/Topbar';
import { PairDetail } from '@/components/inventory/PairDetail';
import { usePair } from '@/hooks/usePair';

export default function PairDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { pair, loading, error } = usePair(id);

  if (loading) {
    return (
      <>
        <Topbar title="Loading…" />
        <main className="flex-1 p-4 md:p-6">
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 animate-pulse">
            <div className="aspect-square bg-gray-200 rounded-xl" />
            <div className="space-y-4">
              <div className="h-7 bg-gray-200 rounded w-3/4" />
              <div className="h-4 bg-gray-200 rounded w-1/2" />
              <div className="h-48 bg-gray-200 rounded-xl" />
              <div className="h-32 bg-gray-200 rounded-xl" />
            </div>
          </div>
        </main>
      </>
    );
  }

  if (error || !pair) {
    return (
      <>
        <Topbar title="Pair not found" />
        <main className="flex-1 p-6">
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-6 text-sm max-w-lg mx-auto text-center">
            {error || 'Pair not found'}
          </div>
        </main>
      </>
    );
  }

  const title = `${pair.colorway.model.brand.name} ${pair.colorway.model.name}`;

  return (
    <>
      <Topbar title={title} />
      <main className="flex-1 p-4 md:p-6">
        <PairDetail pair={pair} />
      </main>
    </>
  );
}
