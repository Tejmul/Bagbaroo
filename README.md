# Bag baroo

The trip-planning website of Bag baroo.

A website where travellers describe a trip, vendors quote for it, and one admin turns that into the final quotation. Travellers and vendors never learn who the other is.

## Run it on your computer

You need Docker, Node 22.18 or newer, pnpm, and Chrome or Chromium.

First time only:

```
cp backend/.env.example backend/.env                fill in the values
cp frontend/.env.example frontend/.env.local        fill in the values
docker compose up -d
cd backend  && pnpm install && pnpm build && pnpm prisma migrate deploy && pnpm seed
cd frontend && pnpm install
```

Every time, in two terminals:

```
docker compose up -d
cd backend  && pnpm dev        http://localhost:4000, API description at /api/docs
cd frontend && pnpm dev        http://localhost:3100
```

| Who | Page | Sign-in details |
|---|---|---|
| Traveller | `/sign-in` | Any valid phone number; the code is `OTP_DEV_CODE` in `backend/.env` |
| Vendor | `/sign-in`, under Trip partner | `backend/.data/dev-accounts.txt`, written by `pnpm seed` |
| Admin | `/sign-in`, under Trip partner. There is no admin page: the website recognises the account, asks for the authenticator code and opens the admin area | `backend/.data/admin-setup.txt`, written by `pnpm seed` |

## See the whole app in a minute

With both servers running, in a third terminal:

```
cd backend && pnpm demo        prepares trips at every stage; safe to run again
```

Then open http://localhost:3100/demo and choose Traveller, Trip partner or Admin. No codes or passwords are needed.
One browser holds one sign-in, so open a private window to watch two sides at once.

This needs `DEMO_LOGIN=true` in `backend/.env` and `NEXT_PUBLIC_DEMO=true` in `frontend/.env.local`. The backend refuses to start with `DEMO_LOGIN` on in production, unless it is the test server (below), where the owner asked for the demo to be open to anyone testing.

## Photographs

The photographs in use are in this repository so that the hosted website can show them. They are stand-ins taken from
other companies' websites: replace them with pictures you own or have licensed before real customers see the website.
Put your own here, under the same names, and the website picks them up:

`frontend/reference-assets/` holds everything the owner collected from other websites, kept in the repository at the
owner's request so that nothing is missing on another computer. The website does not serve that folder: a picture is
only shown once it is copied into one of the two folders below.

| Folder | Files |
|---|---|
| `frontend/public/images/` | Welcome page: `hero-back.webp` and `hero-front.webp` (the opening picture in two layers, each with a see-through part, 2880 by 1844 when laid over each other), `taj-mahal.jpg`, `archway.jpg`, `dusk.jpg`, and the strip `beach.jpg`, `lake.jpg`, `old-town.jpg`, `savannah.jpg`, `dunes.jpg`, `lagoon.jpg`. Home: `valley.jpg`. Sign-in: `hill-railway.jpg` |
| `backend/sample-photos/` | Optional, for the sample catalogue: `goa.jpg`, `goa-coast.jpg`, `kerala.jpg`, `kerala-water.jpg`, `bali.jpg`, `bali-path.jpg`, `dubai.jpg`. Without them the seed draws simple scenes |

## The test server

The website on Vercel talks to one AWS server that runs the backend, its database and Redis with Docker Compose.
How it fits together, and why API calls go through the website's own address, is in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) section 15. On the server, from `deploy/`:

```
git pull
docker compose build api
docker compose run --rm api node_modules/.bin/prisma migrate deploy
docker compose up -d
```

The settings the server needs are listed in [deploy/env.example](deploy/env.example); the real ones exist only on the
server. It runs with `TEST_SERVER=true`: sign-in with one fixed code and no real SMS or email, so made-up data only.

## Where things are

| Folder | What |
|---|---|
| [deploy/](deploy/) | What the test server runs: Compose file, Caddy settings, database first-start script |
| [backend/](backend/) | The API, all rules, the database. `src/modules/` has one folder per feature |
| [frontend/](frontend/) | The website. `src/app/` has the pages, `src/features/` what they are made of |
| [docs/](docs/) | Everything that was decided, below |

The two projects share nothing but the API.

## Documents

| File | It tells you |
|---|---|
| [motive.md](docs/motive.md) | What the product is and the rules that must never be broken |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Layers, data model, flows, outside services |
| [API.md](docs/API.md) | Every endpoint and who may call it |
| [SECURITY.md](docs/SECURITY.md) | The security rules, and the checklist for the audit (section 14) |
| [DESIGN.md](docs/DESIGN.md) | Colours, type, components, every page |
| [PLAN.md](docs/PLAN.md) | What is done and what is still open |
| [QUESTIONS.md](docs/QUESTIONS.md) | What was decided, and what is needed from the owner |

[CLAUDE.md](CLAUDE.md) holds the working rules for the coding agent. It stays in this folder because it is loaded from here.

## Before you hand in a change

```
backend     pnpm format · pnpm lint · pnpm typecheck · pnpm test
frontend    pnpm format · pnpm lint · pnpm typecheck · pnpm build · pnpm test:e2e
```
