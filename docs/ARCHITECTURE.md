# Architecture

> How the system is put together and how each part is to be used.
> Read [motive.md](motive.md) first. Endpoints are in [API.md](API.md), rules that must not be broken in [SECURITY.md](SECURITY.md), screens in [DESIGN.md](DESIGN.md), build order in [PLAN.md](PLAN.md).
> These decisions are made. The building agent implements them; it does not choose a different stack or structure.
> Last updated: 2026-12-19

## 1. The system at a glance

```
                         ┌──────────────────────────────┐
   Browser               │  FRONTEND  (frontend/)       │
   user / vendor / admin │  Next.js on Vercel           │
        │                │  www.<domain>                │
        │  pages         │  screens only, no secrets,   │
        ├───────────────▶│  no database access          │
        │                └──────────────────────────────┘
        │
        │  HTTPS  /api/v1/…   (JSON, bearer token)
        │  WSS    /chat       (Socket.IO)
        ▼
┌─────────────────────────────────────────────────────────────┐
│  BACKEND  (backend/)   NestJS on Railway or Render          │
│  api.<domain>                                               │
│                                                             │
│  guards → controllers → services → repositories             │
│  all rules · all authorisation · all integrations           │
└───┬───────────┬───────────┬───────────┬───────────┬─────────┘
    │           │           │           │           │
    ▼           ▼           ▼           ▼           ▼
 PostgreSQL   Redis     File storage  Twilio      Resend
 (all data)  (rate      (Cloudflare   (OTP, SMS)  (email)
             limits,    R2, private)
             revoked                  Headless Chromium (inside the backend, PDFs)
             sessions)                Payment provider (later)
```

- **Two projects, one contract.** `frontend/` and `backend/` are separate folders with separate dependencies, environments, tests and deploys. The only thing they share is the API described in API.md, which the backend publishes as an OpenAPI file and the frontend turns into a typed client.
- **The backend is the only thing that touches data or third parties.** The browser talks to the backend and, for file bytes only, to storage through short-lived signed URLs.
- **The frontend is replaceable.** A mobile app later would call the same API unchanged.

## 2. Repository layout

```
Travel/
├── README.md            how to run it, and where everything is
├── CLAUDE.md            instructions for the building agent (loaded automatically, so it stays here)
├── docker-compose.yml   Postgres and Redis for local development
│
├── docs/
│   ├── motive.md        what and why
│   ├── ARCHITECTURE.md  this file
│   ├── API.md           endpoint contract
│   ├── SECURITY.md      mandatory security rules
│   ├── DESIGN.md        visual system and every page
│   ├── PLAN.md          build order and progress
│   └── QUESTIONS.md     decisions made and still open
│
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── src/
│   │   ├── main.ts                 bootstrap: helmet, CORS, validation pipe, Swagger
│   │   ├── app.module.ts
│   │   ├── config/                 environment schema; app refuses to start if invalid
│   │   ├── common/
│   │   │   ├── auth/               guards, @Public(), @Roles(), @CurrentActor(), Actor type
│   │   │   ├── errors/             error codes, exception filter, request id
│   │   │   ├── masking/            hides phones, emails, links in free text
│   │   │   ├── rate-limit/
│   │   │   └── pagination/
│   │   ├── seed/                   admin account, template, policies; sample catalogue and vendors outside production
│   │   ├── integrations/           one folder per third party, each behind an interface
│   │   │   ├── otp/                OtpProvider: TwilioVerifyOtp, FakeOtp
│   │   │   ├── sms/                SmsProvider: TwilioSms, FakeSms
│   │   │   ├── email/              EmailProvider: ResendEmail, FakeEmail
│   │   │   ├── storage/            StorageProvider: R2Storage, LocalStorage
│   │   │   ├── pdf/                PdfRenderer: ChromiumPdf
│   │   │   ├── bot-check/          BotCheck: Turnstile, FakeBotCheck
│   │   │   └── payments/           PaymentProvider: ManualPayment (real one later)
│   │   └── modules/
│   │       ├── auth/
│   │       ├── users/
│   │       ├── vendors/
│   │       ├── destinations/       includes availability
│   │       ├── packages/
│   │       ├── promotions/
│   │       ├── trip-requests/
│   │       ├── quotations/         template, vendor quotations, final quotations
│   │       ├── bookings/           includes itinerary
│   │       ├── chat/               REST + Socket.IO gateway
│   │       ├── files/
│   │       ├── notifications/
│   │       ├── settings/
│   │       ├── audit/
│   │       └── jobs/               scheduled work: deadlines, expiry, trip start and end
│   └── test/
│       ├── security/               IDOR matrix, route-marker check, mass assignment
│       ├── privacy/                the privacy-wall tests
│       ├── flows/                  end-to-end API flows per phase
│       ├── unit/                   pure rules: price, availability, masking
│       ├── helpers/                starts the app and makes people and trips for the tests
│       └── e2e/                    starts the API with a throwaway database for the browser tests
│
└── frontend/
    ├── src/
    │   ├── app/
    │   │   ├── (public)/           P1–P7
    │   │   ├── (user)/             U1–U15
    │   │   ├── vendor/             V1–V13
    │   │   └── admin/              A1–A23
    │   ├── components/ui/          Button, ChoiceTile, Stepper, StatusChip, RouteLine, …
    │   ├── components/layout/      the frame around the pages of each role
    │   ├── features/               one folder per feature: wizard, quotation, chat, …
    │   ├── lib/
    │   │   ├── api/                generated client + fetch wrapper (token, refresh, errors)
    │   │   ├── auth/               session store (memory only), role redirects
    │   │   └── format/             dates with time zone, money, phone
    │   └── styles/tokens.css       the design tokens from DESIGN.md
    └── tests/                      Playwright flows
```

