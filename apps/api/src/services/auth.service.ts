import { supabase, createAnonClient, adminAuth } from '../lib/supabase';
import type { AppError } from '../middleware/error';
import type { ProductSchema } from '../types/tradestack.types';
import { getCountry, resolveSettings, settingsForCountry, type BusinessSettings } from '../lib/locale';

/** Pick the locale and tax settings out of a tenant row. */
export function tenantSettings(t: unknown): BusinessSettings {
  const r = (t ?? {}) as Record<string, unknown>;
  return resolveSettings({
    country: r['country'] as string | undefined,
    currency: r['currency'] as string | undefined,
    timezone: r['timezone'] as string | undefined,
    locale: r['locale'] as string | undefined,
    taxMode: r['taxMode'] as BusinessSettings['taxMode'] | undefined,
    defaultTaxRate: Number(r['defaultTaxRate'] ?? 0),
  });
}

function appError(message: string, statusCode: number, code: string): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

type SignInResult = { data: { session: { access_token: string } | null; user: { id: string } }; error: unknown };

export const authService = {
  async registerTenant(data: {
    businessName: string;
    slug: string;
    ownerName: string;
    email: string;
    password: string;
    productSchema?: ProductSchema;
    country?: string;
  }) {
    if (data.country && !getCountry(data.country)) {
      throw appError('Unsupported country', 422, 'VALIDATION_ERROR');
    }
    const settings = settingsForCountry(data.country ?? 'NG');

    if (!/^[a-z0-9-]+$/.test(data.slug)) {
      throw appError('Slug must be lowercase letters, numbers, and hyphens only', 422, 'VALIDATION_ERROR');
    }

    const { data: existing } = await supabase.from('tenant').select('id').eq('slug', data.slug).maybeSingle();
    if (existing) throw appError('This business URL is already taken', 409, 'SLUG_TAKEN');

    const { data: authData, error: authError } = await adminAuth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
    });

    if (authError || !authData.user) {
      throw appError(authError?.message ?? 'Failed to create account', 422, 'VALIDATION_ERROR');
    }

    const { data: tenantData, error: rpcError } = await supabase.rpc('register_tenant_user', {
      p_tenant_name: data.businessName,
      p_tenant_slug: data.slug,
      p_user_id: authData.user.id,
      p_email: data.email,
      p_owner_name: data.ownerName,
    });

    if (rpcError) {
      // Clean up the auth user on DB failure
      await adminAuth.admin.deleteUser(authData.user.id);
      throw appError('Failed to create account', 500, 'INTERNAL_ERROR');
    }

    const tenant = tenantData as { id: string; slug: string; name: string };

    const { error: settingsError } = await supabase
      .from('tenant')
      .update({ ...settings, ...(data.productSchema ? { productSchema: data.productSchema } : {}) })
      .eq('id', tenant.id);
    if (settingsError) {
      // The account still works with the default settings; the owner can fix them in Settings.
      console.error(`[auth] could not save settings for new tenant ${tenant.id}:`, settingsError.message);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: session, error: sessionError } = await (createAnonClient().auth as any).signInWithPassword({
      email: data.email,
      password: data.password,
    }) as SignInResult;

    if (sessionError || !session.session) {
      throw appError('Account created but login failed', 500, 'INTERNAL_ERROR');
    }

    return {
      token: session.session.access_token,
      user: {
        id: authData.user.id,
        email: data.email,
        name: data.ownerName,
        role: 'WHOLESALER' as const,
        permissions: [] as string[],
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        tenantName: tenant.name,
        productSchema: data.productSchema ?? null,
        settings,
      },
    };
  },

  async login(email: string, password: string) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (createAnonClient().auth as any).signInWithPassword({ email, password }) as SignInResult;

    if (error || !data.session) {
      throw appError('Invalid email or password', 401, 'UNAUTHORIZED');
    }

    const { data: user, error: userError } = await supabase
      .from('user')
      .select('*, tenant(*)')
      .eq('id', data.user.id)
      .single();

    if (userError || !user || !user.isActive) {
      throw appError('User not found or inactive', 401, 'UNAUTHORIZED');
    }

    const tenant = user.tenant as { id: string; slug: string; name: string; isActive: boolean; productSchema?: ProductSchema };
    if (!tenant.isActive) throw appError('Account is inactive', 403, 'TENANT_INACTIVE');

    await supabase.from('user').update({ lastLoginAt: new Date().toISOString() }).eq('id', user.id as string);

    return {
      token: data.session.access_token,
      user: {
        id: user.id as string,
        email: user.email as string,
        name: user.name as string,
        role: user.role as string,
        permissions: (user.permissions ?? []) as string[],
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        tenantName: tenant.name,
        productSchema: tenant.productSchema ?? null,
        settings: tenantSettings(tenant),
      },
    };
  },

  async inviteStaff(tenantId: string, data: { email: string; name: string; permissions: string[] }) {
    const { data: existing } = await supabase
      .from('user')
      .select('id')
      .eq('tenantId', tenantId)
      .eq('email', data.email)
      .maybeSingle();

    if (existing) throw appError('A user with this email already exists in your account', 409, 'EMAIL_TAKEN');

    const dashboardUrl = (process.env['DASHBOARD_URL'] ?? 'https://dashboard.tradestack.co').replace(/\/$/, '');
    const { data: authData, error } = await adminAuth.admin.inviteUserByEmail(data.email, {
      redirectTo: `${dashboardUrl}/confirm`,
    });
    if (error || !authData.user) throw appError(error?.message ?? 'Failed to send invitation', 422, 'VALIDATION_ERROR');

    const { data: newUser, error: insertError } = await supabase
      .from('user')
      .insert({
        id: authData.user.id,
        tenantId,
        email: data.email,
        name: data.name,
        role: 'STAFF',
        permissions: data.permissions,
      })
      .select('id, email, name, role, permissions')
      .single();

    if (insertError || !newUser) throw appError('Failed to create staff user', 500, 'INTERNAL_ERROR');

    return newUser;
  },
};
