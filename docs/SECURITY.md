# Security

> Mandatory for every line of code in this project. Not a wish list.
> The building agent reads this before writing any endpoint, and re-reads section 2 before writing any query.
> A feature that works but breaks a rule here is **not done**.
> The owner will run an independent security audit before launch. Section 14 is the checklist for it.
> Last updated: 2026-12-19

## 1. What we are protecting, and from whom

| Asset | Why it matters |
|---|---|
| Travellers' names, phone numbers, ages, including children's | Personal data of families. The most sensitive thing in the system |
| The wall between users and vendors | The business depends on it (motive.md rule 1) |
| Vendor quotations and the admin's margin | Commercially secret from users and from other vendors |
| The admin account | It can see and change everything. There is only one |
| Money (later) | Payments must be for the right amount, to the admin, once |

| Who might attack | What they try |
|---|---|
| A signed-in **user** | Read or change another user's trip by changing an ID; accept a quotation that is not theirs; set their own price; find the vendor's contact |
| A signed-in **vendor** | Learn who the traveller is; read competitors' quotations; read the final price; contact the user directly |
| An **anonymous** visitor or bot | Guess OTPs; flood SMS to run up the bill; brute-force the admin or vendor login; scrape data; inject scripts |
| Someone with a **stolen token or session** | Keep access after the real person signs out |
| A **malicious file or text** | Script in a quotation or chat message; a disguised upload; a PDF template that makes the server fetch internal addresses |

## 2. The first law: who you are comes from the token, what you may touch comes from the database

This is the rule that prevents the bug the owner described, where changing booking ID 1 to 2 in the address bar shows or changes someone else's booking. That class of bug is called IDOR or broken object-level authorisation. It is the most common serious flaw in web apps, so it gets the most rules.

### 2.1 Identity

- The caller's identity is **only** what the auth guard extracts from the verified access token: `actor = { profileId, role, vendorId? }`.
- **No endpoint ever accepts `userId`, `profileId`, `vendorId`, `role` or `ownerId` from the client** to decide whose data to act on. Not in the body, not in the query string, not in the path, not in a header.
- Routes for "my own things" contain no user id at all: `/me/trip-requests`, never `/users/:id/trip-requests`.
- Only `/admin/*` routes may take another person's id, because the admin is allowed to act on anyone.

### 2.2 Every lookup by id is scoped in the query itself

Wrong, and forbidden:

```ts
const booking = await prisma.booking.findUnique({ where: { id } });   // anyone's booking
if (booking.userId !== actor.profileId) throw new Forbidden();        // easy to forget
```

Right, and the only allowed shape:

```ts
// bookings.repository.ts
findForUser(actor: Actor, id: string) {
  return prisma.booking.findFirst({ where: { id, request: { userId: actor.profileId } } });
}
```

- Ownership is part of the `where` clause. If the row is not the caller's, the database returns nothing, and the API answers **404 Not Found**, the same as for an id that does not exist. Never 403, which would confirm the id is real.
- Repositories are the **only** files allowed to import the Prisma client. A lint rule enforces it.
- Every repository method takes the `Actor` as its first argument. There is no method that fetches by id alone, except in `admin` repositories.
- **Updates and deletes are scoped the same way** (`updateMany({ where: { id, userId: actor.profileId }, … })` and check the count), not "fetch, check, then update by id".
- **Nested ids are checked along the whole chain.** For `/me/trip-requests/:id/quotation`, the quotation is found *through* the request that belongs to the caller. A valid quotation id under someone else's request id returns 404.
- The same applies to list endpoints: every list is filtered by the actor in the query. No "fetch all then filter in code".

### 2.3 What scopes what

| Actor | May reach a row only if |
|---|---|
| User | `trip_requests.user_id = actor.profileId`, and everything else through that request |
| Vendor, for requests | a `request_vendors` row exists for `(request, actor.vendorId)` |
| Vendor, for quotations | `vendor_quotations.vendor_id = actor.vendorId` |
| Vendor, for bookings | `bookings.vendor_id = actor.vendorId` |
| Anyone, for a chat | a `chat_members` row exists for `(chat, actor.profileId)` |
| Anyone, for a file | the file belongs to an object the actor may reach by the rules above |
| Anyone, for a notification | `notifications.profile_id = actor.profileId` |
| Admin | any row, through `/admin/*` routes only |

