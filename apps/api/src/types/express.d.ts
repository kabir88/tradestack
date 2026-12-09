import type { User, TenantContext } from './tradestack.types';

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
