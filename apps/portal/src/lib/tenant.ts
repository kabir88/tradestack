'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from './api';
import type { TenantPublic, CataloguePair } from './types';

const _cache = new Map<string, TenantPublic>();

export function useTenantPublic(slug: string) {
  const [tenant, setTenant] = useState<TenantPublic | null>(_cache.get(slug) ?? null);

  useEffect(() => {
    if (!slug || _cache.has(slug)) return;
    apiFetch<{ tenant: TenantPublic; pairs: CataloguePair[] }>(`/catalogue/${slug}`)
      .then((d) => { _cache.set(slug, d.tenant); setTenant(d.tenant); })
      .catch(() => {});
  }, [slug]);

  const schema = tenant?.productSchema ?? null;
  const isSneakerMode = !schema || schema.variant_name === 'Colorway';
  const isAuthEnabled = schema?.has_authentication ?? true;
  const settings = tenant?.settings ?? null;
  return { tenant, isSneakerMode, isAuthEnabled, schema, settings };
}
