# Unwired Features & Client-Only UI Previews

This document tracks features in **CRAFTIFIED** whose interactive UI/UX and client-side state are built and testable in the browser, while backend database persistence or external payment gateway integration remains intentionally **unwired**.

---

## 1. Creator Razorpay Payment UI/UX (Unwired Payment Gateway)
- **Status**: Interactive UI/UX implemented (TypeScript + HTML5 + CSS3); payment gateway capture & server order signing unwired.
- **Trigger & Authentication**: Available across maker portfolio modals (`#makerDialog`), accepted booking requests (`My requests`), and the standalone checkout explorer (`/creator-checkout.html`).
- **Entry Points & Files**:
  - Standalone checkout page: `backend/pages/creator-checkout.html` & `creator-checkout.html`
  - TypeScript UI/UX controller: `assets/ts/creator-payment.ts` → compiled to `assets/js/creator-payment.js`
  - Stylesheet: `assets/css/creator-payment.css`
  - Triggers wired in UI: `assets/js/makers.js` (`Preview Razorpay UI` / `Full checkout ↗`) and `assets/js/requests.js` (`Pay creator` on accepted bookings)
- **Implemented Client-Side Behaviour**:
  - Switch between `Pay full upfront (100%)` and `50% Deposit + 50% Milestone` schedules with live fee breakdown (2% platform fee + 18% GST on fee).
  - Switch between payment methods: `UPI / QR` (QR preview + GPay/PhonePe/Paytm/BHIM + VPA validation), `Card`, `Netbanking`, and `Wallets`.
  - Simulate checkout states (`idle`, `processing`, `paid`, `failed`) with receipt preview.
- **Unwired Integration Gaps (To Wire Later)**:
  - Real Razorpay Checkout SDK (`https://checkout.razorpay.com/v1/checkout.js`) script loading and live key configuration.
  - Server-side order creation (`POST /api/boost/order` / creator escrow order route) and HMAC signature verification (`POST /api/boost/verify`) persisted in SQLite `records`.
  - Webhook reconciliation and milestone escrow payout release to creators.

---

## 2. Instant Seller Registration, Profile & Photo Upload Display (Unwired DB Preview)
- **Status**: Interactive client-only showcase implemented (TypeScript + HTML5 + CSS3); database persistence & admin review queue bypassed/unwired for instant preview.
- **Trigger & Authentication**: **Authentic user login required** (`KKState.kk_user_logged_in === 'true'` and valid `KKState.kk_current_user` session). Logged-out visitors cannot activate seller mode or upload previews.
- **Entry Points & Files**:
  - TypeScript controller & preview store: `assets/ts/unwired-seller.ts` → compiled to `assets/js/unwired-seller.js`
  - Synchronous head hydration & form unlock: `assets/js/api.js` (`hydrateUnwiredClientPreview` + `DOMContentLoaded` hook)
  - Banner, form, and preview badge styles: `assets/css/unwired-preview.css` (imported via `assets/css/craftified.css`)
  - UI integrations: `my-profile.html` (`Instant Seller Registration & Display` studio box), `create-profile.html`, `sell-item.html`, `makers.js` (`#makerDialog` + Maker Directory sorting/tags), and `main.js` (`listing.html` preview badge & Home/Marketplace catalogue hydration)
- **Implemented Client-Side Behaviour**:
  - **Seller Registration Without DB Connection**: An authentically logged-in buyer or pending seller can register/activate Seller mode on `my-profile.html` (or directly publish from `create-profile.html` / `sell-item.html`) with title, bio, and portfolio photos.
  - **Instant Photo & Info Upload Display**: Uploaded profile avatars, gallery pieces (compressed smoothly via `<canvas>` to fit `localStorage`), and marketplace listings (`Main Photo`, `Second Angle`, prices, category, size, condition, location) save under `localStorage['kk_unwired_seller_preview_v1']`, hydrate directly into `KKState` (`kk_users`, `kk_user_profiles`, `kk_user_listings`) on load, dispatch `cf:live`, and immediately render live on Home (`index.html`), Makers (`profiles.html` + `#makerDialog`), Marketplace (`marketplace.html`), and Listing Detail (`listing.html?id=...`).
  - Clear `"Instant Preview · Unwired DB"` badges and `"Clear Unwired Preview"` reset control.
- **Unwired Integration Gaps (To Wire Later)**:
  - Persisting seller role upgrade (`POST /api/account/upgrade-seller`), maker profiles (`POST /api/profiles`), and listings (`POST /api/listings`) to the SQLite `records` & `media` tables via `backend/server.js`.
  - Cross-device/multi-user visibility across separate browsers and accounts (currently client `localStorage`-scoped to the logged-in browser).
  - Staff moderation / admin review workflow (`POST /api/admin/review`) for production publication approval.
