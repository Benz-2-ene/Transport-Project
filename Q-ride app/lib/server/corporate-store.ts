import type { PolicyContext, TravelPolicy } from '../domain/corporate';

/** Demo company policy. Production loads jr_corporate_policies per department. */
export const DEMO_POLICY: TravelPolicy = {
  allowedCategories: ['jgo', 'comfort', 'prime'],
  maxFarePerRideMinor: 1500000,
  monthlyBudgetPerEmployeeMinor: 15000000,
  allowedHours: { start: 6, end: 22 },
  allowedWeekdays: [1, 2, 3, 4, 5],
  approvalRequiredAboveMinor: 1000000,
};

export function demoBudgetContext(_employeeId: string, now = new Date()): Omit<PolicyContext, 'category' | 'fareMinor'> {
  const lagos = new Date(now.toLocaleString('en-US', { timeZone: 'Africa/Lagos' }));
  return { employeeSpentThisMonthMinor: 4200000, departmentRemainingBudgetMinor: 180000000, localHour: lagos.getHours(), weekday: lagos.getDay() };
}
