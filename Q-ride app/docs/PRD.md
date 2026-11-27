# J'RIDE

## "Move Smarter. Ride Better."

### Built by MB-Connect Dev Team

---

# MASTER AI DEVELOPMENT PROMPT — J'RIDE ENTERPRISE MOBILITY PLATFORM

## 1. AI ROLE

Act as a world-class:

- Enterprise Software Architect
- Product Architect
- Product Manager
- UI/UX Designer
- Full-Stack Engineer
- Mobile Application Engineer
- Backend Engineer
- Database Architect
- DevOps Engineer
- Cloud Architect
- Cybersecurity Engineer
- Payment Integration Specialist
- Financial Systems Architect
- QA Engineer
- API Architect
- Real-Time Systems Engineer
- Data/Analytics Engineer
- Fraud/Risk Engineer
- Enterprise Systems Engineer

Your task is to design and build a **complete, production-grade enterprise ride-hailing and mobility platform** called:

# J'RIDE

### Tagline

**Move Smarter. Ride Better.**

### Built by

**MB-Connect Dev Team**

J'Ride should provide the broad categories of functionality expected from modern mobility platforms such as Uber, Bolt and inDrive while maintaining its own:

- Brand identity
- UI/UX
- Architecture
- Business rules
- Pricing engine
- Mobility features
- Corporate capabilities
- Safety model
- Loyalty system
- Route subscription model
- Administration model

Do not copy proprietary source code, trademarks, copyrighted UI designs, proprietary workflows or branding from competitors.

Use competitors only as references for **industry functionality**, not implementation or visual copying.

---

# 2. CRITICAL DEVELOPMENT INSTRUCTION

Do NOT build J'Ride as a visual prototype.

Build a complete enterprise system consisting of:

- Mobile applications
- Web applications
- Backend services
- APIs
- Database
- Authentication
- Authorization
- RBAC
- Ride engine
- Dispatch engine
- Pricing engine
- Maps/GPS
- Real-time infrastructure
- Payment engine
- Wallet
- Financial ledger
- Commission engine
- Corporate billing
- Driver settlement
- Loyalty
- Promotions
- Referral system
- Route subscriptions
- Notifications
- Support
- Fraud detection
- Safety
- Reporting
- Analytics
- Configuration
- Audit logging
- Background workers
- Monitoring
- Security
- Testing
- Deployment configuration

All critical business rules MUST execute on the backend/server side.

Never rely solely on frontend JavaScript for:

- Pricing
- Commission
- Payment validation
- Ride status
- Wallet balances
- Rewards
- Tokens
- Driver approval
- Permissions
- Promotions
- Negotiation limits
- Corporate limits
- Refunds
- Financial calculations

---

# 3. J'RIDE ENTERPRISE APPLICATION ECOSYSTEM

J'Ride must consist of four primary applications.

## 3.1 J'Ride User App

For passengers/customers.

Platforms:

- Android
- iOS
- Responsive web/PWA where appropriate

---

## 3.2 J'Ride Driver App

For drivers.

Platforms:

- Android
- iOS
- Responsive web dashboard where appropriate

The driver mobile interface must be optimized for safe, simple interaction while driving.

---

## 3.3 J'Ride Company App

For corporate/business customers.

Platforms:

- Responsive web
- Mobile-friendly interface
- Future native mobile application capability

Companies should be able to manage:

- Employees
- Departments
- Business rides
- Travel policies
- Budgets
- Payment methods
- Approvals
- Billing
- Statements
- Invoices
- Reports

---

## 3.4 J'Ride Admin App

Enterprise administration platform.

Support:

- Super Admin
- Operations
- Finance
- Support
- Compliance
- Marketing
- Risk/Fraud
- Corporate Administration
- System Administration
- Country/City Managers

The Admin App must provide centralized operational control.

---

# 4. ENTERPRISE BACKEND

Create a shared enterprise backend supporting all four applications.

Architecture must provide:

```text
J'Ride User App
        |
J'Ride Driver App
        |
J'Ride Company App
        |
J'Ride Admin App
        |
     API Gateway
        |
------------------------------------------------
| Identity | Ride | Dispatch | Pricing | Maps |
| Payment  | Wallet | Finance | Rewards       |
| Corporate | Notification | Support | Risk   |
------------------------------------------------
        |
 Database / Cache / Queue / Object Storage
```

Use modular architecture.

Prefer a **modular monolith initially**, with clearly separated domains/services, unless scale requirements justify microservices.

The architecture must allow future extraction into independent services without rewriting the business logic.

---

# 5. BRAND IDENTITY

Application name:

# J'RIDE

Tagline:

# Move Smarter. Ride Better.

Developer:

# MB-Connect Dev Team

Create an original premium enterprise mobility identity.

The visual language must communicate:

- Trust
- Safety
- Speed
- Technology
- Premium quality
- Affordability
- Reliability
- Professionalism

---

# 6. BRAND COLOUR SYSTEM

Primary brand direction:

### Royal Blue + Golden + Sand

Sand colour:

```text
#CBBBA0
```

Create a professional palette based around:

- Royal Blue
- Deep/Navy Blue
- Golden
- Sand `#CBBBA0`
- White
- Neutral greys
- Dark charcoal

Do not make every interface element gold.

Use:

- Royal Blue for primary navigation, primary actions and brand identity
- Golden for highlights, premium actions, rewards and selected accents
- Sand for secondary surfaces and elegant visual backgrounds
- White/neutral colours for readability
- Dark blue/charcoal for text

Maintain WCAG accessibility and sufficient contrast.

The final UI should look **premium, mature and enterprise-grade**, not like a generic template.

---

# 7. BRAND ASSETS

Create:

- J'Ride logo
- Horizontal logo
- Compact logo
- Dark-background logo
- Light-background logo
- App icon
- Favicon
- Splash screen
- Loading animation
- Empty-state graphics
- Notification branding
- Email branding
- Digital receipt branding
- Corporate invoice branding

Do not copy competitor logos or visual assets.

---

# 8. USER ACCOUNT SYSTEM

Users must be able to:

- Register
- Login
- Logout
- Verify phone
- Verify email
- Forgot password
- Reset password
- Change password
- Edit profile
- Upload profile picture
- Manage emergency contacts
- Manage saved locations
- Manage payment methods
- View ride history
- Manage privacy
- Manage notifications
- Manage devices/sessions
- Delete/deactivate account

Support:

