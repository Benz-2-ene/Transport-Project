/**
 * Sample data for the demo screens. Everything here is illustrative and replaced
 * by API reads once the production repositories are connected.
 */
export interface Place { id: string; label: string; area: string; lat: number; lng: number }

export const PLACES: Place[] = [
  { id: 'lekki1', label: 'Lekki Phase 1', area: 'Eti-Osa', lat: 6.4474, lng: 3.4723 },
  { id: 'vi', label: 'Victoria Island', area: 'Eti-Osa', lat: 6.4281, lng: 3.4219 },
  { id: 'ikoyi', label: 'Ikoyi', area: 'Eti-Osa', lat: 6.4549, lng: 3.4346 },
  { id: 'yaba', label: 'Yaba', area: 'Lagos Mainland', lat: 6.5095, lng: 3.3711 },
  { id: 'ikeja', label: 'Ikeja GRA', area: 'Ikeja', lat: 6.5833, lng: 3.35 },
  { id: 'mmia', label: 'Murtala Muhammed Airport (MMIA)', area: 'Ikeja', lat: 6.5774, lng: 3.3212 },
  { id: 'surulere', label: 'Surulere', area: 'Surulere', lat: 6.5006, lng: 3.3581 },
  { id: 'ajah', label: 'Ajah', area: 'Eti-Osa', lat: 6.4698, lng: 3.5852 },
];

export const SAVED_PLACES = [
  { name: 'Home', placeId: 'lekki1' },
  { name: 'Office', placeId: 'vi' },
  { name: 'Gym', placeId: 'ikoyi' },
];

export const RECENT_TRIPS = [
  { id: 'r1', from: 'Lekki Phase 1', to: 'Victoria Island', when: 'Yesterday, 8:12 AM', fareMinor: 420000, category: "J'Comfort" },
  { id: 'r2', from: 'Victoria Island', to: 'Ikoyi', when: 'Mon, 6:40 PM', fareMinor: 210000, category: "J'Go" },
  { id: 'r3', from: 'Ikoyi', to: 'Murtala Muhammed Airport', when: '18 Nov, 5:05 AM', fareMinor: 1150000, category: "J'Prime" },
];

export const CUSTOMER = { firstName: 'Ada', tokens: 1240, completedRides90d: 31, referralCode: 'ADA-JR7K', corporate: 'Northwind Logistics' };

export const DRIVER = {
  name: 'Emeka O.', rating: 4.93, acceptance: 0.94, tripsToday: 7, earningsTodayMinor: 2184000, onlineMinutes: 312,
  vehicle: 'Toyota Camry 2021 · LND 482 KJ', walletMinor: 8642000,
  documents: [
    { name: "Driver's licence", status: 'valid', expires: 'Aug 2028' },
    { name: 'Vehicle registration', status: 'valid', expires: 'Mar 2027' },
    { name: 'Insurance certificate', status: 'expiring', expires: '14 Dec 2026' },
    { name: 'LASDRI card', status: 'valid', expires: 'Jun 2027' },
  ],
};

