# Build plan

> What to build, in which order, and when each phase counts as finished.
> The system itself is described in [ARCHITECTURE.md](ARCHITECTURE.md), [API.md](API.md), [SECURITY.md](SECURITY.md) and [DESIGN.md](DESIGN.md). This file only sequences the work.
> Last updated: 2026-12-19

## Progress

Update this table as work is completed.

| Phase | Status | Notes |
|---|---|---|
| 0. Foundation | Done locally | **Open:** not deployed to staging; no hosting account yet. No CI pipeline |
| 1. Catalogue | Done locally | Runs on the fake code sender, fake email and local file storage |
| 2. Trip request | Done locally | Full wizard run in a browser at phone width, both plan types |
| 3. Quotations | Done locally | Both plan types run to an accepted quotation; the six privacy tests pass |
| 4. Chat | Done locally | Live messages, masking, alerts, itinerary, attachments |
| 5. Launch readiness | Partly done | See below |
| 6. Payments | Later, on the owner's decision | |

**Checked on 2026-12-19, on one computer:** backend build, lint, type-check and 152 tests; frontend build, lint, type-check and 7 browser tests.

**Changed on 2026-12-19 after the owner's first look:** a new look (DESIGN.md sections 1 to 4), a welcome page for visitors with the catalogue moved behind sign-in, and one sign-in page where the admin is recognised from the email. The photographs in use are stand-ins from other websites and must be replaced before launch (QUESTIONS.md B19). Later the same day: the name (Bag baroo), a demo (`/demo` and `pnpm demo`), motion on the welcome page, a pass over six screen sizes, and loading placeholders for each part of a page. **Not re-run after these: the browser test suite**, because the owner's own server was using its port; run `pnpm test:e2e` in `frontend/` with the dev servers stopped.

**Changed on 2026-12-22, when the owner gave the logo:** the bag-and-plane mark is in every header, the tab icon and the cover that opens the welcome page; the colours moved to the logo's teal and orange (DESIGN.md section 2); the welcome page gained the two-layer opening photograph with the plane, the flight path through the three steps and a strip of holiday photographs; Home gained a photograph banner. Checked by hand in a browser at phone, tablet and laptop sizes, with motion on and off. The browser test suite (`pnpm test:e2e`) has still not been run since the redesign of 19 December, because its port was in use; run it before relying on these pages.

**2026-12-27, first time online (a test server, not the launch):** the frontend is on Vercel at `bagbaroo.vercel.app`; the backend, its database and Redis run on one AWS server in Mumbai from `deploy/`, with `TEST_SERVER=true` (SECURITY.md 3.1) because there are no provider accounts yet. Checked against the server: health, the sample catalogue and its pictures over https, traveller sign-in and session refresh through the website's address, the chat socket, and that the API description page, demo sign-in, a foreign origin and a socket without a token are all refused. The same day the journey test (`tests/trip.spec.ts`: request, partner's quotation, final quotation and PDF, acceptance, payment, three-way chat, and another traveller shut out) passed against the live website; the other browser tests have not been run there. Still to do before a real launch, as in phase 5: a domain, Twilio with DLT, email, bot check, permanent file storage, a managed database with backups, the owner's own photographs, and the browser test suite.

**2026-12-28, after the first testers' reports:** the calendar and the 72-hour rule now agree; names, cities, phone numbers and group sizes are checked in the form and on the server; the day-by-day plan follows the trip's nights; the quotation says "Arriving" for the arrival time; the demo's costs match its nights and what is not included; an error message goes away when the answer changes; a draft can be deleted from My trips.

**Phase 5, done:** SMS and email sending for the events in the table below, adapters for every provider, policy pages, security alerts to the admin, loading, empty and error states, SECURITY.md section 14 filled in with evidence.

**Phase 5, open:**

