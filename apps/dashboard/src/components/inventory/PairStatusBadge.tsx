import type { PairStatus } from '@/lib/types';

const CONFIG: Record<PairStatus, { label: string; cls: string }> = {
  AVAILABLE: { label: 'Available', cls: 'bg-[#D1FAE5] text-[#065F46]' },
  RESERVED:  { label: 'Reserved',  cls: 'bg-[#FEF3C7] text-[#92400E]' },
  CONSIGNED: { label: 'Consigned', cls: 'bg-[#DBEAFE] text-[#1E40AF]' },
  SOLD:      { label: 'Sold',      cls: 'bg-[#F3F4F6] text-[#374151]' },
  RETURNED:  { label: 'Returned',  cls: 'bg-red-50 text-red-700' },
};

export function PairStatusBadge({ status }: { status: PairStatus }) {
  const { label, cls } = CONFIG[status] ?? CONFIG.AVAILABLE;
  return (
    <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${cls}`}>
      {label}
    </span>
  );
}
