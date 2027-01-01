# Skillyard

A local services marketplace for Jamaica, in the spirit of Fiverr. Designers, photographers, tutors, plumbers, braiders and caterers list their services; buyers book them, chat, pay into escrow and release the money when they're happy with the work.

This is a portfolio concept. Designed and Developed by Tajé Pierre André Thomas. The brand, people and listings are made up, and no real money moves: payments are a mock escrow ledger.

**Live web app:** https://skillyard-marketplace.vercel.app

## Screenshots

### Web

![The home page, signed in as the demo buyer](../docs/screenshots/web-home.jpg)
_The home page, signed in as the demo buyer._

![Search with the new budget, rating and delivery-time filters](../docs/screenshots/web-search-filters.jpg)
_Search with the new budget, rating and delivery-time filters._

![An order held in escrow, with the money breakdown and the chat with the seller](../docs/screenshots/web-order-escrow.jpg)
_An order held in escrow, with the money breakdown and the chat with the seller._

![The sandboxed demo admin: marketplace health, sales by month and by category](../docs/screenshots/web-admin.jpg)
_The sandboxed demo admin: marketplace health, sales by month and by category._

![Payouts (sandbox): money waiting in sellers' wallets and the latest payouts](../docs/screenshots/web-admin-payouts.jpg)
_Payouts (sandbox): money waiting in sellers' wallets and the latest payouts._

### Phone

| ![phone-explore](../docs/screenshots/phone-explore.png) | ![phone-service](../docs/screenshots/phone-service.png) | ![phone-checkout](../docs/screenshots/phone-checkout.png) | ![phone-order](../docs/screenshots/phone-order.png) | ![phone-chat](../docs/screenshots/phone-chat.png) | ![phone-seller](../docs/screenshots/phone-seller.png) | ![phone-admin](../docs/screenshots/phone-admin.png) |
|---|---|---|---|---|---|---|

## What's in it

| Folder | What it is |
|---|---|
| `web/` | Next.js 16 web app and the API that the phone app also uses |
| `mobile/` | Expo (React Native) app for Android and iOS |

## Features

- **Buyers:** search and browse by category, gig pages with three packages, checkout with a demo card or PayPal (test sandbox, see "Pay with PayPal" in the main README), order tracking, chat with the seller, approve / ask for a revision / open a dispute, reviews.
- **Sellers:** dashboard with earnings, wallet and payout, active orders, deliver work, create and pause listings.
- **Escrow:** the buyer pays the price plus a 5% service fee into escrow. On approval the seller gets the price minus a 10% commission. Cancelling before delivery refunds the buyer. Every movement is written to a ledger.
- **Admin panel:** marketplace totals, sales charts, dispute resolution (refund or release), suspend users, pause listings, all orders and the full ledger.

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

## Licence

All rights reserved. Copyright (c) 2026 Tajé Pierre André Thomas. The code is published so people can read it; copying, modifying, distributing or using it needs his written permission. See [LICENSE](../LICENSE).
