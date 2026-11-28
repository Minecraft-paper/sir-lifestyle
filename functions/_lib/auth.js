import { json, supabaseReady } from './config.js';
import { userFromToken, getRole } from './supabase.js';

export const isStaff = (role) => role === 'developer' || role === 'owner' || role === 'merchant';
// developers have every owner power
export const isOwnerLevel = (role) => role === 'developer' || role === 'owner';

// Who is calling? Reads the browser's Supabase token and looks up the role in the database.
export async function authenticate(env, request) {
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const user = token ? await userFromToken(env, token) : null;
  if (!user) return { user: null, role: null };
  return { user, role: await getRole(env, user.id) };
}

// Use at the top of a staff-only route: returns { error: Response } when the caller must be refused
export async function staffOnly(env, request, { ownerOnly = false } = {}) {
  if (!supabaseReady(env)) return { error: json({ error: 'Server is not configured yet.' }, 500) };
  const { user, role } = await authenticate(env, request);
  if (!user) return { error: json({ error: 'Please sign in again.' }, 401) };
  if (ownerOnly ? !isOwnerLevel(role) : !isStaff(role)) return { error: json({ error: ownerOnly ? 'Owner only.' : 'Staff only.' }, 403) };
  return { user, role };
}