## 3. Backend structure

### 3.1 Four layers, strict direction

```
 request ─▶ GUARDS ─▶ CONTROLLER ─▶ SERVICE ─▶ REPOSITORY ─▶ database
                          │            │
                          │            └─▶ integrations (otp, email, storage, pdf…)
                          ▼
                       MAPPER ─▶ role-specific DTO ─▶ response
```

| Layer | Does | Must not |
|---|---|---|
| **Guards** (global) | Verify the token, build the `Actor`, enforce the route's role, rate limits | Know about any feature |
| **Controller** | Declare the route, validate input with a DTO, call one service method, map the result to a response DTO | Contain rules, touch the database, return entities |
| **Service** | All business rules: state machine, pricing, availability, who may do what, calling integrations, writing audit entries | Import Prisma, read the HTTP request |
| **Repository** | Every database query. Each method takes the `Actor` first and scopes the query to it | Contain rules, be called from a controller |
| **Mapper** | Turn an entity into the DTO for one role, naming every field | Spread an entity (`...entity`) |

`Actor` is `{ profileId: string; role: 'user' | 'vendor' | 'admin'; vendorId?: string; sessionId: string }`. It is created by the auth guard from the token and passed down explicitly. It is never built from request input.

### 3.2 One module, by example

```
modules/trip-requests/
├── trip-requests.module.ts
├── me.trip-requests.controller.ts        /me/trip-requests/…      @Roles('user')
├── vendor.requests.controller.ts         /vendor/requests/…       @Roles('vendor')
├── admin.trip-requests.controller.ts     /admin/trip-requests/…   @Roles('admin')
├── trip-requests.service.ts              rules and transitions
├── trip-requests.repository.ts           findForUser(actor,id), findForVendor(actor,id), adminFind(id)…
├── pricing.ts                            the basic-plan price, pure function, unit-tested
├── trip-requests.dto.ts                  input, and one output per role; the vendor's has no names and no phones
└── trip-requests.mapper.ts
```

One controller per audience, so the role is visible in the file name and one controller never serves two roles.

### 3.3 Lint and test rules that hold the structure

- `@prisma/client` may be imported only in `*.repository.ts`, `prisma/` and `jobs/`.
- `$queryRawUnsafe`, `$executeRawUnsafe` are banned.
- Controllers may not import repositories.
- A startup test fails if any route lacks `@Public()` or `@Roles()`, or if its role disagrees with its path prefix.
- The global validation pipe runs with `whitelist: true, forbidNonWhitelisted: true, transform: true`.

