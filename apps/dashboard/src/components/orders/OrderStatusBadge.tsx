import type { OrderStatus } from '@/lib/types';

const CONFIG: Record<OrderStatus, { label: string; cls: string }> = {
  PENDING:    { label: 'Pending',    cls: 'bg-amber-50 text-amber-700 ring-amber-200' },
  CONFIRMED:  { label: 'Confirmed',  cls: 'bg-blue-50 text-blue-700 ring-blue-200' },
  PAID:       { label: 'Paid',       cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  DISPATCHED: { label: 'Dispatched', cls: 'bg-purple-50 text-purple-700 ring-purple-200' },
  DELIVERED:  { label: 'Delivered',  cls: 'bg-gray-100 text-gray-600 ring-gray-200' },
  CANCELLED:  { label: 'Cancelled',  cls: 'bg-red-50 text-red-600 ring-red-200' },
  REFUNDED:   { label: 'Refunded',   cls: 'bg-gray-100 text-gray-500 ring-gray-200' },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { label, cls } = CONFIG[status] ?? CONFIG.PENDING;
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}>
      {label}
    </span>
  );
}
