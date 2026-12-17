'use client';

import { IconChevronRight } from '@tabler/icons-react';
import { OrderStatusBadge } from './OrderStatusBadge';
import type { OrderRow, Pagination, OrderStatus } from '@/lib/types';
import { businessDate, money, phone } from '@/lib/money';
import { CHANNEL_LABELS, PAYMENT_STATUS_STYLE, customerLabel, orderLabel } from '@/lib/sales';

function formatDate(iso: string) {
  return businessDate(iso, { day: 'numeric', month: 'short', year: 'numeric' });
}

interface Props {
  orders: OrderRow[];
  pagination: Pagination | null;
  loading: boolean;
  error: string;
  onPageChange: (page: number) => void;
  onRowClick: (order: OrderRow) => void;
  onStatusChange: (id: string, newStatus: 'CONFIRMED' | 'CANCELLED') => void;
}

export function OrderTable({ orders, pagination, loading, error, onPageChange, onRowClick }: Props) {
  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4 border-b border-gray-100 last:border-0 animate-pulse">
            <div className="flex-1 space-y-2">
              <div className="h-3.5 bg-gray-100 rounded w-40" />
              <div className="h-3 bg-gray-100 rounded w-56" />
            </div>
            <div className="h-5 bg-gray-100 rounded w-20" />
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
        <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7 text-gray-400"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="13" y2="16"/></svg>
        </div>
        <h3 className="text-gray-900 font-medium mb-1">No orders yet</h3>
        <p className="text-gray-500 text-sm">Orders from your online store will appear here</p>
      </div>
    );
  }

  return (
    <div>
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="hidden md:grid grid-cols-[80px_2fr_100px_130px_110px_100px_32px] gap-4 px-5 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium text-gray-500 uppercase tracking-wide">
          <span>Order</span>
          <span>Customer</span>
          <span>Items</span>
          <span>Total</span>
          <span>Status</span>
          <span>Date</span>
          <span />
        </div>

        {orders.map((order) => (
          <button
            key={order.id}
            onClick={() => onRowClick(order)}
            className="w-full text-left flex md:grid md:grid-cols-[80px_2fr_100px_130px_110px_100px_32px] gap-4 items-center px-5 py-3.5 border-b border-gray-100 last:border-0 hover:bg-[#FFFBEB] transition-colors group"
          >
            <span className="text-xs font-mono text-gray-500 hidden md:block">{orderLabel(order)}</span>
            <div className="flex-1 md:flex-none min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{customerLabel(order)}</p>
              <p className="text-xs text-gray-400 truncate">
                {order.buyer ? <span className="font-mono">{phone(order.buyer.whatsappNumber)}</span> : (CHANNEL_LABELS[order.channel] ?? order.channel)}
              </p>
            </div>
            <span className="hidden md:block text-sm text-gray-600">
              {order.itemCount} item{order.itemCount !== 1 ? 's' : ''}
            </span>
            <span className="hidden md:block">
              <span className="block text-sm font-medium text-gray-900">{money(order.totalAmount)}</span>
              {order.paymentStatus !== 'PAID' && (
                <span className={`inline-block mt-0.5 text-[11px] font-medium px-1.5 py-0.5 rounded ${PAYMENT_STATUS_STYLE[order.paymentStatus].className}`}>
                  {PAYMENT_STATUS_STYLE[order.paymentStatus].label}
                </span>
              )}
            </span>
            <span className="hidden md:block">
              <OrderStatusBadge status={order.status as OrderStatus} />
            </span>
            <span className="hidden md:block text-xs text-gray-500">{formatDate(order.placedAt)}</span>
            <IconChevronRight size={16} className="shrink-0 text-gray-300 group-hover:text-[#D97706] transition-colors" />
          </button>
        ))}
      </div>

      {pagination && pagination.total_pages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-gray-500">
            {pagination.total} orders · page {pagination.page} of {pagination.total_pages}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => onPageChange(pagination.page - 1)}
              disabled={pagination.page === 1}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50"
            >
              Previous
            </button>
            <button
              onClick={() => onPageChange(pagination.page + 1)}
              disabled={pagination.page === pagination.total_pages}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
