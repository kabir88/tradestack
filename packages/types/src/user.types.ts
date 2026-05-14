export type UserRole = 'PLATFORM_ADMIN' | 'WHOLESALER' | 'STAFF';

export interface User {
  id: string;
  tenantId: string;
  email: string;
  name: string;
  role: UserRole;
  permissions: string[];
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface JwtClaims {
  sub: string;
  role: UserRole;
  tenant_id: string;
  tenant_slug: string;
  permissions: string[];
  exp: number;
}