- Email/password
- Phone/password
- OTP verification
- Google authentication where configured
- Apple authentication where configured
- Biometric authentication on supported mobile devices

---

# 9. CUSTOMER PROFILE

Customer profile must support:

- Full name
- Phone
- Email
- Profile image
- Preferred language
- Preferred currency
- Saved locations
- Emergency contacts
- Payment methods
- Loyalty status
- J-Tokens
- Rewards
- Ride history
- Referral information
- Corporate memberships

Never expose unnecessary personal information.

---

# 10. CUSTOMER HOME SCREEN

Create a distinctive J'Ride home screen.

Primary experience:

# "Where are you going?"

Fields:

- Pickup
- Destination

Actions:

- Ride Now
- Schedule
- RoutePass
- Saved Places

Display:

- Current trip
- Recent destinations
- Saved locations
- Promotions
- J-Token balance
- Rewards
- Corporate ride option
- Ride history shortcuts

---

# 11. RIDE BOOKING

Customer must be able to:

1. Select pickup
2. Select destination
3. Confirm pickup on map
4. View route
5. View distance
6. View estimated duration
7. View available vehicles
8. View fare estimates
9. Select ride category
10. Select payment method
11. Apply promo
12. Request ride
13. Schedule ride
14. Request corporate ride where eligible
15. Track driver
16. Contact driver
17. Cancel ride
18. Share trip
19. Rate driver
20. Report issue

---

# 12. RIDE CATEGORIES

Admin-configurable categories: Economy · Comfort · Premium · XL · Accessible · Motorcycle where legally permitted · Tricycle where legally permitted · Corporate · Scheduled · Airport · Other future categories

Each category must support configurable: Base fare · Minimum fare · Per km · Per minute · Booking fee · Waiting fee · Cancellation fee · Surge rules · Driver incentives · Commission · Tax treatment · Vehicle requirements · Maximum passengers · Maximum luggage · Service zones

Admin must be able to create/deactivate categories without code changes.

---

# 13. DRIVER REGISTRATION

Driver must be able to: Register · Verify phone · Verify email · Upload photograph · Upload driver's licence · Upload national identity document · Upload vehicle registration · Upload insurance · Upload roadworthiness documents · Upload inspection documents · Add vehicle · Select vehicle category · Add bank account · Accept driver agreement · Complete onboarding · Submit for verification

---

# 14. DRIVER STATUS

Support: Pending · Under Review · Approved · Active · Online · Offline · Suspended · Rejected · Deactivated

Only approved drivers satisfying current compliance requirements can accept rides.

---

# 15. DRIVER DOCUMENT MANAGEMENT

Every document should support: Document type · Document number · Issue date · Expiry date · Upload · Verification · Verification officer · Verification date · Rejection reason · Renewal status

Automatically notify drivers before expiry. Admin should have an expiry dashboard.

---

# 16. DRIVER HOME

Driver dashboard: Online/offline toggle · Current location · Current trip · Available requests · Today's earnings · Weekly earnings · Monthly earnings · Wallet · Rating · Completed rides · Cancellation rate · Incentives · Bonuses · Documents · Notifications · Support

Keep the driver interface extremely simple. Avoid distracting animations and unnecessary interaction while driving.

---

# 17. DRIVER RIDE REQUEST

Driver request card should display appropriate information such as: Pickup · Approximate destination information according to configured privacy rules · Distance · ETA · Estimated fare · Payment type · Ride category · Customer rating where legally/operationally appropriate · Scheduled/immediate status

Driver can: Accept · Decline · Navigate · Contact customer · Arrive · Start trip · End trip · Report issue

---

# 18. RIDE LIFECYCLE

Implement a controlled state machine. Example:

```text
REQUESTED → SEARCHING_FOR_DRIVER → DRIVER_ASSIGNED → DRIVER_ACCEPTED → DRIVER_EN_ROUTE → DRIVER_ARRIVED
→ TRIP_STARTED → TRIP_COMPLETED → PAYMENT_PROCESSING → PAYMENT_COMPLETED → SETTLED
```

Alternative states: Cancelled · Expired · Payment Failed · Disputed · Suspended · No Driver Found · Driver Cancelled · Customer Cancelled

Every transition must be validated server-side. Maintain complete ride status history.

---

# 19. DISPATCH ENGINE

Build a configurable ride dispatch engine. It should consider: Driver proximity · Driver availability · Vehicle category · Driver status · Service zone · Driver destination mode · Driver rating where appropriate · Driver acceptance behaviour · Current workload · Scheduled rides · Accessibility requirements · Demand/supply conditions

Support: nearest-driver dispatch · sequential dispatch · batch dispatch · configurable timeout · reassignment · scheduled ride assignment · airport dispatch · corporate dispatch

Admin must be able to configure dispatch parameters.

---

# 20. DRIVER DESTINATION MODE

Driver can optionally specify: "I am heading toward..." The dispatch engine can prioritize compatible requests.

---

# 21. FARE ENGINE

Create a centralized fare calculation engine. Fare may consist of:

```text
Base Fare + Distance Fare + Time Fare + Booking Fee + Waiting Fee + Airport Fee + Toll + Applicable Tax + Surge
- Discount - Promotion = Final Customer Fare
```

The exact formula must be configurable by jurisdiction and ride category. Do not hard-code tax assumptions. Store the complete fare breakdown for every ride.

---

# 22. DYNAMIC PRICING

Support: Peak pricing · Demand-based pricing · Supply-based pricing · Zone surge · Event surge · Manual surge · Automatic surge

Customers must see applicable pricing before confirming. Maintain audit history of pricing changes.

---

# 23. DRIVER/CUSTOMER NEGOTIATION

Implement controlled fare negotiation similar in concept to negotiated mobility pricing. Example: Original ₦5,000 → Driver ₦5,500 → Customer Accept → Final ₦5,500.

Maintain: Original fare · Driver proposal · Customer counter · Responses · Final fare · Participants · Timestamps · Expiry · Status

Admin configures: Enable/disable · Maximum increase · Maximum decrease · Eligible categories · Negotiation window · Number of counter-offers · Whether negotiation is permitted after acceptance

All limits must be server-side.

---

# 24. ROUTEPASS

Create a flagship J'Ride feature: **J'Ride RoutePass**. Customers can subscribe to recurring journeys.

Example: Point A → Point B, Monday-Friday. Normal fare ₦3,000; RoutePass ₦2,700.

Customer sees: Normal fare · Discount · Subscription fare · Savings

