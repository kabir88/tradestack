import type { Request, Response, NextFunction } from 'express';
import type { UserRole } from '../types/kicksvault.types';
import { hasPermission, type Permission } from '../lib/permissions';

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ success: false, error: 'Insufficient permissions', code: 'FORBIDDEN' });
      return;
    }
    next();
  };
}

export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.user.role === 'WHOLESALER') { next(); return; }
    if (hasPermission(req.user.permissions, permission)) { next(); return; }
    res.status(403).json({ success: false, error: 'Insufficient permissions', code: 'FORBIDDEN' });
  };
}
