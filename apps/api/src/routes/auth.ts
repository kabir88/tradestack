import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requireRole } from '../middleware/rbac';
import { authService } from '../services/auth.service';
import { buyerAuthService } from '../services/buyer-auth.service';
import { supabase, createAnonClient, adminAuth } from '../lib/supabase';
import type { ProductSchema } from '../types/tradestack.types';
import { getCountry, isValidCurrency, isValidLocale, isValidTimeZone } from '../lib/locale';
import { tenantSettings } from '../services/auth.service';

const router: IRouter = Router();

router.post('/register-tenant', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { businessName, slug, ownerName, email, password, productSchema, country } = req.body as Record<string, unknown>;

    if (!businessName || !slug || !ownerName || !email || !password) {
      res.status(422).json({
        success: false,
        error: 'businessName, slug, ownerName, email, and password are required',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const result = await authService.registerTenant({
      businessName: String(businessName),
      slug: String(slug),
      ownerName: String(ownerName),
      email: String(email),
      password: String(password),
      productSchema: typeof productSchema === 'object' && productSchema !== null ? productSchema as ProductSchema : undefined,
      country: typeof country === 'string' && country ? country : undefined,
    });

    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body as Record<string, unknown>;

    if (!email || !password) {
      res.status(422).json({
        success: false,
        error: 'email and password are required',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const result = await authService.login(String(email), String(password));
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/invite-staff',
  authMiddleware,
  tenantMiddleware,
  requireRole('WHOLESALER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, name, permissions } = req.body as Record<string, unknown>;

      if (!email || !name) {
        res.status(422).json({
          success: false,
          error: 'email and name are required',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const result = await authService.inviteStaff(req.tenant.id, {
        email: String(email),
        name: String(name),
        permissions: Array.isArray(permissions) ? permissions.map(String) : [],
      });

      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// GET /v1/auth/me — current user + tenant info
router.get(
  '/me',
  authMiddleware, tenantMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { data: user } = await supabase
        .from('user')
        .select('id, name, email, role, permissions, tenant(id, name, slug, plan, productSchema, country, currency, timezone, locale, taxMode, defaultTaxRate)')
        .eq('id', req.user.id)
        .single();

      if (!user) {
        res.status(404).json({ success: false, error: 'User not found', code: 'NOT_FOUND' });
        return;
      }

      const tenant = (user as unknown as { tenant?: unknown }).tenant ?? null;

      // Items currently in stock (anything not sold), for the plan usage meter.
      const { count: itemsInStock } = await supabase
        .from('pair')
        .select('id', { count: 'exact', head: true })
        .eq('tenantId', req.tenant.id)
        .neq('status', 'SOLD');

      res.json({
        success: true,
        data: { ...user, settings: tenantSettings(tenant), usage: { itemsInStock: itemsInStock ?? 0 } },
      });
    } catch (err) { next(err); }
  },
);

// PATCH /v1/auth/settings — business country, currency, timezone, locale and tax (WHOLESALER only)
router.patch(
  '/settings',
  authMiddleware, tenantMiddleware, requireRole('WHOLESALER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown>;
      const current = req.tenant.settings;
      const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

      const country = str(body['country'])?.toUpperCase() ?? current.country;
      const currency = str(body['currency'])?.toUpperCase() ?? current.currency;
      const timezone = str(body['timezone']) ?? current.timezone;
      const locale = str(body['locale']) ?? current.locale;
      const taxMode = body['taxMode'] === undefined ? current.taxMode : body['taxMode'];
      const defaultTaxRate = body['defaultTaxRate'] === undefined ? current.defaultTaxRate : Number(body['defaultTaxRate']);

      const problems: string[] = [];
      if (!getCountry(country)) problems.push('country is not supported');
      if (!isValidCurrency(currency)) problems.push('currency must be a valid ISO 4217 code');
      if (!isValidTimeZone(timezone)) problems.push('timezone must be a valid IANA time zone');
      if (!isValidLocale(locale)) problems.push('locale must be a valid language tag');
      if (taxMode !== 'EXCLUSIVE' && taxMode !== 'INCLUSIVE') problems.push('taxMode must be EXCLUSIVE or INCLUSIVE');
      if (!Number.isFinite(defaultTaxRate) || defaultTaxRate < 0 || defaultTaxRate > 100) problems.push('defaultTaxRate must be between 0 and 100');
      if (problems.length) {
        res.status(422).json({ success: false, error: problems.join('; '), code: 'VALIDATION_ERROR' });
        return;
      }

      const settings = { country, currency, timezone, locale, taxMode: taxMode as 'EXCLUSIVE' | 'INCLUSIVE', defaultTaxRate };
      const { error } = await supabase
        .from('tenant')
        .update({ ...settings, updatedAt: new Date().toISOString() })
        .eq('id', req.tenant.id);
      if (error) throw error;

      res.json({ success: true, data: { settings } });
    } catch (err) { next(err); }
  },
);

// PATCH /v1/auth/me — update profile
router.patch(
  '/me',
  authMiddleware, tenantMiddleware, requireRole('WHOLESALER', 'STAFF'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { ownerName, businessName } = req.body as { ownerName?: string; businessName?: string };
      const now = new Date().toISOString();

      if (ownerName) {
        await supabase.from('user').update({ name: ownerName, updatedAt: now }).eq('id', req.user.id);
      }

      if (businessName) {
        await supabase.from('tenant').update({ name: businessName, updatedAt: now }).eq('id', req.tenant.id);
      }

      res.json({ success: true, data: { updated: true } });
    } catch (err) { next(err); }
  },
);

// GET /v1/auth/staff — list staff for this tenant
router.get(
  '/staff',
  authMiddleware, tenantMiddleware, requireRole('WHOLESALER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { data } = await supabase
        .from('user')
        .select('id, name, email, role, permissions, createdAt, lastLoginAt')
        .eq('tenantId', req.tenant.id)
        .order('createdAt', { ascending: true });

      res.json({ success: true, data: data ?? [] });
    } catch (err) { next(err); }
  },
);

// PATCH /v1/auth/staff/:id — update a staff member's permissions (WHOLESALER only)
router.patch(
  '/staff/:id',
  authMiddleware, tenantMiddleware, requireRole('WHOLESALER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { permissions } = req.body as { permissions?: unknown };

      if (!Array.isArray(permissions)) {
        res.status(422).json({ success: false, error: 'permissions must be an array', code: 'VALIDATION_ERROR' });
        return;
      }

      const { data: target } = await supabase
        .from('user')
        .select('id, role')
        .eq('id', id)
        .eq('tenantId', req.tenant.id)
        .maybeSingle();

      if (!target) {
        res.status(404).json({ success: false, error: 'Staff member not found', code: 'NOT_FOUND' });
        return;
      }
      if ((target as { role: string }).role !== 'STAFF') {
        res.status(403).json({ success: false, error: 'Cannot modify the account owner', code: 'FORBIDDEN' });
        return;
      }

      await supabase
        .from('user')
        .update({ permissions: permissions.map(String), updatedAt: new Date().toISOString() })
        .eq('id', id);

      res.json({ success: true, data: { id, permissions: permissions.map(String) } });
    } catch (err) { next(err); }
  },
);

// DELETE /v1/auth/staff/:id — remove a staff member (WHOLESALER only)
router.delete(
  '/staff/:id',
  authMiddleware, tenantMiddleware, requireRole('WHOLESALER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      // Verify target belongs to this tenant and is STAFF (can't remove another WHOLESALER)
      const { data: target } = await supabase
        .from('user')
        .select('id, role')
        .eq('id', id)
        .eq('tenantId', req.tenant.id)
        .maybeSingle();

      if (!target) {
        res.status(404).json({ success: false, error: 'Staff member not found', code: 'NOT_FOUND' });
        return;
      }
      if (target.role !== 'STAFF') {
        res.status(403).json({ success: false, error: 'Cannot remove the account owner', code: 'FORBIDDEN' });
        return;
      }

      // Remove from DB first, then auth (order matters — DB has FK to auth.users)
      await supabase.from('user').delete().eq('id', id);
      await adminAuth.admin.deleteUser(id);

      res.json({ success: true, data: { id } });
    } catch (err) { next(err); }
  },
);

// Buyer OTP — no staff auth required
router.post('/buyer-otp-request', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { tenantSlug, phone } = req.body as Record<string, unknown>;
    if (!tenantSlug || !phone) {
      res.status(422).json({ success: false, error: 'tenantSlug and phone are required', code: 'VALIDATION_ERROR' });
      return;
    }
    const result = await buyerAuthService.requestOtp(String(tenantSlug), String(phone));
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post('/buyer-otp-verify', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { tenantSlug, phone, otp } = req.body as Record<string, unknown>;
    if (!tenantSlug || !phone || !otp) {
      res.status(422).json({ success: false, error: 'tenantSlug, phone, and otp are required', code: 'VALIDATION_ERROR' });
      return;
    }
    const result = await buyerAuthService.verifyOtp(String(tenantSlug), String(phone), String(otp));
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// POST /v1/auth/exchange-invite — exchange a Supabase invite token_hash for session tokens
router.post('/exchange-invite', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { tokenHash } = req.body as Record<string, unknown>;
    if (!tokenHash) {
      res.status(422).json({ success: false, error: 'tokenHash is required', code: 'VALIDATION_ERROR' });
      return;
    }
    const client = createAnonClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (client.auth as any).verifyOtp({ token_hash: String(tokenHash), type: 'invite' }) as {
      data: { session: { access_token: string; refresh_token: string } | null };
      error: { message: string } | null;
    };
    if (error || !data.session) {
      res.status(401).json({ success: false, error: error?.message ?? 'Invalid or expired invite', code: 'UNAUTHORIZED' });
      return;
    }
    res.json({ success: true, data: { accessToken: data.session.access_token, refreshToken: data.session.refresh_token } });
  } catch (err) { next(err); }
});

// POST /v1/auth/forgot-password — send a password reset email
router.post('/forgot-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = req.body as Record<string, unknown>;
    if (!email) {
      res.status(422).json({ success: false, error: 'email is required', code: 'VALIDATION_ERROR' });
      return;
    }
    const dashboardUrl = (process.env['DASHBOARD_URL'] ?? 'https://dashboard.tradestack.co').replace(/\/$/, '');
    const client = createAnonClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (client.auth as any).resetPasswordForEmail(String(email), {
      redirectTo: `${dashboardUrl}/reset-password`,
    });
    // Always 200 to avoid email enumeration
    res.json({ success: true, data: { message: 'If an account exists, a reset link has been sent.' } });
  } catch (err) { next(err); }
});

// POST /v1/auth/exchange-reset — exchange a password-reset token_hash for session tokens
router.post('/exchange-reset', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { tokenHash } = req.body as Record<string, unknown>;
    if (!tokenHash) {
      res.status(422).json({ success: false, error: 'tokenHash is required', code: 'VALIDATION_ERROR' });
      return;
    }
    const client = createAnonClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (client.auth as any).verifyOtp({ token_hash: String(tokenHash), type: 'recovery' }) as {
      data: { session: { access_token: string; refresh_token: string } | null };
      error: { message: string } | null;
    };
    if (error || !data.session) {
      res.status(401).json({ success: false, error: error?.message ?? 'Invalid or expired reset link', code: 'UNAUTHORIZED' });
      return;
    }
    res.json({ success: true, data: { accessToken: data.session.access_token, refreshToken: data.session.refresh_token } });
  } catch (err) { next(err); }
});

