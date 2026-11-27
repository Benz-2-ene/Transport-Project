# J'Ride architecture

J'Ride is a **modular monolith**: one Next.js/TypeScript deployment plus Supabase PostgreSQL/Auth, organised into domain modules that can later be split into separate services without rewriting business logic. All four apps (User, Driver, Company, Admin), plus the future native iOS/Android apps, use the same versioned HTTP API. **No pricing, settlement, eligibility, reward or state-transition rule runs only in the client.**

Process flows: [docs/PROCESS-MAP.md](docs/PROCESS-MAP.md). Requirements: [docs/PRD.md](docs/PRD.md).

## Layers

| Layer | Location | Rule |
|---|---|---|
| Apps (UI) | `app/*`, `components/*` | Display data and send *intent* only. Never computes fares, balances or permissions. |
| API gateway | `app/api/v1/*` | Auth → RBAC → validation → idempotency → domain → repository. Structured errors with `errorId`. |
| Domain | `lib/domain/*` | Pure, deterministic, unit-tested functions. No I/O. Money is integer minor units. |
| Server infra | `lib/server/*` | Actor resolution, repositories, config, rate limiting, promo lookup |
| Data | `supabase/migrations/*` | PostgreSQL + RLS, append-only ledgers, four-eyes constraints |

## Domain modules

| Module | File | Responsibility |
|---|---|---|
| Pricing | `pricing.ts` | Category rules, surge cap, promotions, rounding, negotiation range |
| Ride engine | `ride-state.ts` | Lifecycle state machine, actor checks, cancellation fees |
| Dispatch | `dispatch.ts` | Driver eligibility + ranking |
| Settlement | `settlement.ts` | Commission (tax-inclusive), balanced ledger postings, refund guard |
| Rewards | `rewards.ts` | J-Token earn and redeem, tiers, referral eligibility |
| Corporate | `corporate.ts` | Travel policy → allow / needs_approval / deny |
| RoutePass | `routepass.ts` | Bundle pricing, route-radius matching |
| Risk | `risk.ts` | Fraud signal scoring → allow / review / block |
| RBAC | `rbac.ts` | Role → permission matrix, four-eyes helper |

Provider adapters sit behind interfaces: `RideRepository` (memory now, Postgres next), `PaymentProvider`, `MapsProvider`, `MessagingProvider`, `StorageProvider`. Provider credentials are server-only.

## Invariants

- **Ride lifecycle (PRD §18):** `requested → searching_for_driver → (driver_assigned) → driver_accepted → driver_en_route → driver_arrived → trip_started → trip_completed → payment_processing → payment_completed → settled`, preceded by `quoted` (awaiting card payment) or `pending_approval` (business rides). Other end states: `customer_cancelled`, `driver_cancelled`, `cancelled`, `expired`, `no_driver_found`, `payment_failed`, `disputed`, `suspended`. Every transition is validated against the current state and the actor, recorded in `jr_ride_events`, and deduplicated by `Idempotency-Key`. Starting a trip requires the rider's PIN when configured.
- **Only approved drivers** hold the `driver` role, which carries `ride:accept`. Drivers can't accept their own requests.
- **Server re-pricing:** the server recomputes the fare when a ride is requested. A client value is accepted only as a negotiation offer inside the configured range.
- **Payments:** card rides are authorised before dispatch and captured after completion. Webhooks are signature-verified and deduplicated by provider event id.
- **Ledger:** completion writes customer capture, driver credit, platform commission and promo expense **in one transaction**, and the postings must sum to zero. Commission defaults to 10% *inclusive* of tax. Ledger, token, audit and ride-event tables are immutable (enforced by triggers).
- **Four-eyes:** configuration versions and payout batches need an approver who isn't the author (DB check constraints + `canApproveConfigChange`).
- **Privacy:** rider contact details never reach drivers (calls are masked). Dispatch offers expose only pickup area, destination and fare.

## Security

Supabase RLS limits rows to participants. Staff access goes through `jr_is_staff()` and company access through `jr_corporate_role()`. The promo catalogue, idempotency keys and webhook events have no client policies, so only the service role can read them. Bearer tokens are verified server-side and roles come from `jr_profiles`. Sensitive documents live in private storage behind short-lived signed URLs. Every endpoint is rate-limited (in-memory now, Redis in production).

## Real-time & workers

Dispatch offers, trip status and SOS alerts go over WebSockets (Supabase Realtime or a dedicated gateway), with HTTP polling as the fallback (already implemented). Queue workers handle payment reconciliation, offer-wave expiry, scheduled-ride release, RoutePass expiry, token minting, invoice generation, payout batches, document-expiry suspension and notification fan-out.

## Deployment

Separate dev, staging and production environments. Migrations run through CI. Secrets come from the platform secret store. Production also needs Postgres PITR backups, Redis, object storage, error tracking (with `errorId` correlation), uptime checks on `/api/v1/health`, and dashboards for dispatch latency, payment success and ledger balance. See `.env.example` for the configuration groups.
