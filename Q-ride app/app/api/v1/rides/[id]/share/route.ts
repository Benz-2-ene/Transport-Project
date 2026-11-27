import { createHash, randomBytes } from 'crypto';
import { resolveActor } from '../../../../../../lib/server/actor';
import { appUrl, requireDb } from '../../../../../../lib/server/db';
import { apiError, ok } from '../../../../../../lib/server/http';
import { rides } from '../../../../../../lib/server/ride-repository';

/** POST /api/v1/rides/:id/share — rider creates an expiring trip-sharing link (PRD §32). Only the token hash is stored. */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  const ride = await rides.get(params.id);
  if (!ride || ride.customerId !== actor.userId) return apiError(404, 'not_found', 'Ride not found.');

  const token = randomBytes(24).toString('base64url');
  const expiresAt = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
  const { error } = await requireDb().from('jr_trip_shares').insert({
    token_hash: createHash('sha256').update(token).digest('hex'), ride_id: ride.id, created_by: actor.userId, expires_at: expiresAt,
  });
  if (error) return apiError(500, 'share_failed', 'Could not create a share link.');
  return ok({ url: `${appUrl(request)}/trip/${token}`, expiresAt }, 201);
}
