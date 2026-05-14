'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import type { Brand, Model, Colorway } from '@/lib/types';

export function useBrands() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<Brand[]>('/catalog/brands')
      .then(setBrands)
      .catch(() => setBrands([]))
      .finally(() => setLoading(false));
  }, []);

  return { brands, loading };
}

export function useModels(brandId: string) {
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!brandId) { setModels([]); return; }
    setLoading(true);
    api
      .get<Model[]>(`/catalog/models?brandId=${brandId}`)
      .then(setModels)
      .catch(() => setModels([]))
      .finally(() => setLoading(false));
  }, [brandId]);

  return { models, loading };
}

export function useColorways(modelId: string) {
  const [colorways, setColorways] = useState<Colorway[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!modelId) { setColorways([]); return; }
    setLoading(true);
    api
      .get<Colorway[]>(`/catalog/colorways?modelId=${modelId}`)
      .then(setColorways)
      .catch(() => setColorways([]))
      .finally(() => setLoading(false));
  }, [modelId]);

  return { colorways, loading };
}