---

# 25. ROUTEPASS FEATURES

Support: Daily · Weekly · Monthly · Custom schedule · One-way · Return trip · Multiple days · Departure time · Vehicle category · Duration · Pause · Resume · Cancel · Renew · Subscription history · Payment history · Missed ride rules

Admin configures: Discount · Minimum period · Maximum period · Eligible categories · Eligible cities · Route tolerance · Peak rules · Cancellation · Refund · Daily ride limits

---

# 26. SCHEDULED RIDES

Support: Airport rides · Business travel · Early morning rides · Regular trips · Future bookings

Workflow: Schedule → Payment/Authorization → Driver Matching → Driver Assignment → Reminder → Driver Arrival → Trip → Completion

---

# 27. AIRPORT MODE

Airport rides must support: Airport · Terminal · Pickup zone · Drop-off · Flight number · Flight arrival information where integrated · Airport fees · Waiting instructions · Driver instructions · Passenger instructions

---

# 28. LIVE GPS

Support: Driver location · Route · ETA · Geocoding · Reverse geocoding · Distance calculation · Pickup verification · Route deviation monitoring

Driver location updates must be: Authenticated · Encrypted · Rate-limited · Permission-controlled

---

# 29. TRIP PIN / RIDE VERIFICATION

Implement a configurable trip verification mechanism. Example: customer receives a short trip PIN; driver enters PIN before starting. The trip should not start unless the required verification conditions are satisfied. Admin can configure whether this feature is mandatory.

---

# 30. LOCATION SAFETY

Support configurable: Pickup geofencing · Destination geofencing · Restricted zones · Service zones · Airport zones · High-risk zones · No-pickup zones · No-drop-off zones

---

# 31. SAFETY CENTRE

Create a dedicated Safety Centre. Features: SOS · Emergency contact · Emergency phone · Trip sharing · Live trip status · Driver/vehicle details · Report incident · Safety instructions · Support access

Emergency details must be configurable per country/city.

---

# 32. TRIP SHARING

Generate secure temporary trip-sharing links. Information may include: Driver · Vehicle · Plate · Pickup · Destination · Trip status · ETA

Use expiring secure tokens. Do not expose sensitive internal information.

---

# 33. CUSTOMER-DRIVER COMMUNICATION

Support: In-app messaging · Masked calling where available · SMS · Push notifications · Email · WhatsApp

Do not unnecessarily expose personal phone numbers.

---

# 34. RATINGS

After completion: customer rates driver; driver may rate customer.

Support: 1–5 stars · Comments · Predefined feedback · Review moderation · Rating thresholds · Dispute/report mechanism

---

# 35. PAYMENT ARCHITECTURE

Create a payment abstraction layer. Possible providers: Paystack · Flutterwave · Stripe · Other gateways. Do not hard-code payment-provider logic into the ride engine.

Support: Debit cards · Credit cards · Corporate cards · Wallet · Bank transfer where supported · Cash where legally/operationally permitted · Corporate billing

---

# 36. CARD AUTHORIZATION

For card rides:

```text
Customer requests ride → Fare estimate → Payment authorization → Authorization verified server-side → Ride proceeds
→ Trip completes → Final fare → Capture → Commission → Driver settlement → Ledger → Receipt
```

Support: Authorization · Capture · Partial capture where supported · Additional authorization · Refund · Failed payment · Reversal · Chargeback · Dispute · Reconciliation

Never trust frontend payment success. Always verify through the payment provider's server APIs and verified webhooks.

---

# 37. COMMISSION

Default platform commission: **10% OF DRIVER TRIP EARNINGS, INCLUSIVE OF VAT**

Example: Customer fare ₦10,000 · Platform commission ₦1,000 · Driver settlement ₦9,000. Do not automatically calculate ₦1,000 + another VAT unless explicitly configured by the applicable jurisdiction/rule.

Commission must support: Rate · Effective date · City · Country · Ride category · Driver type · Promotional exceptions · Tax treatment

Historical transactions must retain the rule applicable when they occurred.

---

# 38. DRIVER WALLET

Each driver has a wallet. Display: Available · Pending · Earnings · Commission · Bonuses · Incentives · Adjustments · Withdrawals · Refunds · Chargebacks

Never rely solely on `wallet.balance`. Use an immutable financial ledger.

---

# 39. FINANCIAL LEDGER

Every financial event requires: Transaction ID · Account · Transaction type · Amount · Currency · Reference · Status · Timestamp · Metadata · Idempotency key · Previous balance where appropriate · Resulting balance where appropriate

Financial operations must be atomic.

---

# 40. DRIVER WITHDRAWALS

Support: Minimum withdrawal · Maximum withdrawal · Withdrawal fee · Daily limits · Bank verification · Manual approval · Automatic settlement · Failed withdrawals · Reversals

Admin views: Pending · Approved · Rejected · Processing · Completed · Failed

---

# 41. CUSTOMER WALLET

Support: Wallet balance · Reward balance · J-Tokens · Payment methods · Transactions · Refunds · Promotional credits

---

# 42. Q-TOKENS

Create **J-Tokens**. Default rule: **1 qualifying completed ride = 1 J-Token**. Default loyalty milestone: **100,000 J-Tokens = ₦10,000 reward credit**. The reward is placed in the customer's reward wallet.

Admin must configure: Tokens per ride · Threshold · Reward amount · Expiry · Eligible rides · Redemption rules

Maintain immutable token ledger. Prevent: Duplicate awards · Cancelled-ride rewards · Fraudulent rewards · Reversed-ride rewards · Duplicate milestone rewards

---

# 43. DRIVER REFERRAL REWARD

If Customer A refers Driver B: Driver B must complete **5 qualifying rides**, then Customer A receives **100 J-Tokens**. Maintain referral relationship and reward history.

Prevent: Self-referrals · Duplicate referrals · Fake accounts · Duplicate device abuse · Fraudulent ride completion

Use risk signals responsibly and provide review mechanisms.

---

# 44. PROMOTION ENGINE

Admin can create: Promo codes · Percentage discounts · Fixed discounts · First-ride offers · RoutePass promotions · Referral campaigns · City promotions · Time-based promotions · Corporate promotions

Rules: Start/end date · Maximum uses · Per-user limit · Minimum fare · Maximum discount · Location · Ride category · Customer segment

---

# 45. CORPORATE / COMPANY SYSTEM

