export type Plan = 'FREE' | 'GROWTH' | 'PRO' | 'ENTERPRISE';

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  plan: Plan;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TenantContext {
  id: string;
  slug: string;
  plan: Plan;
}

export const PLAN_LABELS: Record<Plan, string> = {
  FREE: 'Free',
  GROWTH: 'Growth',
  PRO: 'Pro',
  ENTERPRISE: 'Enterprise',
};

/** Items in stock allowed on each plan (docs/08-build-phases.md). null = unlimited. Enforced when adding items (apps/api/src/lib/plans.ts). */
export const PLAN_ITEM_LIMITS: Record<Plan, number | null> = {
  FREE: 50,
  GROWTH: null,
  PRO: null,
  ENTERPRISE: null,
};
