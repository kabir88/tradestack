import type { PairStatus } from '@/lib/types';

const CONFIG: Record<PairStatus, { label: string; cls: string }> = {
  AVAILABLE:  { label: 'Available',  cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  RESERVED:   { label: 'Reserved',   cls: 'bg-amber-50 text-amber-700 ring-amber-200' },
  CONSIGNED:  { label: 'Consigned',  cls: 'bg-blue-50 text-blue-700 ring-blue-200' },
  SOLD:       { label: 'Sold',       cls: 'bg-gray-100 text-gray-500 ring-gray-200' },
  RETURNED:   { label: 'Returned',   cls: 'bg-red-50 text-red-700 ring-red-200' },
};

export function PairStatusBadge({ status }: { status: PairStatus }) {
  const { label, cls } = CONFIG[status] ?? CONFIG.AVAILABLE;
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}>
      {label}
    </span>
  );
}
