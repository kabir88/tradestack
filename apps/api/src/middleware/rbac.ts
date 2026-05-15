import type { Request, Response, NextFunction } from 'express';
import type { UserRole } from '../types/kicksvault.types';

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ success: false, error: 'Insufficient permissions', code: 'FORBIDDEN' });
      return;
    }
    next();
  };
}

// WHOLESALER role has all permissions implicitly.
// STAFF must have the permission string in their permissions array.
export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.user.role === 'WHOLESALER' || req.user.permissions.includes(permission)) {
      next();
      return;
    }
    res.status(403).json({ success: false, error: 'Insufficient permissions', code: 'FORBIDDEN' });
  };
}
