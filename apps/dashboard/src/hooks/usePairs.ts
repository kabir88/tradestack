'use client';

import { useState, useEffect, useCallback } from 'react';
import { api, ApiError } from '@/lib/api';
import type { PairRow, Pagination } from '@/lib/types';

export interface PairFilters {
  status?: string;
  brandId?: string;
  conditionGrade?: string;
  sort?: string;
  page?: number;
}

interface PairsResult {
  pairs: PairRow[];
  pagination: Pagination;
}

export function usePairs(filters: PairFilters) {
  const [pairs, setPairs] = useState<PairRow[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetch = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filters.status) params.set('status', filters.status);
      if (filters.brandId) params.set('brandId', filters.brandId);
      if (filters.conditionGrade) params.set('conditionGrade', filters.conditionGrade);
      if (filters.sort) params.set('sort', filters.sort);
      if (filters.page) params.set('page', String(filters.page));

      const qs = params.toString();
      const result = await api.get<PairsResult>(`/inventory/pairs${qs ? `?${qs}` : ''}`);
      setPairs(result.pairs);
      setPagination(result.pagination);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load pairs');
    } finally {
      setLoading(false);
    }
  }, [filters.status, filters.brandId, filters.conditionGrade, filters.sort, filters.page]);

  useEffect(() => {
    void fetch();
  }, [fetch]);

  return { pairs, pagination, loading, error, refetch: fetch };
}
