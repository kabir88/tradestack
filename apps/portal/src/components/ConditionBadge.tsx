function scoreColor(score: number): string {
  if (score >= 95) return 'bg-emerald-100 text-emerald-800';
  if (score >= 85) return 'bg-teal-100 text-teal-800';
  if (score >= 75) return 'bg-blue-100 text-blue-800';
  if (score >= 65) return 'bg-indigo-100 text-indigo-800';
  if (score >= 50) return 'bg-amber-100 text-amber-800';
  return 'bg-gray-100 text-gray-700';
}

export function ConditionBadge({ grade, score }: { grade: string; score: number }) {
  const cls = scoreColor(score);
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>
      {grade}
    </span>
  );
}
