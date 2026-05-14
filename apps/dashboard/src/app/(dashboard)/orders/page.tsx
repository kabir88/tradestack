'use client';

import { useState } from 'react';
import { Topbar } from '@/components/layout/Topbar';
import { OrderTable } from '@/components/orders/OrderTable';
import { useOrders } from '@/hooks/useOrders';

type Tab = { label: string; value: string };

const TABS: Tab[] = [
  { label: 'All', value: '' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Confirmed', value: 'CONFIRMED' },
  { label: 'Paid', value: 'PAID' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

export default function OrdersPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const { orders, pagination, loading, error, refetch } = useOrders({
    status: statusFilter || undefined,
    page,
  });

  function handleTabChange(value: string) {
    setStatusFilter(value);
    setPage(1);
  }

  return (
    <>
      <Topbar title="Orders" />
      <main className="flex-1 p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Orders</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {pagination ? `${pagination.total} order${pagination.total !== 1 ? 's' : ''}` : 'Loading…'}
            </p>
          </div>
        </div>

        {/* Status tabs */}
        <div className="flex gap-1 mb-5 bg-gray-100 p-1 rounded-xl w-fit">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => handleTabChange(tab.value)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                statusFilter === tab.value
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <OrderTable
          orders={orders}
          pagination={pagination}
          loading={loading}
          error={error}
          onPageChange={setPage}
          onStatusChange={(id, status) => {
            void (async () => {
              const endpoint = status === 'CONFIRMED' ? `/orders/${id}/confirm` : `/orders/${id}/cancel`;
              const { api } = await import('@/lib/api');
              await api.patch(endpoint, {});
              void refetch();
            })();
          }}
        />
      </main>
    </>
  );
}
