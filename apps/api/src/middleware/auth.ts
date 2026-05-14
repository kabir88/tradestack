import type { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase';

export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers['authorization'];

  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Missing authorization token', code: 'UNAUTHORIZED' });
    return;
  }

  const token = authHeader.slice(7);

  // Supabase now signs JWTs with ES256 (ECDSA), so we verify via the auth server
  // rather than locally with the raw JWT_SECRET string.
  const { data: { user }, error } = await supabase.auth.getUser(token);

  if (error || !user) {
    res.status(401).json({ success: false, error: 'Invalid or expired token', code: 'TOKEN_INVALID' });
    return;
  }

  req.supabaseUserId = user.id;
  next();
}
