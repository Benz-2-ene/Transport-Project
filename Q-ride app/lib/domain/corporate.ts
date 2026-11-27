import type { RideCategory } from './pricing';

/** Corporate travel policy evaluation. Runs on the server before a business ride is requested. */
export interface TravelPolicy {
  allowedCategories: RideCategory[];
  maxFarePerRideMinor: number;
  monthlyBudgetPerEmployeeMinor: number;
  allowedHours: { start: number; end: number } | null; // local hour, end exclusive; null = any time
  allowedWeekdays: number[] | null; // 0=Sun..6=Sat
  approvalRequiredAboveMinor: number | null;
}

export interface PolicyContext {
  category: RideCategory;
  fareMinor: number;
  employeeSpentThisMonthMinor: number;
  departmentRemainingBudgetMinor: number;
  localHour: number;
  weekday: number;
}

export type PolicyDecision =
  | { decision: 'allow' }
  | { decision: 'needs_approval'; reasons: string[] }
  | { decision: 'deny'; reasons: string[] };

export function evaluatePolicy(policy: TravelPolicy, ctx: PolicyContext): PolicyDecision {
  const deny: string[] = [];
  const approve: string[] = [];

  if (!policy.allowedCategories.includes(ctx.category)) deny.push('Ride type is not allowed by company policy');
  if (ctx.fareMinor > ctx.departmentRemainingBudgetMinor) deny.push('Department budget is exhausted');
  if (policy.allowedHours) {
    const { start, end } = policy.allowedHours;
    const inWindow = start <= end ? ctx.localHour >= start && ctx.localHour < end : ctx.localHour >= start || ctx.localHour < end;
    if (!inWindow) approve.push('Outside permitted travel hours');
  }
  if (policy.allowedWeekdays && !policy.allowedWeekdays.includes(ctx.weekday)) approve.push('Outside permitted travel days');
  if (ctx.fareMinor > policy.maxFarePerRideMinor) approve.push('Fare exceeds the per-ride limit');
  if (ctx.employeeSpentThisMonthMinor + ctx.fareMinor > policy.monthlyBudgetPerEmployeeMinor) approve.push('Exceeds monthly employee budget');
  if (policy.approvalRequiredAboveMinor !== null && ctx.fareMinor > policy.approvalRequiredAboveMinor) approve.push('Fare requires manager approval');

  if (deny.length) return { decision: 'deny', reasons: deny };
  if (approve.length) return { decision: 'needs_approval', reasons: approve };
  return { decision: 'allow' };
}
