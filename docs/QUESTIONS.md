# Questions and decisions

Last updated: 2026-12-19, after your first round of answers.

Part A is what you have decided. Part B is what is still open; each has a **default** I chose, and the other documents are written on those defaults. Reply only to the ones you disagree with, for example `B2: capacity 5 per date`.

---

## A. Decided by you

| # | Decision |
|---|---|
| A1 | **It is a website for now.** No native app. |
| A2 | **Frontend and backend are separate projects.** |
| A3 | **Payment goes only from the user to the admin, through the website.** The admin pays vendors and other costs himself. Terms and conditions are shown to the user. |
| A4 | **Payments are built later.** First the app. You want Stripe with the admin receiving INR; we look at whether that works when we get there. |
| A5 | **The travel date is a request.** If it is not workable the admin asks the user to change it. |
| A6 | **Availability works like Calendly.** If a date is not available the user cannot choose it. |
| A7 | **A quotation is a PDF made from a template.** The vendor fills it in and sends it to the admin; the admin edits it as he likes; the edited version goes to the user. |
| A8 | **Basic and specification plans share the same flow.** Same trip-details steps for both. Basic = places and cost already shown, user sends as is. Specification = user writes what they want changed in a message box. Both go to the admin and vendors. |
| A9 | **The palette does not depend on the logo.** The logo is decided later. The interface must be clean, button-led and easy for user, vendor and admin. |
| A10 | **Opus 5.5 writes the code; all design, architecture and API decisions are made in these documents first.** |
| A11 | **Security covers everything, not one bug,** and an independent audit follows. |

## B. Still open (defaults chosen for you)

### B1. Availability: per destination or per package? Dates only, or times too?
- **Default:** the admin keeps one calendar **per destination**. Every date is open unless the admin blocks it. The user picks an open date and then any time of day. Dates closer than 72 hours from now cannot be picked. The whole day counts: a date opens only when even its first hour is 72 hours away, so every time on an open date works.

### B2. Does a booking "use up" a date, like a Calendly slot?
- **Default:** the admin can set a maximum number of trips starting on the same date for a destination. When that many are confirmed the date closes by itself. If no maximum is set, the date stays open until the admin blocks it.

### B3. How is the basic plan's cost worked out?
The user chooses nights, hotel category, meals and group size before they see the basic plan, so one fixed price cannot fit everyone.

- **Default:** for each package the admin enters a rate per adult per night for 3-star, 4-star and 5-star, a child rate, and an add-on per person per day for each meal. The website calculates the total from the user's choices and shows it at the plan step. Infants are free.
- Simpler alternative: each package has fixed nights and one fixed price per person, and the user's nights and hotel category are locked to the package when they choose Basic.

### B4. For a basic plan, what does the vendor have to do?
- **Default:** the vendor receives the quotation template already filled in from the package and the calculated cost. They confirm it with one click or adjust it, and it goes to the admin, who finalises and sends the PDF to the user. Same path as a specification plan, just less typing.

### B5. If a destination has no package yet, can a user still send a request?
- **Default:** yes. Only the specification option is shown, with the message box.

### B6. Which vendors receive a request?
- **Default:** every active vendor the admin has tagged for that destination, all at once, and the admin sees it at the same moment. The admin can add or remove vendors on any request. Vendors cannot see each other's quotations or how many vendors were asked.

### B7. Can the admin edit the template itself, or only each quotation?
- **Default:** both. There is one master template (logo, header, footer, section headings, standard terms) that the admin edits in Settings, and every individual quotation is freely editable before it is sent.

### B8. Can a vendor upload their own ready-made PDF instead of filling in the template?
- **Default:** no. An uploaded PDF cannot be edited by the admin and would carry the vendor's name and phone number to the user. Vendors may attach files for the admin's eyes only.

### B9. Deadlines
- **Default:** vendors get 24 hours to send a quotation. The quotation sent to the user is valid for 48 hours. The admin can change both for any request.

### B10. Does the user see one quotation or several?
- **Default:** one at a time. They can **Accept**, **Ask for changes** (with a note to the admin) or **Decline**. The admin can send a revised version; old versions are kept.

### B11. Who counts as a kid?
- **Default:** under 12 is a child (no phone needed, age mandatory). Under 2 is an infant. 12 and above needs a phone number. Only the person signing in gets an OTP.

