export type BuyerTier = 'STANDARD' | 'VIP' | 'WHOLESALE';

export interface Buyer {
  id: string;
  tenantId: string;
  name: string;
  whatsappNumber: string;
  email: string | null;
  instagramHandle: string | null;
  businessName: string | null;
  city: string | null;
  tier: BuyerTier;
  creditLimit: number;
  currentBalance: number;
  totalPurchases: number;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