// POST /v1/auth/resend-invite/:id — resend invite email to a pending staff member (WHOLESALER only)
router.post(
  '/resend-invite/:id',
  authMiddleware, tenantMiddleware, requireRole('WHOLESALER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { data: target } = await supabase
        .from('user')
        .select('id, email, role, lastLoginAt')
        .eq('id', id)
        .eq('tenantId', req.tenant.id)
        .maybeSingle();

      if (!target) {
        res.status(404).json({ success: false, error: 'Staff member not found', code: 'NOT_FOUND' });
        return;
      }
      if ((target as { role: string }).role !== 'STAFF') {
        res.status(403).json({ success: false, error: 'Cannot resend invite to the account owner', code: 'FORBIDDEN' });
        return;
      }
      if ((target as { lastLoginAt: string | null }).lastLoginAt) {
        res.status(409).json({ success: false, error: 'Staff member has already accepted the invite', code: 'ALREADY_ACCEPTED' });
        return;
      }

      const dashboardUrl = (process.env['DASHBOARD_URL'] ?? 'https://dashboard.tradestack.co').replace(/\/$/, '');
      const { error } = await adminAuth.admin.inviteUserByEmail(
        (target as { email: string }).email,
        { redirectTo: `${dashboardUrl}/confirm` },
      );
      if (error) {
        res.status(422).json({ success: false, error: error.message, code: 'VALIDATION_ERROR' });
        return;
      }

      res.json({ success: true, data: { message: 'Invitation resent' } });
    } catch (err) { next(err); }
  },
);

