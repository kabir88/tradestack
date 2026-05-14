'use client';

import { useState } from 'react';
import { MdCheckCircle, MdCancel, MdExpandMore, MdExpandLess, MdOpenInNew } from 'react-icons/md';
import { OrderStatusBadge } from './OrderStatusBadge';
import type { OrderRow, Pagination, OrderStatus } from '@/lib/types';

function formatNGN(n: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
}
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function shortRef(id: string) {
  return id.slice(0, 8).toUpperCase();
}

interface Props {
  orders: OrderRow[];
  pagination: Pagination | null;
  loading: boolean;
  error: string;
  onPageChange: (page: number) => void;
  onStatusChange: (id: string, newStatus: 'CONFIRMED' | 'CANCELLED') => void;
}

export function OrderTable({ orders, pagination, loading, error, onPageChange, onStatusChange }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [actioning, setActioning] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4 border-b border-gray-100 last:border-0 animate-pulse">
            <div className="flex-1 space-y-2">
              <div className="h-3.5 bg-gray-100 rounded w-40" />
              <div className="h-3 bg-gray-100 rounded w-56" />
            </div>
            <div className="h-5 bg-gray-100 rounded-full w-20" />
            <div className="h-3.5 bg-gray-100 rounded w-24" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center text-red-700 text-sm">{error}</div>
    );
  }

  if (!orders.length) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-14 text-center">
        <p className="text-4xl mb-3">📋</p>
        <h3 className="text-gray-900 font-medium mb-1">No orders yet</h3>
        <p className="text-gray-500 text-sm">Orders from your buyer portal will appear here</p>
      </div>
    );
  }

  async function handleAction(id: string, action: 'CONFIRMED' | 'CANCELLED') {
    setActioning(id);
    try { onStatusChange(id, action); }
    finally { setActioning(null); }
  }

  return (
    <div>
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] gap-4 px-5 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium text-gray-500 uppercase tracking-wide">
          <span>Buyer</span>
          <span>Ref</span>
          <span>Items / Total</span>
          <span>Status</span>
          <span>Placed</span>
          <span />
        </div>

        {orders.map((order) => {
          const isExpanded = expanded === order.id;
          const isPending = order.status === 'PENDING';
          const isActioning = actioning === order.id;

          return (
            <div key={order.id} className="border-b border-gray-100 last:border-0">
              {/* Main row */}
              <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] gap-4 items-center px-5 py-3.5 hover:bg-gray-50 transition-colors">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{order.buyer.name}</p>
                  <p className="text-xs text-gray-400 font-mono">{order.buyer.whatsappNumber}</p>
                </div>
                <span className="text-xs font-mono text-gray-600">{shortRef(order.id)}</span>
                <div>
                  <p className="text-sm font-medium text-gray-900">{formatNGN(order.totalAmount)}</p>
                  <p className="text-xs text-gray-500">{order.itemCount} pair{order.itemCount !== 1 ? 's' : ''}</p>
                </div>
                <OrderStatusBadge status={order.status as OrderStatus} />
                <span className="text-xs text-gray-500">{formatDate(order.placedAt)}</span>

                {/* Actions */}
                <div className="flex items-center gap-1.5">
                  {isPending && (
                    <>
                      <button
                        onClick={() => { void handleAction(order.id, 'CONFIRMED'); }}
                        disabled={isActioning}
                        title="Confirm order"
                        className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 disabled:opacity-40 transition-colors"
                      >
                        <MdCheckCircle className="text-lg" />
                      </button>
                      <button
                        onClick={() => { void handleAction(order.id, 'CANCELLED'); }}
                        disabled={isActioning}
                        title="Cancel order"
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 disabled:opacity-40 transition-colors"
                      >
                        <MdCancel className="text-lg" />
                      </button>
                    </>
                  )}
                  {order.paymentUrl && (
                    <a
                      href={order.paymentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Payment link"
                      className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-50 transition-colors"
                    >
                      <MdOpenInNew className="text-base" />
                    </a>
                  )}
                  <button
                    onClick={() => setExpanded(isExpanded ? null : order.id)}
                    className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 transition-colors"
                  >
                    {isExpanded ? <MdExpandLess className="text-lg" /> : <MdExpandMore className="text-lg" />}
                  </button>
                </div>
              </div>

              {/* Expanded detail */}
              {isExpanded && (
                <div className="px-5 pb-4 pt-1 bg-gray-50 border-t border-gray-100 text-sm space-y-2">
                  {order.deliveryAddress && (
                    <p className="text-gray-600"><span className="font-medium text-gray-700">Delivery: </span>{order.deliveryAddress}</p>
                  )}
                  {order.notes && (
                    <p className="text-gray-600"><span className="font-medium text-gray-700">Notes: </span>{order.notes}</p>
                  )}
                  {order.confirmedAt && (
                    <p className="text-gray-500 text-xs">Confirmed {formatDate(order.confirmedAt)}</p>
                  )}
                  {order.paidAt && (
                    <p className="text-gray-500 text-xs">Paid {formatDate(order.paidAt)} · {formatNGN(order.amountPaid)} received</p>
                  )}
                  {!order.deliveryAddress && !order.notes && !order.confirmedAt && !order.paidAt && (
                    <p className="text-gray-400 text-xs">No additional details</p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      {pagination && pagination.total_pages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-gray-500">
            {pagination.total} orders · page {pagination.page} of {pagination.total_pages}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => onPageChange(pagination.page - 1)}
              disabled={pagination.page === 1}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-colors"
            >
              Previous
            </button>
            <button
              onClick={() => onPageChange(pagination.page + 1)}
              disabled={pagination.page === pagination.total_pages}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
