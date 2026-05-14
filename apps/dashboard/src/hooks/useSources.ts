'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import type { Source } from '@/lib/types';

export function useSources() {
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api
      .get<Source[]>('/inventory/sources')
      .then(setSources)
      .catch(() => setSources([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const createSource = async (name: string, type: string) => {
    const src = await api.post<Source>('/inventory/sources', { name, type });
    setSources((prev) => [...prev, src]);
    return src;
  };

  return { sources, loading, createSource };
}
