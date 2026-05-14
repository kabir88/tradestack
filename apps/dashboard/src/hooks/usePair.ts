'use client';

import { useState, useEffect } from 'react';
import { api, ApiError } from '@/lib/api';
import type { PairRow } from '@/lib/types';

export function usePair(id: string) {
  const [pair, setPair] = useState<PairRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get<PairRow>(`/inventory/pairs/${id}`)
      .then(setPair)
      .catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : 'Failed to load pair');
      })
      .finally(() => setLoading(false));
  }, [id]);

  return { pair, loading, error };
}
