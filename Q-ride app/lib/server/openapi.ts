/** OpenAPI 3.1 description of the J'Ride v1 API (PRD §75). */
const err = { description: 'Error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } };
const okJson = (description: string) => ({ description, content: { 'application/json': { schema: { type: 'object' } } } });
const body = (props: Record<string, object>, required: string[] = []) => ({ required: true, content: { 'application/json': { schema: { type: 'object', properties: props, required } } } });
const idem = { $ref: '#/components/parameters/IdempotencyKey' };
const id = (name = 'id') => ({ name, in: 'path', required: true, schema: { type: 'string' } });
const op = (summary: string, tag: string, extra: object = {}) => ({ summary, tags: [tag], responses: { 200: okJson('OK'), 401: err, 403: err, 422: err }, ...extra });

export const OPENAPI = {
  openapi: '3.1.0',
  info: { title: "J'Ride API", version: '1.0.0', description: 'Move Smarter. Ride Better. Built by MB-Connect Dev Team. All amounts are integer minor units (kobo). Errors include an errorId for support.' },
  servers: [{ url: '/' }],
  security: [{ bearer: [] }],
  components: {
    securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'Supabase access token' } },
    parameters: { IdempotencyKey: { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', minLength: 8, maxLength: 80 } } },
    schemas: { Error: { type: 'object', properties: { error: { type: 'object', properties: { code: { type: 'string' }, message: { type: 'string' }, errorId: { type: 'string' }, details: {} } } } } },
  },
  paths: {
    '/api/v1/health': { get: { ...op('Liveness probe', 'System'), security: [] } },
    '/api/v1/fare-estimate': { post: { ...op('Server-side fare quotes for every category', 'Pricing'), security: [], requestBody: body({ distanceKm: { type: 'number' }, durationMinutes: { type: 'number' }, category: { type: 'string' }, promoCode: { type: 'string' }, includeRoutePass: { type: 'boolean' } }, ['distanceKm', 'durationMinutes']) } },
    '/api/v1/rides': {
      get: op('List my rides', 'Rides'),
      post: op('Request a ride (server re-prices; card rides return a checkout URL)', 'Rides', { parameters: [idem], requestBody: body({ pickup: { type: 'object' }, destination: { type: 'object' }, category: { type: 'string' }, paymentMethod: { enum: ['card', 'cash', 'wallet', 'corporate'] }, distanceKm: { type: 'number' }, durationMinutes: { type: 'number' }, promoCode: { type: 'string' }, offerMinor: { type: 'integer' }, scheduledFor: { type: 'string', format: 'date-time' } }, ['pickup', 'destination', 'category', 'distanceKm', 'durationMinutes']) }),
    },
    '/api/v1/rides/{id}': { get: op('Ride detail with driver live location (participants only)', 'Rides', { parameters: [id()] }) },
    '/api/v1/rides/{id}/transition': { post: op('Lifecycle action (PRD §18); start_trip requires the trip PIN', 'Rides', { parameters: [id(), idem], requestBody: body({ action: { enum: ['accept', 'decline', 'start_pickup', 'arrive', 'start_trip', 'complete', 'cancel', 'approve', 'reject', 'dispute', 'assign', 'suspend', 'open_negotiation', 'submit_for_approval', 'request'] }, pin: { type: 'string' } }, ['action']) }) },
    '/api/v1/rides/{id}/share': { post: op('Create an expiring trip-sharing link', 'Safety', { parameters: [id()] }) },
    '/api/v1/trip-shares/{token}': { get: { ...op('Public limited trip view', 'Safety', { parameters: [id('token')] }), security: [] } },
    '/api/v1/safety': { get: { ...op('Emergency numbers for a city', 'Safety'), security: [] }, post: op('SOS / incident report', 'Safety', { requestBody: body({ kind: { enum: ['sos', 'accident', 'harassment', 'route_deviation', 'unsafe_driving', 'other'] }, rideId: { type: 'string' }, lat: { type: 'number' }, lng: { type: 'number' } }, ['kind']) }) },
    '/api/v1/dispatch': { get: op('Open ride offers for approved drivers', 'Dispatch') },
    '/api/v1/drivers/location': { post: op('Publish driver GPS (rate-limited)', 'Dispatch', { requestBody: body({ lat: { type: 'number' }, lng: { type: 'number' }, heading: { type: 'number' }, speed: { type: 'number' }, accuracy: { type: 'number' } }, ['lat', 'lng']) }) },
    '/api/v1/corporate/approvals': { get: op('Business rides awaiting this approver', 'Corporate') },
    '/api/v1/payments/verify': { get: { ...op('Provider redirect target; verifies payment server-side', 'Payments'), security: [] } },
    '/api/v1/payments/webhook/paystack': { post: { ...op('Paystack webhook (HMAC-SHA512 verified, deduplicated)', 'Payments'), security: [] } },
    '/api/v1/wallets': { get: op('My wallets, ledger entries, J-Tokens and withdrawals', 'Wallet'), post: op('Top up wallet by card', 'Wallet', { parameters: [idem], requestBody: body({ amountMinor: { type: 'integer' } }, ['amountMinor']) }) },
    '/api/v1/wallets/bank-account': { post: op('Verify and save driver payout account', 'Wallet', { requestBody: body({ accountNumber: { type: 'string' }, bankCode: { type: 'string' } }, ['accountNumber', 'bankCode']) }) },
    '/api/v1/wallets/withdrawals': { post: op('Request a withdrawal', 'Wallet', { parameters: [idem], requestBody: body({ amountMinor: { type: 'integer' } }, ['amountMinor']) }) },
    '/api/v1/admin/withdrawals': { get: op('Withdrawal queue (finance)', 'Admin', { parameters: [{ name: 'status', in: 'query', schema: { type: 'string' } }] }) },
    '/api/v1/admin/withdrawals/{id}': { post: op('Approve, reject or mark a withdrawal paid', 'Admin', { parameters: [id()], requestBody: body({ decision: { enum: ['approve', 'reject', 'mark_completed'] } }, ['decision']) }) },
    '/api/v1/admin/config': { get: op('Settings, versions and Settings Search (?q=)', 'Admin'), post: op('Propose a dated configuration version', 'Admin', { requestBody: body({ key: { type: 'string' }, value: { type: 'object' }, effectiveFrom: { type: 'string', format: 'date-time' } }, ['key', 'value']) }) },
    '/api/v1/admin/config/{id}': { post: op('Four-eyes approve or reject a configuration version', 'Admin', { parameters: [id()], requestBody: body({ decision: { enum: ['approve', 'reject'] } }, ['decision']) }) },
    '/api/v1/admin/integrations': { get: op('Integrations with masked credentials and status', 'Admin') },
    '/api/v1/admin/integrations/{provider}': { post: op('Save integration credentials (encrypted)', 'Admin', { parameters: [id('provider')], requestBody: body({ enabled: { type: 'boolean' }, secrets: { type: 'object' }, settings: { type: 'object' } }) }) },
    '/api/v1/admin/integrations/{provider}/test': { post: op('Test an integration connection', 'Admin', { parameters: [id('provider')] }) },
    '/api/v1/reports/{type}': { get: op('Download a report (CSV, Excel or JSON)', 'Reports', { parameters: [id('type'), { name: 'format', in: 'query', schema: { enum: ['csv', 'xls', 'json'] } }, { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } }, { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } }] }) },
  },
};
