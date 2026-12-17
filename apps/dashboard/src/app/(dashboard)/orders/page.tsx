'use client';

import { useState } from 'react';
import Link from 'next/link';
import { IconPlus } from '@tabler/icons-react';
import { Topbar } from '@/components/layout/Topbar';
import { OrderTable } from '@/components/orders/OrderTable';
import { OrderSlideOver } from '@/components/orders/OrderSlideOver';
import { useOrders } from '@/hooks/useOrders';
import { api } from '@/lib/api';
import type { OrderRow } from '@/lib/types';
import { usePermission } from '@/lib/permissions';
import { PERM } from '@tradestack/types';
import { money } from '@/lib/money';

function StatCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 px-5 py-4" style={{ borderRadius: '12px' }}>
      <p className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-1">{label}</p>
      <p className={`text-2xl font-bold ${color ?? 'text-[#111827]'}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function OrdersPage() {
  const canViewFinancials = usePermission(PERM.ORDERS_FINANCIALS);
  const canSell = usePermission(PERM.ORDERS_CONFIRM);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<OrderRow | null>(null);

  const { orders, pagination, loading, error, refetch } = useOrders({ status: statusFilter || undefined, page });
  const { orders: allOrders } = useOrders({});

  const totalRevenue = allOrders.filter((o) => o.paymentStatus === 'PAID').reduce((sum, o) => sum + o.totalAmount, 0);
  const pendingCount = allOrders.filter((o) => o.status === 'PENDING').length;
  const paidCount = allOrders.filter((o) => o.paymentStatus === 'PAID').length;
  const owedCount = allOrders.filter((o) => o.paymentStatus === 'UNPAID' || o.paymentStatus === 'PARTIAL').length;

  async function handleStatusChange(id: string, status: 'CONFIRMED' | 'CANCELLED' | 'DISPATCHED') {
    const endpoint = status === 'CONFIRMED'
      ? `/orders/${id}/confirm`
      : status === 'DISPATCHED'
      ? `/orders/${id}/dispatch`
      : `/orders/${id}/cancel`;
    await api.patch(endpoint, {});
    void refetch();
    setSelectedOrder(null);
  }

  return (
    <>
      <Topbar title="Orders" />
      <main className="flex-1 p-4 md:p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6">
          <StatCard label="Total orders" value={loading ? '—' : String(allOrders.length)} />
          <StatCard label="Pending" value={loading ? '—' : String(pendingCount)} color="text-[#D97706]" />
          <StatCard label="Paid" value={loading ? '—' : String(paidCount)} color="text-emerald-600" sub={owedCount ? `${owedCount} still owe money` : undefined} />
          {canViewFinancials && (
            <StatCard label="Revenue" value={loading ? '—' : money(totalRevenue)} sub="from paid orders" />
          )}
        </div>

        <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
          <div className="flex gap-1 bg-gray-100 p-1 rounded-xl overflow-x-auto max-w-full shrink-0">
            {[
              { label: 'All', value: '' },
              { label: 'Pending', value: 'PENDING' },
              { label: 'Confirmed', value: 'CONFIRMED' },
              { label: 'Paid', value: 'PAID' },
              { label: 'Dispatched', value: 'DISPATCHED' },
              { label: 'Completed', value: 'DELIVERED' },
              { label: 'Cancelled', value: 'CANCELLED' },
            ].map((tab) => (
              <button
                key={tab.value}
                onClick={() => { setStatusFilter(tab.value); setPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  statusFilter === tab.value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            {pagination && (
              <p className="text-sm text-gray-500">{pagination.total} order{pagination.total !== 1 ? 's' : ''}</p>
            )}
            {canSell && (
              <Link href="/sell" className="inline-flex items-center gap-1.5 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium px-3.5 py-2 rounded-lg">
                <IconPlus size={16} /> New sale
              </Link>
            )}
          </div>
        </div>

        <OrderTable
          orders={orders}
          pagination={pagination}
          loading={loading}
          error={error}
          onPageChange={setPage}
          onRowClick={setSelectedOrder}
          onStatusChange={(id, status) => { void handleStatusChange(id, status as 'CONFIRMED' | 'CANCELLED' | 'DISPATCHED'); }}
        />

        <OrderSlideOver
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={() => { void refetch(); setSelectedOrder(null); }}
          onPaid={() => { void refetch(); }}
        />
      </main>
    </>
  );
}
