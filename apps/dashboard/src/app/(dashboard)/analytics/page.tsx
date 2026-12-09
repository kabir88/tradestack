'use client';

import { useMemo } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { Topbar } from '@/components/layout/Topbar';
import { useAnalytics } from '@/hooks/useAnalytics';
import { businessDate, money, moneyCompact } from '@/lib/money';
import { useSchema } from '@/lib/schema';

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 px-5 py-4" style={{ borderRadius: '12px' }}>
      <p className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-1">{label}</p>
      <p className="text-2xl font-bold text-[#111827]">{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

const BUCKET_COLORS = [
  { bg: '#D1FAE5', text: '#065F46' },
  { bg: '#FEF3C7', text: '#92400E' },
  { bg: '#FFEDD5', text: '#9A3412' },
  { bg: '#FEE2E2', text: '#DC2626' },
];

export default function AnalyticsPage() {
  const schema = useSchema();
  const today = new Date().toISOString().split('T')[0]!;
  const thirtyDaysAgo = useMemo(() => {
    const d = new Date(); d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0]!;
  }, []);

  const { summary, aging, loading } = useAnalytics(thirtyDaysAgo, today);

  const revenueChart = useMemo(() => {
    if (!summary?.dailyRevenue) return [];
    const days: { label: string; revenue: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0]!;
      days.push({
        // Revenue is bucketed by UTC day, so label the same UTC day in the business's language.
        label: businessDate(`${key}T00:00:00Z`, { day: 'numeric', month: 'short', timeZone: 'UTC' }),
        revenue: summary.dailyRevenue[key] ?? 0,
      });
    }
    return days;
  }, [summary]);

  const topColorways = useMemo(() => {
    if (!summary?.topColorways) return [];
    const max = summary.topColorways[0]?.profit ?? 1;
    return summary.topColorways.map((c) => ({
      ...c,
      pct: Math.round((c.profit / max) * 100),
    }));
  }, [summary]);

  return (
    <>
      <Topbar title="Analytics" />
      <main className="flex-1 p-4 md:p-6 space-y-4 md:space-y-6">
        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <StatCard
            label="Total revenue"
            value={loading ? '—' : money(summary?.totalRevenue ?? 0)}
            sub="last 30 days"
          />
          <StatCard
            label="Gross profit"
            value={loading ? '—' : money(summary?.grossProfit ?? 0)}
            sub={loading ? undefined : `${(summary?.grossMarginPercent ?? 0).toFixed(1)}% margin`}
          />
          <StatCard
            label={`${schema.item_name_plural} sold`}
            value={loading ? '—' : String(summary?.pairsSold ?? 0)}
          />
          <StatCard
            label="Avg days to sell"
            value={loading ? '—' : `${summary?.avgDaysToSell ?? 0}d`}
          />
        </div>

        {/* Revenue chart */}
        <div className="bg-white rounded-xl border border-gray-200 p-5" style={{ borderRadius: '12px' }}>
          <h3 className="text-sm font-semibold text-[#111827] mb-4">Revenue — last 30 days</h3>
          {loading ? (
            <div className="h-48 bg-gray-50 rounded-xl animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={revenueChart} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#9CA3AF' }}
                  tickLine={false}
                  axisLine={false}
                  interval={4}
                />
                <YAxis
                  tickFormatter={(v: number) => moneyCompact(v)}
                  tick={{ fontSize: 10, fill: '#9CA3AF' }}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(v) => [money(Number(v)), 'Revenue']}
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E5E7EB' }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#D97706"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, fill: '#D97706' }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
          {/* Top colorways */}
          <div className="bg-white rounded-xl border border-gray-200 p-5" style={{ borderRadius: '12px' }}>
            <h3 className="text-sm font-semibold text-[#111827] mb-4">Top {schema.variant_name_plural.toLowerCase()} by profit</h3>
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-8 bg-gray-100 rounded animate-pulse" />
                ))}
              </div>
            ) : topColorways.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-6">No {schema.item_name_plural.toLowerCase()} sold yet</p>
            ) : (
              <div className="space-y-3">
                {topColorways.map((c, i) => (
                  <div key={i}>
                    <div className="flex justify-between items-baseline mb-1">
                      <span className="text-sm text-gray-700 truncate pr-2">{c.name}</span>
                      <span className="text-sm font-medium text-gray-900 shrink-0">{money(c.profit)}</span>
                    </div>
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#D97706] rounded-full"
                        style={{ width: `${c.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Capital at risk */}
          <div className="bg-white rounded-xl border border-gray-200 p-5" style={{ borderRadius: '12px' }}>
            <h3 className="text-sm font-semibold text-[#111827] mb-4">Capital at risk</h3>
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-12 bg-gray-100 rounded animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {aging.map((bucket, i) => {
                  const colors = BUCKET_COLORS[i] ?? BUCKET_COLORS[3]!;
                  return (
                    <div key={bucket.label} className="flex items-center justify-between p-3 rounded-xl" style={{ background: colors.bg }}>
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: colors.text }} />
                        <div>
                          <span className="text-sm font-medium" style={{ color: colors.text }}>{bucket.label}</span>
                          <span className="text-xs ml-2" style={{ color: colors.text }}>{bucket.pairCount} pair{bucket.pairCount !== 1 ? 's' : ''}</span>
                        </div>
                      </div>
                      <span className="text-sm font-bold" style={{ color: colors.text }}>
                        {money(bucket.capitalAtRisk)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Capital in inventory */}
        {!loading && summary && (
          <div className="bg-white rounded-xl border border-gray-200 px-5 py-4 flex items-center justify-between" style={{ borderRadius: '12px' }}>
            <div>
              <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Capital in inventory</p>
              <p className="text-xl font-bold text-[#111827] mt-0.5">{money(summary.capitalInInventory)}</p>
            </div>
            <p className="text-xs text-gray-400">Total cost of unsold {schema.item_name_plural.toLowerCase()}</p>
          </div>
        )}
      </main>
    </>
  );
}
