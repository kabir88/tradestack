import type { Request, Response as ExpressResponse, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

interface BuyerJwtClaims {
  sub: string;
  type: string;
  tenantId: string;
  whatsappNumber: string;
}

export function buyerAuthMiddleware(req: Request, res: ExpressResponse, next: NextFunction): void {
  const authHeader = req.headers['authorization'];

  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Missing authorization token', code: 'UNAUTHORIZED' });
    return;
  }

  const token = authHeader.slice(7);
  const secret = process.env['JWT_SECRET'];
  if (!secret) throw new Error('JWT_SECRET is not configured');

  try {
    const claims = jwt.verify(token, secret) as BuyerJwtClaims;
    if (claims.type !== 'BUYER') {
      res.status(401).json({ success: false, error: 'Invalid token type', code: 'UNAUTHORIZED' });
      return;
    }
    req.buyer = { id: claims.sub, tenantId: claims.tenantId, whatsappNumber: claims.whatsappNumber };
    next();
  } catch {
    res.status(401).json({ success: false, error: 'Invalid or expired token', code: 'TOKEN_INVALID' });
  }
}