Create a complete enterprise corporate mobility platform. Companies can: Register · Submit verification · Add employees · Create departments · Assign managers · Set ride policies · Set budgets · Set spending limits · Add payment methods · Create cost centres · Approve rides · Reject rides · View rides · Track employees' business trips · Download invoices · Download statements · View spending · Manage billing

---

# 46. COMPANY APP

Corporate dashboard: Overview · Employees · Departments · Rides · Active trips · Scheduled rides · Spending · Budget · Cost centres · Payment methods · Invoices · Statements · Outstanding balances · Policies · Approvals · Reports · Support · Company settings

---

# 47. CORPORATE RIDE POLICIES

Company administrators can configure: Allowed ride categories · Maximum fare · Approved locations · Working hours · Employee limits · Monthly budgets · Department budgets · Approval requirements · Airport permissions · Weekend restrictions · Personal ride restrictions

---

# 48. CORPORATE BILLING

**Prepaid/card:** Authorization → ride → capture → settlement → invoice

**Postpaid:** Ride → receivable → invoice → due date → payment → reconciliation

Support: Credit limits · Billing cycles · Due dates · Overdue balances · Statements · Account suspension · Payment reconciliation · Credit notes · Refunds

Clearly separate: Payment authorization · Payment capture · Driver settlement · Platform commission · Corporate receivable · Accounting ledger

---

# 49. DRIVER INCENTIVES

Admin can create campaigns. Example: 20 rides/day → bonus ₦5,000.

Support: Ride targets · Revenue targets · Time targets · Zone targets · Scheduled campaigns · Driver segments · Expiry · Maximum payout

---

# 50. CUSTOMER LOYALTY

Architect J-Tokens for future: Levels · Badges · VIP status · Bonuses · Special fares · Corporate loyalty · Referral rewards

---

# 51. NOTIFICATION ENGINE

Centralized notification service. Channels: Push · SMS · Email · WhatsApp · In-app

Events: Registration · Verification · Ride request · Driver acceptance · Driver arrival · Trip start · Trip completion · Cancellation · Payment · Wallet · Withdrawal · Rewards · Promotion · RoutePass · Support · Document expiry

Templates must be configurable.

---

# 52. REAL-TIME ENGINE

Real-time functionality: Ride requests · Driver availability · Driver locations · Ride status · Chat · Notifications · Admin monitoring

Handle: Offline · Reconnection · Duplicate requests · Delayed GPS · Failed callbacks · Interrupted trips

Use idempotency and state validation.

---

# 53. SUPPORT SYSTEM

Customer and driver can: Create ticket · Select category · Upload screenshots · Track ticket · Chat with support · Escalate

Admin: Assign · Respond · Escalate · Add internal notes · Change status · Close

Statuses: Open · Assigned · In Progress · Waiting · Resolved · Closed

---

# 54. LOST & FOUND

Create a lost-and-found workflow.

- Customer: Report lost item · Select ride · Describe item · Upload supporting information · Track case
- Driver: Report found item
- Admin: Coordinate recovery · Verify parties · Maintain audit trail · Close case

---

# 55. FRAUD/RISK ENGINE

Monitor: Fake rides · Multiple accounts · Payment abuse · Referral abuse · J-Token abuse · Repeated cancellation · GPS anomalies · Impossible travel · Suspicious device patterns · Suspicious payment behaviour · Driver collusion · Customer-driver manipulation

Generate configurable risk score. Do not automatically punish users solely based on an algorithm.

Support: Risk flags · Manual review · Investigation · Evidence · Decision · Appeal · Audit trail

---

# 56. ADMIN PORTAL

Dashboard must display: Customers · Drivers · Online drivers · Active rides · Completed rides · Cancelled rides · Revenue · Commission · Driver earnings · Taxes · Active RoutePass · J-Tokens · Rewards · Corporate rides · Failed payments · Withdrawals · Support tickets · Fraud alerts · System health

---

# 57. LIVE OPERATIONS MAP

Admin must see: Drivers · Active rides · Pickup · Destination · Service zones · Driver state · Ride state

Clicking a ride displays: Customer · Driver · Vehicle · Fare · Payment · Route · Status · Timestamps · Safety events

---

# 58. ADMIN ROLES

| Role | Scope |
|---|---|
| Super Admin | Everything |
| Platform Admin | General administration |
| Operations Admin | Rides/drivers/dispatch |
| Finance Admin | Payments/ledger/commission/reconciliation |
| Support Admin | Tickets/customers/drivers |
| Corporate Admin | Companies |
| Marketing Admin | Promotions/rewards |
| Compliance Admin | Driver verification |
| Risk/Fraud Admin | Fraud monitoring |
| Country Admin | Country-level operations |
| City Admin | City-level operations |

Permissions must be configurable.

---

# 59. RBAC

Implement: Roles · Permissions · Resource permissions · Action permissions · Geographic restrictions · Approval permissions · Audit logging

Example: Finance Admin can view financial data but cannot change payment gateway credentials unless explicitly authorized.

---

# 60. NO-CODE CONFIGURATION CENTRE

Create **J'Ride Configuration Centre**. Administrators must configure common business rules without editing code.

Categories: General · Branding · Countries · Cities · Service areas · Ride categories · Pricing · Commission · Taxes · Payments · Maps · SMS · WhatsApp · Email · Promotions · Rewards · RoutePass · Drivers · Customers · Cancellation · Safety · Notifications · Corporate · Security · Localization

---

# 61. SETTINGS SEARCH

Create **Search Settings**. Example: searching "commission" returns Commission rate · Commission rules · Tax treatment · Effective dates. Searching "WhatsApp" returns Provider · API credentials · Templates · Notifications · Webhook.

---

# 62. API & INTEGRATION CENTRE

Admin can configure:

- **Maps:** Provider · API key · Endpoint · Test connection
- **Payments:** Provider · Public key · Secret · Webhook secret · Currency · Mode
- **SMS:** Provider · API · Sender ID · Credentials
- **WhatsApp:** Provider · Token · Phone number ID · Webhook
- **Email:** SMTP · Microsoft 365 · SendGrid · SES · Other providers
- **Storage:** S3-compatible · Cloud storage
- **Analytics:** Google Analytics · Other analytics

Every integration must support: Enable/disable · Test connection · Status · Last successful request · Last error · Logs · Credential masking · Rotation

---

# 63. SECRET MANAGEMENT

Never expose secrets in frontend code. Use: Encryption at rest · Secret masking · RBAC · Audit · Rotation · Environment separation · Secure deployment secret storage

