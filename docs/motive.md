# Motive

> Read this first. It is the single source of truth for **what** we are building and **why**.
> How it is built: [ARCHITECTURE.md](ARCHITECTURE.md), [API.md](API.md), [SECURITY.md](SECURITY.md), [DESIGN.md](DESIGN.md), in the order set by [PLAN.md](PLAN.md). Decisions made and still open are in [QUESTIONS.md](QUESTIONS.md).
> Last updated: 2026-12-19 (after the owner's first round of answers)

## One line

A trip-planning website where **the admin is the middleman for everything**: users ask for trips, vendors write quotations, and the admin controls every package, every quotation, every payment and every contact between the two sides.

## The three roles

| Role | Who | How they sign in | What they do |
|---|---|---|---|
| **Admin** | One single person (the business owner) | One fixed account, no public sign-up | Creates packages and promotions, sets which dates are available, manages users and vendors, edits and finalises quotations, collects payment, is the only point of contact |
| **User** | The traveller | Mobile number + OTP. Must work for Indian **and** international numbers | Browses packages, sends a trip request, receives a quotation, accepts it, chats |
| **Vendor** | Partner on the ground at the destination who actually runs the trip | Email | Receives trip requests (without user details), writes a quotation and sends it to the admin, runs the trip after confirmation |

## Rules that must never be broken

1. **Admin is the only point of contact.** A vendor never sees a user's name, phone number or email. A user never sees a vendor's name, company, phone or email. This is enforced in the backend, not just hidden on screen.
2. **Vendor quotations go to the admin, never straight to the user.** The user only ever sees the quotation the admin has edited and finalised.
3. **Only the admin creates packages and promotions.** Users and vendors both see them on the landing page.
4. **Money only flows user → admin.** The user pays the admin through the website. The admin pays vendors himself, outside the website. A vendor is never paid by a user.
5. **A user can only pick a date the admin has left open.** Like Calendly: unavailable dates cannot be selected.
6. **There is exactly one admin.**

## How it must be built

- **It is a website for now.** No native mobile app.
- **Frontend and backend are separate projects**, never mixed, so each can be run and debugged on its own. The frontend is only screens; every rule and all data live in the backend.
- **Build the app first, payments later.** Payment is its own later phase.
- **Security is not optional.** Nobody may ever see or change another account's data, for example by changing an ID in the address bar. The full rules are in [SECURITY.md](SECURITY.md), and an independent security audit happens before launch.
- **The design work is done up front; the coding agent only writes the code.** It follows the documents and does not redesign.

## The landing page

A visitor first sees a welcome page: what the business does and where it goes, with no offers on it. **The page with every package and promotion the admin has published comes after signing in.** Users see it as their home page, vendors as "Packages and offers".

Signing in is one page with two choices, traveller or trip partner. The admin has no choice of their own: they sign in by email like a partner, and the website recognises the account and opens the admin area, which nobody else can open.

---

## The flow, step by step

The flow is **the same for the basic plan and the specification plan**. The only differences are the places and the cost (see Stage 3).

### Stage 1 — Arrive
1. User opens the website and sees the welcome page.
2. User signs in with their mobile number and an OTP, and sees all the packages and promotions.

### Stage 2 — Trip details (identical for both plans)
3. Chooses **Domestic** or **International**.
4. Chooses the specific place (for example Bali, if International).
5. Chooses the **date and time** of travel. The calendar only lets them pick dates the admin has left available.
6. Enters how many **nights** they are staying.
7. Chooses the hotel category: **3-star, 4-star or 5-star**.
8. Chooses the **meal plan**: breakfast only, lunch only, dinner only, or all three.
9. Says whether they are going with **family** or **friends**.
10. Enters how many members are going, how many are kids, and the kids' ages.
11. Enters each traveller's **name, phone number, age and gender**.
    - A kid does **not** need a phone number.
    - A kid's **age is mandatory**.

### Stage 3 — Choose the plan (the only place the two plans differ)
12. **Basic plan:** the places to be visited and the cost are already shown. If the user is happy with them, they send the request as it is.
13. **Specification plan:** the user writes, in a message box, what they want changed: places they want to visit, anything they want added or removed. No cost is shown yet; it comes with the quotation.

### Stage 4 — The request goes out
14. The user sends the request.
15. It goes to the **admin and the vendors**. Vendors see the trip details only, never who the user is.
16. The date the user chose is a *request*. If it turns out not to be workable, the admin asks the user to pick another date.

### Stage 5 — The quotation
A quotation is **a PDF made from a template**. Nothing more complicated than that.

17. The vendor fills in the quotation template and sends it to the **admin**. For a basic plan the template arrives already filled in from the package, with the listed cost. For a specification plan the vendor writes it around what the user asked for.
18. The admin edits the quotation however he likes: wording, places, price, anything.
19. The admin finalises it and sends it to the user as a PDF. This is the only quotation the user ever sees.

### Stage 6 — The user decides
20. The user reads the quotation and the **terms and conditions**.
21. The user accepts, asks for changes, or declines.

### Stage 7 — Payment *(built later)*
22. The user pays the **admin** through the website.
23. The admin pays the vendor and any other costs himself.

### Stage 8 — The trip chat
24. A chat is created with **admin, user and vendor** in it.
25. Everything about the trip lives in that chat: the dates, the pickup, which bus is coming, and so on. Rule 1 still holds here: user and vendor talk without learning each other's contact details.

---

## Later, not now

Online payment (the owner wants Stripe, with the admin receiving INR; whether that works is to be checked when the payment phase starts), refunds, reviews, passport and visa documents, a native mobile app.
