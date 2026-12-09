import type { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase';
import type { UserRole, TenantContext } from '../types/tradestack.types';
import { resolveSettings, type TaxMode } from '../lib/locale';

export async function tenantMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { data: user, error } = await supabase
      .from('user')
      .select('*, tenant(*)')
      .eq('id', req.supabaseUserId)
      .single();

    if (error || !user || !user.isActive) {
      res.status(401).json({ success: false, error: 'User not found or inactive', code: 'USER_NOT_FOUND' });
      return;
    }

    const tenant = user.tenant as {
      id: string; slug: string; name: string; plan: string; isActive: boolean;
      country?: string; currency?: string; timezone?: string; locale?: string;
      taxMode?: string; defaultTaxRate?: number | string;
    };

    if (!tenant.isActive) {
      res.status(403).json({ success: false, error: 'Account is inactive', code: 'TENANT_INACTIVE' });
      return;
    }

    req.user = {
      id: user.id as string,
      tenantId: user.tenantId as string,
      email: user.email as string,
      name: user.name as string,
      role: user.role as UserRole,
      permissions: (user.permissions ?? []) as string[],
      isActive: user.isActive as boolean,
      lastLoginAt: (user.lastLoginAt as string | null) ?? null,
      createdAt: user.createdAt as string,
      updatedAt: user.updatedAt as string,
    };

    req.tenant = {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      plan: tenant.plan as TenantContext['plan'],
      settings: resolveSettings({
        country: tenant.country,
        currency: tenant.currency,
        timezone: tenant.timezone,
        locale: tenant.locale,
        taxMode: tenant.taxMode as TaxMode | undefined,
        defaultTaxRate: Number(tenant.defaultTaxRate ?? 0),
      }),
    };

    next();
  } catch (err) {
    next(err);
  }
}
