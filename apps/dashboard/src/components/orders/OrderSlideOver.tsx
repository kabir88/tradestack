'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { IconX, IconCheck, IconBan, IconTruck, IconLink, IconCash, IconReceipt } from '@tabler/icons-react';
import { OrderStatusBadge } from './OrderStatusBadge';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/components/Toast';
import type { OrderRow, OrderStatus } from '@/lib/types';
import { usePermission } from '@/lib/permissions';
import { PERM } from '@tradestack/types';
import { businessDate, money, phone } from '@/lib/money';
import { CHANNEL_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_STYLE, customerLabel, orderLabel, type SaleDetail } from '@/lib/sales';
import { RecordPaymentModal } from '@/components/sales/RecordPaymentModal';

function formatDate(iso: string) {
  return businessDate(iso, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

interface Props {
  order: OrderRow | null;
  onClose: () => void;
  onStatusChange: (id: string, newStatus: 'CONFIRMED' | 'CANCELLED' | 'DISPATCHED') => void;
  /** Called after a payment is recorded, with the order's new totals. */
  onPaid?: (order: SaleDetail) => void;
}

export function OrderSlideOver({ order, onClose, onStatusChange, onPaid }: Props) {
  const { success, error: toastError } = useToast();
  const canConfirm = usePermission(PERM.ORDERS_CONFIRM);
  const canDispatch = usePermission(PERM.ORDERS_DISPATCH);
  const canViewFinancials = usePermission(PERM.ORDERS_FINANCIALS);
  const [detail, setDetail] = useState<SaleDetail | null>(null);
  const [paying, setPaying] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [actioning, setActioning] = useState(false);

  useEffect(() => {
    if (!order) { setDetail(null); return; }
    setLoadingDetail(true);
    api.get<SaleDetail>(`/sales/${order.id}`)
      .then(setDetail)
      .catch(() => setDetail(null))
      .finally(() => setLoadingDetail(false));
  }, [order?.id]);

  if (!order) return null;

  const current = order;
  const isPending = order.status === 'PENDING';
  const isConfirmed = order.status === 'CONFIRMED' || order.status === 'PAID';
  const items = detail?.order_item ?? [];
  const payments = detail?.payment ?? [];
  const total = Number(detail?.totalAmount ?? order.totalAmount);
  const paid = Number(detail?.amountPaid ?? order.amountPaid);
  const balance = Math.max(total - paid, 0);
  const paymentStatus = detail?.paymentStatus ?? order.paymentStatus;
  const canRecordPayment = canConfirm && balance > 0 && order.status !== 'CANCELLED' && order.status !== 'REFUNDED';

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
            <p className="text-xs text-gray-400">
              <span className="font-mono">{orderLabel(order)}</span> · {CHANNEL_LABELS[order.channel] ?? order.channel}
            </p>
            <h2 className="text-base font-semibold text-[#111827] mt-0.5">{customerLabel(order)}</h2>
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
          {/* Customer */}
          {order.buyer && (
            <section>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Customer</p>
              <p className="text-sm font-medium text-gray-900">{order.buyer.name}</p>
              <a
                href={`https://wa.me/${order.buyer.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-emerald-600 hover:text-emerald-700 font-mono"
              >
                {phone(order.buyer.whatsappNumber)}
              </a>
            </section>
          )}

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
                Items ({items.reduce((n, i) => n + i.quantity, 0)})
              </p>
              <div className="divide-y divide-gray-100 bg-gray-50 rounded-xl">
                {items.map((item) => (
                  <div key={item.id} className="flex items-start gap-3 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-gray-900 truncate">{item.description ?? item.pair?.internalRef ?? 'Item'}</p>
                      <p className="text-xs text-gray-500">
                        {item.quantity} × {money(item.unitPrice ?? item.price)}
                        {Number(item.discount) > 0 && <> · −{money(item.discount)}</>}
                      </p>
                    </div>
                    <span className="text-sm font-medium text-gray-900 shrink-0">{money(item.lineTotal ?? item.price)}</span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Summary */}
          {canViewFinancials && (
            <section>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Payment</p>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${PAYMENT_STATUS_STYLE[paymentStatus].className}`}>
                  {PAYMENT_STATUS_STYLE[paymentStatus].label}
                </span>
              </div>
              <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                {detail && Number(detail.discountTotal) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Discount</span>
                    <span className="text-gray-700">−{money(detail.discountTotal)}</span>
                  </div>
                )}
                {detail && Number(detail.taxTotal) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Tax</span>
                    <span className="text-gray-700">{money(detail.taxTotal)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Total</span>
                  <span className="font-medium text-gray-900">{money(total)}</span>
                </div>
                {payments.map((p) => (
                  <div key={p.id} className="flex justify-between text-sm">
                    <span className="text-gray-500">
                      {PAYMENT_METHOD_LABELS[p.method] ?? p.method} · {businessDate(p.paidAt, { day: 'numeric', month: 'short' })}
                    </span>
                    <span className="font-medium text-emerald-600">{money(p.amount)}</span>
                  </div>
                ))}
                {payments.length === 0 && paid > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Paid</span>
                    <span className="font-medium text-emerald-600">{money(paid)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm pt-1 border-t border-gray-200">
                  <span className="text-gray-500">Still owed</span>
                  <span className={`font-medium ${balance > 0 ? 'text-red-600' : 'text-gray-400'}`}>{money(balance)}</span>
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
          {canRecordPayment && (
            <button
              onClick={() => setPaying(true)}
              className="w-full flex items-center justify-center gap-2 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium py-2.5 rounded-md transition-colors"
            >
              <IconCash size={16} />
              Record payment
            </button>
          )}
          <Link
            href={`/sales/${order.id}`}
            className="w-full flex items-center justify-center gap-2 border border-gray-200 text-gray-600 hover:bg-gray-50 text-sm font-medium py-2.5 rounded-md transition-colors"
          >
            <IconReceipt size={16} />
            Receipt
          </Link>
          {canViewFinancials && order.channel !== 'PHYSICAL' && balance > 0 && (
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

      {paying && (
        <RecordPaymentModal
          orderId={order.id}
          orderLabel={orderLabel(order)}
          balanceDue={balance}
          onClose={() => setPaying(false)}
          onSaved={(updated) => {
            setPaying(false);
            setDetail(updated);
            success('Payment recorded');
            onPaid?.(updated);
          }}
        />
      )}
    </>
  );
}