export const COMPANY = {
  name: 'Northwind Logistics', spendMtdMinor: 482350000, budgetMinor: 900000000, ridesMtd: 1184, headcount: 214, avgFareMinor: 407400,
  departments: [
    { name: 'Sales', employees: 62, spentMinor: 168200000, budgetMinor: 250000000 },
    { name: 'Operations', employees: 88, spentMinor: 201450000, budgetMinor: 300000000 },
    { name: 'Finance', employees: 21, spentMinor: 38900000, budgetMinor: 100000000 },
    { name: 'Executive', employees: 9, spentMinor: 73800000, budgetMinor: 150000000 },
  ],
  approvals: [
    { id: 'ap1', employee: 'Tolu Bakare', dept: 'Sales', route: 'Ikeja GRA → Ajah', fareMinor: 1240000, reason: 'Fare exceeds the per-ride limit', when: 'Today, 7:42 PM' },
    { id: 'ap2', employee: 'Chidi Nwosu', dept: 'Operations', route: 'Yaba → MMIA', fareMinor: 890000, reason: 'Outside permitted travel hours', when: 'Today, 10:58 PM' },
    { id: 'ap3', employee: 'Grace Adeyemi', dept: 'Executive', route: 'Ikoyi → Lekki Phase 1', fareMinor: 1080000, reason: 'Fare requires manager approval', when: 'Tomorrow, 6:15 AM' },
  ],
  employees: [
    { name: 'Tolu Bakare', dept: 'Sales', role: 'Member', rides: 22, spentMinor: 9840000, status: 'Active' },
    { name: 'Chidi Nwosu', dept: 'Operations', role: 'Approver', rides: 31, spentMinor: 11220000, status: 'Active' },
    { name: 'Grace Adeyemi', dept: 'Executive', role: 'Admin', rides: 14, spentMinor: 15640000, status: 'Active' },
    { name: 'Ifeanyi Okafor', dept: 'Finance', role: 'Member', rides: 6, spentMinor: 1980000, status: 'Invited' },
  ],
  invoices: [
    { id: 'INV-2026-10', period: 'October 2026', amountMinor: 761200000, status: 'Paid', due: '15 Nov 2026' },
    { id: 'INV-2026-09', period: 'September 2026', amountMinor: 702850000, status: 'Paid', due: '15 Oct 2026' },
    { id: 'INV-2026-11', period: 'November 2026 (open)', amountMinor: 482350000, status: 'Accruing', due: '15 Dec 2026' },
  ],
};

export const ADMIN = {
  metrics: { activeTrips: 1284, driversOnline: 4120, gbvTodayMinor: 18420000000, completionRate: 0.936, avgPickupMin: 4.2, openIncidents: 3 },
  verificationQueue: [
    { id: 'd1', name: 'Bisi Lawal', city: 'Lagos', vehicle: 'Kia Rio 2020', submitted: '2h ago', checks: { identity: 'pass', licence: 'pass', vehicle: 'pending', background: 'pending' } },
    { id: 'd2', name: 'Kunle Ade', city: 'Lagos', vehicle: 'Toyota Sienna 2018', submitted: '5h ago', checks: { identity: 'pass', licence: 'fail', vehicle: 'pass', background: 'pending' } },
    { id: 'd3', name: 'Musa Ibrahim', city: 'Abuja', vehicle: 'Honda Accord 2022', submitted: '1d ago', checks: { identity: 'pass', licence: 'pass', vehicle: 'pass', background: 'pass' } },
  ],
  riskAlerts: [
    { id: 'rk1', score: 82, subject: 'Rider acct #A-19302', reason: 'Device linked to a banned account', action: 'Blocked' },
    { id: 'rk2', score: 55, subject: 'Driver #D-4471', reason: 'GPS spoofing pattern · repeated cancellations', action: 'In review' },
    { id: 'rk3', score: 45, subject: 'Promo WELCOME20', reason: 'Promotion abuse across accounts (6 devices)', action: 'In review' },
  ],
  tickets: [
    { id: 'T-88213', subject: 'Charged after cancelling', priority: 'High', channel: 'In-app', age: '18m', sla: 'ok' },
    { id: 'T-88207', subject: 'Lost item: black laptop bag', priority: 'Urgent', channel: 'Phone', age: '42m', sla: 'risk' },
    { id: 'T-88190', subject: 'Driver took longer route', priority: 'Normal', channel: 'Email', age: '2h', sla: 'ok' },
  ],
  payouts: [
    { batch: 'PO-2026-11-26-A', drivers: 2841, amountMinor: 9412000000, status: 'Awaiting approval' },
    { batch: 'PO-2026-11-25-A', drivers: 2790, amountMinor: 9188000000, status: 'Settled' },
  ],
  services: [
    { name: 'Payment gateway', status: 'operational' },
    { name: 'Maps & routing', status: 'operational' },
    { name: 'Dispatch engine', status: 'operational' },
    { name: 'SMS / OTP delivery', status: 'degraded' },
    { name: 'Push notifications', status: 'operational' },
  ],
};
