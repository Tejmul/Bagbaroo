# API contract

> Every endpoint the backend exposes, who may call it, and what rule guards it.
> The backend implements exactly this. The frontend calls nothing else.
> Structure and data model are in [ARCHITECTURE.md](ARCHITECTURE.md). The rules in the "Guard" columns are defined in [SECURITY.md](SECURITY.md) section 2. Page IDs (P1, U4, V6, A2 …) refer to [DESIGN.md](DESIGN.md) section 8.
> If an endpoint is needed that is not here, add it to this file first, with its guard, then build it.
> Last updated: 2026-12-19

## 1. Conventions

| | |
|---|---|
| Base URL | `https://api.<domain>/api/v1` |
| Format | JSON in and out, `camelCase` fields |
| Auth | `Authorization: Bearer <accessToken>` on everything except `/public/*`, `/auth/*`, `/health` |
| Ids | UUID strings. A path id that is not a UUID is rejected with 400 before any query |
| Time | ISO 8601 UTC (`2027-02-14T01:00:00Z`). Responses that show a trip time also carry `timezone` (IANA name) |
| Money | `{ "amount": 13850000, "currency": "INR" }`, amount in the smallest unit (paise) |
| Phone | E.164 (`+919876543210`) |
| Lists | `?limit=` (default 20, max 100) and `?cursor=`. Response: `{ "items": [...], "nextCursor": "..." \| null }` |
| Unknown body fields | Rejected with 400 |
| Rate limits | 429 with `Retry-After` |
| Every response | Header `X-Request-Id` |

### Route namespaces decide the role

| Prefix | Who | Guard |
|---|---|---|
| `/public/*`, `/health` | Anyone | `@Public()` |
| `/auth/*` | Anyone (each endpoint has its own limits) | `@Public()` |
| `/me/*` | Signed-in **user** | `@Roles('user')` |
| `/vendor/*` | Signed-in **vendor** with status `active` (profile endpoints also allow `pending`) | `@Roles('vendor')` |
| `/admin/*` | The **admin** | `@Roles('admin')` |
| `/chats/*`, `/notifications/*`, `/files/*` | Any signed-in profile; access decided per object | `@Roles('user','vendor','admin')` |

A token of the wrong role gets **403**. An object that is not the caller's gets **404**.

### Guard shorthand used below

| Shorthand | Meaning |
|---|---|
| **own** | Row is reached through `trip_requests.user_id = actor.profileId` |
| **invited** | A `request_vendors` row exists for this request and `actor.vendorId` |
| **own-vendor** | Row has `vendor_id = actor.vendorId` |
| **member** | A `chat_members` row exists for this chat and `actor.profileId` |
| **self** | Row has `profile_id = actor.profileId` |
| **admin** | Admin namespace; any row |

### Errors

