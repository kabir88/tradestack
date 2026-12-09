'use client';

import { useEffect, useState } from 'react';
import { PLAN_ITEM_LIMITS, PLAN_LABELS, type Plan } from '@tradestack/types';
import { api } from '@/lib/api';
import { useSchema } from '@/lib/schema';

interface MeResponse {
  tenant?: { plan?: Plan } | null;
  usage?: { itemsInStock?: number };
}

export function SubscriptionCard() {
  const schema = useSchema();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [used, setUsed] = useState<number | null>(null);

  useEffect(() => {
    api.get<MeResponse>('/auth/me')
      .then((me) => {
        setPlan(me.tenant?.plan ?? 'FREE');
        setUsed(me.usage?.itemsInStock ?? 0);
      })
      .catch(() => {
        setPlan(null);
        setUsed(null);
      });
  }, []);

  const limit = plan ? PLAN_ITEM_LIMITS[plan] : null;
  const percent = limit && used !== null ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const itemLabel = schema.item_name_plural;

  return (
    <section className="bg-white rounded-xl border border-gray-200 p-5">
      <h2 className="text-sm font-semibold text-[#111827] mb-4">Subscription</h2>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-600">Current plan</span>
          <span className="inline-flex items-center rounded px-2.5 py-1 text-xs font-semibold bg-[#FEF3C7] text-[#92400E]">
            {plan ? PLAN_LABELS[plan] : '—'}
          </span>
        </div>
        <div>
          <div className="flex justify-between text-xs text-gray-500 mb-1.5">
            <span>{itemLabel} in stock</span>
            <span>
              {used === null ? '—' : used}
              {limit ? ` / ${limit}` : used === null ? '' : ' · unlimited'}
            </span>
          </div>
          {limit ? (
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${percent >= 90 ? 'bg-red-500' : 'bg-[#D97706]'}`}
                style={{ width: `${percent}%` }}
              />
            </div>
          ) : null}
        </div>
      </div>
      <div className="mt-4">
        <button className="border border-[#D97706] text-[#D97706] text-sm font-medium px-5 py-2 rounded-md hover:bg-amber-50 transition-colors">
          Upgrade plan
        </button>
      </div>
    </section>
  );
}
