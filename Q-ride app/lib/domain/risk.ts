/** Rule-based fraud/risk scoring. Scores >= 70 block; 40-69 route to manual review. */
export interface RiskSignals {
  accountAgeHours: number;
  failedPaymentsLast24h: number;
  distinctCardsLast7d: number;
  ridesCancelledLast24h: number;
  gpsSpeedAnomaly: boolean; // implausible jumps between GPS fixes
  deviceSharedWithBannedAccount: boolean;
  promoRedemptionsSameDevice: number;
  driverAndRiderSameDevice: boolean;
}

export interface RiskAssessment { score: number; action: 'allow' | 'review' | 'block'; reasons: string[] }

export function assessRisk(s: RiskSignals): RiskAssessment {
  const reasons: string[] = [];
  let score = 0;
  const add = (cond: boolean, pts: number, why: string) => { if (cond) { score += pts; reasons.push(why); } };

  add(s.deviceSharedWithBannedAccount, 80, 'Device linked to a banned account');
  add(s.driverAndRiderSameDevice, 70, 'Driver and rider on the same device (collusion)');
  add(s.gpsSpeedAnomaly, 35, 'GPS spoofing pattern');
  add(s.failedPaymentsLast24h >= 3, 25, 'Repeated payment failures');
  add(s.distinctCardsLast7d >= 4, 25, 'Card testing pattern');
  add(s.promoRedemptionsSameDevice >= 3, 30, 'Promotion abuse across accounts');
  add(s.ridesCancelledLast24h >= 5, 15, 'Excessive cancellations');
  add(s.accountAgeHours < 1, 10, 'Brand-new account');

  score = Math.min(100, score);
  return { score, action: score >= 70 ? 'block' : score >= 40 ? 'review' : 'allow', reasons };
}