## 4. Frontend structure

- **Next.js App Router, used as a frontend only.** No route handlers, no server actions that call anything but the backend's public endpoints, no database client, no secret.
- **Public pages (P1–P6) are server-rendered** from `/public/*` endpoints so they load fast and are indexable. Everything signed-in is client-rendered and fetched with TanStack Query.
- **API access goes through one wrapper** in `lib/api`: attaches the access token, on a 401 calls `/auth/refresh` once and retries, turns the error envelope into a typed error, surfaces the request id. No component calls `fetch` directly.
- **The typed client is generated** from the backend's OpenAPI file (`openapi-typescript`). A script regenerates it; CI fails if the committed client is out of date.
- **Session state lives in memory.** On page load the app calls `/auth/refresh`; if it succeeds the person is signed in. A page refresh costs one request and nothing is ever written to web storage.
- **Route protection in the frontend is for convenience only.** A user who opens `/admin` sees a redirect, but even if they did not, every admin endpoint would refuse them. No page embeds data it has not fetched through the API as that person.
- **Forms** use React Hook Form with Zod schemas that mirror the backend DTOs. The backend's answer is always the authority; its field errors are shown under the matching fields.
- **The wizard's draft** is saved to the backend after each step (`PATCH /me/trip-requests/:id`), so it survives a closed tab and works across devices.

## 5. Signing in and sessions

Rules are in SECURITY.md section 3. The flows:

```
USER                                  VENDOR AND ADMIN, one form
phone ─▶ POST /auth/user/otp/send     email+password ─▶ POST /auth/login
         (bot check, rate limit)        a vendor:  ◀─ session
code  ─▶ POST /auth/user/otp/verify     the admin: ◀─ challengeId, nothing else
                                                   code ─▶ POST /auth/login/code
        ◀─ { accessToken, profile }  +  Set-Cookie: refresh (HttpOnly, Secure, SameSite=Strict)

every call:     Authorization: Bearer <accessToken>
on 401:         POST /auth/refresh  ─▶ new access token + rotated refresh cookie
sign out:       POST /auth/logout   ─▶ session revoked on the server
```

- Access token: JWT, 15 minutes, kept in memory.
- Refresh token: opaque, in a cookie scoped to `/api/v1/auth`, rotated on every use, stored hashed in `sessions`.
- `www.<domain>` and `api.<domain>` share a registrable domain, so the cookie is same-site. In development both run on `localhost` with different ports.

## 6. Data model

All primary keys are random UUIDs. All tables have `created_at`, `updated_at`; tables holding user content also have `deleted_at` (soft delete).

