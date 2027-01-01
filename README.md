# Skillyard

![CI](https://github.com/Taje-P-A-Thomas/skillyard-marketplace/actions/workflows/ci.yml/badge.svg)

A local services marketplace for Jamaica, in the spirit of Fiverr. Designers, photographers, tutors, plumbers, braiders and caterers list their services; buyers book them, chat, pay into escrow and release the money when they're happy with the work.

This is a portfolio concept. Designed and Developed by Tajé Pierre André Thomas. The brand, people and listings are made up, and no real money moves: payments are a mock escrow ledger.

**Live web app:** https://skillyard-marketplace.vercel.app

## Screenshots

### Web

![The home page, signed in as the demo buyer](docs/screenshots/web-home.jpg)
_The home page, signed in as the demo buyer._

![Search with the new budget, rating and delivery-time filters](docs/screenshots/web-search-filters.jpg)
_Search with the new budget, rating and delivery-time filters._

![An order held in escrow, with the money breakdown and the chat with the seller](docs/screenshots/web-order-escrow.jpg)
_An order held in escrow, with the money breakdown and the chat with the seller._

![The sandboxed demo admin: marketplace health, sales by month and by category](docs/screenshots/web-admin.jpg)
_The sandboxed demo admin: marketplace health, sales by month and by category._

![Payouts (sandbox): money waiting in sellers' wallets and the latest payouts](docs/screenshots/web-admin-payouts.jpg)
_Payouts (sandbox): money waiting in sellers' wallets and the latest payouts._

### Phone

| ![phone-explore](docs/screenshots/phone-explore.png) | ![phone-service](docs/screenshots/phone-service.png) | ![phone-checkout](docs/screenshots/phone-checkout.png) | ![phone-order](docs/screenshots/phone-order.png) | ![phone-chat](docs/screenshots/phone-chat.png) | ![phone-seller](docs/screenshots/phone-seller.png) | ![phone-admin](docs/screenshots/phone-admin.png) |
|---|---|---|---|---|---|---|

## What's in it

- **Design:** Rounded marketplace style with a new rising-posts logo. New app icon, splash screen and web icon to match (Dec 2026).
- **Motion:** screens slide in, lists and cards ease in one after another, and buttons spring under your finger. Screens show skeleton cards while data loads.
- **Accessibility:** every text colour meets WCAG AA contrast, every input, switch and photo has a label a screen reader can read, tap targets are at least 32 points, and no text is smaller than 11 points. Checked with axe-core during development.
| Folder | What it is |
|---|---|
| `web/` | Next.js 16 web app and the API that the phone app also uses |
| `mobile/` | Expo (React Native) app for Android and iOS |

## Features

- **Buyers:** search and browse by category, gig pages with three packages, checkout with a demo card or PayPal (test sandbox), order tracking, chat with the seller, approve / ask for a revision / open a dispute, reviews.
- **Sellers:** dashboard with earnings, wallet and payout, active orders, deliver work, create and pause listings.
- **Escrow:** the buyer pays the price plus a 5% service fee into escrow. On approval the seller gets the price minus a 10% commission. Cancelling before delivery refunds the buyer. Every movement is written to a ledger.
- **Admin panel:** marketplace totals, sales charts, dispute resolution (refund or release), suspend users, pause or remove listings, all orders, payouts (sandbox), the full ledger and an audit log of every admin action.
- **Search filters:** budget (basic package price), minimum rating and delivery time, on top of words, category and sort (web and phone).
- **Download my data:** everything Skillyard keeps about you (profile, listings, orders on both sides with their ledger lines, chats, reviews written and received, wallet movements) as one JSON file (web: account menu; phone: Profile > Share my data).
- **Sign-in protection:** 10 failed sign-ins per network address in 10 minutes, and 5 sign-ups per hour, then a pause. Counted in Postgres (only a hash of the address is kept).

## Money moves once

Every escrow step (pay, deliver, ask for changes, approve, cancel, dispute, settle) changes the order only from the status it expects, and the money parts (the hold, the release to the seller's wallet with Skillyard's fee, a refund) are written in the same single statement as the status change (`web/src/lib/escrow.ts`). So a double tap, two tabs or the phone and web at once can't release or refund twice: the second request gets "This order has already moved on". A seller's payout reads and empties the wallet in one locked statement, so two taps pay out once. The same PayPal payment sent twice for the same order (approval plus a reload) is answered as done without a second hold; a PayPal payment used for another order is refused.

## The demo admin is sandboxed

Anyone can tap into the demo admin, so it gets a sandbox: it sees the marketplace totals, but members who signed up themselves show as "Member #N" with no email, their dispute text is hidden, and it can only suspend, moderate, settle or open chats for the sample accounts. A real admin is an account whose email is in `ADMIN_EMAILS` on the server (comma-separated); it gets the full panel. Every admin action goes in the audit log.

**Keeping the demo tidy:** unpaid orders expire after a day (for everyone), a sample member suspended or a sample listing paused or removed during a visit is put back an hour later, listings visitors add as the demo seller come down after a day, and each demo account can place 30 orders, add 10 listings and send 200 messages a day ("Sign up free to keep going"). Sign-up refuses the made-up `@skillyard.demo` and `@buyers.demo` addresses.

## Colour roles

Green is the brand and the one colour for main buttons. It was deepened so white button text and green links pass WCAG AA: `brand-600` #059669 -> #047857 (white text 3.8:1 -> 5.5:1) and `brand-700` #047857 -> #065F46. Statuses: green = done (completed, active, payouts), amber = waiting on someone (delivered and ready to review, paused), orange = needs a decision (disputes, #C2410C on #FFEDD5), blue = in progress, slate = neutral or closed (cancelled, refunded, removed). Red is kept for errors and destructive buttons (Suspend, Remove) only. Grey helper text was raised from slate-400 to slate-500 for AA.

## Pay with PayPal (test sandbox)

Next to the demo cards, the buyer can pay an order into escrow with **PayPal's sandbox**. It is a test: no real money moves, and every PayPal screen in the app says so.

- **Web:** at checkout pick **Pay with PayPal (test sandbox)**, then use PayPal's button. An unpaid order's page also has a **Pay with PayPal (test sandbox)** link.
- **Phone app:** pick **Pay with PayPal (test)** at checkout, or tap it on an unpaid order. The app opens the web app's PayPal page for that order in the browser (with a 30-minute link that can only pay that one order and can't be used to sign in). Come back to the app and the order updates by itself.
- **Prices:** Skillyard prices are in Jamaican dollars, but PayPal charges US dollars, so PayPal is charged at a fixed demo rate of **US$1 = J$155** (shown at checkout). The escrow ledger still holds the J$ amount.
- **Checked on the server:** before an order is funded into escrow, the server asks PayPal itself whether the PayPal order is `COMPLETED`, in USD, for exactly the order's total. Each PayPal order id can fund one order only (stored on the order, unique). The check lives in `orderAction` in `web/src/lib/market.ts`, with the other money rules; the PayPal pieces are in `web/src/lib/paypal.ts` and `web/src/lib/paypalVerify.ts`. If PayPal can't be reached, nothing is funded and the buyer can tap **Check the PayPal payment again**.
- **Off by default:** without both settings below, no PayPal option shows anywhere and checkout works exactly as before with the demo cards.

| Setting | Where | What it is |
|---|---|---|
| `NEXT_PUBLIC_PAYPAL_CLIENT_ID` | web (Vercel) | Client ID of a PayPal **sandbox** app (public; it goes to the browser) |
| `PAYPAL_CLIENT_SECRET` | web (Vercel), server only | Secret of the same sandbox app, used only to check payments with PayPal |
| `PAYPAL_ENV` | web (Vercel) | Leave unset for the sandbox |

The phone app needs no setting: it asks the web app (`GET /api/paypal`) whether PayPal is switched on.

**To test it:** in the PayPal developer dashboard (developer.paypal.com), open **Testing tools > Sandbox accounts** and use the **Personal** (buyer) sandbox account's email and password in PayPal's window. Then open the order: it shows as paid into escrow, and its ledger line names the PayPal sandbox order id.

**Database:** this adds one column, `orders.paypal_order_id` (with a unique index). Like the rest of the schema, it is added automatically when the server starts (`ALTER TABLE ... ADD COLUMN IF NOT EXISTS` in `web/src/lib/schema.ts`), so nothing has to be run by hand on Neon. Existing orders and the demo logins are unchanged.

## Demo accounts

One tap on the home page or the sign-in page signs you in. The password for each is `demo1234`.

| Role | Email |
|---|---|
| Buyer | maya@skillyard.demo |
| Seller | dwayne@skillyard.demo |
| Admin (sandboxed, see above) | admin@skillyard.demo |

## Stack

- **Web:** Next.js 16 (App Router, route handlers), React 19, TypeScript, Tailwind CSS 4, lucide icons
- **Database:** Postgres on Neon (`@neondatabase/serverless`). With no `DATABASE_URL` set, an in-memory PGlite database is used so it runs with zero setup. The schema and sample data are created on first request.
- **Auth:** HMAC-signed session tokens (cookie on the web, Bearer token on the phone), scrypt password hashes
- **Mobile:** Expo SDK 58, Expo Router, React Native, SecureStore for the token

## Architecture

```
Phone app (Expo) ──Bearer token──┐
                                 ├──> Next.js route handlers (/api/*) ──> market.ts ──> Postgres (Neon)
Web pages (React) ──cookie───────┘                                                    or PGlite locally
```

All money rules live on the server (`orderAction` in `web/src/lib/orders.ts`, money moves in `escrow.ts`), so the web and phone apps can't disagree about escrow.

### Data model

| Table | What it holds |
|---|---|
| `users` | Members: scrypt password hash, role (buyer, seller, admin), wallet, suspended |
| `listings` | Services with three packages (JSON), status (active, paused, removed) |
| `orders` | Package, price, fees, status, brief, delivery, dispute; `paypal_order_id` is unique |
| `conversations`, `messages` | One chat per buyer and listing, with order events in it |
| `reviews` | One per completed order |
| `ledger` | Every money movement: hold, release, fee, refund, payout |
| `admin_log` | Audit log of admin actions |
| `sign_in_attempts` | Failed sign-ins and sign-ups per hashed network address |
| `meta`, `app_setup`, `app_schema`, `app_jobs` | First-run claim, schema version, demo upkeep timestamps |

The schema is created and upgraded on first use (`web/src/lib/schema.ts`, `setup.ts`): safe when two server instances start together, and skipped entirely once the database records the current version.

### API

| Route | What it does |
|---|---|
| `POST /api/auth/signup`, `/login`, `/demo`, `/logout`, `GET /api/me` | Accounts and sessions |
| `GET /api/listings?q=&category=&sort=&min=&max=&rating=&days=`, `POST /api/listings` | Search and create services |
| `GET/PATCH /api/listings/[id]` | A service; pause, restore, remove |
| `GET/POST /api/orders`, `GET/POST /api/orders/[id]` | Orders and every escrow step |
| `/api/orders/[id]/paypal`, `/api/orders/[id]/pay-link`, `GET /api/paypal` | PayPal sandbox checkout |
| `GET/POST /api/conversations`, `/api/conversations/[id]` | Chats |
| `GET /api/seller`, `POST /api/seller/withdraw` | Seller dashboard and demo payout |
| `GET /api/admin`, `POST /api/admin/users/[id]` | Admin panel (sandboxed for the demo admin) |
| `GET /api/export` | Download my data (JSON) |

### Settings

| Setting | What it is |
|---|---|
| `DATABASE_URL` | Neon Postgres (without it, an in-memory PGlite database is used) |
| `SESSION_SECRET` | Long random string that signs sessions (required on a deployed server) |
| `ADMIN_EMAILS` | Optional: comma-separated emails that get the full admin panel |
| `NEXT_PUBLIC_PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV` | Optional PayPal sandbox |

## Run it

```bash
cd web
npm ci
npm run dev          # http://localhost:3000, uses PGlite in memory
```

For a real database, set `DATABASE_URL` (Neon connection string) and `SESSION_SECRET` (any long random string). A deployed server turns sign-in off until `SESSION_SECRET` is set, rather than signing sessions with a known key.

```bash
cd mobile
npm ci
npx expo start       # set extra.apiUrl in app.json to your web URL
```

Android APKs are built by GitHub Actions on every push to `main` and attached to the `latest-apk` release.

## Try it on any phone

Anyone can use the web version on an iPhone or Android phone, with nothing to install: open https://skillyard-marketplace.vercel.app in Safari or Chrome, then tap **Share > Add to Home Screen** (iPhone) or **Install app** (Android). It then opens full screen from its own icon, like an installed app.

On Android you can also install the real app: download it from https://taje-app-downloads.vercel.app, open the file and tap **Install**.

## Expo Go on your own phones, with no computer running

`.github/workflows/expo-go.yml` publishes the app to your Expo account on every push to `main`, for Android and iPhone. It needs one repository secret, `EXPO_TOKEN`, an access token made at expo.dev under **Account settings > Access tokens**. Until that secret exists, the workflow does nothing.

After a run, open its summary on the **Actions** tab and scan the code for your phone with Expo Go (Android) or the Camera app (iPhone). Expo Go has to be signed in to the same Expo account, because since May 2026 it only opens your own projects.

## On an iPhone

The app is built for iOS as well as Android (bundle id in `mobile/app.json`). There is no Mac needed for either route.

**1. Free, for trying it out: Expo Go**

1. Install **Expo Go** from the App Store on the iPhone.
2. On a computer with Node.js, on the same Wi-Fi as the phone:
   ```bash
   cd mobile
   npm ci
   npx expo start
   ```
3. On a physical iPhone, Expo Go only opens projects from the Expo account it is signed in to. So sign in to Expo Go with your Expo account, and run `npx expo login` with the same account on the computer before `npx expo start`.
4. Scan the QR code with the iPhone camera. The app opens in Expo Go and runs while the computer is on.

Expo Go is for the developer's own testing: it can't share the app with other people.

It talks to the live web app, so sign in with the same demo accounts.

**2. A real installable iPhone app: EAS Build**

This needs a free Expo account and an Apple Developer Program membership (US$99 a year). Expo's free plan includes 15 iOS builds a month, built in Expo's cloud.

```bash
cd mobile
npm install -g eas-cli
eas login
eas init
eas device:create        # register the iPhone for test installs
eas build -p ios --profile preview
```

`eas build` asks you to sign in to your Apple developer account and creates the certificates. When the build finishes, open its link on the iPhone to install. For TestFlight or the App Store, use `--profile production` and then `eas submit -p ios`.

## Checks
`npm test` runs the unit tests, `npm run lint` and `npm run format:check` run ESLint and Prettier, and `npm run typecheck` runs TypeScript.
In this repo each of `mobile/` and `web/` has its own copy of these scripts; run them inside that folder.
GitHub Actions runs all four on every push to main (the CI badge above).

## Licence

All rights reserved. Copyright (c) 2026 Tajé Pierre André Thomas. The code is published so people can read it; copying, modifying, distributing or using it needs his written permission. See [LICENSE](LICENSE).