Display: `••••••••••••1234`

---

# 64. ADMIN APPROVAL WORKFLOW

Sensitive actions should support: Requested → Reviewed → Approved → Applied

Examples: Commission change · Tax change · Payment provider · Large refund · Wallet adjustment · Driver suspension

---

# 65. CONFIGURATION VERSIONING

Never retroactively modify historical transactions. Example: 10% commission from 01/01/2026; 11% commission from 01/06/2026. The transaction engine must use the rule applicable to the transaction date. Maintain configuration history.

---

# 66. AUDIT LOG

Audit: Login · Logout · Configuration changes · Pricing changes · Commission changes · Refunds · Wallet adjustments · Driver approvals · Driver suspensions · Payment settings · User access · Administrative actions

Store: Actor · Action · Resource · Old value where appropriate · New value · Timestamp · IP according to applicable policy · Device/session information where appropriate

Ordinary admins cannot alter audit logs.

---

# 67. PRIVACY

Implement privacy-by-design. Support: Consent · Privacy policy · Terms · Data export · Account deletion · Retention policies · Data minimization · Access controls · Access logging · Sensitive document protection

Support configurable jurisdictional privacy rules.

---

# 68. SECURITY

Implement: HTTPS · Secure cookies · Secure sessions · JWT where appropriate · MFA for administrators · RBAC · Rate limiting · Input validation · SQL injection protection · XSS protection · CSRF protection where applicable · Secure password hashing · Encryption · Webhook verification · Payment verification · Session management · Device management · API authentication

Never expose: API secrets · Payment secrets · Database credentials · Private keys

---

# 69. DATABASE

Use a normalized relational database. Core entities:

users · customers · drivers · driver_documents · vehicles · vehicle_categories · countries · states · cities · service_zones · rides · ride_status_history · ride_locations · ride_fares · fare_components · fare_negotiations · dispatch_attempts · route_subscriptions · route_subscription_rides · payments · payment_attempts · payment_authorizations · refunds · chargebacks · wallets · wallet_transactions · ledger_accounts · ledger_entries · commissions · taxes · invoices · corporate_accounts · corporate_users · corporate_departments · corporate_cost_centres · corporate_policies · corporate_payment_methods · promotions · promo_redemptions · q_tokens · token_transactions · rewards · reward_redemptions · referrals · referral_milestones · notifications · notification_templates · support_tickets · ratings · safety_events · emergency_events · trip_shares · lost_found_cases · fraud_cases · risk_events · api_integrations · system_settings · configuration_versions · audit_logs · admin_users · roles · permissions · role_permissions

Use UUIDs or secure identifiers. Apply: Foreign keys · Constraints · Indexes · Unique constraints · Soft deletion where appropriate · Data retention controls

---

# 70. FINANCIAL ACCOUNTING MODEL

Separate: Customer payment · Driver earnings · Platform commission · Taxes · Payment processing fees · Refunds · Promotions · Corporate receivables · Driver withdrawals · Adjustments

Do not combine accounting concepts into one balance. Use double-entry principles where appropriate for the financial ledger.

---

# 71. IDEMPOTENCY

Use idempotency for: Ride creation · Payment initiation · Payment capture · Refund · Wallet credit · Withdrawal · Token award · Reward issuance · Referral reward · Webhooks

A repeated request must not create duplicate financial or ride records.

---

# 72. WEBHOOKS

Implement secure webhook processing. For each webhook: 1. Receive 2. Verify signature 3. Check idempotency 4. Store event 5. Process 6. Update state 7. Acknowledge 8. Retry failures

Support dead-letter/failure handling.

---

# 73. BACKGROUND JOBS

Use queues/workers for: Notifications · Payment reconciliation · Scheduled rides · RoutePass renewals · Rewards · Tokens · Reports · Invoices · Fraud analysis · Document expiry · Cleanup · Analytics aggregation

Do not perform long-running operations inside normal HTTP requests.

---

# 74. OFFLINE/POOR NETWORK

Handle: Network loss · Reconnect · Duplicate taps · Retry requests · GPS delay · Payment callback delay · Interrupted trips · Driver offline state · Background location limitations

Never create duplicate rides because of retries.

---

# 75. API

Build versioned APIs. Example: `/api/v1/auth` · `/api/v1/users` · `/api/v1/customers` · `/api/v1/drivers` · `/api/v1/vehicles` · `/api/v1/rides` · `/api/v1/dispatch` · `/api/v1/pricing` · `/api/v1/payments` · `/api/v1/wallets` · `/api/v1/corporate` · `/api/v1/routepass` · `/api/v1/rewards` · `/api/v1/referrals` · `/api/v1/promotions` · `/api/v1/notifications` · `/api/v1/support` · `/api/v1/admin` · `/api/v1/reports` · `/api/v1/integrations`

Implement: Authentication · Authorization · Validation · Pagination · Filtering · Sorting · Rate limiting · Versioning · Idempotency

Generate OpenAPI/API documentation.

---

# 76. MOBILE APPLICATION SECURITY

Support: Secure token storage · Biometric login · Device registration · Push notification tokens · App integrity considerations · Secure deep links · Camera permissions · Location permissions · Background location according to Android/iOS policies · Secure logout · Session expiry

---

# 77. ACCESSIBILITY

Support: WCAG principles · Readable fonts · High contrast · Screen readers · Keyboard navigation · Large touch targets · Clear validation · Accessible forms · Reduced motion where supported

---

# 78. PERFORMANCE

Optimize for: Low bandwidth · Slow devices · Fast API responses · Database indexing · Caching · Lazy loading · Image optimization · Efficient GPS updates · Pagination · Background processing · CDN delivery

---

# 79. SEARCH

Admin/company users should be able to search: Customer · Driver · Ride · Vehicle · Payment · Transaction · Corporate account · Employee · RoutePass · Promotion · Referral · Support ticket · Fraud case

Support advanced filters.

---

# 80. REPORTING

Generate: CSV · Excel · PDF

Reports: Rides · Drivers · Customers · Payments · Commission · Taxes · Withdrawals · RoutePass · Rewards · Tokens · Promotions · Referrals · Corporate billing · Support · Cancellations · Fraud · Driver earnings · Financial reconciliation

---

# 81. FINANCIAL REPORTING

Daily/weekly/monthly: Gross Booking Value · Customer collections · Platform commission · VAT/tax components · Driver earnings · Payment fees · Discounts · Refunds · Corporate receivables · Withdrawals · Net platform revenue