```
── people and access ───────────────────────────────────────────────────────────
profiles             id, role(admin|user|vendor), display_name, phone(E.164)?, email?,
                     status(active|blocked)
                     -- unique(phone), unique(email), at most one row with role=admin
credentials          profile_id, password_hash, totp_secret_enc?, recovery_code_hashes[]
sessions             id, profile_id, family_id, refresh_token_hash, user_agent, ip,
                     expires_at, used_at?, revoked_at?
vendors              id, profile_id, company_name, contact_person, contact_phone,
                     status(invited|pending|active|suspended)
vendor_destinations  vendor_id, destination_id
vendor_invitations   id, email, token_hash, destination_ids[], expires_at, used_at?
password_resets      id, profile_id, token_hash, expires_at, used_at?
partner_applications id, company_name, contact_person, email, phone, destinations_text,
                     message, status(new|approved|rejected)

── catalogue ───────────────────────────────────────────────────────────────────
destinations         id, slug, name, country, scope(domestic|international), timezone,
                     summary, image_file_id, active, max_trips_per_start_date?
blocked_dates        destination_id, date, reason?            -- unique(destination_id, date)
packages             id, slug, destination_id, title, summary, places[], itinerary(json),
                     inclusions(json), exclusions(json), image_file_ids[], currency,
                     rate_adult_night_3star, rate_adult_night_4star, rate_adult_night_5star,
                     rate_child_night, rate_breakfast, rate_lunch, rate_dinner,
                     status(draft|published|archived), featured
promotions           id, title, body, image_file_id, package_id?, starts_at, ends_at, active

── requests ────────────────────────────────────────────────────────────────────
trip_requests        id, reference(TR-XXXXXX), user_id, destination_id, package_id?,
                     plan_type(basic|specification)?, depart_at, departure_city, nights,
                     star_rating, meals[], group_type, adults, children, infants, rooms,
                     specification_message?, basic_price_snapshot?, wizard_step,
                     status, submitted_at?
travellers           id, request_id, full_name, phone?, age, gender, is_lead
                     -- check: age between 0 and 120; phone required when age >= 12
date_change_requests id, request_id, admin_note, proposed_dates[], resolved_at?
request_vendors      request_id, vendor_id,
                     status(invited|viewed|quoted|declined|not_selected|selected), respond_by

── quotations ──────────────────────────────────────────────────────────────────
quotation_template   id(single row), logo_file_id, header(json), footer(json),
                     sections(json), default_terms(json)
vendor_quotations    id, request_id, vendor_id, version, content(json), total, currency,
                     notes_to_admin, attachment_file_ids[], status(draft|submitted),
                     submitted_at?                       -- unique(request_id, vendor_id, version)
final_quotations     id, request_id, source_vendor_quotation_id?, version, content(json),
                     total, currency, terms(json), valid_until, pdf_file_id?,
                     status(draft|sent|accepted|changes_requested|declined|expired|superseded),
                     user_note?, terms_accepted_at?, sent_at?, decided_at?

── bookings and chat ───────────────────────────────────────────────────────────
bookings             id, reference(BK-XXXXXX), request_id(unique), final_quotation_id,
                     vendor_id, status(awaiting_payment|confirmed|in_progress|completed|cancelled),
                     payment_status(unpaid|advance|paid), amount, currency, cancelled_reason?
payments             id, booking_id, kind(manual|provider), amount, currency, note,
                     provider_ref?, recorded_by, recorded_at
itinerary_items      id, booking_id, starts_at, ends_at?, title, details,
                     kind(transfer|stay|activity|meal|other), created_by
chats                id, booking_id(unique)
chat_members         chat_id, profile_id, alias, last_read_at
messages             id, chat_id, sender_id, kind(text|file|system|itinerary), body,
                     body_original?, was_masked, file_ids[]
chat_alerts          id, message_id, kind(phone|email|link|handle), resolved_at?

── support ─────────────────────────────────────────────────────────────────────
files                id, uploaded_by, purpose, storage_key, content_type, size,
                     status(pending|ready|rejected), public
notifications        id, profile_id, type, payload(json), read_at?
audit_log            id, actor_id?, actor_role, action, entity, entity_id, before(json)?,
                     after(json)?, ip, request_id, created_at        -- append-only
settings             key, value(json)
                     -- quote_deadline_hours(24), quotation_validity_hours(48),
                     -- minimum_notice_hours(72), hold_requests_for_approval(false),
                     -- terms, privacy_policy, cancellation_policy
```

Money is stored as an integer in the smallest unit (paise) with a currency code. Times are `timestamptz` in UTC; each destination has an IANA time zone used for display and for "which date is this".

## 7. The privacy wall

Rule 1 of motive.md. The frontend can only get data through the API, so the wall is built in the backend's response types.

**Allow-list, never block-list.** Each role's DTO lists the fields it may see. Anything not listed cannot be sent, even if a column is added later.

| Viewer | Sees about a request | Never sees |
|---|---|---|
| **Vendor** | id, reference, plan type, package content, destination, `depart_at`, departure city, nights, star rating, meals, group type, counts of adults / children / infants, children's ages, rooms, masked request message, `respond_by`, own quotation | Traveller names, phones, the user's id or profile, other vendors, their quotations, the final quotation or price |
| **User** | Their own request and travellers, the sent final quotation (content, total, terms, validity), booking, itinerary | Vendors' identities, vendor quotations, which or how many vendors were invited, `source_vendor_quotation_id`, vendor totals |
| **Admin** | Everything | — |