```json
{ "error": { "code": "CONFLICT_STATE", "message": "This quotation has expired.", "fields": { "phone": "Enter a valid phone number" }, "requestId": "8f2a…" } }
```

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_FAILED` | Bad or unknown fields; `fields` lists them |
| 401 | `UNAUTHENTICATED` | Missing, invalid or expired token |
| 403 | `FORBIDDEN` | Right token, wrong namespace; or vendor not active |
| 404 | `NOT_FOUND` | Does not exist, **or is not yours** |
| 409 | `CONFLICT_STATE` | Action not allowed in the current status |
| 409 | `DATE_UNAVAILABLE` | Chosen date is closed or full |
| 409 | `QUOTATION_EXPIRED` / `STALE_VERSION` | Acting on an expired or superseded quotation |
| 409 | `VENDOR_DETAILS_FOUND` | The final quotation seems to name the vendor; `fields.found` says what. Send again with `confirmVendorIdentifiers` |
| 413 | `TOO_LARGE` | Body or file over the limit |
| 429 | `RATE_LIMITED` | See SECURITY.md section 9 |
| 500 | `INTERNAL` | Anything else; message is generic |

Actions (`POST …/submit`, `…/accept`, `…/send`) are safe to repeat: a second call returns the current state.

## 2. Auth

| Method | Path | Page | Does | Notes |
|---|---|---|---|---|
| POST | `/auth/user/otp/send` | U1 | Body `{ phone, botToken }`. Sends an SMS code | Always 204, whether or not the number is known. Bot check. Limits per phone and IP |
| POST | `/auth/user/otp/verify` | U2 | Body `{ phone, code }`. Creates the profile on first use | Returns `{ accessToken, profile, isNew }` and sets the refresh cookie. 5 wrong codes locks for 15 min |
| POST | `/auth/login` | S1 | Body `{ email, password }` → `{ session, challengeId }`, exactly one of them set | The one email sign-in, for vendors and the admin. A vendor gets `session` (`{ accessToken, profile }`) and the refresh cookie. The admin gets only `challengeId`, valid 5 min, and no cookie. Same error for unknown email and wrong password, whoever the email belongs to |
| POST | `/auth/login/code` | S1 | Body `{ challengeId, code }` (authenticator or recovery code) | Returns tokens. Emails the admin |
| POST | `/auth/vendor/invitation/check` | V1 | Body `{ token }` → `{ email }` | Token is in the body, never the URL path or query |
| POST | `/auth/vendor/invitation/accept` | V1 | Body `{ token, password, companyName, contactPerson, contactPhone }` | Single use. Signs the vendor in |
| POST | `/auth/vendor/password/forgot` | V3 | Body `{ email, botToken }` | Always 204 |
| POST | `/auth/vendor/password/reset` | V3 | Body `{ token, password }` | Single use. Revokes all the vendor's sessions |
| POST | `/auth/demo` | D1 | Body `{ as: "user" \| "vendor" \| "admin" }` → `{ accessToken, profile }` | **Demo only: a developer's computer or the test server.** Signs in as the demo traveller, the first sample vendor or the admin without a code or password. Answers 404 unless `DEMO_LOGIN=true`, and the backend refuses to start with that in production unless it is a test server (SECURITY.md 3.1) |
| POST | `/auth/refresh` | all | Uses the refresh cookie → `{ accessToken, profile }` | Rotates the cookie. Reuse of an old token revokes the family. Needs `X-Requested-With` and an allowed `Origin` |
| POST | `/auth/logout` | all | Revokes the session, clears the cookie | 204 |

`profile` is `{ id, role, displayName, vendorStatus? }`. Nothing else.

## 3. Public

| Method | Path | Page | Does |
|---|---|---|---|
| GET | `/health` | — | `{ status: "ok" }` |
| GET | `/public/home` | P1 | Active promotions, featured packages, active destinations |
| GET | `/public/destinations?scope=domestic\|international` | P1, P2, U4 | Active destinations |
| GET | `/public/destinations/:slug` | P3 | One destination with its published packages |
| GET | `/public/destinations/:id/availability?month=YYYY-MM` | U4, U8 | `{ timezone, days: [{ date, state: "open"\|"closed"\|"full" }] }` |
| GET | `/public/packages?destinationId=&scope=` | P1, P3, V11 | Published packages. Rates are shown as "from" per night only |
| GET | `/public/packages/:slug` | P4 | One published package |
| GET | `/public/policies/:kind` | P6, U9 | `kind` = `terms` \| `privacy` \| `cancellation` |
| POST | `/public/partner-applications` | P5 | Body `{ companyName, contactPerson, email, phone, destinations, message, botToken }`. 204. Bot check, 3 per IP per day |

Draft and archived packages, inactive destinations and blocked-date reasons never appear here.

## 4. User (`/me`)

| Method | Path | Page | Does | Guard |
|---|---|---|---|---|
| GET | `/me` | U14 | Own profile | self |
| PATCH | `/me` | U3, U14 | Body `{ displayName }` | self |
| GET | `/me/trip-requests` | U6 | Own requests, newest first, each with status, `wizardStep` (drafts), `closedReason` and `bookingId`. The user sees `open_for_quotes` while the real status is `no_quotes` or `pending_admin` | own |
| POST | `/me/trip-requests` | U4 | Creates a draft. Body `{ destinationId?, packageId? }` | Sets `user_id` from the token. Max 10 open |
| GET | `/me/trip-requests/:id` | U4, U7 | One request with travellers | own |
| PATCH | `/me/trip-requests/:id` | U4 | Saves wizard fields: `destinationId, packageId, departAt, departureCity, nights, starRating, meals, groupType, adults, children, infants, rooms, wizardStep` | own; status `draft` only. `departureCity` is letters and the punctuation of place names, no digits |
| PUT | `/me/trip-requests/:id/travellers` | U4 | Replaces the list. Body `{ travellers: [{ fullName, phone?, age, gender }] }` | own; `draft` only. Phone required at age ≥ 12, refused under 12, and must be a mobile. Names are letters, no digits or symbols. Max 30 |
| GET | `/me/trip-requests/:id/plan-options` | U4 | `{ basic: { package, price } \| null, specification: true }`. Price is calculated here, on the server | own; `draft` only |
| POST | `/me/trip-requests/:id/submit` | U4 | Body `{ planType, specificationMessage? }` | own; `draft`; re-checks availability and travellers; family and friends are at least 2 people, a couple at least 2 adults; server computes the price |
| POST | `/me/trip-requests/:id/cancel` | U7 | Cancels before acceptance | own; open statuses only |
| GET | `/me/trip-requests/:id/date-change` | U8 | Admin's note and suggested dates | own; status `date_change_requested` |
| POST | `/me/trip-requests/:id/date-change/confirm` | U8 | Body `{ departAt }` | own; re-checks availability |
| GET | `/me/trip-requests/:id/quotation` | U9 | The latest **sent** final quotation: `{ version, content, total, terms, validUntil, status }` | own; never returns drafts or anything about vendors |
| GET | `/me/trip-requests/:id/quotation/pdf` | U9 | `{ url }`, a signed link valid 5 min | own |
| POST | `/me/trip-requests/:id/quotation/accept` | U9 | Body `{ version, termsAccepted: true }` | own; `quotation_sent`; version is latest; not expired |
| POST | `/me/trip-requests/:id/quotation/request-changes` | U9 | Body `{ version, note }` | own; `quotation_sent`; version is latest |
| POST | `/me/trip-requests/:id/quotation/decline` | U9 | Body `{ version, reason? }` | own; `quotation_sent` |
| GET | `/me/bookings` | U6 | Own bookings | own |
| GET | `/me/bookings/:id` | U7, U10 | Booking, payment status, itinerary | own |

## 5. Vendor (`/vendor`)

Every response here uses vendor DTOs: **no traveller names, phones or user ids, no final quotation, nothing about other vendors.**

| Method | Path | Page | Does | Guard |
|---|---|---|---|---|
| GET | `/vendor/profile` | V4, V12 | Own company profile and status | self; allowed while `pending` |
| PATCH | `/vendor/profile` | V12 | Body `{ companyName, contactPerson, contactPhone }` | self |
| POST | `/vendor/profile/password` | V12 | Body `{ currentPassword, newPassword }` | self; revokes other sessions |
| GET | `/vendor/requests?tab=new\|sent\|won\|closed` | V5 | Requests this vendor was invited to | invited |
| GET | `/vendor/requests/:id` | V6 | `VendorRequestDto` (section 9). Marks the invitation `viewed` | invited |
| POST | `/vendor/requests/:id/decline` | V6 | "Cannot do this trip". Body `{ reason? }` | invited |
| GET | `/vendor/requests/:id/quotation` | V6 | Own quotation for this request. The request itself carries `canQuote` and, once won, `bookingId` | invited + own-vendor |
| PUT | `/vendor/requests/:id/quotation` | V6 | Saves the draft. Body `{ content, currency, notesToAdmin, attachmentFileIds }`. Total is computed by the server from the cost rows | invited + own-vendor; before a final draft exists; content validated against the node allow-list |
| POST | `/vendor/requests/:id/quotation/preview-pdf` | V6 | `{ url }`. Without the admin's letterhead and terms | invited + own-vendor; 20 per hour |
| POST | `/vendor/requests/:id/quotation/send` | V6 | Sends to the admin | invited + own-vendor |
| GET | `/vendor/bookings` | V7 | Bookings this vendor runs | own-vendor |
| GET | `/vendor/bookings/:id` | V8 | Trip details (anonymised) and itinerary | own-vendor |
| POST | `/vendor/bookings/:id/itinerary-items` | V8 | Body `{ startsAt, endsAt?, title, details, kind }` | own-vendor; booking `confirmed` or `in_progress`; text is masked |
| PATCH | `/vendor/bookings/:id/itinerary-items/:itemId` | V8 | Edits an item | own-vendor; item belongs to that booking |
| DELETE | `/vendor/bookings/:id/itinerary-items/:itemId` | V8 | Removes an item | own-vendor; item belongs to that booking |

## 6. Shared: chat, notifications, files

| Method | Path | Page | Does | Guard |
|---|---|---|---|---|
| GET | `/chats` | U11, V9, A8 | Chats the caller belongs to (admin: all), with last message and unread count | member |
| GET | `/chats/:id` | U12, V10, A9 | Chat header: trip summary, members **by alias**, pinned itinerary | member |
| GET | `/chats/:id/messages?cursor=` | U12, V10, A9 | History, newest first. Non-admins get masked bodies and aliases. The admin also gets `bodyOriginal` and real names | member |
| POST | `/chats/:id/messages` | U12, V10, A9 | Body `{ body, fileIds?, clientId }`. Fallback for the socket | member; booking not cancelled; 20 per minute |
| POST | `/chats/:id/read` | U12, V10, A9 | Marks read up to now | member |
| GET | `/notifications?cursor=` | U13, V13, A23 | Own notifications | self |
| POST | `/notifications/read` | U13, V13, A23 | Body `{ ids }` or `{ all: true }` | self |
| POST | `/files/upload-url` | chat, V6, admin editors | Body `{ purpose, contentType, size, contextId }` → `{ fileId, uploadUrl, expiresAt }` | Caller must be allowed that purpose for that context (below) |
| POST | `/files/:id/complete` | same | Tells the backend the upload finished; it verifies type and size from the bytes | Uploader only |
| GET | `/files/:id/url` | wherever a file is shown | `{ url }`, valid 5 min | Caller can reach the object the file belongs to |

| `purpose` | Who may upload | `contextId` must be | Who may download |
|---|---|---|---|
| `chat_attachment` | A chat member | A chat they belong to | Members of that chat |
| `vendor_quotation_attachment` | A vendor | A request they were invited to | That vendor and the admin |
| `catalogue_image` | Admin | — | Public |
| `template_logo` | Admin | — | Rendered into PDFs only |

### Socket (`wss://api.<domain>/chat`)