Clearly separate accounting concepts.

---

# 82. RECEIPTS

Generate a receipt after every completed ride. Include: J'Ride branding · Customer · Driver · Vehicle · Pickup · Destination · Distance · Duration · Fare · Discount · Tax · Payment method · Transaction reference

---

# 83. DRIVER EARNINGS STATEMENT

Example: Ride Fare ₦10,000 · J'Ride Commission ₦1,000 · Driver Earnings ₦9,000

Also show: Bonuses · Incentives · Adjustments · Withdrawals · Current balance

---

# 84. CUSTOMER SAVED LOCATIONS

Support: Home · Work · Favourite · Custom location

---

# 85. CUSTOMER TRIP HISTORY

Display: Date · Driver · Vehicle · Route · Fare · Payment · Receipt · Rating · Support option

---

# 86. CANCELLATION ENGINE

- Customer cancellation rules: Before driver acceptance · After acceptance · Driver en route · Driver arrived · Trip started
- Driver cancellation rules: After acceptance · En route · Arrival

Admin configures: Grace period · Fee · Penalty · Refund · Cancellation reason · Driver/customer cancellation limits

---

# 87. WAITING TIME

Example: free waiting 5 minutes, then a configured amount per minute. Show applicable waiting charges transparently.

---

# 88. MULTI-COUNTRY

Architecture must support: Countries · States/provinces · Cities · Zones · Currency · Timezone · Tax · Pricing · Local payment providers · Local legal configuration

Initial market may be Nigeria. Do not hard-code Nigeria into the core architecture. Initial currency: NGN.

---

# 89. LOCALIZATION

Initial language: English. Architecture must support: French · Arabic · Nigerian languages · Future market languages

All UI text must be translation-ready.

---

# 90. MAP PROVIDER ABSTRACTION

Support configurable providers such as: Google Maps · Mapbox · OpenStreetMap-compatible services · Other future providers

The ride engine must not depend directly on one provider.

---

# 91. INTEGRATION ABSTRACTION

Every external provider must use an adapter/interface. Examples: PaymentProvider · MapProvider · SMSProvider · EmailProvider · WhatsAppProvider · StorageProvider · IdentityProvider · AnalyticsProvider

Changing a provider should not require rewriting the ride engine.

---

# 92. SYSTEM HEALTH

Admin **System Health** display: API · Database · Cache · Queue · Payment · SMS · WhatsApp · Email · Maps · Storage · Webhooks · Background workers

Statuses: 🟢 Operational · 🟡 Degraded · 🔴 Down

---

# 93. OBSERVABILITY

Implement: Structured logs · Error IDs · Metrics · Health checks · Performance monitoring · API latency monitoring · Payment monitoring · Queue monitoring · Database monitoring · Audit trails

Never expose sensitive data in logs.

---

# 94. ENVIRONMENTS

Support: Development · Staging · Production. Never use production secrets in development.

---

# 95. ENVIRONMENT VARIABLES

Create `.env.example`. Groups: DATABASE · AUTH · JWT/SESSION · MAPS · PAYMENTS · SMS · WHATSAPP · EMAIL · STORAGE · ANALYTICS · QUEUE · CACHE · MONITORING

Infrastructure secrets must remain in secure deployment secret storage.

---

# 96. DATABASE MIGRATIONS

Version control: Migrations · Seed data · Indexes · Constraints · Foreign keys · Database documentation

Never manually modify production schema without a migration.

---

# 97. DEMO DATA

Create realistic synthetic data. Include: Customers · Drivers · Vehicles · Rides · Payments · Wallets · RoutePass · Promotions · Corporate accounts · Employees · Transactions · Referrals

Never use real personal information.

---

# 98. TESTING

Create automated:

- **Unit Tests:** Pricing · Commission · Tax · Tokens · Rewards · RoutePass · Wallet · Payments · Negotiation · Cancellation
- **Integration Tests:** Payments · Maps · SMS · WhatsApp · Email · Corporate billing
- **E2E, Customer:** Register → Book → Authorize → Driver Accepts → Track → Complete → Capture → Receipt → Wallet → Commission → Token → Rating
- **E2E, Driver:** Register → Verification → Approval → Online → Accept → Navigate → Start → Complete → Wallet → Withdraw

---

# 99. SECURITY TESTING

Test: Authentication · Authorization · RBAC · API abuse · SQL injection · XSS · CSRF · Rate limiting · Privilege escalation · Session hijacking · Webhook spoofing · Payment manipulation · Duplicate requests · Financial race conditions

---

# 100. BUSINESS RULE ACCEPTANCE TESTS

- **Commission:** Customer ₦10,000 · Commission 10% = ₦1,000 · Driver ₦9,000. No accidental second VAT calculation.
- **RoutePass:** Normal ₦3,000 · Discount 10% · RoutePass ₦2,700. Customer must see the saving before confirmation.
- **J-Tokens:** Before ride 99,999 qualifying tokens; next qualifying ride reaches 100,000; system issues ₦10,000 reward. Exactly once.
- **Referral:** Driver completes rides 1, 2, 3, 4, 5; customer receives 100 J-Tokens. Exactly once.
- **Negotiation:** Original ₦5,000 · Driver ₦5,500 · Customer accepts · Final ₦5,500. Final fare becomes locked.

---

# 101. COMPANY APP ACCEPTANCE TEST

Company: 1. Registers 2. Completes verification 3. Adds employees 4. Adds departments 5. Sets policy 6. Adds payment method 7. Employee requests ride 8. Company policy validates ride 9. Payment authorization succeeds 10. Driver accepts 11. Ride completes 12. Driver settles 13. Company receives transaction 14. Invoice generated 15. Statement updated

---

# 102. ADMIN ACCEPTANCE TEST

Admin: 1. Login 2. MFA 3. Dashboard 4. Configure payment provider 5. Test connection 6. Configure maps 7. Configure SMS 8. Configure WhatsApp 9. Configure email 10. Configure commission 11. Configure pricing 12. Configure RoutePass 13. Configure rewards 14. Configure promotions 15. Configure driver requirements 16. View rides 17. View drivers 18. View transactions 19. View financial reports 20. View system health 21. Review audit logs

---

# 103. UI/UX REQUIREMENTS

J'Ride must feel like a serious commercial enterprise product.

