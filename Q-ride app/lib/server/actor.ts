import { createClient } from '@supabase/supabase-js';
import type { Role } from '../domain/rbac';

export interface Actor { userId: string; role: Role; corporateId?: string; email?: string }

const DEV_ROLES: Role[] = ['customer', 'driver', 'corporate_admin', 'corporate_approver', 'corporate_member', 'super_admin', 'operations_admin', 'finance_admin', 'support_agent'];

/**
 * Resolves the calling user from a verified Supabase access token, then reads the
 * role from the database. The client never chooses its own role.
 *
 * Dev only: when Supabase isn't configured and NODE_ENV !== 'production', the
 * `x-jride-dev-user: <userId>:<role>` header lets the demo apps call the API.
 */
export async function resolveActor(request: Request): Promise<Actor | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bearer = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

  if (url && serviceKey) {
    if (!bearer) return null;
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { data, error } = await admin.auth.getUser(bearer);
    if (error || !data.user) return null;
    const { data: profile } = await admin.from('jr_profiles').select('role, corporate_id').eq('id', data.user.id).maybeSingle();
    return { userId: data.user.id, role: (profile?.role as Role) ?? 'customer', corporateId: profile?.corporate_id ?? undefined, email: data.user.email ?? undefined };
  }

  if (process.env.NODE_ENV === 'production') return null;
  const dev = request.headers.get('x-jride-dev-user');
  if (!dev) return null;
  const [userId, role] = dev.split(':');
  if (!userId || !DEV_ROLES.includes(role as Role)) return null;
  return { userId, role: role as Role, corporateId: role.startsWith('corporate') ? 'corp_demo' : undefined };
}
