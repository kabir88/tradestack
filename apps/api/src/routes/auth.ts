import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requireRole } from '../middleware/rbac';
import { authService } from '../services/auth.service';
import { buyerAuthService } from '../services/buyer-auth.service';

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
