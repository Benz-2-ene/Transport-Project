/**
 * J-Tokens (PRD §42). Default: 1 qualifying completed ride = 1 J-Token; every 100,000 tokens
 * earns a ₦10,000 reward credit in the reward wallet. All values come from configuration.
 * Assumption (documented): reaching a milestone does not consume tokens; the next milestone is at
 * the next multiple of the threshold. Each milestone is issued exactly once (idempotency key per milestone).
 */
export interface TokenRules { perRide: number; threshold: number; rewardMinor: number }

/** A ride qualifies only once it is fully settled (never cancelled, failed or reversed rides). */
export function qualifies(status: string, riskAction: 'allow' | 'review' | 'block' | null): boolean {
  return status === 'settled' && riskAction !== 'block';
}

/** Milestone numbers newly reached when the balance moves from `before` to `after`. */
export function milestonesReached(before: number, after: number, threshold: number): number[] {
  if (threshold <= 0 || after <= before) return [];
  const out: number[] = [];
  for (let n = Math.floor(before / threshold) + 1; n <= Math.floor(after / threshold); n++) out.push(n);
  return out;
}

export function tokensToNextMilestone(balance: number, threshold: number): number {
  return threshold - (balance % threshold);
}

/** Referral reward is released only once the referred user completes their qualifying rides. */
export function referralEligible(referredFirstRideCompleted: boolean, sameDevice: boolean, samePaymentFingerprint: boolean): boolean {
  return referredFirstRideCompleted && !sameDevice && !samePaymentFingerprint;
}
