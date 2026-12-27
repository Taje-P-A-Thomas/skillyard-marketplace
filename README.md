# Skillyard

![CI](https://github.com/Taje-P-A-Thomas/skillyard-marketplace/actions/workflows/ci.yml/badge.svg)

A local services marketplace for Jamaica, in the spirit of Fiverr. Designers, photographers, tutors, plumbers, braiders and caterers list their services; buyers book them, chat, pay into escrow and release the money when they're happy with the work.

This is a portfolio concept. The brand, people and listings are made up, and no real money moves: payments are a mock escrow ledger.

**Live web app:** https://skillyard-marketplace.vercel.app

## Screenshots

### Web

![web-home](docs/screenshots/web-home.png)
![web-order-escrow](docs/screenshots/web-order-escrow.png)
![web-admin](docs/screenshots/web-admin.png)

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
- **Admin panel:** marketplace totals, sales charts, dispute resolution (refund or release), suspend users, pause listings, all orders and the full ledger.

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
| Admin | admin@skillyard.demo |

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

All money rules live in `web/src/lib/market.ts` (`orderAction`), so the web and phone apps can't disagree about escrow.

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