Handshake carries the access token. The server joins the socket to the caller's chats; the client never names a room.

| Direction | Event | Payload |
|---|---|---|
| client → server | `message:send` | `{ chatId, body, fileIds?, clientId }` — membership re-checked every time |
| client → server | `chat:read` | `{ chatId }` |
| server → client | `message:new` | The message, shaped for that recipient's role |
| server → client | `itinerary:updated` | `{ chatId, items }` |
| server → client | `chat:read` | `{ chatId, alias, at }` |
| server → client | `notification:new` | A notification for this profile |
| server → client | `session:ended` | Sent before disconnecting a blocked or signed-out profile |

## 7. Admin (`/admin`)

All guarded by `@Roles('admin')`. Every write is recorded in the audit log.

### Daily work

| Method | Path | Page | Does |
|---|---|---|---|
| GET | `/admin/today` | A2 | Counts and the action queue: to finalise, expiring, awaiting payment, date reviews, no-quote requests, chat alerts |
| GET | `/admin/trip-requests?status=&destinationId=&q=&cursor=` | A3 | Table. `q` searches reference, traveller name or phone |
| GET | `/admin/trip-requests/:id` | A4 | Everything: user, travellers, invited vendors and their status, history |
| POST | `/admin/trip-requests/:id/release` | A4 | From `pending_admin` to vendors (only if hold-for-approval is on) |
| POST | `/admin/trip-requests/:id/vendors` | A4 | Body `{ vendorIds }`. Invite more vendors |
| DELETE | `/admin/trip-requests/:id/vendors/:vendorId` | A4 | Withdraw an invitation |
| PATCH | `/admin/trip-requests/:id/deadline` | A2, A4 | Body `{ respondBy }` |
| POST | `/admin/trip-requests/:id/date-change` | A4 | Body `{ note, proposedDates? }`. Ask the user for a new date |
| POST | `/admin/trip-requests/:id/close` | A4 | Body `{ reason }` |
| GET | `/admin/trip-requests/:id/vendor-quotations` | A4 | All submitted vendor quotations for comparison |
| POST | `/admin/trip-requests/:id/final-quotation` | A4 | Body `{ sourceVendorQuotationId? }`. Creates the draft by copying |
| GET | `/admin/trip-requests/:id/final-quotation` | A5 | Current draft or latest sent, plus the source vendor's total |
| PUT | `/admin/trip-requests/:id/final-quotation` | A5 | Body `{ content, terms, validUntil }`. Total computed from cost rows |
| POST | `/admin/trip-requests/:id/final-quotation/preview-pdf` | A5 | `{ url }`. 20 per hour, shared with the template preview |
| POST | `/admin/trip-requests/:id/final-quotation/send` | A5 | Body `{ confirmVendorIdentifiers?: true }`. If the scan finds vendor details and this is not set, returns 409 with what was found |
| POST | `/admin/trip-requests/:id/final-quotation/revise` | A5 | New draft version from the last sent one |
| GET | `/admin/bookings?status=&paymentStatus=&cursor=` | A6 | Table |
| GET | `/admin/bookings/:id` | A7 | Booking, user, vendor, payments, itinerary |
| POST | `/admin/bookings/:id/payments` | A2, A7 | Body `{ amount, kind: "advance"\|"full", note }`. Marks payment received. `full` must equal the amount still due; `advance` may be repeated |
| POST | `/admin/bookings/:id/vendor` | A7 | Body `{ vendorId }`. Reassign before the trip starts; chat membership updated |
| POST | `/admin/bookings/:id/cancel` | A7 | Body `{ reason }` |
| POST / PATCH / DELETE | `/admin/bookings/:id/itinerary-items[/:itemId]` | A7 | Same as the vendor's, for any booking |
| GET | `/admin/chat-alerts?resolved=false` | A8 | Hidden-contact alerts with the original text |
| POST | `/admin/chat-alerts/:id/resolve` | A8 | — |

