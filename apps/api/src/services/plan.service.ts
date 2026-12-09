import { supabase } from '../lib/supabase';
import { PLAN_ITEM_LIMITS, PLAN_LABELS } from '../lib/plans';
import type { Plan } from '../types/tradestack.types';

export async function countItemsInStock(tenantId: string): Promise<number> {
  const { count, error } = await supabase
    .from('pair')
    .select('id', { count: 'exact', head: true })
    .eq('tenantId', tenantId)
    .neq('status', 'SOLD');
  if (error) throw error;
  return count ?? 0;
}

/**
 * Whether the business can add `adding` more items on its plan.
 * Returns the message to show when it can't, or null when it can.
 */
export async function itemLimitProblem(tenantId: string, plan: Plan, adding = 1): Promise<string | null> {
  const limit = PLAN_ITEM_LIMITS[plan] ?? null;
  if (limit === null) return null;
  const inStock = await countItemsInStock(tenantId);
  if (inStock + adding <= limit) return null;
  return `Your ${PLAN_LABELS[plan]} plan holds up to ${limit} items in stock and you have ${inStock}. Mark sold items as sold or upgrade your plan to add more.`;
}
