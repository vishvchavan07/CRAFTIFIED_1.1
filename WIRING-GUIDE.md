# CRAFTIFIED — Complete Unwired Features & Step-by-Step Wiring Guide

**Purpose:** This document lists every part of **CRAFTIFIED** that is currently **unwired** (client-only UI preview, `localStorage`-only, environment-gated, or local-only instead of external cloud services) along with **1-by-1 step-by-step instructions** so you can wire each piece yourself or pass this file directly to an AI coding assistant.

---

## Quick Status Overview

| # | Area / Feature | Current Status | Files Involved |
|---|---|---|---|
| 1 | **Creator Commission Razorpay Checkout** | Interactive UI/UX ready; **payment gateway & escrow unwired** | `assets/ts/creator-payment.ts`, `assets/js/creator-payment.js`, `assets/css/creator-payment.css`, `backend/pages/creator-checkout.html`, `assets/js/makers.js`, `assets/js/requests.js` |
| 2 | **Listing Boost Razorpay Checkout** | Backend routes & frontend UI written; **blocked by empty `.env` keys (`503`)** | `backend/server.js` (`/api/boost/order`, `/api/boost/verify`), `backend/pages/boost.html`, `backend/.env.example` |
| 3 | **Instant Seller Registration & Photo Upload Showcase** | Authenticated browser preview in `localStorage`; **DB persistence & moderation bypassed** | `assets/ts/unwired-seller.ts`, `assets/js/unwired-seller.js`, `assets/js/api.js`, `assets/css/unwired-preview.css`, `my-profile.html`, `create-profile.html`, `sell-item.html` |
| 4 | **Authentication (Firebase Auth)** | Local Express + SQLite `scryptSync` + `kk_session` auth active; **Firebase Auth unwired** | `backend/server.js`, `backend/pages/login.html`, `backend/pages/signup.html`, `assets/js/api.js` |
| 5 | **Database & Media Storage (Cloud Migration)** | Single-node SQLite (`kalaakart.sqlite` + `media` BLOBs); **cloud DB / bucket storage unwired** | `backend/store.js`, `backend/artwork.js`, `backend/data/kalaakart.sqlite` |
| 6 | **Saved Items, Saved Makers & Searches** | Saved per-browser in `localStorage`; **not synced to user account** | `assets/js/main.js`, `assets/js/makers.js` |
| 7 | **Transactional Email & Real-Time Chat** | Uses `mailto:` links and 3s chat polling (`setInterval`); **SMTP / WebSockets unwired** | `assets/js/chat.js`, `backend/pages/admin.html`, `assets/js/makers.js`, `assets/js/main.js` |
| 8 | **Production Hosting & Env Hardening** | Local defaults (`127.0.0.1`, random `ADMIN_PIN`, `COOKIE_SECURE=false`) | `backend/server.js`, `backend/.env.example`, `backend/pages/marketplace.html` |

---

## How to Use This Guide with an AI

Paste this prompt together with any section below:

> *"Read `CRAFTIFIED/minor/WIRING-GUIDE.md` and wire Section **[X]** step by step without breaking existing tests or the Express + SQLite architecture. Rebuild TypeScript via `node scripts/build-ts.cjs`, sync pages if HTML changes, and verify all Playwright and Node tests pass."*

---

## 1. Creator Commission Razorpay Payment UI/UX (Escrow & Orders)

### What Exists Today
- Full interactive UI/UX for **Pay full upfront (100%)** vs **50% Deposit + 50% Milestone**, live `3%` fee + `18%` GST breakdown, **UPI / QR**, **Card** (Luhn/network badge & preview), **Netbanking**, **Wallets**, `processing`/`paid`/`failed` simulations, and JSON receipt download.
- Accessible from:
  - Maker portfolio dialog (`#makerDialog` -> *Preview Razorpay UI* / *Full checkout ↗* in `assets/js/makers.js`)
  - Home maker preview modal (`#creatorPreview` in `assets/js/main.js`)
  - Accepted/pending bookings (`My requests` in `assets/js/requests.js`)
  - Standalone explorer (`backend/pages/creator-checkout.html`)

### What Is Unwired
- `https://checkout.razorpay.com/v1/checkout.js` is not invoked.
- No server order route exists for creator bookings (`orders` collection currently only handles listing boosts).
- Payment status is simulated with a `700ms` `setTimeout` instead of HMAC-verified capture and milestone release.

### Step-by-Step Wiring (`1 → 6`)
1. **Step 1 — Configure Razorpay Keys:** Create `minor/backend/.env` from `minor/backend/.env.example` and set:
   - `RAZORPAY_KEY_ID=rzp_test_...`
   - `RAZORPAY_KEY_SECRET=...`
   (Enable automatic payment capture in your Razorpay Dashboard.)
