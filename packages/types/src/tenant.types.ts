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
