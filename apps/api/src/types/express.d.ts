import type { User, TenantContext } from './kicksvault.types';

export interface BuyerContext {
  id: string;
  tenantId: string;
  whatsappNumber: string;
}

declare global {
  namespace Express {
    interface Request {
      supabaseUserId: string;
      user: User;
      tenant: TenantContext;
      buyer: BuyerContext;
    }
  }
}

export {};
