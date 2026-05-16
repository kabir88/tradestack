import { supabase, createAnonClient, adminAuth } from '../lib/supabase';
import { sendInviteEmail } from '../lib/email';
import type { AppError } from '../middleware/error';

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
  }) {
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

    const tenant = user.tenant as { id: string; slug: string; name: string; isActive: boolean };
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
      },
    };
  },

  async inviteStaff(
    tenantId: string,
    data: { email: string; name: string; permissions: string[] },
    context: { inviterName: string; tenantName: string },
  ) {
    const { data: existing } = await supabase
      .from('user')
      .select('id')
      .eq('tenantId', tenantId)
      .eq('email', data.email)
      .maybeSingle();

    if (existing) throw appError('A user with this email already exists in your account', 409, 'EMAIL_TAKEN');

    // Generate invite link without sending Supabase's default email
    const { data: linkData, error: linkError } = await adminAuth.admin.generateLink({
      type: 'invite',
      email: data.email,
    });
    if (linkError || !linkData?.user) {
      throw appError(linkError?.message ?? 'Failed to generate invitation link', 422, 'VALIDATION_ERROR');
    }

    // Send email first — if this fails, the user hasn't been inserted yet so nothing to roll back
    await sendInviteEmail({
      to: data.email,
      name: data.name,
      inviterName: context.inviterName,
      tenantName: context.tenantName,
      inviteUrl: linkData.properties.action_link,
    });

    const { data: newUser, error: insertError } = await supabase
      .from('user')
      .insert({
        id: linkData.user.id,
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
