'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Topbar } from '@/components/layout/Topbar';
import { BuyerTable } from '@/components/buyers/BuyerTable';
import { BuyerSlideOver } from '@/components/buyers/BuyerSlideOver';
import { AddBuyerModal } from '@/components/buyers/AddBuyerModal';
import { useBuyers } from '@/hooks/useBuyers';
import type { BuyerRow } from '@/lib/types';
import { usePermission } from '@/lib/permissions';
import { PERM } from '@tradestack/types';

function formatNGN(n: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
}

function StatCard({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 px-5 py-4" style={{ borderRadius: '12px' }}>
      <p className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-1">{label}</p>
      <p className={`text-2xl font-bold ${color ?? 'text-[#111827]'}`}>{value}</p>
    </div>
  );
}

export default function BuyersPage() {
  const router = useRouter();
  const canView = usePermission(PERM.BUYERS_READ);
  const canWrite = usePermission(PERM.BUYERS_WRITE);
  const canViewFinancials = usePermission(PERM.BUYERS_FINANCIALS);

  const { buyers, loading, error, refetch } = useBuyers();
  const [showAdd, setShowAdd] = useState(false);
  const [selectedBuyer, setSelectedBuyer] = useState<BuyerRow | null>(null);

  useEffect(() => {
    if (!canView) {
      router.replace('/inventory');
    }
  }, [canView, router]);

  if (!canView) return null;

  const vipCount = buyers.filter((b) => b.tier === 'VIP').length;
  const totalReceivables = buyers.reduce((sum, b) => sum + b.currentBalance, 0);
  const avgOrderValue = buyers.length > 0
    ? buyers.reduce((sum, b) => sum + b.totalPurchases, 0) / buyers.length
    : 0;

  return (
    <>
      <Topbar title="Buyers" />
      <main className="flex-1 p-4 md:p-6">
        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6">
          <StatCard label="Total buyers" value={loading ? '—' : String(buyers.length)} />
          <StatCard label="VIP" value={loading ? '—' : String(vipCount)} color="text-[#D97706]" />
          {canViewFinancials && (
            <StatCard
              label="Receivables"
              value={loading ? '—' : formatNGN(totalReceivables)}
              color={totalReceivables > 0 ? 'text-red-600' : 'text-[#111827]'}
            />
          )}
          <StatCard label="Avg order value" value={loading ? '—' : formatNGN(avgOrderValue)} />
        </div>

        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-medium text-[#111827]">
            {loading ? 'Loading…' : `${buyers.length} buyer${buyers.length !== 1 ? 's' : ''}`}
          </h2>
          {canWrite && (
            <button
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-2 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium px-4 py-2 rounded-md transition-colors"
            >
              + Add buyer
            </button>
          )}
        </div>

        <BuyerTable
          buyers={buyers}
          loading={loading}
          error={error}
          onRowClick={setSelectedBuyer}
        />

        <BuyerSlideOver
          buyer={selectedBuyer}
          onClose={() => setSelectedBuyer(null)}
        />

        {showAdd && canWrite && (
          <AddBuyerModal
            onClose={() => setShowAdd(false)}
            onCreated={() => { setShowAdd(false); void refetch(); }}
          />
        )}
      </main>
    </>
  );
}
