'use client';

import { useEffect, useState } from 'react';
import { IconX, IconCheck, IconBan, IconTruck, IconLink } from '@tabler/icons-react';
import { OrderStatusBadge } from './OrderStatusBadge';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/components/Toast';
import type { OrderRow, OrderStatus } from '@/lib/types';
import { usePermission } from '@/lib/permissions';
import { PERM } from '@tradestack/types';

function formatNGN(n: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
}
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

interface OrderItem {
  id: string;
  askingPrice: number;
  pair: {
    id: string;
    internalRef: string;
    sizeUs: number;
    conditionGrade: string;
    colorway: { name: string; model: { name: string; brand: { name: string } } };
    photo: Array<{ url: string; sortOrder: number; isAuthPhoto: boolean }>;
  };
}

interface OrderDetail extends OrderRow {
  order_item?: OrderItem[];
  buyer: OrderRow['buyer'] & { email?: string | null; city?: string | null };
}

interface Props {
  order: OrderRow | null;
  onClose: () => void;
  onStatusChange: (id: string, newStatus: 'CONFIRMED' | 'CANCELLED' | 'DISPATCHED') => void;
}

export function OrderSlideOver({ order, onClose, onStatusChange }: Props) {
  const { success, error: toastError } = useToast();
  const canConfirm = usePermission(PERM.ORDERS_CONFIRM);
  const canDispatch = usePermission(PERM.ORDERS_DISPATCH);
  const canViewFinancials = usePermission(PERM.ORDERS_FINANCIALS);
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [actioning, setActioning] = useState(false);

  useEffect(() => {
    if (!order) { setDetail(null); return; }
    setLoadingDetail(true);
    api.get<OrderDetail>(`/orders/${order.id}/detail`)
      .then(setDetail)
      .catch(() => setDetail(null))
      .finally(() => setLoadingDetail(false));
  }, [order?.id]);

  if (!order) return null;

  const current = detail ?? order;
  const isPending = current.status === 'PENDING';
  const isConfirmed = current.status === 'CONFIRMED' || current.status === 'PAID';
  const items = detail?.order_item ?? [];

  async function handleAction(action: 'CONFIRMED' | 'CANCELLED' | 'DISPATCHED') {
    if (!order) return;
    setActioning(true);
    try {
      const endpoint = action === 'CONFIRMED'
        ? `/orders/${order.id}/confirm`
        : action === 'DISPATCHED'
        ? `/orders/${order.id}/dispatch`
        : `/orders/${order.id}/cancel`;
      await api.patch(endpoint, {});
      success(`Order ${action.toLowerCase()}`);
      onStatusChange(order.id, action);
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Action failed');
    } finally {
      setActioning(false);
    }
  }

  async function handlePaymentLink() {
    if (!order) return;
    setActioning(true);
    try {
      const result = await api.post<{ paymentUrl: string }>(`/orders/${order.id}/payment-link`, {});
      window.open(result.paymentUrl, '_blank');
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to generate link');
    } finally {
      setActioning(false);
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/20 z-40 transition-opacity" onClick={onClose} />

      <div className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[400px] bg-white shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <div>
            <p className="text-xs text-gray-400 font-mono">{order.id.slice(0, 8).toUpperCase()}</p>
            <h2 className="text-base font-semibold text-[#111827] mt-0.5">{current.buyer.name}</h2>
          </div>
          <div className="flex items-center gap-3">
            <OrderStatusBadge status={current.status as OrderStatus} />
            <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 transition-colors">
              <IconX size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Buyer */}
          <section>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Buyer</p>
            <p className="text-sm font-medium text-gray-900">{current.buyer.name}</p>
            <a
              href={`https://wa.me/${current.buyer.whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-emerald-600 hover:text-emerald-700 font-mono"
            >
              {current.buyer.whatsappNumber}
            </a>
            {detail?.buyer.city && (
              <p className="text-xs text-gray-400 mt-0.5">{detail.buyer.city}</p>
            )}
          </section>

          {/* Order items */}
          {loadingDetail ? (
            <section>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Items</p>
              <div className="space-y-2">
                {[1,2].map((i) => <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />)}
              </div>
            </section>
          ) : items.length > 0 ? (
            <section>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
                Items ({items.length})
              </p>
              <div className="space-y-2">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 bg-gray-50 rounded-xl p-3">
                    <div className="w-10 h-10 bg-amber-50 rounded-lg flex items-center justify-center shrink-0">
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 text-amber-400"><path d="M4 18h12a4 4 0 0 0 4-4v-1a4 4 0 0 0-4-4H8l-4 5v4z"/><path d="M8 9V7a3 3 0 0 1 6 0v2"/></svg>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-gray-900 truncate">
                        {item.pair.colorway.model.brand.name} {item.pair.colorway.model.name}
                      </p>
                      <p className="text-xs text-gray-500 truncate">{item.pair.colorway.name}</p>
                      <p className="text-xs text-gray-400">
                        US {item.pair.sizeUs} · {item.pair.conditionGrade} · <span className="font-mono">{item.pair.internalRef}</span>
                      </p>
                    </div>
                    <span className="text-xs font-medium text-gray-900 shrink-0">
                      {formatNGN(item.askingPrice)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Summary */}
          {canViewFinancials && (
            <section>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Summary</p>
              <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Total</span>
                  <span className="font-medium text-gray-900">{formatNGN(current.totalAmount)}</span>
                </div>
                {current.amountPaid > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Paid</span>
                    <span className="font-medium text-emerald-600">{formatNGN(current.amountPaid)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm pt-1 border-t border-gray-200">
                  <span className="text-gray-500">Balance</span>
                  <span className={`font-medium ${current.totalAmount - current.amountPaid > 0 ? 'text-red-600' : 'text-gray-400'}`}>
                    {formatNGN(current.totalAmount - current.amountPaid)}
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* Timeline */}
          <section>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Timeline</p>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Placed</span>
                <span className="text-gray-700">{formatDate(current.placedAt)}</span>
              </div>
              {current.confirmedAt && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Confirmed</span>
                  <span className="text-gray-700">{formatDate(current.confirmedAt)}</span>
                </div>
              )}
              {current.paidAt && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Paid</span>
                  <span className="text-emerald-600">{formatDate(current.paidAt)}</span>
                </div>
              )}
            </div>
          </section>

          {current.deliveryAddress && (
            <section>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Delivery</p>
              <p className="text-sm text-gray-700">{current.deliveryAddress}</p>
            </section>
          )}
          {current.notes && (
            <section>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Notes</p>
              <p className="text-sm text-gray-700">{current.notes}</p>
            </section>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-5 py-4 border-t border-gray-200 space-y-2">
          {isPending && canConfirm && (
            <div className="flex gap-2">
              <button
                disabled={actioning}
                onClick={() => { void handleAction('CONFIRMED'); }}
                className="flex-1 flex items-center justify-center gap-2 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium py-2.5 rounded-md transition-colors disabled:opacity-50"
              >
                <IconCheck size={16} />
                Confirm
              </button>
              <button
                disabled={actioning}
                onClick={() => { void handleAction('CANCELLED'); }}
                className="flex items-center justify-center gap-2 border border-red-200 text-red-600 hover:bg-red-50 text-sm font-medium px-4 py-2.5 rounded-md transition-colors disabled:opacity-50"
              >
                <IconBan size={16} />
                Cancel
              </button>
            </div>
          )}
          {isConfirmed && canDispatch && (
            <button
              disabled={actioning}
              onClick={() => { void handleAction('DISPATCHED'); }}
              className="w-full flex items-center justify-center gap-2 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium py-2.5 rounded-md transition-colors disabled:opacity-50"
            >
              <IconTruck size={16} />
              Mark dispatched
            </button>
          )}
          {canViewFinancials && (
            <button
              disabled={actioning}
              onClick={() => { void handlePaymentLink(); }}
              className="w-full flex items-center justify-center gap-2 border border-gray-200 text-gray-600 hover:bg-gray-50 text-sm font-medium py-2.5 rounded-md transition-colors disabled:opacity-50"
            >
              <IconLink size={16} />
              {current.paymentUrl ? 'Open payment link' : 'Generate payment link'}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
