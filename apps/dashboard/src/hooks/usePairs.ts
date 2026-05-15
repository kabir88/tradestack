'use client';

import { useState, useEffect, useCallback } from 'react';
import { api, ApiError } from '@/lib/api';
import type { PairRow, Pagination } from '@/lib/types';

export interface PairFilters {
  search?: string;
  // Status
  status?: string;
  statuses?: string[];
  // Catalog
  brandId?: string;
  modelId?: string;
  colorwayId?: string;
  // Condition
  conditionGrade?: string;
  conditionGrades?: string[];
  // Size
  sizeUs?: number;
  sizeUsMin?: number;
  sizeUsMax?: number;
  // Price
  askingPriceMin?: number;
  askingPriceMax?: number;
  // Days held
  daysHeldMin?: number;
  daysHeldMax?: number;
  // Source
  sourceId?: string;
  sourceIds?: string[];
  // Special
  photosNeeded?: boolean;
  // Sort & pagination
  sort?: string;
  page?: number;
  per_page?: number;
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
      if (filters.search)         params.set('search', filters.search);
      if (filters.status)         params.set('status', filters.status);
      if (filters.statuses?.length) params.set('statuses', filters.statuses.join(','));
      if (filters.brandId)        params.set('brandId', filters.brandId);
      if (filters.modelId)        params.set('modelId', filters.modelId);
      if (filters.colorwayId)     params.set('colorwayId', filters.colorwayId);
      if (filters.conditionGrade) params.set('conditionGrade', filters.conditionGrade);
      if (filters.conditionGrades?.length) params.set('conditionGrades', filters.conditionGrades.join(','));
      if (filters.sizeUs != null) params.set('sizeUs', String(filters.sizeUs));
      if (filters.sizeUsMin != null) params.set('sizeUsMin', String(filters.sizeUsMin));
      if (filters.sizeUsMax != null) params.set('sizeUsMax', String(filters.sizeUsMax));
      if (filters.askingPriceMin != null) params.set('askingPriceMin', String(filters.askingPriceMin));
      if (filters.askingPriceMax != null) params.set('askingPriceMax', String(filters.askingPriceMax));
      if (filters.daysHeldMin != null) params.set('daysHeldMin', String(filters.daysHeldMin));
      if (filters.daysHeldMax != null) params.set('daysHeldMax', String(filters.daysHeldMax));
      if (filters.sourceId)       params.set('sourceId', filters.sourceId);
      if (filters.sourceIds?.length) params.set('sourceIds', filters.sourceIds.join(','));
      if (filters.photosNeeded)   params.set('photosNeeded', 'true');
      if (filters.sort)           params.set('sort', filters.sort);
      if (filters.page)           params.set('page', String(filters.page));
      if (filters.per_page)       params.set('per_page', String(filters.per_page));

      const qs = params.toString();
      const result = await api.get<PairsResult>(`/inventory/pairs${qs ? `?${qs}` : ''}`);
      setPairs(result.pairs);
      setPagination(result.pagination);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load pairs');
    } finally {
      setLoading(false);
    }
  }, [
    filters.search, filters.status, filters.statuses, filters.brandId, filters.modelId,
    filters.colorwayId, filters.conditionGrade, filters.conditionGrades,
    filters.sizeUs, filters.sizeUsMin, filters.sizeUsMax,
    filters.askingPriceMin, filters.askingPriceMax,
    filters.daysHeldMin, filters.daysHeldMax,
    filters.sourceId, filters.sourceIds, filters.photosNeeded,
    filters.sort, filters.page, filters.per_page,
  ]);

  useEffect(() => { void fetch(); }, [fetch]);

  return { pairs, pagination, loading, error, refetch: fetch };
}