### Catalogue

| Method | Path | Page | Does |
|---|---|---|---|
| GET / POST | `/admin/destinations` | A12 | List; create |
| GET / PATCH | `/admin/destinations/:id` | A12 | Read; edit, including `active`, `maxTripsPerStartDate` |
| GET | `/admin/destinations/:id/calendar?month=YYYY-MM` | A13 | Each date with state, reason and bookings starting |
| PUT | `/admin/destinations/:id/blocked-dates` | A13 | Body `{ block: [{ date, reason? }], unblock: [date] }` |
| GET / POST | `/admin/packages` | A10 | List (all statuses); create draft |
| GET / PATCH | `/admin/packages/:id` | A11 | Read; edit content and rates. `itinerary`, `inclusions` and `exclusions` are rich-text documents |
| POST | `/admin/packages/:id/publish` · `/archive` | A11 | Status changes. Publishing validates that rates and content are complete |
| GET / POST | `/admin/promotions` | A14 | List; create |
| PATCH / DELETE | `/admin/promotions/:id` | A14 | Edit; remove |

### People

| Method | Path | Page | Does |
|---|---|---|---|
| GET | `/admin/users?q=&cursor=` | A15 | Table |
| GET | `/admin/users/:id` | A16 | Profile and their trips |
| POST | `/admin/users/:id/block` · `/unblock` | A16 | Block revokes all sessions and disconnects sockets |
| GET | `/admin/vendors?status=&cursor=` | A17 | Table |
| GET | `/admin/vendors/:id` | A18 | Company, destinations, record |
| GET | `/admin/vendors/invitations` | A17 | Invitations not accepted yet |
| POST | `/admin/vendors/invitations` | A19 | Body `{ email, destinationIds }`. Sends the invitation email |
| POST | `/admin/vendors/invitations/:id/resend` · DELETE `/admin/vendors/invitations/:id` | A17 | — |
| POST | `/admin/vendors/:id/approve` · `/suspend` · `/reactivate` | A18 | Suspend revokes sessions |
| PUT | `/admin/vendors/:id/destinations` | A18 | Body `{ destinationIds }` |
| GET | `/admin/partner-applications?status=` | A17 | Applications from P5 |
| POST | `/admin/partner-applications/:id/approve` · `/reject` | A17 | Approve takes `{ destinationIds }` and sends an invitation |

