const GRADE_COLOR: Record<string, string> = {
  DS:     'bg-emerald-100 text-emerald-800',
  VNDS:   'bg-teal-100 text-teal-800',
  '9/10': 'bg-blue-100 text-blue-800',
  '8/10': 'bg-indigo-100 text-indigo-800',
  '7/10': 'bg-amber-100 text-amber-800',
  '6/10': 'bg-orange-100 text-orange-800',
  '5/10': 'bg-red-100 text-red-800',
};

export function ConditionBadge({ grade }: { grade: string }) {
  const cls = GRADE_COLOR[grade] ?? 'bg-gray-100 text-gray-700';
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>
      {grade}
    </span>
  );
}