// POST /v1/auth/set-password — staff completes invite by setting a password
router.post('/set-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { accessToken, refreshToken, password } = req.body as Record<string, unknown>;
    if (!accessToken || !refreshToken || !password) {
      res.status(422).json({ success: false, error: 'accessToken, refreshToken, and password are required', code: 'VALIDATION_ERROR' });
      return;
    }
    const pwStr = String(password);
    if (pwStr.length < 8) {
      res.status(422).json({ success: false, error: 'Password must be at least 8 characters', code: 'VALIDATION_ERROR' });
      return;
    }

    const client = createAnonClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const authClient = client.auth as any;

    const { error: sessionError } = await authClient.setSession({
      access_token: String(accessToken),
      refresh_token: String(refreshToken),
    }) as { error: { message: string } | null };
    if (sessionError) {
      res.status(401).json({ success: false, error: 'Invite token expired — ask your admin to re-invite you', code: 'UNAUTHORIZED' });
      return;
    }

    const { error: updateError } = await authClient.updateUser({ password: pwStr }) as { error: { message: string } | null };
    if (updateError) {
      res.status(422).json({ success: false, error: updateError.message, code: 'VALIDATION_ERROR' });
      return;
    }

    const { data: { user: authUser } } = await authClient.getUser() as { data: { user: { id: string; email: string } | null } };
    if (!authUser?.email) {
      res.status(500).json({ success: false, error: 'Failed to complete setup', code: 'INTERNAL_ERROR' });
      return;
    }

    // Sign in with new credentials to get a long-lived session
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: signIn, error: signInError } = await (createAnonClient().auth as any).signInWithPassword({
      email: authUser.email,
      password: pwStr,
    }) as { data: { session: { access_token: string } | null }; error: { message: string } | null };

    if (signInError || !signIn.session) {
      res.status(500).json({ success: false, error: 'Password set but login failed — please sign in manually', code: 'INTERNAL_ERROR' });
      return;
    }

    const { data: dbUser, error: dbError } = await supabase
      .from('user')
      .select('*, tenant(*)')
      .eq('id', authUser.id)
      .single();

    if (dbError || !dbUser) {
      res.status(404).json({ success: false, error: 'User not found', code: 'NOT_FOUND' });
      return;
    }

    await supabase
      .from('user')
      .update({ lastLoginAt: new Date().toISOString() })
      .eq('id', authUser.id);

    const tenant = dbUser.tenant as { id: string; slug: string; name: string; productSchema?: ProductSchema };
    res.json({
      success: true,
      data: {
        token: signIn.session.access_token,
        user: {
          id: authUser.id,
          email: authUser.email,
          name: dbUser.name as string,
          role: dbUser.role as string,
          permissions: (dbUser.permissions ?? []) as string[],
          tenantId: tenant.id,
          tenantSlug: tenant.slug,
          tenantName: tenant.name,
          productSchema: tenant.productSchema ?? null,
          settings: tenantSettings(tenant),
        },
      },
    });
  } catch (err) { next(err); }
});

// PATCH /v1/auth/schema — update tenant product schema (WHOLESALER only)
router.patch(
  '/schema',
  authMiddleware, tenantMiddleware, requireRole('WHOLESALER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { productSchema } = req.body as { productSchema?: unknown };

      if (typeof productSchema !== 'object' || productSchema === null) {
        res.status(422).json({ success: false, error: 'productSchema must be an object', code: 'VALIDATION_ERROR' });
        return;
      }

      await supabase
        .from('tenant')
        .update({ productSchema: productSchema as ProductSchema, updatedAt: new Date().toISOString() })
        .eq('id', req.tenant.id);

      res.json({ success: true, data: { productSchema } });
    } catch (err) { next(err); }
  },
);

export default router;
