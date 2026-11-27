# J'Ride Process Map & Flows

**Move Smarter. Ride Better.** · MB-Connect Dev Team

This document maps the main business processes of the J'Ride platform: who acts, which system module owns each step, and where server-side controls apply. It goes with [PRD.md](PRD.md) and [../ARCHITECTURE.md](../ARCHITECTURE.md).

Diagrams use [Mermaid](https://mermaid.js.org/). They render on GitHub, GitLab, and in VS Code with a Mermaid preview extension.

**Legend**

| Marker | Meaning |
|---|---|
| 🔒 | Server-enforced control. The client can't bypass it. |
| 💰 | Financial posting to the append-only ledger |
| ⚡ | Real-time event (WebSocket or push) |
| 🧾 | Audit log entry |

---

## Contents

1. [Platform context](#1-platform-context)
2. [Account registration & sign-in](#2-account-registration--sign-in)
3. [End-to-end ride booking](#3-end-to-end-ride-booking)
4. [Ride lifecycle state machine](#4-ride-lifecycle-state-machine)
5. [Pricing & quote](#5-pricing--quote)
6. [Dispatch & driver matching](#6-dispatch--driver-matching)
7. [Fare negotiation](#7-fare-negotiation)
8. [Payment, settlement & commission](#8-payment-settlement--commission)
9. [Corporate business ride & approval](#9-corporate-business-ride--approval)
10. [Corporate billing & invoicing](#10-corporate-billing--invoicing)
11. [Driver onboarding & verification](#11-driver-onboarding--verification)
12. [Driver payouts](#12-driver-payouts)
13. [RoutePass subscription](#13-routepass-subscription)
14. [J-Tokens, promotions & referrals](#14-q-tokens-promotions--referrals)
15. [Cancellation, refunds & disputes](#15-cancellation-refunds--disputes)
16. [Safety & SOS](#16-safety--sos)
17. [Fraud & risk](#17-fraud--risk)
18. [Support tickets](#18-support-tickets)
19. [Configuration change (four-eyes)](#19-configuration-change-four-eyes)
20. [Process ownership matrix](#20-process-ownership-matrix)

---

## 1. Platform context

```mermaid
flowchart TB
  subgraph Apps["Client applications"]
    U["User App<br/>iOS · Android · PWA"]
    D["Driver App<br/>iOS · Android"]
    C["Company App<br/>Web"]
    A["Admin App<br/>Web"]
  end

  GW["API Gateway /api/v1<br/>Auth · RBAC · rate limit · idempotency"]

  subgraph Core["Modular monolith: domain modules"]
    ID[Identity & RBAC]
    RIDE[Ride engine]
    DIS[Dispatch]
    PRC[Pricing]
    MAP[Maps & routing]
    PAY[Payments]
    WAL[Wallet & ledger]
    FIN[Finance & settlement]
    REW[Rewards / J-Tokens]
    CORP[Corporate]
    RP[RoutePass]
    NOT[Notifications]
    SUP[Support & safety]
    RISK[Risk & fraud]
    CFG[Configuration & audit]
  end

  subgraph Infra["Infrastructure"]
    DB[(PostgreSQL<br/>RLS)]
    CACHE[(Redis<br/>geo index, rate limits)]
    Q[[Queue / workers]]
    OBJ[(Object storage<br/>documents, receipts)]
  end

  EXT1([Payment provider])
  EXT2([Maps provider])
  EXT3([SMS / email / push])

  U & D & C & A --> GW --> Core
  Core --> DB & CACHE & Q & OBJ
  PAY <--> EXT1
  MAP <--> EXT2
  NOT --> EXT3
```

---

## 2. Account registration & sign-in

```mermaid
flowchart LR
  S([Open app]) --> M{Method}
  M -->|Phone| P[Enter phone] --> OTP1[Send SMS OTP 🔒 rate-limited]
  M -->|Email| E[Enter email] --> OTP2[Send email OTP / magic link]
  M -->|Google / Apple| O[OAuth redirect] --> CB[Auth callback]
  OTP1 & OTP2 --> V{OTP valid?}
  V -->|No, under 5 tries| M
  V -->|No, 5 tries| LOCK[Temporary lock 🔒] --> S
  V -->|Yes| CB
  CB --> NEW{New user?}
  NEW -->|Yes| PROF[Create profile<br/>role = customer 🔒] --> RISK[Device and risk check]
  NEW -->|No| SESS
  RISK -->|allow| SESS[Issue session<br/>register device]
  RISK -->|block| DENY([Blocked: support contact])
  SESS --> BIO{Mobile with biometrics?}
  BIO -->|Yes| ENROLL[Offer biometric unlock] --> HOME([Home: Where are you going?])
  BIO -->|No| HOME
```

**Controls:** the role is always assigned by the server, never sent by the client. Sessions are listed under *Devices* and can be revoked. Account deletion soft-deletes the profile and anonymises personal data once the retention period ends.

---

## 3. End-to-end ride booking

```mermaid
sequenceDiagram
  autonumber
  actor R as Rider (User App)
  participant API as API Gateway
  participant PR as Pricing
  participant RD as Ride engine
  participant PY as Payments
  participant DS as Dispatch
  actor DR as Driver (Driver App)
  participant LG as Ledger

  R->>API: Set pickup and destination (Maps autocomplete)
  API->>PR: POST /fare-estimate {km, min, promo}
  PR-->>R: Quotes per category (valid 120 s) 🔒
  R->>API: POST /rides {category, payment, Idempotency-Key}
  API->>PR: Re-price on server, ignore client fare 🔒
  API->>RD: Create ride (status = requested), event 🧾
  alt Card payment
    RD->>PY: Authorise (hold) quoted fare
    PY-->>RD: authorised / failed
  end
  RD->>DS: Ride requested ⚡
  DS->>DR: Offer, wave 1 (top-ranked drivers) ⚡
  DR->>API: accept 🔒 approved driver only
  API->>RD: requested → assigned ⚡ notify rider
  DR->>API: start_pickup → arrive → start_trip
  RD-->>R: Live status and ETA ⚡
  DR->>API: complete
  API->>RD: in_progress → completed
  RD->>PY: Capture final fare
  RD->>LG: Post capture, driver credit, commission 💰 (one transaction)
  RD-->>R: Receipt, J-Tokens, rate driver
  RD-->>DR: Earnings credited, rate rider
```

---

## 4. Ride lifecycle state machine

Implemented in [`lib/domain/ride-state.ts`](../lib/domain/ride-state.ts). Every transition checks both the current state and the actor's role, and is idempotent.

```mermaid
stateDiagram-v2
  [*] --> quoted
  quoted --> requested: request (customer)
  quoted --> pending_approval: submit_for_approval (corporate)
  pending_approval --> requested: approve (approver)
  pending_approval --> cancelled: reject (approver)
  requested --> negotiating: open_negotiation
  requested --> assigned: accept (driver)
  negotiating --> assigned: accept (driver)
  requested --> no_driver_found: expire (system)
  negotiating --> no_driver_found: expire (system)
  assigned --> driver_arriving: start_pickup
  driver_arriving --> driver_arrived: arrive
  driver_arrived --> in_progress: start_trip
  in_progress --> completed: complete
  in_progress --> payment_failed: fail_payment (system)
  completed --> payment_failed: fail_payment (system)
  quoted --> cancelled: cancel
  requested --> cancelled: cancel
  negotiating --> cancelled: cancel
  assigned --> cancelled: cancel (fee after grace)
  driver_arriving --> cancelled: cancel (fee after grace)
  driver_arrived --> cancelled: cancel (fee applies)
  completed --> [*]
  cancelled --> [*]
  no_driver_found --> [*]
  payment_failed --> [*]
```

---

## 5. Pricing & quote

Implemented in [`lib/domain/pricing.ts`](../lib/domain/pricing.ts).

```mermaid
flowchart LR
  IN[/distance, duration, category, promo/] --> VAL{Valid trip?<br/>0–500 km, 0–600 min 🔒}
  VAL -->|No| ERR([422 invalid_trip])
  VAL -->|Yes| CFG[Load city config<br/>dated version]
  CFG --> MET["Metered = base + perKm × km + perMin × min"]
  MET --> MIN["max(minimum, metered)"]
  MIN --> SRG["× surge (1 to city cap) 🔒"]
  SRG --> FEE[+ booking fee]
  FEE --> PROMO{Promo valid?<br/>active, dates, category, min fare 🔒}
  PROMO -->|Yes| DISC["− discount (capped, never below minimum)"]
  PROMO -->|No| RND
  DISC --> RND[Round up to ₦50]
  RND --> NEG[Negotiation range<br/>85%–150% of quote]
  NEG --> OUT[/Quote + pricingVersion/]
```

---

## 6. Dispatch & driver matching

Implemented in [`lib/domain/dispatch.ts`](../lib/domain/dispatch.ts).

```mermaid
flowchart TB
  REQ([Ride requested]) --> POOL[Query geo index:<br/>drivers within radius]
  POOL --> ELIG{"Eligible? 🔒<br/>approved/active · online · not on trip<br/>documents valid · category match"}
  ELIG -->|No| DROP[Exclude]
  ELIG -->|Yes| SCORE["Score = distance + (5 − rating) × 300 + (1 − acceptance) × 500"]
  SCORE --> WAVE[Offer to top N, wave of 20 s ⚡]
  WAVE --> ACC{Accepted?}
  ACC -->|Yes, first wins: row lock 🔒| ASSIGN([assigned])
  ACC -->|No / timeout| MORE{Waves left and radius under max?}
  MORE -->|Yes| EXPAND[Expand radius, next wave] --> POOL
  MORE -->|No| NDF([no_driver_found → release payment hold])
```

---

## 7. Fare negotiation

```mermaid
sequenceDiagram
  actor R as Rider
  participant API as Pricing / Ride
  actor D as Driver
  R->>API: Offer amount
  API->>API: validateOffer: within 85–150% of quote 🔒
  alt Out of range
    API-->>R: 422 invalid_offer + allowed range
  else In range
    API->>D: Offer to nearby drivers ⚡
    D->>API: Accept, or counter-offer (also range-checked 🔒)
    API-->>R: Counter-offer ⚡
    R->>API: Accept counter
    API->>API: agreedFare locked on ride 🧾
  end
```

---

## 8. Payment, settlement & commission

Implemented in [`lib/domain/settlement.ts`](../lib/domain/settlement.ts).

```mermaid
flowchart TB
  C([Trip completed]) --> M{Payment method}
  M -->|Card| CAP[Capture authorised amount]
  M -->|Wallet| WD[Debit rider wallet 🔒 balance check]
  M -->|Cash| CASH[Driver collected cash<br/>commission debited from driver wallet]
  M -->|Corporate| AR[Post to company receivable]
  CAP --> WH[Provider webhook<br/>verify signature, dedupe event id 🔒]
  WH -->|captured| POST
  WH -->|failed| PF([payment_failed → retry / collections])
  WD & AR & CASH --> POST
  POST["Single DB transaction 💰<br/>− customer payment<br/>+ driver wallet (gross − commission + tips + tolls)<br/>+ platform revenue (10% commission, tax-inclusive)<br/>− promo expense (platform-funded)"]
  POST --> BAL{Sum = 0? 🔒}
  BAL -->|No| ABORT([Rollback + alert])
  BAL -->|Yes| DONE([Receipt · J-Tokens · driver notified])
```

**Rules:** commission is worked out on the pre-promotion fare, so promotions are paid for by the platform and not by the driver. Tips and tolls go 100% to the driver. Ledger rows are immutable: corrections are new reversing entries.

---

## 9. Corporate business ride & approval

Implemented in [`lib/domain/corporate.ts`](../lib/domain/corporate.ts).

```mermaid
flowchart TB
  E([Employee selects Business payment]) --> MEM{Active member of company? 🔒}
  MEM -->|No| X1([403 not_corporate_member])
  MEM -->|Yes| POL[Evaluate travel policy 🔒]
  POL --> D{Decision}
  D -->|deny: category not allowed /<br/>department budget exhausted| X2([422 policy_denied + reasons])
  D -->|allow| REQ([requested → dispatch])
  D -->|needs approval: over limit,<br/>outside hours/days, over monthly budget| PA[pending_approval]
  PA --> NOTIFY[Notify department approver ⚡]
  NOTIFY --> AP{"Approver decides<br/>(not the requester 🔒)"}
  AP -->|approve| REQ
  AP -->|reject| CXL([cancelled → employee notified])
  AP -->|no answer before pickup time| EXP([expired → cancelled])
```

---

## 10. Corporate billing & invoicing

```mermaid
flowchart LR
  R([Completed business ride]) --> ACC[Accrue to company<br/>and department 💰]
  ACC --> BUD[Update budget usage<br/>alert at 80% and 100%]
  BUD --> EOM{Month end?}
  EOM -->|No| R
  EOM -->|Yes| INV[Worker generates invoice<br/>lines by department / employee]
  INV --> PDF[Branded PDF invoice → storage]
  PDF --> SEND[Email billing contact]
  SEND --> PAY{Paid by due date?}
  PAY -->|Yes| CLR[Mark paid, reconcile 💰]
  PAY -->|No| OD[Overdue → reminders → credit hold 🔒]
```

---

## 11. Driver onboarding & verification

```mermaid
flowchart TB
  A([Driver signs up]) --> P[Profile + vehicle details]
  P --> DOCS[Upload documents<br/>licence · ID · registration · insurance · permit]
  DOCS --> AUTO[Automated checks<br/>OCR, expiry, face match]
  AUTO --> BG[Background check provider]
  BG --> Q[Compliance review queue<br/>Admin App]
  Q --> ALL{All checks pass? 🔒}
  ALL -->|No| REJ[Reject or request resubmission] --> DOCS
  ALL -->|Yes| APR[Approve → grant driver role 🔒 🧾]
  APR --> TRAIN[Safety briefing + first-login checklist]
  TRAIN --> ACTIVE([Active: can go online])
  ACTIVE --> EXP{Document expiring?<br/>daily worker}
  EXP -->|30/7/1 days| WARN[Remind driver]
  EXP -->|Expired| SUSP[Auto-suspend from dispatch 🔒] --> DOCS
```

---

## 12. Driver payouts

```mermaid
flowchart LR
  W[(Driver wallet balances)] --> B[Nightly worker builds payout batch]
  B --> R[Finance reviews batch]
  R --> A{Second approver ≠ creator? 🔒}
  A -->|No| R
  A -->|Yes| SEND[Send transfers via provider<br/>per-payout idempotency key]
  SEND --> WH{Transfer webhook}
  WH -->|settled| DEB[Debit driver wallet 💰]
  WH -->|failed| RET[Return to balance + notify driver]
  INST([Driver taps Cash out now]) --> FEE[Instant payout fee] --> SEND
```

---

## 13. RoutePass subscription

Implemented in [`lib/domain/routepass.ts`](../lib/domain/routepass.ts).

```mermaid
flowchart TB
  S(["Rider chooses route + plan<br/>10 / 20 / 40 trips"]) --> PRICE["Server prices bundle from base J'Go fare 🔒"]
  PRICE --> PAY[Charge upfront 💰]
  PAY --> ACT[Subscription active<br/>trips_total, expires_at]
  ACT --> BOOK([Rider books a ride])
  BOOK --> MATCH{Pickup and drop-off within 750 m<br/>of subscribed route? 🔒}
  MATCH -->|No| NORMAL[Charged as normal ride]
  MATCH -->|Yes| LEFT{Trips left and not expired?}
  LEFT -->|Yes| USE[Fare = locked per-trip price<br/>trips_used + 1]
  LEFT -->|No| END[exhausted / expired → offer renewal]
  USE --> DRV[Driver paid full metered fare<br/>platform absorbs difference 💰]
```

---

## 14. J-Tokens, promotions & referrals

Implemented in [`lib/domain/rewards.ts`](../lib/domain/rewards.ts).

```mermaid
flowchart LR
  subgraph Earn
    C([Paid ride completed]) --> T["Tokens = floor(paid ÷ ₦100) × tier multiplier<br/>cap 500 per ride 🔒"]
    T --> L[(Token ledger, append-only, one row per ride)]
  end
  subgraph Tier["Tier (rolling 90 days)"]
    B[Blue 1×] --> S[Silver 25 rides 1.25×] --> G[Gold 75 rides 1.5×] --> RY[Royal 200 rides 2×]
  end
  subgraph Redeem
    RQ([Apply tokens at checkout]) --> RV["100 tokens = ₦500<br/>max 50% of fare 🔒"]
  end
  subgraph Referral
    REF([Friend signs up with code]) --> FR{First paid ride done?<br/>different device and card? 🔒}
    FR -->|Yes| PAYR[Reward both 💰]
    FR -->|No| HOLD[Pending / rejected]
  end
```

---

## 15. Cancellation, refunds & disputes

```mermaid
flowchart TB
  CX([Cancel requested]) --> WHO{Who cancels?}
  WHO -->|Driver / staff| FREE[No rider fee<br/>driver cancellation rate tracked]
  WHO -->|Rider| ST{Ride state}
  ST -->|before assignment| FREE
  ST -->|assigned/arriving within 3 min grace| FREE
  ST -->|assigned/arriving after grace, or arrived| FEE[Cancellation fee ₦500 💰<br/>paid to driver minus commission]
  FREE & FEE --> REL[Release or adjust payment hold]

  DSP([Rider disputes charge]) --> TK[Support ticket]
  TK --> REV[Agent reviews GPS trace + events]
  REV --> DEC{Refund?}
  DEC -->|Yes| VR{"refund ≤ captured − already refunded? 🔒"}
  VR -->|Yes| RF[Refund via provider<br/>reversing ledger entries 💰 🧾]
  VR -->|No| BLK([Rejected: over-refund])
  DEC -->|No| CLOSE[Explain + close]
```

---

## 16. Safety & SOS

```mermaid
sequenceDiagram
  actor U as Rider or Driver
  participant APP as App
  participant API as Safety service
  participant OPS as Safety desk (Admin)
  participant EC as Emergency contacts
  U->>APP: Press SOS
  APP->>API: Incident {ride, live location} (works offline via SMS fallback)
  API->>OPS: P1 alert ⚡ (sound + escalation timer)
  API->>EC: SMS with live trip link
  OPS->>U: Call back within 60 s
  alt Confirmed emergency
    OPS->>OPS: Contact local emergency services, share trip details
    OPS->>API: Escalate, suspend other party pending review 🔒 🧾
  else False alarm
    OPS->>API: Resolve with notes 🧾
  end
  Note over API: Also automatic: route deviation, unusually long stop, crash-detection signals
```

Ongoing safety controls: phone numbers are masked (calls are relayed through J'Ride), riders can share their trip with emergency contacts, PIN verification at pickup, and both parties rate each other after the trip.

---

## 17. Fraud & risk

Implemented in [`lib/domain/risk.ts`](../lib/domain/risk.ts).

```mermaid
flowchart LR
  EV([Signup · ride request · payment · promo redeem · trip GPS]) --> SIG[Collect signals<br/>device graph, card velocity, GPS speed,<br/>cancellations, promo reuse, collusion]
  SIG --> SC[Score 0–100]
  SC --> D{Score}
  D -->|under 40| OK([Allow])
  D -->|40–69| RV[Manual review queue<br/>Risk analyst]
  D -->|70 and over| BL([Auto-block 🔒 🧾])
  RV --> DEC{Analyst decision}
  DEC -->|Clear| OK
  DEC -->|Confirm| BL
  BL --> APPEAL[Appeal via support]
```

---

## 18. Support tickets

```mermaid
flowchart LR
  IN([In-app · email · phone]) --> CAT[Auto-categorise + priority]
  CAT --> SLA[Set SLA<br/>Urgent 15 min · High 1 h · Normal 24 h]
  SLA --> AS[Assign agent<br/>skills + city]
  AS --> WORK[Agent works ticket<br/>sees ride events, not card data 🔒]
  WORK --> ACT{Action}
  ACT -->|Refund / credit| FIN[Finance rule check 🔒]
  ACT -->|Safety| SAFE[Escalate to safety desk]
  ACT -->|Answer| RES[Resolve]
  FIN & SAFE --> RES
  RES --> CSAT[CSAT survey] --> CLOSE([Closed])
  SLA -.->|SLA at risk| ESC[Escalate to lead ⚡]
```

---

## 19. Configuration change (four-eyes)

```mermaid
sequenceDiagram
  actor CM as City manager
  participant CC as Configuration Centre
  actor SA as Second admin
  participant W as Workers
  CM->>CC: Propose pricing / commission version with effective date
  CC->>CC: Validate schema and bounds 🔒, store draft 🧾
  CC->>SA: Approval request ⚡
  SA->>CC: Approve (approver ≠ author 🔒 DB constraint)
  CC->>W: Schedule activation at effective_from
  W->>CC: Activate, previous version gets effective_to 🧾
  Note over CC: Quotes record pricingVersion, so past rides can always be explained
```

---

## 20. Process ownership matrix

| Process | Primary app | Owning module | Admin role | Key server controls |
|---|---|---|---|---|
| Sign-in & accounts | User / Driver | Identity | System Admin | OTP rate limits, server-assigned roles |
| Quote & pricing | User | Pricing | City Manager | Server re-pricing, surge cap, promo validation |
| Booking & lifecycle | User / Driver | Ride engine | Operations | State machine, idempotency, participant checks |
| Dispatch | Driver | Dispatch | Operations | Eligibility filter, single-acceptance lock |
| Negotiation | User / Driver | Pricing | City Manager | Offer range enforcement |
| Payment & settlement | All | Payments / Ledger | Finance | Webhook verification, balanced postings |
| Corporate rides | User / Company | Corporate | Corporate Admin | Policy engine, approver ≠ requester |
| Invoicing | Company | Finance | Finance | Monthly worker, credit hold |
| Driver onboarding | Driver / Admin | Identity / Compliance | Compliance | All checks pass, document expiry suspension |
| Payouts | Driver / Admin | Finance | Finance | Four-eyes approval, idempotent transfers |
| RoutePass | User | RoutePass | Marketing / Ops | Route-radius match, trip counter |
| Loyalty & referrals | User | Rewards | Marketing | Per-ride cap, redemption cap, anti-self-referral |
| Refunds | Admin | Finance / Support | Support / Finance | Refund ≤ captured, reversing entries |
| Safety | All | Support & Safety | Operations | P1 escalation, masked contacts |
| Fraud | Admin | Risk | Risk / Fraud | Auto-block ≥ 70, review queue |
| Configuration | Admin | Configuration | Super Admin | Dated versions, four-eyes |
