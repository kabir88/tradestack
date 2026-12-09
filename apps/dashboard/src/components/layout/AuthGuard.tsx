'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { BusinessSettings, ProductSchema } from '@tradestack/types';
import { getUser, isAuthenticated, setUser } from '@/lib/auth';
import { api } from '@/lib/api';

interface MeResponse {
  settings?: BusinessSettings;
  tenant?: { name?: string; productSchema?: ProductSchema | null } | null;
}

/**
 * Refreshes the business's settings (currency, country…) and name into the stored
 * session, so changes made elsewhere show up without signing out and in again.
 */
async function refreshSession(): Promise<void> {
  const me = await api.get<MeResponse>('/auth/me');
  const current = getUser();
  if (!current) return;
  setUser({
    ...current,
    settings: me.settings ?? current.settings ?? null,
    tenantName: me.tenant?.name ?? current.tenantName,
    productSchema: me.tenant?.productSchema ?? current.productSchema ?? null,
  });
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!isAuthenticated()) {
      router.replace('/login');
      return;
    }
    // Sessions from before business settings existed have none stored: wait for
    // them once so money isn't shown in the wrong currency. Otherwise refresh quietly.
    const hasSettings = Boolean(getUser()?.settings);
    const refresh = refreshSession().catch(() => {});
    if (hasSettings) {
      setChecked(true);
    } else {
      void refresh.finally(() => setChecked(true));
    }
  }, [router]);

  if (!checked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-6 h-6 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
}