2. **Step 2 — Add Backend Creator Order Endpoint (`backend/server.js`):**
   - Add `POST /api/creator/order` guarded by `user(req)`.
   - Look up the booking (`get('bookings', bookingId)`) or creator (`bookingTarget('creator', creatorId)`), verify permissions (`booking.requester === u.email`), compute fees server-side (never trust client `payableNow`), call existing `gateway('orders', { amount: paise, currency: 'INR', receipt })`, and save `{ type: 'creator', bookingId, creatorId, plan, owner: u.email, amount }` in `put('orders', order.id, ...)`.
3. **Step 3 — Add Backend Signature Verification Endpoint (`backend/server.js`):**
   - Add `POST /api/creator/verify` modeled directly after `/api/boost/verify` (`backend/server.js:431-443`): verify `HMAC-SHA256(orderId + '|' + paymentId, secret)` with `crypto.timingSafeEqual`, confirm payment capture via `gateway('payments/' + encodeURIComponent(paymentId))`, and record `{ paidAmount, plan, paymentStatus: plan === 'deposit' ? 'deposit_paid' : 'paid', orderId, paymentId }` on the booking in SQLite.
4. **Step 4 — Wire Razorpay SDK in Frontend (`assets/ts/creator-payment.ts`):**
   - Load `https://checkout.razorpay.com/v1/checkout.js` dynamically (same pattern as `backend/pages/boost.html:218-221`).
   - Inside `submitBtn.onclick`, call `KKApi.postResult('creator/order', { creatorId, bookingId, amount, plan })`, launch `new Razorpay({ key, order_id, amount, currency: 'INR', name: 'CRAFTIFIED', handler })`, and inside `handler` call `KKApi.postResult('creator/verify', response)` before switching `outcome = 'paid'`.
   - Rebuild JS with `cd minor && node scripts/build-ts.cjs`.
5. **Step 5 — Add Webhook Reconciliation (`backend/server.js`):**
   - Add `POST /api/webhooks/razorpay` verifying `X-Razorpay-Signature` over the raw JSON body (`express.raw`) so delayed UPI/netbanking captures update booking status even if the browser closes.
6. **Step 6 — Wire Milestone #2 Balance & Receipt View (`assets/js/requests.js`):**
   - Update `My requests` cards to show `"Deposit Paid"` / `"Paid"` badges and a `"Pay remaining 50%"` button when `plan === 'deposit'` and delivery is ready.

---

## 2. Listing Boost Paid Checkout Configuration

### What Exists Today
- Routes `POST /api/boost/order` and `POST /api/boost/verify` already exist in `backend/server.js:424-443`.
- Frontend Checkout integration already exists in `backend/pages/boost.html:217-225`.
- Points boost (`500` points -> 24h via `POST /api/boost/points`) already works without external keys.

### What Is Unwired
- `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are unset by default, so `/api/boost/order` returns HTTP `503: Paid checkout has not been configured` (`paymentsAvailable: false` in `snapshot()`).

### Step-by-Step Wiring (`1 → 3`)
1. **Step 1 — Add `.env` File:** Copy `backend/.env.example` to `backend/.env` and add real `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
2. **Step 2 — Restart Server:** Start `node backend/server.js` (reads `backend/.env` via `dotenv`). Confirm `KKState.paymentsAvailable` becomes `true`.
3. **Step 3 — Test Both Boost Paths:** Sign in as an approved seller with an approved listing, open `/boost.html?id=<listingId>`, verify `Pay with Razorpay` opens Razorpay Checkout in test mode and creates a record in `boosts`.

---

## 3. Instant Seller Registration & Photo Upload Showcase

### What Exists Today
- In `assets/ts/unwired-seller.ts` (loaded on login via `assets/js/api.js:165-167`), authentically logged-in users can register as sellers (`my-profile.html`) and publish profiles (`create-profile.html`) or listings + photos (`sell-item.html`) into `localStorage['kk_unwired_seller_preview_v1']`.
- Those items hydrate into `KKState` on page load and render live across `index.html`, `profiles.html`, `marketplace.html`, and `listing.html` marked `"Instant Preview · Unwired DB"`.

### What Is Unwired
- Data is stored only in the logged-in browser's `localStorage` and never written to SQLite (`records` / `media`) or `POST /api/admin/review`.

