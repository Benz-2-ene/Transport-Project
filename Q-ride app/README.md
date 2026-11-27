# J'Ride

**Move Smarter. Ride Better.** · Built by MB-Connect Dev Team

J'Ride is an enterprise mobility platform. One shared backend (Next.js API + Supabase Postgres) serves:

| App | Where | For |
|---|---|---|
| User App | `/` | Book rides (cash, wallet, card, business), live tracking, trip PIN, J-Tokens |
| Driver App | `/driver` | Online/offline with live GPS, ride offers, trip flow with PIN, earnings |
| Company App | `/company` | Ride approvals, budgets, employees, policies, invoices |
| Admin App | `/admin` | Operations, withdrawals, reports, Configuration Centre, Integrations, audit |
| Wallet | `/wallet` | Balances from the ledger, top-up, bank account, withdrawals, J-Tokens |
| Safety Centre | `/safety` | SOS, emergency numbers, trip sharing, incident reports |
| Shared trip | `/trip/:token` | Public, expiring trip view |
| API docs | `/docs/api` | Interactive OpenAPI reference (`/api/v1/openapi.json`) |
| Mobile app | [`mobile/`](mobile) | Expo React Native app (rider and driver modes) |

## Documentation

- [docs/PRD.md](docs/PRD.md): product requirements
- [docs/PROCESS-MAP.md](docs/PROCESS-MAP.md): process flows
- [ARCHITECTURE.md](ARCHITECTURE.md): modules, invariants, security, deployment

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000 (reads .env.local)
npm test           # business rule tests
npm run typecheck
```

`.env.local` needs `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `APP_ENCRYPTION_KEY`. Card payments, bank verification and transfers need Paystack keys, added in **Admin → Integrations** or as `PAYSTACK_SECRET_KEY`.

## Database

Migrations live in `supabase/migrations/`. Apply new ones with:

```bash
node scripts/db-apply.mjs supabase/migrations/*.sql   # applied files are recorded and skipped
```

## Testing roles

Everyone who signs up is a `customer`. To test the other apps, give accounts roles in the Supabase SQL editor:

```sql
-- Driver (needs a driver record to accept rides)
update jr_profiles set role = 'driver' where email = 'driver@example.com';
insert into jr_drivers (profile_id, status) select id, 'active' from jr_profiles where email = 'driver@example.com';
-- Admins: configuration changes need two different approvers
update jr_profiles set role = 'super_admin'  where email = 'admin1@example.com';
update jr_profiles set role = 'system_admin' where email = 'admin2@example.com';
```

A driver can't accept their own ride, so use separate rider and driver accounts (two browsers or a private window).

## End-to-end ride flow

1. Rider books a cash ride → status **SEARCHING_FOR_DRIVER**. A 4-digit trip PIN is shown to the rider only.
2. Driver goes online (browser location permission) and accepts → **DRIVER_ACCEPTED**. The rider sees live status and the driver's position.
3. Driver: Start pickup → **DRIVER_EN_ROUTE**, I've arrived → **DRIVER_ARRIVED**, enters the rider's PIN → **TRIP_STARTED**.
4. Complete → **TRIP_COMPLETED → PAYMENT_PROCESSING → PAYMENT_COMPLETED → SETTLED**. The payment, driver credit and 10% commission post to the ledger in one transaction, and the rider earns 1 J-Token.

Card rides wait in `quoted` until Paystack confirms payment server-side. Wallet rides need a wallet balance (top up at `/wallet`).

## CI/CD

`.github/workflows/ci.yml`: install → typecheck → tests → audit → migration check → build. On `main` it then applies migrations, deploys to Vercel and runs a smoke test.

GitHub secrets needed: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`.

## Still open

- Notification delivery (SMS, WhatsApp, email, push): the providers can be configured but nothing sends yet
- PDF invoices and PDF reports (CSV and Excel are done)
- Native store builds: run `eas build` from `mobile/`
- Redis-backed rate limiting for multi-instance deployments
- Multi-tenancy