### 2.4 Ids

- Every primary key is a random UUID. No auto-increment integers are ever exposed.
- The readable reference (`TR-7K2M9Q`) is random, not sequential, and is for display and admin search only. No non-admin endpoint looks anything up by reference.
- Unguessable ids are a second layer. **They are not the protection.** The scoped query is. Code must be safe even if every id were public.

### 2.5 Roles and routes

- Routes are grouped by audience, and the prefix decides the role: `/public/*` nobody, `/auth/*` nobody, `/me/*` user, `/vendor/*` vendor, `/admin/*` admin, `/chats/*`, `/notifications/*`, `/files/*` any signed-in member.
- **Deny by default.** A global guard rejects every request unless the route is explicitly marked `@Public()` or carries a role. An endpoint someone forgets to protect is closed, not open.
- A startup test walks every registered route and fails if any has neither marker, or if its marker disagrees with its prefix.
- There is no endpoint that behaves differently by `if (role === …)`. Different roles get different endpoints with different response types.

### 2.6 The client never sets what the server decides

The request body is validated against an explicit list of allowed fields; **unknown fields cause a 400**, they are not silently ignored (`whitelist` + `forbidNonWhitelisted`). The following are never accepted from a non-admin client under any name:

`id`, `userId`, `vendorId`, `role`, `status`, any price or total on a trip request, `basic_price_snapshot`, `payment_status`, `created_at`, `valid_until`, `respond_by`, `is_lead`, `version` (except as a check value), anything on another person's profile.

Vendors set the total of **their own** quotation only. Users set no money field anywhere.

### 2.7 Status changes go through the state machine

- Each transition has exactly one service method, which checks: the actor's role, that the object is the actor's (2.2), and that the current status allows it.
- The check and the change happen in **one** database statement or transaction (`update … where id = ? and status = 'quotation_sent'`), so two requests at once cannot both succeed.
- Accepting a quotation also checks: it is the latest version, it has not expired, and the terms box value is true. The version the user saw is sent and must match.
- Repeating a call that already succeeded returns the current state. It never performs the action twice.

### 2.8 Tests that make this permanent

- **IDOR matrix.** For every endpoint that has an id in its path, a test creates two users (or two vendors), has A create the object, and calls the endpoint as B. Expected: 404 and no change in the database. Same again with no token (401) and with a token of the wrong role (403).
- **Coverage check.** A test reads the generated OpenAPI file and fails if any route with a path parameter has no entry in the IDOR matrix. A new endpoint cannot be merged without its test.
- **Mass-assignment test.** Each write endpoint is called with extra forbidden fields (2.6). Expected: 400.
- **Privacy tests.** Listed in section 4.

## 3. Signing in

### 3.1 Users: phone and OTP