### Step-by-Step Wiring (`1 → 4`)
1. **Step 1 — Choose Approval Policy:** Decide whether seller onboarding requires admin review (recommended, already built in `server.js`) or auto-approves trusted college emails.
2. **Step 2 — Persist Instant Upgrade (`assets/ts/unwired-seller.ts`):**
   - Replace `registerUnwiredSeller`'s `localStorage` save with a call to `KKApi.postResult('account/upgrade-seller', payload)` (or relax `review(u)` in `backend/server.js:181-196` if instant publication is wanted).
3. **Step 3 — Route Profile & Listing Submissions to API (`mountCreateProfileUnwired` / `mountSellItemUnwired`):**
   - Remove the `e.stopImmediatePropagation()` local interceptors in `assets/ts/unwired-seller.ts` once accounts are DB-approved sellers so native `POST /api/profiles` and `POST /api/listings` handlers execute directly and store images in SQLite `/media/:id`.
   - Rebuild JS with `node scripts/build-ts.cjs`.
4. **Step 4 — Keep or Remove `localStorage` Fallback:** Clear `localStorage['kk_unwired_seller_preview_v1']` after successful API persistence and remove preview badges where no longer needed.

---

## 4. Authentication — Firebase Auth Migration (Currently Local SQLite)

### What Exists Today
- Authentication is **running locally** in `backend/server.js` (`POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`):
  - Passwords hashed with `crypto.scryptSync` + 16-byte random salt.
  - Sessions stored in SQLite `sessions` table keyed by `SHA-256` token digest, issued via `kk_session` (`httpOnly`, `sameSite: 'strict'`).
- **Zero Firebase code or packages** exist in the project today (`unwired`).

### Step-by-Step Wiring (`1 → 6`)
> **Recommended Architecture:** Keep Express `kk_session` HTTP-only cookies as the backend authorization layer (so all existing SSR page hydration `<script id="kk-state">`, `/media/:id` ACLs, bookings, and moderation keep working cleanly) and plug Firebase Auth in at the identity step.

1. **Step 1 — Create Firebase Project:** In Firebase Console, enable **Authentication** providers (Email/Password, Google Sign-In, etc.) and generate:
   - Web App config (`apiKey`, `authDomain`, `projectId`, etc.)
   - Service Account JSON key (or `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` in `backend/.env`).
2. **Step 2 — Install Backend SDK (`minor/`):**
   - Run `npm install firebase-admin` inside `minor/`.
3. **Step 3 — Add Token Exchange Endpoint (`backend/server.js`):**
   - Initialize `firebase-admin` in `backend/`.
   - Add `POST /api/auth/firebase` accepting `{ idToken, name, college, year, roles, ... }`.
   - Verify `const decoded = await admin.auth().verifyIdToken(idToken);`.
   - Find existing user by verified `decoded.email.toLowerCase()` (`get('users', email)`) or create the user record in SQLite (`records` `kind='users'`) with `firebaseUid: decoded.uid`, then call existing `issue(res, 'kk_session', email, remember)`.
4. **Step 4 — Wire Login & Signup Pages (`backend/pages/login.html`, `backend/pages/signup.html`):**
   - Load Firebase Auth JS SDK (`firebase/app` + `firebase/auth` via bundled module or CDN).
   - On Login (`login.html`): sign in with `signInWithEmailAndPassword` / `signInWithPopup(auth, googleProvider)`, get `const idToken = await cred.user.getIdToken()`, and `POST` to `/api/auth/firebase`.
   - On Signup (`signup.html`): create user with `createUserWithEmailAndPassword`, get `idToken`, and `POST` to `/api/auth/firebase` with seller portfolio fields (`roles`, `bio`, `portfolioImages`, `idVerification`) if seller selected.
5. **Step 5 — Update Logout & Sync HTML (`assets/js/shell.js`, `assets/js/api.js`):**
   - Call Firebase `signOut(auth)` alongside `KKApi.post('auth/logout')`.
   - If editing root or `backend/pages/*.html`, run `node scripts/sync-pages.cjs` to keep both copies in sync.
6. **Step 6 — Password Reset & Email Verification:**
   - Replace/add "Forgot password" link on `login.html` using `sendPasswordResetEmail(auth, email)` and enforce `decoded.email_verified` if desired.

---

## 5. Database & Media Storage (Cloud Migration)

### What Exists Today
- `backend/store.js` stores all JSON records (`users`, `profiles`, `listings`, `bookings`, `threads`, `queue`, `reports`, `feedback`, `boosts`, `orders`, `settings`, `log`) in `backend/data/kalaakart.sqlite`.
- Binary uploads (`media` table) are stored as SQLite BLOBs (up to 5 MB private IDs / 10 MB public artwork).