| Open | Needs |
|---|---|
| Twilio, Resend, R2 and Turnstile adapters have never spoken to the real services | The accounts listed in QUESTIONS.md, and DLT registration for SMS to India |
| Staging and production, with their own keys | Hosting accounts and a domain |
| Backups on, one restore tested | The production database |
| Error tracker with personal data stripped | Not built. Choose a service first |
| CI: tests and dependency checks on every change | A git repository and its host |
| Real policy texts, logo, name, packages and photos | The owner. The texts there now are placeholders |
| Accessibility with a real screen reader | A person; not done |
| Dry run with one real vendor and one real trip | The owner |

## Phase 0 — Foundation

The security scaffolding goes in **before** the first feature, so every later endpoint is born inside it.

**Backend**
- NestJS project, strict TypeScript, pnpm, ESLint with the import rules from ARCHITECTURE.md section 3.3
- Docker Compose for Postgres and Redis
- Environment schema with startup validation (SECURITY.md section 11)
- Prisma schema for the whole data model in ARCHITECTURE.md section 6, first migration, seed script (admin, 4 destinations, 3 packages)
- Global pieces: validation pipe (whitelist, forbid unknown), exception filter with the error envelope and request id, helmet, CORS allow-list, rate limiter on Redis, structured logging with redaction
- Auth core: `Actor`, token guard, `@Public()`, `@Roles()`, `@CurrentActor()`, deny-by-default guard
- All integration interfaces with their fakes
- Audit service
- Swagger at `/api/docs`; script that writes the OpenAPI file
- `test/security`: route-marker test, IDOR matrix harness with its OpenAPI coverage check, mass-assignment helper
- `GET /health`

**Frontend**
- Next.js project, strict TypeScript, pnpm, Tailwind, shadcn/ui
- Design tokens and self-hosted fonts from DESIGN.md sections 2–4
- Shared components: `Button`, `ChoiceTile`, `Stepper`, `StatusChip`, `RouteLine`, `ActionBanner`, `ConfirmDialog`, `EmptyState`, `ErrorState`, `DataTable`
- `lib/api` wrapper and generated client; `lib/auth` memory session; `lib/format`
- The three layouts: user (bottom navigation), vendor (top bar), admin (sidebar)
- Security headers and Content-Security-Policy

**Done when:** both projects run locally with one command each and deploy to staging separately; `GET /health` answers; a route with no role marker fails the test suite; a component gallery page shows every shared component in the real palette and type.

## Phase 1 — Catalogue

**Backend:** API.md sections 2 (all of auth), 3 (public), and admin catalogue, people and setup endpoints except the quotation template. Session rotation with reuse detection. Admin TOTP and recovery codes. Vendor invitations and password reset. Availability calculation. File upload for catalogue images.

**Frontend:** P1–P7, U1–U3, U14, V1–V4, V11, V12, A1, A10–A19, A21–A22.

**Done when:** the admin signs in with an authenticator code, creates a destination and a package with rates, publishes it, blocks a date, and invites a vendor; a logged-out visitor sees the package; a user signs in by OTP (fake); a vendor accepts the invitation and signs in; every auth rate limit and lockout in SECURITY.md section 3 has a passing test; refresh-token reuse revokes the family.

## Phase 2 — Trip request

**Backend:** API.md section 4 up to and including submit, cancel and date change; admin `GET /admin/trip-requests`, `GET …/:id`, `POST …/date-change`, `POST …/close`. Pricing function. Availability re-check on submit. Traveller validation. Creation of `request_vendors` on submit. Notifications (in-app only for now).

**Frontend:** U4 (all 11 steps), U5–U8, U13, A3, A4 (Trip and History tabs).

**Done when:** on a 375px screen a user completes both a basic and a "Make it your own" request; a closed date cannot be chosen and is refused by the API even when sent directly; a child without an age and an adult without a phone are refused; the client cannot supply a price; the admin asks for a new date and the user confirms one; user B gets 404 on every one of user A's request endpoints.

## Phase 3 — Quotations

**Backend:** quotation template endpoints; API.md section 5 (vendor) up to bookings; admin vendor-quotation and final-quotation endpoints; user quotation endpoints; bookings with manual payment; the PDF renderer with its lockdown; content validation; masking of the request message; vendor-identifier scan; jobs for deadlines, expiry and reminders; `/admin/today`.

