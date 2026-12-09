// Plan limits. Mirrors PLAN_ITEM_LIMITS / PLAN_LABELS in packages/types/src/tenant.types.ts
// (test/plans.test.ts keeps them in sync).
import type { Plan } from '../types/tradestack.types';

export const PLAN_LABELS: Record<Plan, string> = {
  FREE: 'Free',
  GROWTH: 'Growth',
  PRO: 'Pro',
  ENTERPRISE: 'Enterprise',
};

/** Items in stock (anything not sold) allowed on each plan. null = unlimited. */
export const PLAN_ITEM_LIMITS: Record<Plan, number | null> = {
  FREE: 50,
  GROWTH: null,
  PRO: null,
  ENTERPRISE: null,
};
