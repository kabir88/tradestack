import { createClient } from '@supabase/supabase-js';
import ws from 'ws';

// Node 20 has no native WebSocket — polyfill before Supabase client initialises
if (!globalThis.WebSocket) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).WebSocket = ws;
}

const url = process.env['SUPABASE_URL'];
const key = process.env['SUPABASE_SERVICE_ROLE_KEY'];
const anonKey = process.env['SUPABASE_ANON_KEY'];

if (!url || !key) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
}

export const supabase = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// Creates a fresh anon-key client per call so signInWithPassword never
// contaminates the service-role singleton's in-memory session.
export function createAnonClient() {
  if (!anonKey) throw new Error('SUPABASE_ANON_KEY must be set');
  return createClient(url!, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// Typed escape hatch for admin auth operations (only available with service-role key).
// supabase.auth.admin is not surfaced on SupabaseAuthClient in all versions of @supabase/supabase-js.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const adminAuth = (supabase as any).auth as {
  admin: {
    createUser(attrs: { email: string; password?: string; email_confirm?: boolean }): Promise<{
      data: { user: { id: string } | null };
      error: { message: string } | null;
    }>;
    deleteUser(uid: string): Promise<{ data: object; error: { message: string } | null }>;
    inviteUserByEmail(email: string, options?: { redirectTo?: string; data?: Record<string, unknown> }): Promise<{
      data: { user: { id: string } | null };
      error: { message: string } | null;
    }>;
    generateLink(params: { type: 'invite' | 'magiclink' | 'recovery' | 'email_change_new' | 'email_change_current'; email: string }): Promise<{
      data: {
        user: { id: string } | null;
        properties: { action_link: string; email_otp: string; hashed_token: string; redirect_to: string; verification_type: string };
      } | null;
      error: { message: string } | null;
    }>;
  };
};
