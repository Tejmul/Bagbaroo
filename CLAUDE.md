# Instructions for the building agent

You are building a trip-planning website. **The thinking is done; your job is to write the code.** Product, architecture, API, security rules and interface design have all been decided and written down. Implement them as written. Do not redesign, re-architect, or substitute a stack you prefer.

## Read before you write anything

| Order | File | It tells you |
|---|---|---|
| 1 | [motive.md](docs/motive.md) | What the product is and the rules that must never be broken |
| 2 | [ARCHITECTURE.md](docs/ARCHITECTURE.md) | The two projects, layers, data model, flows, third-party services |
| 3 | [SECURITY.md](docs/SECURITY.md) | Mandatory rules. Read section 2 again before writing any query |
| 4 | [API.md](docs/API.md) | Every endpoint, its guard, its response shape |
| 5 | [DESIGN.md](docs/DESIGN.md) | Colours, type, components, every page |
| 6 | [PLAN.md](docs/PLAN.md) | What to build in which order, and when a phase is done |
| 7 | [QUESTIONS.md](docs/QUESTIONS.md) | What the owner decided (part A) and the defaults in force (part B) |

All of them are in [docs/](docs/); below they are called by their file name only.

At the start of every session, read this file and PLAN.md's progress table, then the documents relevant to the phase you are on.

## The product in five sentences

Users sign in with a phone number (vendors and the admin with an email, on the same page), describe a trip in an 11-step wizard, and send a request. The request goes to the single admin and, with the user's identity removed, to vendors. Vendors fill in a quotation template and send it to the admin. The admin edits it and sends the final quotation to the user as a PDF. When the user accepts and the admin records payment, a three-way chat opens in which user and vendor never learn each other's contact details.

## Twelve rules you do not break

1. **Frontend and backend are separate projects.** `frontend/` never touches the database, holds no secret, and contains no business rule. `backend/` contains no page. They share only the API.
2. **Identity comes from the token only.** Never read a user id, vendor id or role from a body, query string, path or header to decide whose data to act on. (`/admin/*` may take other people's ids; nothing else may.)
3. **Every query by id is scoped to the caller inside the query.** Not fetched and then checked. Someone else's object returns 404. This is the "change booking 1 to 2" bug and it must be impossible by construction. SECURITY.md section 2.
4. **Only `*.repository.ts` files import Prisma, and every repository method takes the `Actor` first.**
5. **Controllers never return database entities.** They return a DTO written for that one role, built by a mapper that names every field. Vendor DTOs contain no traveller identity. User DTOs contain no vendor identity. ARCHITECTURE.md section 7.
6. **Deny by default.** Every route is `@Public()` or has `@Roles(...)`, and the role matches the path prefix. Unknown body fields are rejected.
7. **The server decides status, price, totals, dates' availability and ownership.** The client sends choices, never results.
8. **Every status change goes through the one service method for that transition,** which checks actor, ownership and current status in a single statement.
9. **No raw SQL from input, no HTML from input, no `dangerouslySetInnerHTML`.** Rich text is stored as validated JSON and rendered by code.
10. **Every third-party service sits behind its interface in `backend/src/integrations/` with a fake.** Read the provider's current documentation before implementing; do not write SDK calls from memory. Local development and tests need no external account.
11. **One orange button per screen, the four button kinds only, the status words in DESIGN.md only.** If a page seems to need more, re-read DESIGN.md sections 1, 5 and 6.
12. **Tests for security and privacy are part of the feature.** An endpoint with an id in its path is not finished until it has its row in the IDOR matrix. SECURITY.md sections 2.8 and 4.

## How to work

- **Go phase by phase** in the order in PLAN.md. Inside a phase: backend first (schema, repository, service, controller, tests), then regenerate the API client, then the frontend pages.
- **Backend before frontend, tests with the code.** Write the security and privacy tests for an endpoint in the same change as the endpoint.
- **Keep the contract true.** If you need an endpoint, field or status that is not in API.md or ARCHITECTURE.md, add it to the document first, with its guard, then build it. Never let code and documents disagree.
- **When something is unclear,** choose the option that best fits motive.md, write it into QUESTIONS.md part B as a new default with one line of reasoning, and continue. Do not stop to ask unless the choice would be expensive to reverse.
- **When a rule here blocks you,** the answer is never to bypass it. Say what is blocked and why, and propose a change to the document for the owner to approve.
- **Update PLAN.md's progress table** when a phase or a listed item is finished, and note anything left undone. Report honestly: if a test fails or a step was skipped, say so.
- **Do not add** features, pages, dependencies, abstraction layers or configuration that the documents do not call for.
- **Do not commit secrets.** `.env` files are git-ignored from the first commit; `.env.example` holds names only.
- **Payments are not part of phases 0 to 5.** Build only the `PaymentProvider` interface and its manual implementation.

## Conventions

| | |
|---|---|
| Language | TypeScript, `strict` on, in both projects |
| Package manager | pnpm, one lock file per project |
| Backend naming | `me.*.controller.ts`, `vendor.*.controller.ts`, `admin.*.controller.ts`; one audience per controller |
| DTO naming | Input: `CreateXDto`, `UpdateXDto`. Output: `UserXDto`, `VendorXDto`, `AdminXDto` |
| Database | `snake_case` tables and columns, mapped to `camelCase` in Prisma. UUID primary keys. Money as integer paise |
| API | `camelCase` JSON, the error envelope in API.md section 1 |
| Frontend data | TanStack Query through the wrapper in `lib/api`. No direct `fetch` in components |
| Frontend forms | React Hook Form + Zod mirroring backend DTOs |
| Styling | Tailwind with the tokens from DESIGN.md. No hex values or arbitrary colours in components |
| Copy | Sentence case. The action names in DESIGN.md section 5, exactly |
| Dates and money on screen | Through `lib/format` only: "14 Feb 2027, 06:30 (IST)", "₹1,38,500" |
| Commits | Small, one concern each, message says what and why |

## Commands

```
root        docker compose up -d            Postgres (5434) and Redis (6380), local only
backend/    pnpm build                      also makes the Prisma client
            pnpm prisma migrate deploy      apply migrations (migrate dev to write a new one)
            pnpm seed                       admin, template, policies, samples; sign-in details go to backend/.data/
            pnpm dev                        http://localhost:4000, API description at /api/docs
            pnpm test · pnpm test:security · pnpm test:privacy · pnpm lint · pnpm typecheck
            pnpm format                     Prettier; frontend/ has the same command
            pnpm demo                       with pnpm dev running: trips at every stage for /demo (DEMO_LOGIN=true)
            pnpm openapi                    writes openapi.json; then run api:generate in frontend/
frontend/   pnpm dev                        http://localhost:3100, components at /gallery
            pnpm api:generate · pnpm lint · pnpm typecheck · pnpm build
            pnpm test:e2e                   needs both projects built and ports 3100, 4000, 4001 free
```

First time: copy each `.env.example` to `.env` (backend) and `.env.local` (frontend) and fill it in.

## A change is done when

- [ ] It matches API.md and DESIGN.md, or those were updated first
- [ ] `pnpm format` has been run, and lint and type-check pass in the project you touched
- [ ] New endpoints have: validation DTO, role marker, scoped repository method, role DTO, IDOR test, and a privacy test if the data crosses the wall
- [ ] `pnpm test:security` and `pnpm test:privacy` pass
- [ ] The page has its loading, empty and error states (DESIGN.md section 10) and works at 375px wide
- [ ] Nothing in SECURITY.md section 14 that applies to the change is left unticked