### Setup

| Method | Path | Page | Does |
|---|---|---|---|
| GET / PUT | `/admin/quotation-template` | A20 | The master template |
| POST | `/admin/quotation-template/preview-pdf` | A20 | `{ url }`, rendered with sample trip data |
| GET / PATCH | `/admin/settings` | A21 | Deadlines, notice period, hold-for-approval |
| PUT | `/admin/policies/:kind` | A21 | Terms, privacy, cancellation text |
| POST | `/admin/account/password` | A21 | Body `{ currentPassword, totpCode, newPassword }` |
| POST | `/admin/account/totp/reset` | A21 | Body `{ currentPassword, totpCode }` → new secret and recovery codes, shown once |
| GET | `/admin/account/sessions` · DELETE `/admin/account/sessions/:id` | A21 | See and end the admin's own sessions |
| GET | `/admin/audit-log?entity=&actorId=&from=&to=&cursor=` | A22 | Read-only. There is no write or delete endpoint |

## 8. Which pages call what, for the main flow

| Step | Page | Calls |
|---|---|---|
| Browse | P1 | `GET /public/home` |
| Sign in | U1–U3 | `POST /auth/user/otp/send` → `…/verify` → `PATCH /me` |
| Start | U4 | `POST /me/trip-requests` |
| Each wizard step | U4 | `PATCH /me/trip-requests/:id`; step 3 also `GET /public/destinations/:id/availability`; step 9 `PUT …/travellers` |
| Choose plan | U4 | `GET …/plan-options` |
| Send | U4 → U5 | `POST …/submit` |
| Vendor quotes | V5 → V6 | `GET /vendor/requests` → `GET /vendor/requests/:id` → `PUT …/quotation` → `POST …/quotation/send` |
| Admin finalises | A2 → A4 → A5 | `GET /admin/today` → `GET …/vendor-quotations` → `POST …/final-quotation` → `PUT …` → `POST …/send` |
| User decides | U7 → U9 | `GET /me/trip-requests/:id/quotation` → `POST …/accept` |
| Payment (manual) | A7 | `POST /admin/bookings/:id/payments` |
| Trip chat | U12, V10, A9 | `GET /chats/:id`, `GET …/messages`, socket `message:send` |