### What Is Unwired
- Managed multi-region cloud database (Firestore / PostgreSQL / Supabase) and external CDN object storage (Firebase Storage / AWS S3 / Cloudflare R2).

### Step-by-Step Wiring (`1 → 4`)
1. **Step 1 — Decide Hosting Tier:** For a single VPS (Railway/Render/Fly/EC2 with persistent disk), SQLite works cleanly by setting `KALAA_DATA_DIR` to the mounted disk path and scheduling `scripts/backup-db.cjs`.
2. **Step 2 — Abstract `backend/store.js` (Only if Scaling Multi-Instance):** Preserve the exported interface (`get`, `all`, `put`, `del`, `atomic`, `fail`, `media`) and replace SQLite queries with PostgreSQL (`pg`) or Firestore calls.
3. **Step 3 — Move `media()` to Cloud Storage:** In `backend/store.js:27-36`, upload validated image/PDF buffers (`artwork.js` still runs Sharp re-encoding + pHash + C2PA checks first!) to a cloud bucket, returning either a signed proxy `/media/:id` or CDN URL while keeping private `private >= 1` docs non-public.
4. **Step 4 — Migrate Session Store:** Move `sessions` lookup from SQLite to Redis / Postgres / Firebase session cookies.

---

## 6. Device-Local Saved Items, Saved Makers & Saved Searches

### What Exists Today
- Saved makers (`cf-saved-makers:<userId>` in `assets/js/makers.js:12`) and marketplace wishlists/saved searches (`:saved`, `:searches` in `assets/js/main.js:319-321`) persist only in `localStorage`.

### Step-by-Step Wiring (`1 → 3`)
1. **Step 1 — Add Saved Fields to User Records (`backend/server.js`):** Store `savedMakers: []`, `savedListings: []`, `savedSearches: []` on `users` records and expose `POST /api/account/saved`.
2. **Step 2 — Hydrate in SSR Snapshot (`backend/server.js:snapshot()`):** Include saved arrays on `kk_current_user`.
3. **Step 3 — Merge on Login (`assets/js/makers.js`, `assets/js/main.js`):** Sync `localStorage` guest saves into `/api/account/saved` upon login and fall back to `localStorage` only for logged-out visitors.

---

## 7. Transactional Email Notifications & Real-Time Chat

### What Exists Today
- Contacting sellers (`assets/js/main.js:917`), contacting makers (`assets/js/makers.js:543`), and admin safety follow-ups (`backend/pages/admin.html:781`) trigger `mailto:` links.
- Chat (`assets/js/chat.js:5`) polls `GET /api/chat/threads` every `3000ms`.

### Step-by-Step Wiring (`1 → 4`)
1. **Step 1 — Add Email Provider Env Vars (`backend/.env`):** Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` (or `RESEND_API_KEY`).
2. **Step 2 — Create `backend/mailer.js`:** Wrap `nodemailer` or Resend fetch calls with non-blocking error logging so failed emails never block API responses.
3. **Step 3 — Hook Lifecycle Events (`backend/server.js`):** Send alerts on:
   - New booking request (`POST /api/bookings`) -> notify creator/mentor
   - Booking status change (`POST /api/bookings/status`) -> notify requester
   - Portfolio/listing approval or hold (`POST /api/admin/review`) -> notify seller
   - Safety report follow-up -> send from admin panel instead of opening user's local mail app
4. **Step 4 — Upgrade Chat Transport (Optional):** Replace 3-second polling in `assets/js/chat.js` with Server-Sent Events (`/api/chat/stream`) or WebSockets (`ws`) authenticated via `session(req, 'kk_session')`.

---

## 8. Production Hosting & Environment Checklist

### Step-by-Step Wiring (`1 → 4`)
1. **Step 1 — Create Persistent `backend/.env`:** Set fixed `ADMIN_PIN=<strong-secret>` (otherwise `backend/server.js:17` generates a random PIN every restart), `HOST=0.0.0.0`, `PORT=5000`, and `KALAA_DATA_DIR`.
2. **Step 2 — Enable HTTPS Cookies:** Set `COOKIE_SECURE=true` once served behind an HTTPS reverse proxy (Nginx, Caddy, Cloudflare, or Render/Railway TLS).
3. **Step 3 — Update Canonical URLs:** Replace old `https://vishvchavan07.github.io/CRAFTIFIED` `<meta property="og:url">` tags (e.g., `backend/pages/marketplace.html:24`) with your production domain and run `node scripts/sync-pages.cjs`.
4. **Step 4 — Verify After Wiring:** Run:
   - `node scripts/build-ts.cjs`
   - `node scripts/sync-pages.cjs`
   - `npm test` and Playwright E2E checks against the running server.