### B12. Group type
- **Default:** Family, Friends, Couple, Solo. The kids questions are asked for all except Solo.

### B13. Meal plan
- **Default:** three tick boxes (breakfast, lunch, dinner), any combination, so breakfast + dinner is possible.

### B14. Extra details on the request
- **Default:** I added **departure city** and **number of rooms**, because vendors need them to quote. Flights are not included in version 1.

### B15. Keeping contact details out of the chat
- **Default:** the vendor shows as "Trip Partner" and the user as "Traveller". Phone numbers, emails and links typed by a user or vendor are hidden automatically and the admin is alerted. The admin's own messages are never hidden.

### B16. Before payments exist, how does a trip get confirmed?
- **Default:** after the user accepts, the admin marks the booking "payment received" by hand and the chat opens. When online payment is added, that step becomes automatic.

### B17. How do vendors join?
- **Default:** by the admin's invitation to their email. A "Become a partner" form on the landing page creates a pending vendor the admin must approve.

### B18. Language and currency
- **Default:** English only. Prices in INR.

### B19. Decided while building
Each is in force now and cheap to change.

| | Default | Why |
|---|---|---|
| Invited vendors | Active as soon as they accept the invitation. "Waiting for approval" only follows when you put someone there | You already chose them by inviting them |
| New date after a quotation was sent | That quotation no longer counts; you send a new version | Its price was for the old date |
| New date while vendors are working | Vendors who have not answered get the full deadline again | They have to start over |
| No vendor answered | The traveller still reads "We are preparing your quotation" | It is your problem to solve, not theirs |
| Departure city | Masked like the request message before a vendor sees it | It is free text and could hold a phone number |
| Payments by hand | "Everything" must equal the amount still due; part payments can be repeated. A payment cannot be removed | Keeps the record honest |
| Pictures in quotations | Only your logo. It appears in the PDF, not on the screen | No picture from outside can be loaded by the PDF |
| Times on a trip | Shown in the destination's time zone, with its name | The date chosen is the local one |
| Admin session | Ends after 12 hours at most | One account can do everything |
| Unsaved work in the wizard and editors | Kept in memory and sent again when the connection returns; never in browser storage | Nothing personal stays on a shared computer |
| "at" in masked text | "name at gmail.com" is hidden, "sunset at Baga. Day 2" is not | The first version hid ordinary sentences |
| The look | Photographs, a serif for headings, and the teal and orange of your logo (DESIGN.md sections 1 to 4), after you said the first version looked like a toy | You gave the reference; this is a simpler version of it |
| The logo | The bag-and-plane mark is traced from your picture into a sharp drawing and stands beside the name in every header, in the browser tab and on the cover that opens the welcome page. The lettering under it is left out, as you said. The mark keeps its own colours everywhere, on dark backgrounds and photographs too (a white version was tried and you rejected it). The colours moved to the logo's: the brass became its orange and the blue-green its teal; nothing else about the pages changed. **Your picture spells the name "Bag Bharo" and you wrote "Bag baroo"**: the website still says Bag baroo until you say which is right (one line in each `.env` file) | You asked for a small change that suits the logo, not a new design |
| Packages and promotions | Shown after signing in, as you asked. The data itself is not secret, so the backend does not refuse it to visitors; say so if prices must be truly hidden | A page rule, not a privacy rule |
| Admin sign-in | Same page and form as trip partners; the authenticator code is still required | Nothing on the website shows where the admin signs in |
| Photographs | The pictures now in `frontend/public/images` and `backend/sample-photos` come from the folders you added, which were saved from other companies' websites. They are stand-ins: replace them with pictures you own or have licensed before the website goes public. On 2026-12-27 you decided to keep them in the GitHub repository, so that the website hosted on Vercel shows them while it is being tested. The rest of your folders are in `frontend/reference-assets`, which visitors cannot reach | Other people's photographs and logos cannot go on a public website |
| Demo | `/demo` opens the app as a traveller, a trip partner or the admin with one press, and `pnpm demo` fills it with trips at every stage. It works on a developer's computer only; the backend refuses to start with it in production | You asked to see the whole app without signing in three times |
| Motion on the welcome page | It opens on the logo; the opening photograph is in two layers with the logo's plane flying between them; the plane flies along the three steps as the page scrolls; a strip of photographs travels sideways; headings rise line by line; a pointer ring and a travelling destination photograph (DESIGN.md section 4). Built with GSAP, fetched after the page has appeared. Off for fingers and for people who turned motion down | You asked for animation and pointer effects like the reference |
| Where it runs, for now | The frontend on Vercel at `bagbaroo.vercel.app`; the backend, its database and Redis on one AWS server in Mumbai, as you asked. No domain yet, so API calls go through the frontend's address (ARCHITECTURE.md section 15, "The test server"). You will buy a .com later and move the database to a managed one on AWS | You chose AWS and one server to stay inside the free credit |
| Test server | Sign-in with one fixed code, emails saved on the server instead of sent, no bot check, uploaded files on the server's disk (SECURITY.md 3.1). Made-up data only. At your request the three demo buttons (traveller, trip partner, admin) are on the sign-in page of the test version, so anyone with the address can open it as any of the three, the admin included; they go off before real details go in | There is no Twilio, email or storage account yet, and you wanted to test online first |
| Code style | Prettier in both projects, 120 characters a line (`pnpm format`) | One look everywhere, and nobody has to think about it |
| Length of the day-by-day plan | A package has one plan, whatever the nights. For a longer trip free days are added before the last day; for a shorter one the later days are left out. The trip partner and you can edit it before it is sent | A 5-night trip showed 5 days instead of 6 |
| What the trip form accepts | Names and cities: letters of any language, no numbers or symbols. Phones: mobiles only (`+91 1234567890` is a valid landline, but cannot get an SMS). Family and Friends: 2 people or more; Couple: 2 adults or more | Testers could send a trip with "12345" as a name |
| Requests per address | 300 a minute, as in SECURITY.md section 9. Phone networks put many people behind one address, so watch this after launch | Raise it if real visitors are refused |

