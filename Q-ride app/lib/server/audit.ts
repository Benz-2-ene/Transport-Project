import type { Actor } from './actor';
import { db } from './db';

/** Append-only audit log (PRD §66). Ordinary admins cannot alter it (trigger-enforced). */
export async function audit(request: Request, actor: Actor, action: string, targetType: string, targetId: string | null, before: unknown, after: unknown) {
  const sb = db();
  if (!sb) return;
  await sb.from('jr_audit_log').insert({
    actor_id: /^[0-9a-f-]{36}$/.test(actor.userId) ? actor.userId : null, actor_role: actor.role, action, target_type: targetType, target_id: targetId,
    before, after, ip: request.headers.get('x-forwarded-for')?.split(',')[0].trim() || null, user_agent: request.headers.get('user-agent')?.slice(0, 300) ?? null,
  });
}
