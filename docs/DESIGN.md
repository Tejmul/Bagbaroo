# Design

> The look, the rules of the interface, and every page that has to exist.
> Read [motive.md](motive.md) first. Data and endpoints for each page are in [API.md](API.md).
> The building agent implements this as written. It does not redesign.
> Last updated: 2026-12-19

## 1. The idea

**It has to look like a company you would hand a holiday to.** Real photographs, a great deal of calm space, an elegant serif for the few big lines, and nothing that looks like a toy: no drawn pictures, no bright blocks of colour, no rounded bubbles.

**And it stays a workable web app.** Three kinds of people use it to get a job done: a traveller asking for a trip, a vendor writing a quotation, an admin running the whole business alone. Each of them should always know two things without thinking: *where is this trip now* and *what do I press next*.

Four rules produce that:

1. **Photographs carry the mood, the interface stays quiet.** Pages people arrive at (the welcome page, sign-in, home) open with a photograph. Pages people work on are white and grey with text.
2. **One orange button per screen.** The orange button is always the next step. There is never a second one competing with it.
3. **Orange means "your move".** The same colour marks the primary button, the "action needed" status, and the current stop on the route line when it is that person's turn. If nothing on a screen is orange, the person is waiting on someone else and can close the tab.
4. **The route line.** Every trip shows its progress as a line with stops, like a route on a map. It is the same component for user, vendor and admin.

## 2. Colour: the logo's teal and orange

The palette comes from the logo: the teal of its bag, the orange of its flight line, and the navy of its lettering. The teal is taken deeper for text and large areas, so the pages stay calm; the orange is used exactly as drawn, and only for what rule 3 allows. The opening photograph has the same two colours, a teal sky over an orange steppe, so the page and the logo read as one piece.

### The logo

- The mark is the bag with the white plane in it and the orange flight line under it, traced from the owner's artwork into a drawing that stays sharp at any size (`components/ui/logo.tsx`). The lettering under the mark in the artwork is left out: the name is set in type beside the mark, in the heavy capitals of the body face, as on the artwork.
- **The logo's colours never change.** Teal bag, white plane, orange line, on every background: white, a photograph, a dark section. The website adapts to the logo, never the other way round. Only the name beside it changes, navy on light and white on dark, so that it can be read.
- It is the first thing in every header, the browser tab icon, and the picture on the cover that opens the welcome page.
- Its plane and its orange line are the website's one decoration. They appear where something travels: across the opening photograph, and along the three steps (section 4). Nowhere else.
- The quotation PDF takes its logo from the template the admin edits (A12), as before.

### Brand

| Token | Hex | Used for |
|---|---|---|
| `lagoon-bright` | `#027D80` | The bag of the logo, as drawn. Nothing else |
| `lagoon` | `#0A5D62` | Links, selected states, secondary buttons, navigation |
| `lagoon-deep` | `#08212D` | Dark sections of the welcome page, the footer, the admin sidebar |
| `lagoon-tint` | `#E2F0F0` | Selected tile background, info chip, own chat bubble |
| `orange` | `#F58323` | The flight line of the logo, as drawn. **Primary button**, "action needed" chip, current stop on the route line when it is your move, small labels and numerals on dark sections |
| `orange-edge` | `#D96C12` | Hover and pressed orange |
| `orange-tint` | `#FEF0E2` | "Action needed" banner background |
| `orange-ink` | `#A9540C` | The small capital labels above headings, on light backgrounds |

### Neutrals

| Token | Hex | Used for |
|---|---|---|
| `ink` | `#0F1C2E` | All main text, and the text on orange buttons. The navy of the logo's lettering |
| `muted` | `#56626E` | Secondary text, helper text, placeholders |
| `line` | `#DBE1E3` | Borders and dividers |
| `stone` | `#F3F4F2` | Page background |
| `white` | `#FFFFFF` | Cards, inputs, sheets |

### Meaning

| Token | Hex | Tint | Used for |
|---|---|---|---|
| `success` | `#1C7A4B` | `#DFF1E6` | Confirmed, accepted, paid, available date |
| `danger` | `#B3382C` | `#F8E4E1` | Errors, declined, cancelled, destructive buttons |
| `waiting` | `#485254` | `#E9EDED` | Waiting on someone else, drafts, expired |

### Colour rules

- Orange is never used for body text or small icons on white. It fails contrast as text and it would dilute rule 3. Small labels use `orange-ink`.
- Orange is loud, so it is rationed: on a dark section it marks small labels, the numerals of the steps and the flight line, never whole sentences.
- Text on orange is always `ink`. Text on lagoon and lagoon-deep is always white.
- Text on a photograph is white, and the photograph is darkened under it until the text passes 4.5:1.
- Every pairing above meets WCAG AA (4.5:1) for text. Keep it that way if a value changes.
- Colour never carries meaning alone: every status chip has a word, and every error has an icon and a sentence.
- All colours are semantic CSS variables (`--color-primary-action`, `--color-brand`, `--color-surface`, …) mapped in one file. No hex values inside components. Changing the brand later means editing that one file.
- Light theme only in version 1.

## 3. Type

| Role | Face | Where |
|---|---|---|
| Display | **Cormorant Garamond**, weight 400–500; italic for the one quiet line under a heading | Page titles, destination and package names, and the large lines of the welcome page, which are set in capitals with open spacing |
| Body | **Hanken Grotesk**, 400 / 600 | Everything else: labels, buttons, tables, chat, and **all prices and numbers** |
| Codes | **Atkinson Hyperlegible Mono** | Trip reference codes, times in the itinerary |