- OTPs are generated, sent and checked by Twilio Verify. The backend never stores or logs a code.
- Limits, enforced by the backend before calling Twilio: 3 sends per phone per 15 minutes, 10 per phone per day, 10 sends per IP per hour, 5 wrong codes per phone then a 15-minute lock.
- A bot check (Cloudflare Turnstile) is required on "Send code". Without it, anyone can make the app send SMS at the owner's expense.
- "Send code" returns the same response whether or not the number has an account.
- Phone numbers are parsed and validated with `libphonenumber-js` on the backend and stored in E.164. For sign-in and for travellers only mobile numbers are accepted, because a landline cannot receive the code. Countries that the business does not serve can be blocked in settings to limit SMS fraud.
- The development bypass (a fixed code) is enabled only by an environment flag, and **the backend refuses to start if that flag is on while `NODE_ENV=production`**, with the one exception below.
- **Test server** (`TEST_SERVER=true`; ARCHITECTURE.md section 15). So that the app can be tried online before the provider accounts exist, a server marked this way may run in production mode with the stand-ins: the fixed sign-in code, the stand-in SMS, email (written to the server's disk instead of sent) and bot check, and files on the server's own disk. Nothing else is relaxed: https only, secure cookies, no API description page. Demo sign-in may be switched on here too (below). The fixed code must be chosen for that server; the backend refuses the development ones (`123456`, or one digit six times). **Anyone who knows the address and the code can sign in as any phone number, so a test server holds made-up data only, never a real customer's**, and the flag goes the day the real providers are set. Approved by the owner on 2026-12-27 for the first online test.
- **Demo sign-in** (`POST /auth/demo`) is a second bypass, for showing the app: it opens a session as the demo traveller, the first sample vendor, or the admin, **without a code, a password or the authenticator**. It is off unless `DEMO_LOGIN=true`; when off the endpoint answers 404 like any unknown address. The backend refuses it anywhere the one-time codes are real (`OTP_PROVIDER` other than `fake`), and refuses to start with it in production, except on a test server (above). Every use is written to the audit log. The demo buttons in the frontend only call it and unlock nothing by themselves.
- **Demo sign-in on the test server.** On 2026-12-27 the owner asked for the three demo buttons to be on the online test version, so that anyone can try the app. This means **anyone who has the address is the admin of the test server**: they can read, change and delete everything on it and upload files to it. That is acceptable only because the server holds made-up data and can be wiped and seeded again in a minute. It must be switched off (`DEMO_LOGIN` removed, `NEXT_PUBLIC_DEMO` removed) before any real traveller's or partner's details are entered, and it cannot be on once `TEST_SERVER` is gone.

### 3.2 Vendors: email and password

- **One email sign-in for vendors and the admin** (`POST /auth/login`). The form, the address, the limits and the error are the same whoever the email belongs to, so nothing shows where the admin signs in or which email is the admin's. Only a correct password changes the answer: a vendor is signed in, the admin is asked for the code.
- Passwords hashed with Argon2id. Minimum 10 characters. Checked against a list of common passwords.
- 5 failed logins per account per 15 minutes, 20 per IP per hour, then a growing delay. The same error message for "wrong email" and "wrong password".
- Invitations and password resets use a random 32-byte token, **stored hashed**, single use; invitations last 72 hours, resets 30 minutes. The token travels in the URL **fragment** (`#token=…`), which browsers do not send to servers or put in referrer headers, and the page posts it in a request body.
- Using a reset link signs the vendor out everywhere.
- A vendor who is `pending` or `suspended` can sign in but every `/vendor/*` data endpoint returns 403.

### 3.3 The admin

- Email + Argon2id password + **mandatory** authenticator-app code (TOTP). Ten single-use recovery codes, stored hashed, shown once at setup.
- The TOTP secret is encrypted at rest with a key from the environment, not stored in plain text.
- Login is two steps: the password returns a short-lived challenge id and **no token and no cookie**; the code completes it. 5 attempts per 15 minutes on each step.
- The admin account is created only by the seed script. No API can create an admin or change anyone's role. A unique partial index in the database allows at most one admin row.
- Every admin sign-in sends an email to the admin's address. Changing the admin's email, password or authenticator requires the current password and a fresh code.
- There is no admin sign-in page to find. The admin uses the sign-in page everybody uses, under "Trip partner", and the admin area is a separate set of pages that only an admin session can load data for.

### 3.4 Sessions

| | Access token | Refresh token |
|---|---|---|
| What | Signed JWT: `sub`, `role`, `sid`, `exp` | Random 32 bytes, opaque |
| Lifetime | 15 minutes (admin 10) | 30 days users, 7 days vendors, 12 hours admin |
| Where the browser keeps it | **In memory only.** Never `localStorage`, never `sessionStorage` | Cookie: `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth` |
| Where the server keeps it | Nowhere | Hashed, in `sessions` |
| Sent as | `Authorization: Bearer …` | Automatically, to `/auth/refresh` and `/auth/logout` only |

- **Rotation with reuse detection.** Each refresh issues a new refresh token and invalidates the old one. If an already-used token is presented, the whole session family is revoked: someone has a copy.
- Sign-out revokes the session on the server, not just in the browser.
- Blocking a user or suspending a vendor revokes all their sessions at once. Because access tokens live 15 minutes, the guard also checks a cached "revoked profiles" set so the block is immediate.
- JWTs are signed with a key from the environment, algorithm fixed in code (the `alg` header is not trusted), with `iss` and `aud` checked.
- The frontend and backend are served from the same registrable domain (`www.example.com` and `api.example.com`), so the cookie is same-site.

### 3.5 Cross-site request forgery

- All data endpoints authenticate with the bearer header, which a foreign site cannot attach. They are not exposed to CSRF.
- The two cookie endpoints (`/auth/refresh`, `/auth/logout`) are protected by `SameSite=Strict`, an `Origin` header check against the allow-list, and a required custom header (`X-Requested-With`).
- CORS allows exactly the frontend's origins, listed in the environment. Never `*`, never a reflected origin, credentials allowed only for those origins.

## 4. The privacy wall

Authorisation decides *which rows*. The privacy wall decides *which fields*. Full specification in ARCHITECTURE.md section 7; the security rules are:

- **Allow-list responses.** No controller returns a database entity. Each returns a DTO class written for that role, built by an explicit mapper that names every field. A new database column reaches nobody until someone adds it to a DTO on purpose.
- Vendor DTOs contain no traveller name, phone, email, user id, or lead-traveller marker. They contain counts, children's ages, and trip details.
- User DTOs contain no vendor id, vendor name, vendor quotation, number of vendors invited, or the source of the final quotation.
- Vendor DTOs contain no final quotation, no final price, and nothing about other vendors.
- Chat payloads over HTTP and over the socket carry the sender's **alias** for non-admin viewers, never profile data.
- Free text that crosses the wall (the user's request message to vendors, chat messages both ways) passes through the masking function first.
- The final PDF is rendered with the admin's header and footer only. Before sending, the backend scans the content for the selected vendor's company name, contact name, phone and email and requires the admin to confirm if any are found.
- Errors and logs obey the wall too: an error shown to a vendor never includes a user's details.

**Privacy tests** (automated, backend, calling the API directly):

1. As a vendor, fetch every vendor endpoint for a request; assert the JSON contains none of the travellers' names, phones or the user's id, by searching the raw response text.
2. As a user, fetch every user endpoint for a trip; assert the raw response contains none of the invited vendors' names, emails, phones or ids.
3. As vendor B, request vendor A's quotation: 404.
4. As a vendor, request any final quotation route: 403 (wrong namespace).
5. Send a chat message containing a phone number, an email and a URL as a user; fetch as the vendor; assert all three are `[hidden]`; fetch as admin; assert the original is available.
6. Render a final PDF; extract its text; assert it contains no vendor identifiers.

## 5. Input

- Every body, query and path parameter is validated by a DTO: type, format, length, range. Path ids must be UUIDs or the request is rejected before any query runs.
- Limits everywhere: strings have a maximum length; lists a maximum size (travellers ≤ 30, quotation rows ≤ 50); pages a maximum page size (100); JSON bodies 1 MB; a request message 2,000 characters; a chat message 4,000.
- Database access is through Prisma's query builder only. `$queryRawUnsafe` and string-built SQL are banned by lint. Any raw query uses tagged templates with parameters.
- Dates are validated on the server against availability at submit time, whatever the calendar on screen allowed.
- The basic plan's price is computed on the server from stored rates. The client sends choices, never amounts.

## 6. Rich text, HTML and PDFs

Quotations and the template are rich text written by vendors and the admin and shown to others. That is a script-injection path, so:

- The editor's content is stored as **structured JSON** (the editor's document format), not as HTML. The backend validates it against a schema with a fixed list of node types: paragraph, heading, bullet list, numbered list, bold, italic, table, line break. No links, no images from URLs, no raw HTML, no styles, no scripts.
- HTML is produced **only by the backend's renderer** from that JSON, with every text node escaped. The frontend renders the same JSON through React components. `dangerouslySetInnerHTML` is banned by lint.
- Images in a quotation are chosen from files uploaded through the app (section 7), referenced by file id, never by URL.
- **PDF rendering** runs headless Chromium with JavaScript disabled and with network access intercepted: only `data:` URLs and the app's own storage host are allowed. This stops a crafted document from making the server fetch internal addresses. Rendering has a time limit and runs one job at a time per request.
- Chat messages are plain text. They are escaped on output and never interpreted as HTML or markdown.

## 7. Files

- Storage is a **private** bucket. Nothing is publicly listable. Public catalogue images (package and destination photos) are the only files served without a signed URL, from a separate bucket or prefix.
- Uploads: the client asks the backend for an upload slot, stating purpose, type and size. The backend checks the caller may upload for that purpose and returns a short-lived signed upload URL for a random key. The client cannot choose the path.
- Allowed types: JPEG, PNG, WebP, PDF. Maximum 10 MB. After upload the backend verifies the real type from the file's first bytes, not the name or the declared type, and deletes anything that does not match.
- Images are re-encoded on the backend, which strips location data and anything hidden in the file. SVG is not accepted anywhere.
- Downloads: `GET /files/:id/url` checks access by the rules in 2.3 and returns a signed URL valid for 5 minutes, with `Content-Disposition: attachment` for PDFs.
- Files are never served from the API's own origin.
- Attachments a vendor adds for the admin are reachable by that vendor and the admin only.

## 8. Chat and the socket

- The socket handshake requires a valid access token. No token, no connection. When the token expires the client reconnects with a new one.
- On connect, the **server** joins the socket to a room for its profile and one for its session. Every event goes to the profiles that are members of the chat in the database at that moment. The client never names a room to join.
- Every `message:send` re-checks membership in the database for that chat id. A valid socket for chat A cannot post to chat B.
- Events are emitted per recipient role: non-admin members receive the masked body and aliases; the admin receives the original as well.
- Limits: 20 messages per minute per sender, 4,000 characters, 5 attachments per message.
- A blocked or suspended profile's sockets are disconnected at once.

## 9. Abuse and availability

| Limit | Value |
|---|---|
| All endpoints, per IP | 300 requests per minute |
| All endpoints, per signed-in profile | 120 requests per minute |
| Auth endpoints | As in section 3 |
| Partner application form | 3 per IP per day, with bot check |
| Trip requests | 10 open requests per user; 5 submissions per user per day |
| PDF preview | 20 per profile per hour |
| File upload slots | 30 per profile per hour |

Limits are stored in Redis or the database, not in process memory, so they survive restarts and work with more than one server. Exceeding one returns 429 with a `Retry-After` header.

## 10. Transport and browser protections

- HTTPS everywhere. HTTP redirects to HTTPS. `Strict-Transport-Security` with a one-year max-age.
- Backend: `helmet` defaults, `X-Content-Type-Options: nosniff`, no `X-Powered-By`.
- Frontend: a Content-Security-Policy that allows scripts only from its own origin (with nonces for the framework's inline scripts), connections only to the API and storage hosts, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`. Style attributes are allowed inline (`style-src-attr`), because the framework writes them; style elements need the nonce. `Referrer-Policy: strict-origin-when-cross-origin`. `Permissions-Policy` denying camera, microphone and location.
- Fonts and scripts are self-hosted. No third-party script runs on any signed-in page. The bot check and, later, the payment provider are the only exceptions, each added to the CSP by exact host.
- The Swagger page is disabled in production, or served only behind admin sign-in.

## 11. Secrets and configuration

- Secrets live only in the hosting provider's environment settings. `.env` files are git-ignored; `.env.example` lists names with no values.
- **The frontend holds no secret.** Its only configuration is public: the API's URL, the bot-check site key. Anything prefixed `NEXT_PUBLIC_` is treated as published to the world.
- The backend validates its environment at startup against a schema and refuses to start if something is missing, malformed or unsafe (for example, the OTP bypass in production, or a JWT secret shorter than 32 bytes).
- Separate keys, databases and buckets for development, staging and production. Production data is never copied to another environment.
- The database user the API connects with cannot create or drop tables; migrations run with a separate user at deploy time.
- Keys are rotated if anyone who had them leaves, and at once if one appears in a log, a chat or a commit.

## 12. Logging, errors and the audit trail

- Every response carries a request id. Errors shown to people contain a short message and that id, nothing else. No stack traces, SQL, file paths or internal ids in production responses.
- Logs never contain: passwords, OTPs, tokens, cookies, TOTP secrets, full phone numbers (last 4 digits only), message bodies, or quotation contents. Database errors are logged by kind, code and place only, because Prisma's own messages repeat the values being saved; every unexpected error goes through `loggable()`.
- **Audit log**, append-only, for: every admin action; every sign-in and failed sign-in; every status change of a request, quotation or booking; every quotation edit with before and after; every block, suspend, invite and approve; every masked-message alert. The API has no endpoint that edits or deletes audit rows, and the API's database user has no permission to.
- Security events raise an alert to the admin by email: refresh-token reuse, repeated login lockouts, a burst of 404s on id routes from one profile (someone probing ids), a spike in OTP sends.
- An error tracker (Sentry or similar) is configured to strip personal data before sending. **Not built yet** (PLAN.md, phase 5).

## 13. Data, dependencies and payments

**Data**
- Collect only what is in motive.md. No dates of birth (age only), no ID documents in version 1.
- Deleting is soft: rows are marked, not removed, so history and audit stay consistent. A user may ask the admin to erase their personal data; a script then replaces names and phones on their travellers with placeholders.
- Daily automatic database backups with point-in-time recovery, and a restore tested once before launch.
- Database and storage encrypted at rest (the providers' default; confirm it is on).

**Dependencies**
- Lock files committed. `npm audit` and a dependency-update bot in CI; a high-severity finding fails the build.
- New packages are added only when needed, from well-known maintainers, and never to work around a rule in this document.

**Payments, when they are built**
- The amount is read on the server from the accepted quotation. The client never sends an amount.
- A booking becomes paid only when the provider's **signed webhook** arrives and its signature verifies. The browser's return page is not proof of payment.
- Webhooks are idempotent: the same event twice changes nothing the second time.
- Card details never touch this backend; the provider's hosted fields or page are used.

## 14. Checklist for the security audit

Hand this section to whoever audits. The ticks were made by the builder on 2026-12-19, on a local setup. They say where the proof is; they do not replace the audit. An item stays open until it can be seen on the real servers.

Test files: `routes`, `idor`, `state`, `auth` and `input` are in `backend/test/security/`, `wall` is in `backend/test/privacy/`. Run them with `pnpm test:security` and `pnpm test:privacy`.

**Authorisation**
- [x] Changing any id in any URL or body to another account's id returns 404 and changes nothing, for every endpoint and every role
  - `idor`: "of someone else is a 404 and changes nothing"; "covers every endpoint that has an id in its path"; "ids hidden in other places"
- [x] No endpoint accepts a user id, vendor id or role from the client to select data, outside `/admin`
  - `idor`: "ids in the query string or headers do not choose whose data is returned"; `routes`: "are rejected by every endpoint that takes a body"
- [x] Every route has an explicit role or is explicitly public; an unmarked route is rejected
  - `routes`: "has an access rule that matches its path"; "is refused by the start-up check when its rule is missing or wrong"
- [x] A user token on `/vendor/*` or `/admin/*`, and a vendor token on `/me/*` or `/admin/*`, returns 403
  - `routes`: "answers 401 without a token and 403 to the wrong role"
- [x] Extra fields such as `status`, `role`, `userId`, `total` in a body are rejected with 400
  - `routes`: "are rejected by every endpoint that takes a body"; "are rejected inside nested objects too"
- [x] Status transitions cannot be skipped, repeated or raced
  - `state`: "steps cannot be skipped"; "ten accepts at the same moment make one booking"; "two payments at the same moment cannot both count"

**Privacy wall**
- [x] No vendor response contains a traveller's name, phone or the user's id
  - `wall`: "a vendor can read everything it has and never learns who is travelling"; "emails to vendors never name the traveller"
- [x] No user response contains a vendor's identity or a vendor quotation
  - `wall`: "a user can read everything they have and never learns who the vendor is"
- [x] No vendor can see a final quotation or another vendor's quotation
  - `wall`: "quotations stay with their owner"
- [x] Contact details in chat are masked for the other side; the final PDF has no vendor identifiers
  - `wall`: "are hidden from the other side and kept for the admin"; "contains the trip and no trace of the vendor". Masking is a deterrent: a determined person can still spell a number in words

**Authentication and sessions**
- [ ] OTP send and verify are rate-limited per phone and per IP and need a bot check
  - Limits are proven, `auth`: "need the bot check and are limited per phone"; "are limited per address"; "lock the phone after five wrong guesses". **Open:** the bot check has only run against its stand-in, not real Turnstile
- [x] Vendor and admin logins lock out after repeated failures and do not reveal whether an email exists
  - `auth`: "lock the account after five wrong attempts and tell the admin"; "give the same answer for an unknown email and a wrong password"
- [x] Admin cannot sign in without the authenticator code; no API creates an admin or changes a role
  - `auth`: "needs a second factor, and each code works once"; "is the only admin the database will hold"
- [ ] Access token is not in web storage; refresh cookie is HttpOnly, Secure, SameSite=Strict
  - `auth`: "keep the refresh token out of reach of scripts and other sites"; frontend lint refuses web storage. **Open:** `Secure` is switched on only in production (`auth.controller.ts`), so look at the cookie there
- [x] A reused refresh token kills the session family; sign-out and blocking revoke on the server
  - `auth`: "end completely when an old refresh token is used again"; "end at once on sign-out"; "end at once, open sockets included, when the admin blocks a user"
- [x] Invitation and reset tokens are single-use, expire, and are stored hashed
  - `auth`: "reset links work once, expire, and end every session"; "vendor invitations work once and only for the invited email". Hashing: `hashToken` in `common/crypto/crypto.ts`

**Input, output, files**
- [x] No raw SQL built from input; no HTML built from input; no `dangerouslySetInnerHTML`
  - One raw statement exists (`auth.repository.ts`), with bound parameters. Frontend lint refuses `dangerouslySetInnerHTML`, `innerHTML` and `eval`
- [x] A script placed in a quotation, a request message or a chat message never executes for any viewer or in the PDF
  - PDF, `input`: "prints hostile text as text and runs nothing". Screens: React prints text as text and the CSP blocks foreign scripts; there is no separate browser test for hostile text on each screen
- [x] The PDF renderer cannot be made to fetch an internal or external URL
  - `input`: "cannot be made to fetch anything, inside or outside the network"
- [ ] Uploads are type-checked by content, size-limited, re-encoded, stored under random keys in a private bucket
  - `input`: "look at the bytes, not at the name of the type"; "refuse types outside the list and files that are too large"; "are made again from scratch". **Open:** proven on local storage; confirm the R2 bucket is private
- [x] A file URL for someone else's file cannot be obtained
  - `idor`: "a vendor attachment opens for that vendor and the admin only"; `input`: "are served only through a signed link that cannot be edited"

**Platform**
- [ ] HTTPS only, HSTS, CSP, strict CORS allow-list
  - Headers and CORS, `input`: "from another website are not readable, and headers are set". **Open:** HTTPS itself can only be checked on the real host
- [x] No secret in the frontend bundle or the repository; production refuses to start with the OTP bypass on
  - The built bundle was searched for every secret value in `.env`; `.env` files are git-ignored. `auth`: "the start-up check"
- [x] Error responses leak no internals; logs contain no secrets or full phone numbers
  - `input`: "that are broken get a short answer that reveals nothing"; "never holds the values that were being saved when the database refuses them". Requests are logged by method, path and status only (`app.module.ts`)
- [x] Swagger is not publicly reachable in production
  - Not mounted when `NODE_ENV=production` (`bootstrap.ts`). Read in the code, not tried on a production server
- [ ] Dependencies have no known high-severity issues; backups restore
  - `pnpm audit`: frontend none; backend one low, in the build tool only. **Open:** no automatic check in CI; no backup exists yet, so no restore was tested