## C. One thing I still want to confirm

**"Based upon hours."** From your answers I now read it as: the user gives a date *and time*, and availability works like Calendly. If you also meant the user picks from fixed **time slots** on a date (say 6 am, 10 am, 2 pm), tell me and B1 changes to slots.

---

## What I need from you (permissions and accounts)

None of this blocks the build starting.

| Needed | Why | Lead time |
|---|---|---|
| ~~The website's name~~ **Given: Bag baroo** (set as `BUSINESS_NAME` in `backend/.env` and `NEXT_PUBLIC_BUSINESS_NAME` in `frontend/.env.local`). **Logo given** (the bag and plane; see part B, "The logo") | Branding, domain, quotation template, SMS sender name | Whenever |
| **Admin's email address** | To create the single admin account | Whenever |
| **Your current quotation PDF**, if you have one | So the template matches what you already send | Whenever |
| 3 to 5 **real sample packages** with photos, places, rates | So the site is built and tested against real content | Whenever |
| **A Railway or Render account** | Hosts the backend, its database and Redis | 5 minutes |
| **A Vercel account** (free tier is fine to start) | Hosts the frontend | 5 minutes |
| **A Cloudflare account** | R2 storage for photos, PDFs and chat files; Turnstile bot check on the OTP form, so bots cannot run up your SMS bill | 10 minutes |
| **A Resend account** | Sends email to vendors and to you | 10 minutes, plus adding records to your domain |
| **A domain name** | To put the website online | Minutes |
| **A Twilio account** with Verify enabled | Sends the OTP to Indian and international numbers | About a day |
| **DLT registration** (India) | Indian telecom rules require a registered sender ID and message template before a business can SMS Indian numbers. Needs your business PAN/GST | **Several days. Start early** |
| Your **terms and conditions, privacy policy and cancellation policy** | Shown to the user before they accept a quotation | Before launch |

During development the OTP is faked with a fixed code, so the Twilio and DLT wait does not hold up the build.

### About Stripe and INR (for later)
As far as I know, Stripe in India has been invitation-only for new accounts and has extra rules for Indian businesses, and receiving INR needs an India-registered Stripe account. That is probably the problem you are thinking of. I have not checked the current position, so when the payment phase starts the first job is to verify it, with Razorpay or Cashfree as the usual alternatives. The app is being built so that the payment provider can be swapped without touching the rest.
