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
