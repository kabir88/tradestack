'use client';

import { useState, useEffect, useCallback } from 'react';
import { api, ApiError } from '@/lib/api';
import type { OrderRow, Pagination } from '@/lib/types';

export interface OrderFilters {
  status?: string;
  page?: number;
}

interface OrdersResult {
  orders: OrderRow[];
  pagination: Pagination;
}

export function useOrders(filters: OrderFilters) {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetch = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filters.status) params.set('status', filters.status);
      if (filters.page) params.set('page', String(filters.page));
      const qs = params.toString();
      const result = await api.get<OrdersResult>(`/orders${qs ? `?${qs}` : ''}`);
      setOrders(result.orders);
      setPagination(result.pagination);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [filters.status, filters.page]);

  useEffect(() => { void fetch(); }, [fetch]);

  return { orders, pagination, loading, error, refetch: fetch };
}
