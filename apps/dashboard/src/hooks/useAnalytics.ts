'use client';

import { useState, useEffect, useCallback } from 'react';
import { api, ApiError } from '@/lib/api';

export interface AnalyticsSummary {
  totalRevenue: number;
  totalCost: number;
  grossProfit: number;
  grossMarginPercent: number;
  pairsSold: number;
  avgDaysToSell: number;
  capitalInInventory: number;
  topColorways: Array<{ colorwayId: string; name: string; profit: number; pairsSold: number }>;
  dailyRevenue: Record<string, number>;
}

export interface AgingBucket {
  label: string;
  pairCount: number;
  capitalAtRisk: number;
}

export function useAnalytics(from: string, to: string) {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [aging, setAging] = useState<AgingBucket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetch = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sum, age] = await Promise.all([
        api.get<AnalyticsSummary>(`/analytics/summary?from=${from}&to=${to}`),
        api.get<AgingBucket[]>('/analytics/inventory-aging'),
      ]);
      setSummary(sum);
      setAging(age);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => { void fetch(); }, [fetch]);

  return { summary, aging, loading, error, refetch: fetch };
}