- The user's free-text message is masked (phones, emails, links, social handles → `[hidden]`) before any vendor sees it. The admin sees the original.
- The final PDF uses the admin's header and footer only. Before sending, the content is scanned for the selected vendor's identifiers and the admin is asked to confirm if any are found.
- In chat, each side sees the other by alias (`Traveller`, `Trip Partner`). Message bodies from users and vendors are masked for the other side; the original is stored in `body_original` for the admin, and a `chat_alerts` row notifies them.
- Masking is a deterrent, not a lock. A determined person can spell out a number. The admin alert and the vendor's contract terms are the real protection.
- A vendor asking for a request they were not invited to gets 404.

## 8. Availability

A date is **open** for a destination unless any of these is true:

1. The admin has blocked it (`blocked_dates`).
2. Any part of it, from midnight at the destination, is sooner than `minimum_notice_hours` from now. The whole day closes, so a date shown as open can be booked at any time of day.
3. The destination has `max_trips_per_start_date` and that many bookings in status `confirmed` or later already start that day (counted in the destination's time zone).

- `GET /public/destinations/:id/availability?month=` returns each date as `open`, `closed` or `full`.
- The backend checks again at submit and at "confirm new date". A stale calendar cannot get a closed date through.
- The date is still a request. The admin can **ask for a new date** (status `date_change_requested`); the user picks another open date and the request returns to the status it was in. If a quotation had already been sent, its price was for the old date, so it is superseded and the request goes to `changes_requested` for the admin to send a new version.

## 9. Quotations

A quotation is a document made from one template and delivered as a PDF.

**Content format.** A quotation's `content` is JSON:

```json
{
  "sections": [
    { "key": "summary",    "title": "Trip summary",               "kind": "auto" },
    { "key": "plan",       "title": "Places and day-by-day plan", "kind": "rich_text", "doc": { } },
    { "key": "included",   "title": "What is included",           "kind": "rich_text", "doc": { } },
    { "key": "excluded",   "title": "What is not included",       "kind": "rich_text", "doc": { } },
    { "key": "cost",       "title": "Cost",                       "kind": "cost",
      "rows": [ { "label": "Hotel, 5 nights", "amount": 6800000 } ] }
  ]
}
```

- `doc` is the editor's document JSON, validated on the backend against a fixed list of node types (SECURITY.md section 6). No HTML is stored.
- `kind: "auto"` is filled from the request at render time and cannot be edited.
- `total` on the row is the sum of the cost rows, recomputed by the backend on every save.
- The master template (single row, edited by the admin on page A20) defines the sections, their order and titles, the header, footer, logo and standard terms.

**Lifecycle.**

1. On submit, each invited vendor gets a draft `vendor_quotation` built from the template. Basic plan: `plan`, `included`, `excluded` pre-filled from the package, cost pre-filled with `basic_price_snapshot`. Specification plan: pre-filled from the package if there is one, cost empty. A package's day-by-day plan has a fixed number of days, so it is fitted to the trip (`day-plan.ts`): N nights are N + 1 days, with free days added before the last day, or later days left out. The same fitted plan is shown at the wizard's plan step and to vendors. A plan not written as "Day 1: …" is left as it is.
2. The vendor edits and sends to the admin. They may revise until the admin creates the final quotation.
3. The admin picks one vendor quotation. Its content is **copied** into a draft `final_quotation` (version 1). The admin edits anything.
4. On send, the backend renders the PDF, stores it as a private file, sets `sent_at` and `valid_until`, and notifies the user.
5. Revising after sending marks the old one `superseded` and creates version n+1. Old PDFs are kept.

**Rendering.** One renderer in `integrations/pdf` turns template + content + request into HTML and prints it with headless Chromium (JavaScript off, network locked down). The frontend's `QuotationDocument` component renders the same JSON on screen; the two are kept visually aligned.

## 10. The trip's life

Basic and specification requests follow the **same** path; `plan_type` only changes what is pre-filled.

```
draft ──submit──▶ open_for_quotes ──vendor sends──▶ quotes_received ──admin sends──▶ quotation_sent
                     │      ▲                                                             │
     admin asks for  ▼      │ user confirms                                               ├─ accept ──▶ accepted ──▶ booking created
     a new date  date_change_requested                                                    ├─ ask for changes ──▶ changes_requested ─admin revises─▶ quotation_sent
                     │                                                                    ├─ decline ──▶ declined
                     ▼                                                                    └─ validity passes ──▶ expired ─admin re-sends─▶ quotation_sent
               no_quotes ─admin extends or invites─▶ open_for_quotes
               any open state ─user cancels / admin closes─▶ cancelled
```

If `hold_requests_for_approval` is on, submit goes to `pending_admin` and the admin releases it to `open_for_quotes`.

| Transition | Who | Conditions | Side effects |
|---|---|---|---|
| submit | user | status `draft`; all travellers valid; date open; plan chosen | price snapshot (basic); `request_vendors` + draft quotations for tagged active vendors; `respond_by`; notifications |
| vendor sends | vendor | invited; request `open_for_quotes` or `quotes_received`; before final draft exists | request → `quotes_received`; notify admin |
| ask for new date | admin | request not yet accepted | status → `date_change_requested`, previous status remembered; notify user |
| confirm new date | user | status `date_change_requested`; date open | `depart_at` updated; status restored, or `changes_requested` with the sent quotation superseded; vendors who have not answered get the full deadline again; vendors notified of the change |
| send quotation | admin | a final draft exists; vendor-identifier scan confirmed | PDF rendered; `quotation_sent`; `valid_until`; notify user |
| accept | user | `quotation_sent`; latest version; not expired; terms accepted | `accepted`; booking `awaiting_payment`; source vendor `selected`, others `not_selected`; notify all |
| ask for changes | user | `quotation_sent`; latest version | `changes_requested` with note; notify admin |
| decline | user | `quotation_sent` | `declined`; vendors notified "not selected" |
| expire | job | `quotation_sent` and `valid_until` passed | `expired`; notify user and admin |
| no quotes | job | `open_for_quotes` and every `respond_by` passed with none sent | `no_quotes`; notify admin |

**Booking**

```
awaiting_payment ──payment received──▶ confirmed ──depart_at──▶ in_progress ──depart_at + nights──▶ completed
        └────────────────────── cancelled (admin, with reason) ──────────────────────┘
```

- Until online payment exists, "payment received" is the admin's button; it writes a `payments` row of kind `manual`.
- The chat is created, with its three members and aliases, when the booking becomes `confirmed`.

**Basic price** = nights × (adults × adult rate for the chosen hotel category + children × child rate) + nights × (adults + children) × the sum of the rates of the chosen meals. Infants are free. A pure function in `pricing.ts`, called only by the backend.

## 11. Chat

- One chat per booking, three members. Messages are stored in Postgres; delivery is by Socket.IO.
- **Sending** goes through the socket (`message:send`) with an HTTP fallback (`POST /chats/:id/messages`). Both call the same service method, which checks membership, masks, stores, raises alerts and emits.
- **History** is loaded over HTTP, newest first, paged by cursor.
- The server joins each socket to one room per profile and one per session, and sends every event to the profiles of the chat's members as the database has them at that moment. Clients never name a room, and nobody keeps listening to a chat they have left.
- Itinerary items added by the vendor or admin post a `kind: itinerary` message and update the pinned card for everyone.
- System messages mark events: booking confirmed, date changed, payment received.

## 12. Third-party services and how each is used

Every service sits behind an interface in `backend/src/integrations/`, with a real implementation and a fake. The environment chooses which. Tests and local development use the fakes, so nothing external is needed to run the app. **Before implementing any of these, the building agent reads the provider's current official documentation; do not write SDK calls from memory.**

| Service | Used for | Interface | How it is used | Fake behaviour |
|---|---|---|---|---|
| **Twilio Verify** | User OTP | `OtpProvider.send(phone)`, `.check(phone, code)` | One Verify Service. `send` starts an SMS verification for the E.164 number; `check` submits the code and returns approved or not. Twilio generates, stores and expires the code. Enable Twilio's own fraud guard and restrict allowed countries | Any number accepted; code is always the value of `OTP_DEV_CODE` |
| **Twilio Messaging** | SMS notifications to users | `SmsProvider.send(phone, templateKey, vars)` | Fixed templates only (required for DLT registration in India); no free text | Logs the message |
| **Resend** | Email to vendors and the admin | `EmailProvider.send(to, templateKey, vars)` | Templates in code; from an address on the app's own verified domain | Writes the email to a local folder |
| **Cloudflare R2** | File storage | `StorageProvider.createUploadUrl()`, `.createDownloadUrl()`, `.get()`, `.put()`, `.delete()` | S3-compatible API. Private bucket for user content; public prefix for catalogue images | Local disk |
| **Headless Chromium** (Puppeteer) | Quotation PDFs | `PdfRenderer.render(html)` | Runs inside the backend container. JavaScript off, requests intercepted, time limit | Same, it is local |
| **Cloudflare Turnstile** | Bot check on OTP send and partner form | `BotCheck.verify(token, ip)` | Frontend widget produces a token; backend verifies it with Turnstile's server API | Always passes |
| **Redis** | Rate limits, revoked-session set, Socket.IO adapter | — | Managed Redis from the host | None: local development and tests use Redis in Docker Compose |
| **Sentry** (or similar) | Error tracking, both projects | — | Personal data stripped before sending. **Not built yet:** phase 5, once there is an account | Off |
| **Payment provider** *(later)* | User pays admin | `PaymentProvider.createPayment()`, `.verifyWebhook()`, `.refund()` | See PLAN.md phase 6 | `ManualPayment`: admin presses a button |

## 13. Background jobs

Run inside the backend on a schedule (`jobs/`), each safe to run twice:

| Every | Job |
|---|---|
| 15 min | Mark quotations `expired` past `valid_until`; mark requests `no_quotes` |
| 15 min | Send reminders: vendor deadline in 3h, quotation expiring in 6h |
| 15 min | Move bookings to `in_progress` at `depart_at` and `completed` when the trip ends |
| 1 hour | Delete `pending` files older than 24h; delete expired invitations, resets and sessions |
| 1 day | Remove untouched wizard drafts older than 30 days |

## 14. Configuration

**backend/.env**

```
NODE_ENV                      development | test | production
PORT
TRUST_PROXY_HOPS              how many proxies stand in front, so the caller's address is the real one; 0 locally
DATABASE_URL                  the API's database user (no schema changes allowed)
MIGRATION_DATABASE_URL        used only at deploy time
REDIS_URL
FRONTEND_ORIGINS              comma-separated exact origins for CORS
JWT_SECRET                    at least 32 random bytes
TOTP_ENCRYPTION_KEY           32 random bytes
ADMIN_EMAIL                   used by the seed script
ADMIN_INITIAL_PASSWORD        used by the seed script once, then removed
OTP_PROVIDER                  twilio | fake
OTP_DEV_CODE                  only read when OTP_PROVIDER=fake; startup fails in production, except on a test server
SMS_PROVIDER                  twilio | fake
TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID, TWILIO_MESSAGING_SERVICE_SID
EMAIL_PROVIDER                resend | fake
RESEND_API_KEY, EMAIL_FROM
STORAGE_PROVIDER              r2 | local
LOCAL_STORAGE_DIR, LOCAL_STORAGE_PORT   only for STORAGE_PROVIDER=local
LOCAL_STORAGE_PUBLIC_URL      the https address the local file server is reached at, on a test server; unset on a developer's computer
R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PRIVATE_BUCKET, R2_PUBLIC_BUCKET, R2_PUBLIC_BASE_URL
BOT_CHECK_PROVIDER            turnstile | fake
TURNSTILE_SECRET_KEY
CHROMIUM_PATH                 the browser that draws the PDFs
BUSINESS_NAME                 used in emails, SMS and the first template
JOBS_ENABLED                  true | false, to run scheduled jobs on one server only
TEST_SERVER                   true | false. Lets the stand-in providers run with NODE_ENV=production (SECURITY.md 3.1). Made-up data only
DEMO_LOGIN                    true | false. Sign-in without a code for the demo buttons. Startup fails with a real OTP provider, and in production unless TEST_SERVER is on
```

**frontend/.env** (everything here is public)

```
NEXT_PUBLIC_API_URL             where the browser sends API calls
NEXT_PUBLIC_SOCKET_URL          the chat socket, when it is not at NEXT_PUBLIC_API_URL (see section 15, test server)
API_PROXY_TARGET                read when the frontend is built: if set, the frontend passes /api/v1/* on to this address
NEXT_PUBLIC_FILES_ORIGINS       hosts that serve and receive files, for the Content-Security-Policy
NEXT_PUBLIC_BUSINESS_NAME
NEXT_PUBLIC_TURNSTILE_SITE_KEY  empty: no bot check is shown
```

## 15. Environments and deployment

| | Local | Staging | Production |
|---|---|---|---|
| Frontend | `localhost:3100` | Vercel preview, `staging.<domain>` | Vercel, `www.<domain>` |
| Backend | `localhost:4000` | Railway/Render, `api-staging.<domain>` | Railway/Render, `api.<domain>` |
| Database, Redis | Docker Compose, ports 5434 and 6380 (files: 4001) | Managed, separate | Managed, separate, daily backups |
| Integrations | All fakes | Real, test credentials | Real |
| Swagger page | On | On, behind sign-in | Off |

### The test server (from 2026-12-27)

The first online version, for the owner to try the app before there is a domain or any provider account.

```
 browser ──https──▶ bagbaroo.vercel.app  (frontend, Vercel)
    │                    │  passes /api/v1/* on (API_PROXY_TARGET)
    │                    ▼
    │   wss       api.<ip>.sslip.io   ─┐
    └────────────▶ files.<ip>.sslip.io ─┤  one AWS EC2 server in Mumbai (t4g.small), Docker Compose:
       chat, files                      │  Caddy (https) → API → Postgres, Redis; files on its disk
                                        ┘
```

- **Why the API calls go through the frontend's address.** The sign-in cookie is `SameSite=Strict`, so the browser only sends it to the site the page came from. `vercel.app` and the server are different sites, and making the cookie cross-site would weaken it and fail in Safari. So the browser talks to `bagbaroo.vercel.app/api/v1/*` and Vercel passes the call on. With a domain (`www` and `api` under one name) this goes away and the diagram at the top of this document applies unchanged.
- **Chat and files go straight to the server.** Vercel cannot pass a WebSocket on, and the chat signs in with the access token, not the cookie, so it needs no shared site. Files were always on their own origin.
- **Addresses.** `sslip.io` turns a name that contains an IP address into that address, which lets Caddy get a real certificate without a domain.
- **Caller addresses.** Calls that come through Vercel all arrive from Vercel's servers, so the per-address limits are shared by everyone who is testing. Fine for a handful of testers; gone with a domain.
- **Everything is in `deploy/`**: the Compose file, Caddy's settings, the database's first-start script and the list of settings. The server's own settings file holds the secrets and exists only on the server.
- The API container runs with Docker's system-call filter off (`seccomp=unconfined`), because Chromium's own sandbox, which the PDF renderer relies on, cannot start under it. No capability is added and the container still runs as an ordinary user.
- Database and Redis are containers on the same server for now. The owner will move the database to a managed one on AWS once testing is done.

- Deploying the backend: run migrations with the migration user, then start the new version. Migrations are always backward-compatible with the version being replaced.
- CI on every change, for each project separately: lint, type-check, unit tests, API tests including `test/security` and `test/privacy`, dependency audit. The frontend's CI also checks the generated API client is current and runs Playwright against a backend started with fakes.
- Health endpoint `GET /api/v1/health` (public): database and Redis reachable.