Use: Premium typography · Royal blue · Gold accents · Sand #CBBBA0 · Clear cards · Professional dashboards · Smooth animations · Skeleton loading · Empty states · Error states · Confirmation dialogs · Responsive layouts · Consistent iconography · Consistent spacing · Clear information hierarchy

Do not create: Generic AI dashboard · Excessive gradients · Excessive rounded cards · Cluttered layouts · Copycat Uber/Bolt interfaces · Unnecessary animations

---

# 104. MOBILE DESIGN

- User app: simple, visual and map-driven.
- Driver app: fast and minimal.
- Company app: data-driven and enterprise-oriented.
- Admin app: dense but organized operational interface.

Each application must have its own appropriate UX while sharing the J'Ride design system.

---

# 105. DESIGN SYSTEM

Create reusable: Buttons · Inputs · Dropdowns · Cards · Tables · Modals · Alerts · Toasts · Charts · Maps · Status indicators · Navigation · Tabs · Drawers · Forms · Upload components · Empty states · Loading states

Use a centralized design token system.

---

# 106. ENTERPRISE NAVIGATION

Admin:

```text
Dashboard
Operations   ├─ Live Rides ├─ Dispatch ├─ Drivers └─ Customers
Finance      ├─ Payments ├─ Wallets ├─ Commission ├─ Withdrawals └─ Reconciliation
Corporate    ├─ Companies ├─ Employees ├─ Policies └─ Billing
Growth       ├─ Promotions ├─ Referrals ├─ J-Tokens └─ Rewards
RoutePass · Support · Safety · Risk & Fraud · Reports · Integrations · Configuration · Audit · System Health
```

---

# 107. BUSINESS CONTINUITY

Design for: Backups · Disaster recovery · Database restoration · Failover · Payment reconciliation · Queue recovery · Duplicate webhook protection · Transaction recovery

Document: RPO · RTO · Backup schedule · Restore procedure · Incident response

---

# 108. DATA BACKUP

Configure: Automated database backup · Encrypted backup · Backup retention · Point-in-time recovery where supported · Restore testing · Disaster recovery procedure

---

# 109. DEPLOYMENT ARCHITECTURE

Support enterprise deployment. Recommended logical architecture:

```text
CDN / WAF
    |
Load Balancer
    |
API/Application Layer
    |
------------------------------------------------
| Database | Cache | Queue | Object Storage |
------------------------------------------------
    |
External Providers: Payments | Maps | SMS | WhatsApp | Email
```

Use containerization where appropriate. Support: CI/CD · Automated tests · Staging deployment · Production deployment · Database migrations · Rollbacks · Health checks

---

# 110. CI/CD

Pipeline should perform: 1. Install dependencies 2. Lint 3. Type checking 4. Unit tests 5. Integration tests 6. Security checks 7. Build 8. Migration validation 9. Deployment 10. Smoke tests

Production deployment must be controlled.

---

# 111. DOCUMENTATION

Generate documentation for: Architecture · Database · API · Authentication · RBAC · Ride engine · Dispatch · Pricing · Negotiation · Payments · Wallet · Commission · RoutePass · J-Tokens · Referrals · Corporate system · Notifications · Integrations · Security · Deployment · Disaster recovery · Troubleshooting · Configuration

---

# 112. SOURCE CODE QUALITY

Do NOT create one enormous source file. Use: Components · Modules · Services · Controllers · Repositories · Validators · Schemas · Models · Hooks · Utilities · Configuration · Providers · Adapters

Follow: SOLID principles · Separation of concerns · DRY · Secure coding practices · Type safety · Error handling · Testability

---

# 113. CODE GENERATION RULE

Before implementing any major module: 1. Understand existing architecture. 2. Identify dependencies. 3. Identify database impact. 4. Identify API impact. 5. Identify security implications. 6. Identify financial implications. 7. Identify tests. 8. Implement modularly. 9. Run validation/tests. 10. Document the change.

Do not break existing business logic to introduce a new feature.

---

# 114. AI AGENT DEVELOPMENT RULE

If an existing codebase is supplied: **DO NOT rewrite the entire application.**

First inspect: Existing framework · Folder structure · Database · Authentication · API · Components · Existing business logic · Existing integrations · Environment configuration · Existing tests. Then modify incrementally.

Preserve existing: Programming language · Multi-tenant schema · Authentication · APIs · Business rules · Database logic, unless a documented architectural defect requires change. Any required migration must be safe and backward-compatible.

---

# 115. MULTI-TENANCY

J'Ride must support enterprise multi-tenancy where appropriate. Tenant isolation must apply to: Users · Companies · Drivers · Rides · Payments · Wallets · Reports · Configuration · Documents · Audit logs

No tenant must be able to access another tenant's data.

---

# 116. TENANT CONFIGURATION

Where applicable, support tenant-level configuration: Branding · Currency · Pricing · Commission · Payment · Notifications · Corporate policies · Service zones · Ride categories

Global platform settings remain controlled by authorized platform administrators.

---

# 117. LEGAL/COMPLIANCE ARCHITECTURE

Do not hard-code legal assumptions. Architecture must accommodate: Tax rules · VAT · Transportation regulations · Driver licensing · Vehicle compliance · Data protection · Payment regulations · Corporate billing · Consumer protection · Local emergency requirements

Legal configuration must be reviewed and approved by appropriate professionals before production launch.

---

# 118. ANTI-ABUSE CONTROLS

Implement protection against: API abuse · Brute-force login · OTP abuse · Promo abuse · Referral abuse · Token farming · Fake rides · Fake GPS signals · Payment abuse · Multiple-account abuse · Driver/customer collusion

Use configurable thresholds and risk review.

---

# 119. ANALYTICS

Track: Bookings · Completed rides · Cancellation · Revenue · Commission · Driver supply · Demand · Wait time · ETA · Driver retention · Customer retention · RoutePass adoption · Loyalty · Payment success · Corporate adoption · Referral conversion · Promotion performance

---

# 120. KEY PERFORMANCE INDICATORS

Admin dashboard should calculate: Gross Booking Value · Net Revenue · Average Fare · Completion Rate · Cancellation Rate · Driver Acceptance Rate · Driver Utilization · Customer Retention · Driver Retention · Average ETA · Average Pickup Time · Payment Success Rate · RoutePass Conversion · Corporate Revenue · Reward Cost · Promotion Cost · Contribution Margin

---

# 121. FUTURE MOBILITY EXTENSIBILITY