Why these: a light, classical serif at large sizes is what makes a travel company look established, and Cormorant stays readable down to card titles. Hanken Grotesk is plain and even, has clear figures with a tabular set, and carries the rupee sign. Prices are never set in the serif. The mono face keeps 0 and O, 1 and l apart in reference codes people read out on the phone. All are free and self-hosted by the frontend.

**Scale (px):** 13 caption · 15 small · 16 body · 18 lead · 24 h3 · 32 h2 · 44 h1 · 64 hero · 96 poster (the welcome page only; smaller on phones).
Small capital labels ("eyebrows"): 12px, weight 600, letter-spacing 0.16em.
Body line height 1.5. Minimum 16px for anything a person must read or type on a phone. Prices, times and counts use tabular figures.

## 4. Shape and space

- Spacing on a 4px grid: 4, 8, 12, 16, 24, 32, 48, 64, 96. The welcome page breathes: 96 to 128 between its sections on a laptop.
- Corners: 4px buttons and inputs, 6px cards and photographs, full pill for chips only.
- Depth by **border, not shadow**: cards are white on stone with a 1px `line` border. Shadows only on things that float (dialogs, menus, the phone's bottom bar).
- Photographs are never boxed in a card with a caption strip. A destination is its photograph with the name on it; a package is its photograph with the words beneath, no border.
- Icons: Lucide, 1.5px stroke, always with a text label. No icon-only buttons except close (×) and back (←), which have accessible names.
- Breakpoints: 375 (phone, the design baseline for user pages), 768, 1024, 1440. Content max width 1200px; reading text max 68 characters.
- Motion. **In the app** it stays sparse: 150–200ms for step changes and dialogs, and the route line's current stop fills when a status changes. **The welcome page is where the website performs**, slowly and never in the way of reading:
  - **It opens on the logo.** A cover in lagoon-deep shows the mark for a second while its orange line is drawn, then lifts. It never takes a click and it is plain CSS, so it is there with the first paint and hides the photograph while it loads.
  - **The opening photograph is in two layers**, the mountains behind and the steppe in front. They move apart as the page scrolls and lean by different amounts away from the pointer, so the picture has depth. Between the layers the plane of the logo takes off from behind the near ridge and leaves its orange line, once.
  - Headings rise line by line out of a mask, tilted four degrees and straightening as they come. The opening line does it on arrival, the others when they are scrolled to.
  - Photographs are uncovered once, and move a little slower or faster than the page while it scrolls (never the text).
  - **The three steps are a flight.** A dotted path runs above them; as the page moves through, the plane flies along it, the orange line is drawn behind it, and each step's numeral lights as the plane reaches it.
  - The strip of holiday photographs travels sideways as the page scrolls. With a finger it is swiped instead.
  - One band of text moves sideways by itself and speeds up or turns round with the scroll. It is the only thing that loops.
  - With a mouse: a small orange ring follows the pointer and opens into a word over things that can be opened; the two main buttons pull towards it; in the destinations list the photograph of the place under the pointer travels with it.
  - The header slides away while scrolling down and returns when scrolling up.
  - With a finger, none of the pointer effects exist and the destinations are plain photograph tiles. With the reduced-motion setting there is no cover, the plane has already arrived, and the page is simply there.
  - **In the app** only three things move: the banner on Home settles and its lines rise on arrival, the sections of Home rise once as they are scrolled to, and a button gives a little under the press.
  - Built with GSAP (ScrollTrigger and SplitText), loaded on this page only.

## 5. Buttons and controls

The owner's instruction: *mostly buttons, so nobody gets confused.*

### Four kinds of button, no others

| Kind | Look | Use |
|---|---|---|
| **Primary** | Orange fill, ink text | The one next step. Maximum one per screen |
| **Secondary** | White fill, lagoon border and text. On a photograph or a dark section: clear with a white border and white text | Other real actions: "Ask for changes", "Preview PDF", "Back" |
| **Quiet** | No border, lagoon text | Low-stakes: "Cancel", "Skip", "View details" |
| **Danger** | White fill, danger border and text; solid danger only inside its confirmation dialog | "Decline", "Block user", "Cancel booking" |

- Height 48px on user pages, 40px in vendor and admin tables. Full width on phones.
- A button's label says exactly what happens: "Send request", not "Submit". "Send quotation to traveller", not "Done".
- While working, the button shows a spinner and is disabled. It cannot be pressed twice.
- Disabled buttons say why, in a line of helper text directly above ("Add every traveller's age to continue").

### Choices are buttons, not dropdowns

| Question | Control |
|---|---|
| Domestic or International | Two large tiles |
| Destination | Photo tiles, with a search box when there are more than 8 |
| Date | A month calendar; closed dates greyed out and not tappable |
| Time | Tile row: Early morning / Morning / Afternoon / Evening / Night, each with an exact time picker under it |
| Nights, adults, children, rooms | Stepper: **−  3  +** |
| Hotel category | Three tiles: 3-star, 4-star, 5-star |
| Meals | Three toggle tiles: Breakfast, Lunch, Dinner |
| Who is going | Four tiles: Family, Friends, Couple, Solo |
| Gender | Three small tiles: Male, Female, Other |
| Child's age | Stepper 0–11 |

A dropdown is allowed only for long lists (country code, departure city, currency).

### Things that cannot be undone ask first

Send request · Send quotation · Accept quotation · Decline · Mark payment received · Cancel booking · Block or suspend · Delete. Each opens a dialog that restates what will happen in one sentence, with the action button on the right and "Go back" on the left.

### Words: one name per action, everywhere

| Action | Always called |
|---|---|
| User sends trip details | **Send request** |
| Vendor sends document to admin | **Send to admin** |
| Admin sends document to user | **Send quotation** |
| User says yes | **Accept quotation** |
| User wants edits | **Ask for changes** |
| User says no | **Decline** |
| Admin needs a different date | **Ask for a new date** |
| Admin records money | **Mark payment received** |
| User removes a trip not sent yet | **Delete draft** |

The person on the other side is always **Traveller** (to vendors) and **Trip Partner** (to users). The word "vendor" never appears on a user's screen.

## 6. Status and the route line

One vocabulary, shown as a chip (pill, tint background, word, small icon).

| Chip | Colour | The user sees it when | The vendor sees it when | The admin sees it when |
|---|---|---|---|---|
| **Draft** | waiting | Wizard not finished | Quotation not sent | Final quotation not sent |
| **Waiting** | waiting | Request sent, quotation not ready | Sent to admin, no decision | Waiting on vendors or the user |
| **Your move** | orange | Quotation ready; new date needed | New request to quote | Quotations to finalise; date to review |
| **Confirmed** | success | Accepted and paid | Won | Booking confirmed |
| **On trip** | lagoon | Trip in progress | Trip in progress | Trip in progress |
| **Done** | success | Trip completed | Trip completed | Trip completed |
| **Closed** | danger / waiting | Declined, expired, cancelled | Not selected, declined | Declined, expired, cancelled |

Where there is a deadline, the chip carries the time left: **Your move · 31h left**.

### The route line

```
 ●━━━━━━━━●━━━━━━━━◉━━━━━━━━○━━━━━━━━○
 Request   Quotation  Your      Payment   Trip
 sent      prepared   decision
```

- Five stops for the user: Request sent → Quotation prepared → Your decision → Payment → Trip.
- Past stops: solid lagoon. Current stop: orange with a ring when it is this person's move, white with an lagoon dot when they are waiting for someone else. Future stops: outline in `line`.
- While the quotation is being made, the second stop reads "Preparing your quotation".
- One sentence says what is happening. It is written once: in the banner where there is one, otherwise under the line.
- Vendors see: New request → Quotation sent → Decision → Trip.
- The admin sees all the real states (ARCHITECTURE.md section 10) on the request page.
- On phones under 400px the line is vertical.
- It is a list for screen readers ("Step 3 of 5, current: Your decision").

## 7. Layout for each role

### User — phone first

```
┌──────────────────────────┐      ┌──────────────────────────┐
│ ← Plan a trip      3 / 11 │      │ [logo]            Sign in │
│ ▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░ │      ├──────────────────────────┤
│                          │      │                          │
│  One question            │      │   page content           │
│  One set of big buttons  │      │                          │
│                          │      │                          │
│                          │      ├──────────────────────────┤
├──────────────────────────┤      │ Home  My trips  Messages  Account │
│  [ Back ]  [ Continue  ] │      └──────────────────────────┘
└──────────────────────────┘
   inside the wizard                  everywhere else
```

- Bottom navigation with four labelled items: **Home, My trips, Messages, Account**. Home is `/home`, the first page after signing in. A dot on My trips or Messages when something is "Your move".
- Inside the wizard the bottom navigation is replaced by the Back / Continue bar, so there is only one way forward.
- On a laptop the same pages centre in a 560px column (wizard) or 960px (lists), and the navigation moves to the top.

### Vendor — simple, works on phone and laptop

Top bar with four labelled items: **Requests, Trips, Messages, Profile**. No sidebar. Lists are cards on a phone and rows on a laptop.

### Admin — laptop first, dense

```
┌────────────┬────────────────────────────────────────────────────┐
│ [logo]     │  Page title                          [ Primary ]   │
│            ├────────────────────────────────────────────────────┤
│ Today    4 │                                                    │
│ Requests 7 │   content: queue, table, or two-pane detail        │
│ Bookings   │                                                    │
│ Messages 2 │                                                    │
│ ────────── │                                                    │
│ Packages   │                                                    │
│ Destinations│                                                   │
│ Promotions │                                                    │
│ ────────── │                                                    │
│ Users      │                                                    │
│ Vendors  1 │                                                    │
│ ────────── │                                                    │
│ Template   │                                                    │
│ Settings   │                                                    │
│ Activity   │                                                    │
└────────────┴────────────────────────────────────────────────────┘
```

- Lagoon-deep sidebar, three groups: daily work, catalogue, people, then setup. Numbers are counts of "Your move" items.
- Tables: 44px rows, sticky header, a filter bar of chips above, and **a button at the end of every row** naming the next action ("Finalise", "Review date", "Open chat").
- Usable on a phone (sidebar becomes a menu, tables become cards) but designed for a laptop.

## 8. Every page

62 screens. The ID is used in [API.md](API.md) to say which endpoints each page calls.

### Public (no sign-in)

| ID | Page | Path | What is on it | Primary button |
|---|---|---|---|---|
| P1 | Welcome | `/` | The opening photograph and line, how we work, how it works in three steps, the destinations as photographs, a closing photograph. **No packages, promotions or prices: those come after signing in** | Plan a trip |
| P5 | Become a partner | `/partners/apply` | Short form for vendors | Send application |
| P6 | Policies | `/terms`, `/privacy`, `/cancellation-policy` | Text set by the admin | — |
| P7 | Not found / error | — | What happened, and a way back | Go to home |
| D1 | Demo | `/demo` | Only when `NEXT_PUBLIC_DEMO=true`: three buttons that open the app as the demo traveller, the demo trip partner or the admin, with what is prepared for each. The same three are a row above the sign-in form (S1), and the welcome page's header has a "Demo" link. Not part of the real website | — |
| S1 | Sign in | `/sign-in` | **One page for everybody, with two choices: Traveller (phone and code) and Trip partner (email and password).** There is no third choice and no admin page: the admin signs in under Trip partner, is asked for the authenticator code, and lands in the admin area | Send code / Sign in |

### User

| ID | Page | Path | What is on it | Primary button |
|---|---|---|---|---|
| U1 | Sign in: phone | `/sign-in` | The Traveller choice of S1: country code + number | Send code |
| U2 | Sign in: code | `/sign-in` | Six boxes, resend timer | Verify |
| U0 | Home | `/home` | The first page after signing in: "Continue your trip", the admin's promotions, Domestic / International with the destinations, the packages | Plan a trip |
| P2 | Destinations | `/destinations` | All destinations for the chosen scope | — (tiles) |
| P3 | Destination | `/destinations/[slug]` | Photograph, short description, its packages | Plan a trip here |
| P4 | Package | `/packages/[slug]` | Photographs, places, day-by-day plan, what is included, rate from | Plan this trip |
| U3 | Your name | `/sign-in` | First visit only | Continue |
| U4 | Plan a trip | `/plan/[step]` | The 11-step wizard (section 9). `/plan/start` only makes the draft when someone comes from a destination or package | Continue / Send request |
| U5 | Request sent | `/trips/[id]/sent` | Confirmation, route line, what happens next | View my trip |
| U6 | My trips | `/trips` | A card per trip: destination, dates, chip, next action; a draft also has Delete draft, which asks first | (per card) |
| U7 | Trip | `/trips/[id]` | Route line, trip summary, travellers, quotation card, itinerary once confirmed | Depends on status |
| U8 | Choose a new date | `/trips/[id]/new-date` | Admin's note, calendar | Confirm new date |
| U9 | Quotation | `/trips/[id]/quotation` | The document, total, time left, terms tick box, Download PDF | Accept quotation |
| U10 | Accepted | `/trips/[id]/accepted` | What happens next (payment instructions from admin) | Back to my trip |
| U11 | Messages | `/messages` | One row per trip chat | — |
| U12 | Chat | `/messages/[chatId]` | Pinned trip summary, itinerary, messages | Send |
| U13 | Notifications | `/notifications` | List, newest first | — |
| U14 | Account | `/account` | Name, phone (read-only), sign out | Save changes |
| U15 | Pay *(later)* | `/trips/[id]/pay` | Amount from the quotation, terms | Pay ₹X |

### Vendor

| ID | Page | Path | What is on it | Primary button |
|---|---|---|---|---|
| V1 | Accept invitation | `/vendor/invitation` | Set password, company name, contact person | Create account |
| V2 | Sign in | `/sign-in?as=partner` | The Trip partner choice of S1: email, password | Sign in |
| V3 | Reset password | `/vendor/reset-password` | Request link; set new password | Send link / Save password |
| V4 | Waiting for approval | `/vendor/pending` | Shown until the admin approves, and to a suspended vendor | — |
| V5 | Requests | `/vendor/requests` | Tabs: New, Sent, Won, Closed. Each row: destination, dates, group size, time left | Write quotation |
| V6 | Request and quotation | `/vendor/requests/[id]` | Left: trip details (no names). Right: quotation editor | Send to admin |
| V7 | Trips | `/vendor/trips` | Confirmed trips they run | Open trip |
| V8 | Trip | `/vendor/trips/[id]` | Trip details, itinerary editor | Add to itinerary |
| V9 | Messages | `/vendor/messages` | One row per trip chat | — |
| V10 | Chat | `/vendor/messages/[chatId]` | Same chat component as the user's | Send |
| V11 | Packages and offers | `/vendor/packages`, `/vendor/packages/[slug]` | Read-only view of what the admin has published | — |
| V12 | Company profile | `/vendor/profile` | Company, contact, password; destinations served shown read-only (the admin sets them) | Save changes |
| V13 | Notifications | `/vendor/notifications` | List | — |

### Admin

| ID | Page | Path | What is on it | Primary button |
|---|---|---|---|---|
| A1 | Sign in | `/sign-in?as=partner` | The same form as vendors; then the authenticator code. Nothing on the page mentions an admin | Sign in |
| A2 | Today | `/admin` | The work queue (section 9) | (per item) |
| A3 | Requests | `/admin/requests` | Table: reference, traveller, destination, dates, plan, chip, time left | (per row) |
| A4 | Request | `/admin/requests/[id]` | Tabs: Trip · Vendor quotations · Final quotation · History | Depends on status |
| A5 | Final quotation editor | `/admin/requests/[id]/quotation` | Full-width editor with live PDF preview | Send quotation |
| A5b | Quotation sent | `/admin/requests/[id]/sent` | Version, total, valid until, what happens next | Back to Today |
| A6 | Bookings | `/admin/bookings` | Table: reference, traveller, trip partner, dates, payment, chip | (per row) |
| A7 | Booking | `/admin/bookings/[id]` | Trip, traveller and vendor side by side, payment, itinerary | Mark payment received |
| A8 | Messages | `/admin/messages` | All chats; a tab for hidden-contact alerts | — |
| A9 | Chat | `/admin/messages/[chatId]` | Chat with the unmasked view and real names | Send |
| A10 | Packages | `/admin/packages` | Table with status | New package |
| A11 | Package editor | `/admin/packages/[id]` | Content, photos, rates, preview | Publish |
| A12 | Destinations | `/admin/destinations` | Table: name, scope, packages, vendors | New destination |
| A13 | Availability | `/admin/destinations/[id]/calendar` | Month calendar; click dates to close or open; trips-per-date limit | Save changes |
| A14 | Promotions | `/admin/promotions` | Cards with dates and on/off switch | New promotion |
| A15 | Users | `/admin/users` | Table: name, phone, trips, joined | — |
| A16 | User | `/admin/users/[id]` | Details and their trips | Block user (danger) |
| A17 | Vendors | `/admin/vendors` | Tabs: Active, Invited, Applications, To approve, Suspended | Invite vendor |
| A18 | Vendor | `/admin/vendors/[id]` | Company, destinations, their record | Approve / Suspend |
| A19 | Invite vendor | dialog on A17 | Email, destinations | Send invitation |
| A20 | Quotation template | `/admin/template` | Logo, header, footer, sections, standard terms, live preview | Save template |
| A21 | Settings | `/admin/settings` | Deadlines, notice period, policies, password and authenticator | Save changes |
| A22 | Activity | `/admin/activity` | Who changed what, when | — |
| A23 | Notifications | `/admin/notifications` | List | — |

## 9. Key screens in detail

### P1 Welcome

```
┌──────────────────────────────────────────────────────────────────────┐
│ [mark] NAME                                 Sign in  [ Plan a trip ] │  clear over the photograph,
│                                                                      │  white with a line once scrolled
│        photograph in two layers, edge to edge, full height   ✈       │  the plane and its orange line
│                                                           ⟋          │
│  HOLIDAYS IN INDIA AND ABROAD                                        │  small capitals
│  TELL US THE TRIP.                                                   │  serif capitals, very large
│  WE PLAN THE REST.                                                   │
│  One or two plain sentences.                                         │
│  [ Plan a trip ]   See how it works                                  │
│ ──────────────────────────────────────────────────────────────────── │
│  A plan for your dates • One price, agreed first • One chat          │  the moving band
├──────────────────────────────────────────────────────────────────────┤
│  HOW IT WORKS    THREE STEPS, THEN YOU TRAVEL                        │  lagoon-deep
│  ‿‿‿‿‿‿‿‿‿‿‿‿‿‿‿‿‿‿✈ · · · · · · · · · · · · · · · · · · ·           │  the flight path
│  01 Tell us your trip   02 Get your quotation   03 Travel, with us   │  numerals light as the plane passes
├──────────────────────────────────────────────────────────────────────┤
│  HOW WE WORK         a large serif sentence        ┌────────┐        │  stone
│                      a short paragraph             │ photo  │┌─────┐ │
│                                                    └────────┘│photo│ │
├──────────────────────────────────────────────────────────────────────┤
│  ANY KIND OF HOLIDAY   Beaches, mountains, old towns, or all three   │  stone
│  [photo] [photo ] [photo] [photo ] [photo] [photo ]  →               │  a strip, tall and wide in turn,
│  Beaches  Mountains Old towns Safaris Deserts Islands                │  each named beneath in italic serif
├──────────────────────────────────────────────────────────────────────┤
│  DESTINATIONS   Where would you like to go?    Domestic International│  stone
│  [photo, name on it] [photo] [photo] [photo]                         │
├──────────────────────────────────────────────────────────────────────┤
│        photograph, edge to edge:  WHERE TO NEXT?   [ Plan a trip ]   │
├──────────────────────────────────────────────────────────────────────┤
│  [mark] NAME   footer, lagoon-deep                                   │
└──────────────────────────────────────────────────────────────────────┘
```

- The page opens on the logo for a second, then the cover lifts (section 4).
- The opening photograph ends in the same colour as the dark sections, so the page continues out of it.
- The orange button under the opening line is the page's one primary button. Once it has scrolled away, the same button appears in the header, so it is always in reach and never there twice. The button on the closing photograph is the secondary one, in white, and its border draws itself.
- Under the opening photograph runs the moving band with the three promises, in white with orange dots.
- The strip of photographs shows kinds of holiday, not offers: it has no prices and no links, because those come after signing in.
- With a mouse on a laptop the destinations are a list of large names, and the photograph follows the pointer. Everywhere else they are photograph tiles.
- A destination tile leads to that destination, which asks for sign-in first.
- Signed-in people who open `/` see "Open home" in place of "Sign in".

### U0 Home

```
┌──────────────────────────────┐
│ [mark] NAME          🔔      │
│ ┌──────────────────────────┐ │
│ │ photograph, darkened     │ │   edge to edge on a phone,
│ │ YOUR NEXT HOLIDAY        │ │   a card on a laptop
│ │ Where to next, Priya?    │ │   serif, large
│ │ one plain sentence       │ │
│ │ [ Plan a trip ]          │ │   on a laptop only; the phone has the bar below
│ └──────────────────────────┘ │
│ [ Continue your trip to Goa ]│   only when there is a draft
│ ┌──────────────────────────┐ │
│ │ promotion photograph     │ │   swipeable, set by the admin
│ └──────────────────────────┘ │
│  Two nights more in Goa      │
│  Domestic | International    │
│  [photo, Goa] [photo, Kerala]│
│  Packages                    │
│  photograph                  │
│  Goa, north and south        │
│  from ₹2,200 per adult, per night
├──────────────────────────────┤
│ [        Plan a trip        ]│   orange, stays in reach on a phone
└──────────────────────────────┘
```

Everything the admin publishes is here, and only here: this is the "landing page with packages and promotions" of motive.md, shown once the person has signed in. The banner is the page's welcome and holds its one orange button; the offers, destinations and packages rise once as they are scrolled to.

### S1 Sign in

Half photograph, half form on a laptop; the form alone on a phone. Above the form, two choices side by side: **Traveller** and **Trip partner**. While the website is being tested (`NEXT_PUBLIC_DEMO=true`), a bordered row sits between the choices and the form: "Just testing?" and three secondary buttons, **Traveller**, **Trip partner** and **Admin**, each of which opens the app as that demo person with no code or password. The choice is kept in the address (`?as=partner`), so a partner's bookmark opens on the right one.

### P3 and P4 Destination, package

The orange button is visible without scrolling. On a laptop a package keeps its price and button in a panel beside the text that stays in view; on a phone the button stays at the bottom.

A day-by-day plan written as "Day 1: …, Day 2: …" is drawn as a route with a stop for each day. Anything written differently appears as written.

### U4 Plan a trip: a step

```
┌──────────────────────────────┐
│ ←  Plan a trip        5 / 11 │
│ ▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░░ │
│                              │
│  Which hotel category?       │
│  You can change this later   │
│  with your trip planner.     │
│                              │
│  ┌──────────────────────────┐│
│  │ ★★★   3-star             ││
│  │ Comfortable and simple   ││
│  └──────────────────────────┘│
│  ┌──────────────────────────┐│
│  │ ★★★★  4-star          ✓ ││   selected: lagoon border,
│  │ More space and service   ││   lagoon-tint fill, tick
│  └──────────────────────────┘│
│  ┌──────────────────────────┐│
│  │ ★★★★★ 5-star             ││
│  │ The best available       ││
│  └──────────────────────────┘│
├──────────────────────────────┤
│  [  Back  ]  [   Continue   ]│
└──────────────────────────────┘
```

The 11 steps: 1 Domestic or International · 2 Destination · 3 Date, time and departure city · 4 Nights · 5 Hotel category · 6 Meals · 7 Who is going · 8 How many (adults, children with ages, rooms) · 9 Traveller details · 10 Choose your plan · 11 Review and send.

- Every step saves as the person goes; closing the tab loses nothing. "Continue your trip to Bali" appears on Home and My trips.
- Tapping a tile on single-choice steps does **not** auto-advance; Continue is always the way forward, so the pattern never changes.
- An error message goes away as soon as the answer it is about is changed, and never follows the person to another step.
- Step 8 does not continue with fewer than two people for Family or Friends, or fewer than two adults for a Couple.
- Step 9 shows one card per traveller, pre-created from the counts in step 8, each with a done / not done mark. Children's cards have no phone field.

### U4 step 10: Choose your plan

```
┌──────────────────────────────┐
│ ←  Plan a trip       10 / 11 │
│                              │
│  Choose your plan            │
│                              │
│  ┌──────────────────────────┐│
│  │ Basic plan               ││
│  │ Ubud · Kuta · Nusa Penida││
│  │ 5 nights · 4-star · B, D ││
│  │                          ││
│  │ ₹1,26,000  for 4 people  ││   display type, tabular
│  │ See what is included  ›  ││
│  │ ( ) Choose basic plan    ││
│  └──────────────────────────┘│
│  ┌──────────────────────────┐│
│  │ Make it your own         ││
│  │ Tell us what you want to ││
│  │ change. We will send you ││
│  │ a quotation.             ││
│  │ ┌──────────────────────┐ ││
│  │ │ I would also like to │ ││   message box opens
│  │ │ visit …              │ ││   when this card is chosen
│  │ └──────────────────────┘ ││
│  │ (•) Choose this plan     ││
│  └──────────────────────────┘│
├──────────────────────────────┤
│  [  Back  ]  [   Continue   ]│
└──────────────────────────────┘
```

On screen the specification plan is called **"Make it your own"**. If the destination has no package, only that card is shown.

### U7 Trip

```
┌──────────────────────────────┐
│ ←  Bali            TR-7K2M9Q │
│                              │
│ ┌──────────────────────────┐ │
│ │ Your move · 31h left     │ │   orange-tint banner
│ │ Your quotation is ready. │ │
│ │ [    View quotation     ]│ │   the one orange button
│ └──────────────────────────┘ │
│                              │
│  ●━━━━●━━━━◉━━━━○━━━━○       │   route line
│  Sent Quote You  Pay  Trip   │
│                              │
│  Trip details                │
│  14 Feb 2027, 06:30 (IST)    │
│  5 nights · 4-star · B, D    │
│  2 adults, 2 children        │
│  From Ahmedabad              │
│                              │
│  Travellers              4 › │
│  Your request message      › │
├──────────────────────────────┤
│ Home  My trips  Messages  Account │
└──────────────────────────────┘
```

The banner at the top is the whole point of the page: it changes with status and always holds the one next action, or says who the person is waiting for.

### U9 Quotation

```
┌──────────────────────────────┐
│ ←  Quotation       Version 2 │
│  Valid for 31h 12m           │
│ ┌──────────────────────────┐ │
│ │ [admin's logo / header]  │ │
│ │ Trip summary             │ │   the same document as the PDF,
│ │ Places and day-by-day    │ │   rendered as a page
│ │ What is included         │ │
│ │ What is not included     │ │
│ │ Cost             ₹1,38,500││
│ │ Terms and conditions     │ │
│ └──────────────────────────┘ │
│  [ Download PDF ]            │   secondary
│                              │
│  [✓] I have read and accept  │
│      the terms and conditions│
├──────────────────────────────┤
│ [     Accept quotation      ]│   disabled until ticked
│ [ Ask for changes ] [Decline]│   secondary, danger
└──────────────────────────────┘
```

### U12 / V10 / A9 Chat

```
┌──────────────────────────────┐
│ ←  Bali · 14–19 Feb          │
│ ┌──────────────────────────┐ │
│ │ Next: Sat 07:00          │ │   pinned itinerary card,
│ │ Bus pickup, hotel lobby  │ │   tap to see the whole plan
│ │ Bus KA-05 1234           │ │
│ └──────────────────────────┘ │
│                              │
│        Trip Partner · 18:02  │
│  ┌────────────────────────┐  │
│  │ Driver will wait at    │  │
│  │ gate 2. Call [hidden]  │  │   masked contact detail
│  └────────────────────────┘  │
│  Contact details are shared  │
│  through us to keep your     │   small notice, once
│  trip protected.             │
│                              │
│  ┌──────────────────────┐    │
│  │ Thank you            │ You│   own messages: lagoon-tint
│  └──────────────────────┘    │
├──────────────────────────────┤
│ [+]  Type a message   [Send] │
└──────────────────────────────┘
```

Names shown: users see "Trip Partner" and the admin's business name; vendors see "Traveller" and the admin; the admin sees real names with the role beside them, and can reveal the original of any hidden text.

### V6 Request and quotation (laptop)

```
┌───────────────────────────────┬──────────────────────────────────────────┐
│ ← Requests          22h left  │  Quotation                  Draft · saved│
│                               │ ┌──────────────────────────────────────┐ │
│ Bali · Make it your own       │ │ Trip summary  (filled in for you)    │ │
│ 14 Feb 2027, 06:30            │ ├──────────────────────────────────────┤ │
│ 5 nights · 4-star             │ │ Places and day-by-day plan           │ │
│ Breakfast, Dinner             │ │ [ rich text ]                        │ │
│ Family · 2 adults             │ ├──────────────────────────────────────┤ │
│ 2 children (ages 6, 9)        │ │ What is included      [ rich text ]  │ │
│ 2 rooms · from Ahmedabad      │ ├──────────────────────────────────────┤ │
│                               │ │ What is not included  [ rich text ]  │ │
│ What the traveller asked for  │ ├──────────────────────────────────────┤ │
│ ┌───────────────────────────┐ │ │ Cost                                 │ │
│ │ "We would also like a day │ │ │ Hotel, 5 nights        ₹ 68,000  [×] │ │
│ │ at Nusa Penida and a      │ │ │ Transfers              ₹ 14,000  [×] │ │
│ │ vegetarian dinner…"       │ │ │ [ + Add a row ]                      │ │
│ └───────────────────────────┘ │ │ Total                  ₹ 82,000      │ │
│                               │ └──────────────────────────────────────┘ │
│ [ Cannot do this trip ]       │ Note to admin (the traveller never sees) │
│                               │ [ Preview PDF ]        [ Send to admin ] │
└───────────────────────────────┴──────────────────────────────────────────┘
```

No traveller names or numbers anywhere on a vendor screen. For a basic plan the editor arrives filled in and the primary button reads **Confirm and send to admin**.

### A2 Today

```
┌────────────┬─────────────────────────────────────────────────────────────┐
│ sidebar    │  Today, Saturday 19 December                                │
│            │  ┌───────────┬───────────┬───────────┬───────────┐          │
│            │  │ 4         │ 2         │ 3         │ 1         │          │
│            │  │ to finalise│ expiring │ to confirm│ alerts    │ filters  │
│            │  └───────────┴───────────┴───────────┴───────────┘          │
│            │                                                             │
│            │  Your move                                                  │
│            │  ┌────────────────────────────────────────────────────────┐ │
│            │  │ TR-7K2M9Q  Bali · 14 Feb · 4 people                    │ │
│            │  │ 3 of 3 vendor quotations in            [  Finalise  ]  │ │
│            │  ├────────────────────────────────────────────────────────┤ │
│            │  │ TR-3F8HQ2  Goa · 2 Jan · 6 people                      │ │
│            │  │ No quotations, deadline passed    [ Extend ] [ Invite ]│ │
│            │  ├────────────────────────────────────────────────────────┤ │
│            │  │ BK-9D4T7A  Kerala · accepted, not paid                 │ │
│            │  │ Accepted 5h ago                [ Mark payment received]│ │
│            │  └────────────────────────────────────────────────────────┘ │
│            │                                                             │
│            │  Waiting on others                              12  Show ›  │
└────────────┴─────────────────────────────────────────────────────────────┘
```

The dashboard is a **to-do list, not a chart wall**. The four numbers are filters on the list beneath them. Oldest and nearest-to-deadline first. Only the top item's button is orange; the rest are secondary, so the eye always has one place to go.

### A4 Request: Vendor quotations tab

```
┌────────────┬─────────────────────────────────────────────────────────────┐
│ sidebar    │ ← Requests   TR-7K2M9Q · Bali      Your move · finalise     │
│            │  Trip · [Vendor quotations 3] · Final quotation · History   │
│            │  ┌──────────────────┬──────────────────┬──────────────────┐ │
│            │  │ Island Tours     │ Bali Ground Co.  │ Sunrise DMC      │ │
│            │  │ ₹ 82,000         │ ₹ 79,500         │ ₹ 91,000         │ │
│            │  │ sent 3h ago      │ sent 1h ago      │ sent 20m ago     │ │
│            │  │ [document]       │ [document]       │ [document]       │ │
│            │  │ Note to you: …   │ Note to you: …   │ Note to you: …   │ │
│            │  │ [ Use this one ] │ [ Use this one ] │ [ Use this one ] │ │
│            │  └──────────────────┴──────────────────┴──────────────────┘ │
└────────────┴─────────────────────────────────────────────────────────────┘
```

"Use this one" copies the document into the final quotation editor (A5). A5 shows the vendor's total and the admin's total side by side, with the difference, visible only here.

### A13 Availability

```
┌────────────┬─────────────────────────────────────────────────────────────┐
│ sidebar    │ ← Destinations   Bali · Availability        [ Save changes ]│
│            │  ‹  February 2027  ›         Trips starting per date: [ 3 ] │
│            │  Mo  Tu  We  Th  Fr  Sa  Su                                 │
│            │   1   2   3   4   5   6   7     open    : white             │
│            │   8   9  10  11 ▒12▒▒13▒ 14     closed  : waiting tint,     │
│            │  15  16  17  18  19  20  21               struck through    │
│            │  22  23 ■24■ 25  26  27  28     full    : lagoon, "3/3"     │
│            │                                                             │
│            │  Click a date to close or open it. Drag to select a range.  │
└────────────┴─────────────────────────────────────────────────────────────┘
```

The user's calendar (wizard step 3, U8) is the same component, read-only, with closed and full dates not tappable.

## 10. States every page must have

| State | Rule |
|---|---|
| **Loading** | Grey skeleton blocks in the shape of the content. No full-page spinners. **Each part of a page loads by itself**: the frame of the page (navigation, title) is there at once, and every list, table or row of photographs shows its own skeleton until its data arrives. A slow part never holds back the rest, and the welcome page's opening photograph and line never wait for anything |
| **Empty** | One sentence and the button that fixes it. My trips with nothing: "You have not planned a trip yet." + **Plan a trip** |
| **Error** | What went wrong, what to do, and a reference code the person can read out. "We could not send your request. Check your connection and try again. (Ref 8F2A)" + **Try again** |
| **Not allowed / not found** | The same page for both, so nothing is revealed about other people's data: "We could not find that page." + **Go to my trips** |
| **Offline** | A thin bar at the top; drafts keep saving locally and sync when back |
| **Success** | A short toast for small saves; a full confirmation page for the big three: request sent, quotation sent, quotation accepted |
| **Session ended** | Back to sign-in, then straight back to the page they were on |

## 11. Accessibility and quality floor

- Everything works with a keyboard; focus is a 3px lagoon ring, never removed.
- Tap targets at least 44 × 44px with 8px between them, wherever the pointer is a finger: a tablet counts, however wide it is.
- Every page fits a phone (375 and 430 wide), a tablet upright and on its side (768 and 1024), a laptop (1366) and a large screen (1920), with nothing wider than the screen. A table becomes a list of cards whenever the room it has is too narrow for its columns, whatever the device. The route line lies flat only from 768 up.
- Every input has a visible label above it. Errors appear under the field in words, on leaving the field, never while typing.
- Phone and number fields open the right keyboard. The OTP field supports the phone's auto-fill.
- Text can be zoomed to 200% without anything breaking.
- Images have real dimensions set so the page does not jump; destination photos are served in modern formats and lazy-loaded below the fold.
- Dates read "14 Feb 2027, 06:30 (IST)". Money reads "₹1,38,500". Never "2027-02-14" or "138500".

## 12. For the building agent

- Put the tokens from sections 2–4 into Tailwind's theme in phase 0, before any page.
- Build these shared components first and use them everywhere: `Button` (four kinds only), `ChoiceTile`, `Stepper`, `StatusChip`, `RouteLine`, `ActionBanner`, `AvailabilityCalendar`, `QuotationDocument` (renders quotation content; the backend's PDF template mirrors it), `QuotationEditor`, `Chat`, `ConfirmDialog`, `DataTable`, `EmptyState`, `ErrorState`.
- If a page seems to need a second primary button, a new colour or a new status word, the design is being broken. Stop and re-read sections 1, 5 and 6.
