import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requireRole } from '../middleware/rbac';
import { authService } from '../services/auth.service';
import { buyerAuthService } from '../services/buyer-auth.service';
import { supabase } from '../lib/supabase';

const router: IRouter = Router();

router.post('/register-tenant', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { businessName, slug, ownerName, email, password } = req.body as Record<string, unknown>;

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

      const result = await authService.inviteStaff(
        req.tenant.id,
        {
          email: String(email),
          name: String(name),
          permissions: Array.isArray(permissions) ? permissions.map(String) : [],
        },
        {
          inviterName: req.user.name,
          tenantName: req.tenant.name,
        },
      );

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
        .select('id, name, email, role, permissions, tenant(id, name, slug, plan, pairLimit)')
        .eq('id', req.user.id)
        .single();

      if (!user) {
        res.status(404).json({ success: false, error: 'User not found', code: 'NOT_FOUND' });
        return;
      }

      res.json({ success: true, data: user });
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
        .select('id, name, email, role, permissions, createdAt')
        .eq('tenantId', req.tenant.id)
        .order('createdAt', { ascending: true });

      res.json({ success: true, data: data ?? [] });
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

export default router;
