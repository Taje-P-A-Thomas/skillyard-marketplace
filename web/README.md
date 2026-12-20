# Skillyard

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

| Folder | What it is |
|---|---|
| `web/` | Next.js 16 web app and the API that the phone app also uses |
| `mobile/` | Expo (React Native) app for Android and iOS |

## Features

- **Buyers:** search and browse by category, gig pages with three packages, checkout with a demo card, order tracking, chat with the seller, approve / ask for a revision / open a dispute, reviews.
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

For a real database, set `DATABASE_URL` (Neon connection string) and `SESSION_SECRET` (any long random string).

```bash
cd mobile
npm ci
npx expo start       # set extra.apiUrl in app.json to your web URL
```

Android APKs are built by GitHub Actions on every push to `main` and attached to the `latest-apk` release.