## 9. The response shapes that carry the privacy wall

These three describe the same request. Their difference **is** the product.

**`UserTripRequestDto`** — `/me/trip-requests/:id`

```
id, reference, status, nextAction, planType,
destination { id, name, country, scope, timezone },
package { id, title, places } | null,
departAt, departureCity, nights, starRating, meals, groupType,
adults, children, infants, rooms, specificationMessage,
basicPrice (money | null),
travellers [ { id, fullName, phone, age, gender, isLead } ],
quotation { version, status, total, validUntil } | null,
booking { id, reference, status, paymentStatus } | null,
dateChange { note, proposedDates } | null,
submittedAt
```

**`VendorRequestDto`** — `/vendor/requests/:id`

```
id, reference, planType, invitationStatus, respondBy,
destination { id, name, country, timezone },
package { title, places, itinerary, inclusions, exclusions } | null,
departAt, departureCity, nights, starRating, meals, groupType,
adults, children, infants, childAges [ 6, 9 ], rooms,
requestMessage            (masked)
myQuotation { version, status, total } | null
```

No `travellers`. No `userId`. No names. No phones. No final quotation. No other vendors.

**`AdminTripRequestDto`** — `/admin/trip-requests/:id`

Everything in the user's shape, plus:

```
user { id, displayName, phone },
specificationMessageOriginal,
vendors [ { vendorId, companyName, status, respondBy, quotation { id, version, total, submittedAt } | null } ],
finalQuotation { version, status, total, sourceVendorQuotationId, vendorTotal, difference, validUntil } | null,
history [ { at, actorRole, action, detail } ]
```

The same three-way split applies to bookings (`UserBookingDto`, `VendorBookingDto`, `AdminBookingDto`) and to chat messages (`body` + `senderAlias` for users and vendors; plus `bodyOriginal`, `senderName`, `senderRole` for the admin).