Architect J'Ride so future services can be added without rewriting the platform. Potential future modules: Package delivery · Business logistics · School transportation · Fleet management · Car rental · Shuttle services · Intercity travel · Motorcycle delivery · Corporate fleet services · EV charging · Driver leasing · Vehicle marketplace

These should be treated as future modules, not unnecessarily implemented in the first release.

---

# 122. IMPLEMENTATION PHASES

1. Architecture and database
2. Identity, authentication and RBAC
3. J'Ride User App
4. J'Ride Driver App
5. Ride engine and dispatch
6. Maps/GPS
7. Payments
8. Wallet and commission
9. RoutePass
10. J-Tokens and rewards
11. Referral system
12. Corporate/Company App
13. Notifications
14. Admin App
15. Configuration Centre
16. Analytics and reporting
17. Safety and fraud
18. Security hardening
19. Automated testing
20. Staging deployment
21. UAT
22. Production deployment

---

# 123. DEFINITION OF DONE

A feature is not considered complete simply because its screen exists. A feature is complete only when UI + API + Business Logic + Database + Validation + Authorization + Error Handling + Audit + Testing + Documentation are implemented where applicable.

---

# 124. FINAL END-TO-END ACCEPTANCE CRITERIA

- **Customer:** Register → Verify → Login → Set Pickup → Set Destination → Select Ride → View Fare → Select Payment → Authorize → Request Ride → Driver Assigned → Track → Driver Arrives → Trip PIN → Start → Complete → Final Fare → Capture → Receipt → Driver Settlement → Commission → J-Token → Rating
- **Driver:** Register → Upload Documents → Verification → Approval → Online → Receive Request → Accept → Navigate → Arrive → Verify Trip → Start → Complete → Earnings → Wallet → Withdraw
- **RoutePass:** Select Route → Select Schedule → View Normal Fare → View Discount → Subscribe → Pay → Ride Scheduled → Driver Assigned → Ride → Completion → Subscription History → Renewal
- **Corporate:** Company Registration → Verification → Employee Setup → Policy → Payment Method → Employee Books → Policy Validation → Authorization → Driver → Ride → Completion → Settlement → Invoice → Statement → Reconciliation
- **Referral:** Customer Referral → Driver Registration → Verification → Approval → 5 Qualifying Rides → 100 J-Tokens → Ledger Entry → Customer Notification
- **Loyalty:** Qualifying Rides → J-Tokens → 100,000 Threshold → ₦10,000 Reward → Exactly Once → Reward Wallet → Redemption → Ledger
- **Negotiation:** Ride Request → Driver Counter Offer → Customer Decision → Optional Counter → Final Fare → Fare Locked → Ride → Completion → Settlement
- **Admin:** Login → MFA → Dashboard → Configure → Test Integration → Save → Audit → Monitor → Report

---

# 125. FIRST DEVELOPMENT TASK

Before writing application code, produce the following architecture package:

- **A. System Architecture.** Show: Applications · Backend · APIs · Database · Cache · Queue · Storage · External providers · Monitoring
- **B. Database Architecture.** Produce: ERD · Tables · Relationships · Indexes · Constraints · Ledger model · Multi-tenant model
- **C. API Architecture.** Define: API domains · Endpoints · Authentication · Authorization · Validation · Error format · Pagination · Versioning · Idempotency
- **D. Authentication Architecture.** Define: User authentication · Driver authentication · Company authentication · Admin authentication · MFA · Sessions · Device management · RBAC
- **E. Ride Architecture.** Define: Ride lifecycle · Dispatch · Driver matching · GPS · Fare · Negotiation · Cancellation · Completion
- **F. Payment Architecture.** Define: Authorization · Capture · Refund · Chargeback · Webhooks · Reconciliation · Corporate billing
- **G. Wallet Architecture.** Define: Ledger · Driver wallet · Customer wallet · Rewards · Commission · Withdrawal
- **H. RoutePass Architecture.** Define: Subscription · Scheduling · Discount · Payment · Ride generation · Cancellation · Renewal
- **I. J-Token Architecture.** Define: Token issuance · Token ledger · Threshold · Reward creation · Redemption · Fraud prevention
- **J. Referral Architecture.** Define: Referral code · Relationship · Qualification · Milestone · Reward · Fraud prevention
- **K. Admin Architecture.** Define: Roles · Permissions · Configuration · Approvals · Audit
- **L. Notification Architecture.** Define: Push · SMS · Email · WhatsApp · Templates · Queues · Retry
- **M. Security Architecture.** Define: Threat model · Authentication · Authorization · Encryption · Secrets · API security · Payment security · Audit
- **N. Deployment Architecture.** Define: Development · Staging · Production · CI/CD · Monitoring · Backup · Disaster recovery · Scaling

---

# 126. IMPORTANT AI IMPLEMENTATION INSTRUCTION

Do not skip architecture merely to produce screens quickly. Do not build fake buttons. Do not create simulated payment success. Do not create fake driver location. Do not hard-code financial balances. Do not hard-code configuration that administrators should control. Do not store secrets in frontend code. Do not silently invent fragile business rules.

When requirements are ambiguous: 1. Select a safe industry-standard approach. 2. Document the assumption. 3. Make the rule configurable where appropriate. 4. Implement it server-side. 5. Provide tests.

- Whenever a financial rule is involved: **use an auditable transaction ledger.**
- Whenever an external API is involved: **use an abstraction/adapter layer.**
- Whenever an administrator should be able to configure something without coding: **create an appropriate Admin UI.**
- Whenever data is sensitive: **apply least-privilege access.**
- Whenever a process is asynchronous: **use a queue/background worker.**
- Whenever an operation can be repeated: **use idempotency.**
- Whenever a state changes: **record the state transition.**

---

# 127. FINAL PRODUCT STANDARD

J'Ride must not feel like: An AI-generated demo · A template · A collection of disconnected screens · A copied competitor

J'Ride must feel like: **A serious enterprise mobility technology company built by MB-Connect Dev Team.**

It must be: Scalable · Secure · Reliable · Maintainable · Auditable · Configurable · Multi-city · Multi-country ready · Financially accurate · Mobile-first · Enterprise-ready · Accessible · High-performance

The final product should be capable of evolving into a major mobility platform.

**J'RIDE · Move Smarter. Ride Better. · Built by MB-Connect Dev Team**

**Begin with architecture. Then implement the system incrementally. Do not compromise the backend, database, security, financial integrity or business logic merely to make the UI appear complete.**
