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
// write implies read: inventory:write grants inventory:read automatically.
export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.user.role === 'WHOLESALER') { next(); return; }

    const perms = req.user.permissions;
    const [resource, level] = permission.split(':');
    const granted =
      perms.includes(permission) ||
      (level === 'read' && perms.includes(`${resource}:write`));

    if (granted) { next(); return; }
    res.status(403).json({ success: false, error: 'Insufficient permissions', code: 'FORBIDDEN' });
  };
}