**Frontend:** V5–V8, V13, A2, A4 (Vendor quotations and Final quotation tabs), A5–A7, A20, A23, U9–U10. Shared `QuotationEditor` and `QuotationDocument`.

**Done when:** both plan types run from request to accepted booking with two vendors; the user downloads a PDF that matches the on-screen document; a second revision supersedes the first; an expired quotation cannot be accepted; **all six privacy tests in SECURITY.md section 4 pass**; a script placed in a quotation appears as text on screen and in the PDF; the PDF renderer refuses an external image URL.

## Phase 4 — Chat

**Backend:** API.md section 6 in full; Socket.IO gateway with handshake auth and server-side room joining; message masking and alerts; itinerary items; chat attachments with type verification and re-encoding; booking status jobs.

**Frontend:** U11–U12, V9–V10, A8–A9. One shared `Chat` feature used by all three.

**Done when:** a message appears live for all three members; a phone number sent by the user is `[hidden]` for the vendor and readable by the admin, who gets an alert; a socket for chat A cannot post to chat B; a non-member gets 404 on every chat endpoint; an itinerary item added by the vendor appears pinned for the user.

## Phase 5 — Launch readiness

- Real providers switched on in staging: Twilio Verify, Twilio Messaging with approved templates, Resend, R2, Turnstile
- SMS and email notifications for the events in the table below
- Policy pages with the owner's text; terms acceptance recorded
- Empty, loading and error states reviewed on every page; accessibility pass (DESIGN.md section 11)
- Error tracking with personal data stripped; security alerts to the admin (SECURITY.md section 12)
- Backups on and one restore tested; production environment created with its own keys
- SECURITY.md section 14 walked through and ticked, with evidence, ready to hand to the auditor
- A dry run: the owner as admin, one real vendor, one real trip

**Done when:** the owner completes the dry run without help and the security checklist has no open item.

## Phase 6 — Payments (later)

Not started until the owner says so. Money moves only from the user to the admin; the admin pays vendors outside the app.

1. **First, verify the provider.** The owner wants Stripe with the admin receiving INR. Check whether a Stripe account is currently obtainable for the owner's business in India and settles in INR. If not, Razorpay or Cashfree fit the same interface.
2. Implement the real `PaymentProvider`: create a payment for the accepted quotation's total (read on the server), hosted payment page, signed webhook that marks the booking paid, idempotent handling.
3. Page U15, receipts, and the "awaiting payment" banner gaining a **Pay ₹X** button.
4. Rules: SECURITY.md section 13.

## Notifications

| Event | User | Vendor | Admin |
|---|---|---|---|
| Request sent | in-app | in-app + email | in-app + email |
| Admin asks for a new date | in-app + SMS | | |
| Vendor quotation sent to admin | | | in-app + email |
| Vendor deadline in 3h, nothing sent | | email | |
| Final quotation sent | in-app + SMS | | |
| Quotation expires in 6h | in-app + SMS | | in-app |
| Accepted / changes asked / declined | | in-app + email (selected or not) | in-app + email |
| Booking confirmed, chat opened | in-app + SMS | in-app + email | |
| New chat message | in-app | in-app | in-app |
| Contact details hidden in chat | | | in-app |

In-app arrives in phase 2; SMS and email in phase 5. Notification text sent to a vendor never names the user, and the reverse.

## Known risks

- **SMS to Indian numbers needs DLT registration**, which takes days and business documents. Start it during phase 0; development uses the fake OTP.
- **Masking contact details is a deterrent, not a lock.** The admin alert and the terms vendors agree to are the real protection.
- **Availability is the admin's calendar, not live hotel inventory.** That is why the date stays a request and the "ask for a new date" step exists.
- **Stripe with INR may not be available** to the owner. Isolated behind the payments interface, so it does not affect phases 0 to 5.
- **The basic price formula (QUESTIONS.md B3) is an assumption.** If the owner wants one fixed price per package, the rate columns and the plan step change; nothing else does.
- **PDF rendering needs Chromium in the backend container**, which makes the image larger and needs memory. Size the host for it from the start.
