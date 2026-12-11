# CRAFTIFIED

CRAFTIFIED is a public marketplace for sharing creative portfolios, listing campus items for sale or rent, messaging sellers, and requesting mentoring sessions. One Node.js server runs the website and API. SQLite saves accounts, uploads and activity between restarts.

## Run on macOS

Install Node.js 24 or a supported version from 22.13 onward. From this checkout run `npm ci`, then `npm start` and open the localhost address printed by the server. Run `npm test` for the isolated workflow suite. When upgrading an existing installation, use its established data directory and configuration.

## Marketplace interface

The desktop sidebar and mobile bottom navigation link Marketplace, Makers, Sell, Mentors and Inbox. Listing search supports buy or rental price, keyword, category, condition and location where supplied. User listings open a detail page and route conversations through the existing chat API. Curated items retain their availability-request flow.

The visual system uses warm ivory, charcoal and vermilion with locally bundled Bricolage Grotesque and DM Sans. Shared styles live in `assets/css/craftified.css`, navigation in `assets/js/shell.js`, and the six-step listing form in `assets/js/listing-wizard.js`. Actual responsive homepage captures are in `screenshots/`. The editable [Figma design](https://www.figma.com/design/xJxTZZniLS1bpcL0MIQQmG) includes page layouts and component foundations.

The signup endpoint accepts non-academic email addresses and an omitted college. Listings accept an optional location field in their existing JSON record. Password verification, session issuance and SQLite tables use the existing implementation.

## Redesign verification

The isolated Node workflow suite passed on Node 24.13.0. It exercises signup, login, Remember Me cookie attributes and expiry, staff review, listings, conversations, requests, feedback, safety reports, and persistence across restart.

Chrome checks used temporary accounts and a temporary database. A buyer registered with a personal email and no college. A seller with a work email and no college passed staff approval, uploaded a catalogue photo, published buy and rent prices, and found the item by location. The browser also checked the listing detail page and a rental price filter. The mobile route sweep reported no uncaught JavaScript errors. External payment capture and a production deployment were outside these checks.

## Start on Windows

1. Install Node.js 24 if it is not already installed. The minimum supported version is 22.13.
2. In File Explorer, select the downloaded ZIP and choose **Extract All**. Open the extracted **KalaaKart** folder.
3. Double-click `npm start`. It opens the app in your default browser. Leave its terminal window open.
4. If the browser stays closed, open the address printed in the terminal. The default is **http://127.0.0.1:5000/**. The Windows launcher picks a free port if 5000 is busy.
5. Select **Sign Up** and create a buyer or seller account using a personal, work, or academic email address. College and study year are optional. Seller registration requires artwork, a bio, and an ID file. The administrator reviews the submission before publication.

The ZIP includes the JavaScript runtime dependencies. If you remove the node_modules folder, the launcher restores it using npm and an internet connection.

## Try the main workflow

1. Register a seller. To approve the account, open **/admin.html on the running server**, enter the administrator PIN printed in the terminal, and approve the portfolio.
2. Return to the seller account, open **Sell an item**, upload a photo and set a sale or rental price. Listings flagged by the image checks appear in the administrator review queue.
3. Open a private browser window and register a buyer. Find the item in **Marketplace** and select **Chat with Seller**. The seller can reply from **My Profile → My messages**.
4. Select **Leave Feedback** inside a conversation. Mentor and creator booking requests appear under **My Profile → My requests**. Registered creators can respond to their own requests. Administrators handle requests for the supplied catalogue entries under **Requests & feedback**.
5. Administrators can also review incident reports, manage branding and see boosts. Creators earn 50 points on registration, 100 on first portfolio approval, 10 per new listing and 20 for an eligible positive review. A 24-hour boost costs 500 points.

## Run from a terminal

From the extracted project root, run:

```sh
npm start
```

Run the automated workflow checks with:

```sh
npm test
```

The tests start an isolated server, use separate accounts and a temporary database, and check saved records after a restart. Press Ctrl+C in the application terminal to stop the server.

## Settings and data

The default address is 127.0.0.1. For custom settings, copy backend/.env.example to backend/.env and restart the server. Set ADMIN_PIN for a stable administrator PIN, or use the new PIN printed at each default startup. PORT changes the listening port.

New installs start with the original curated catalogue and an empty account database. Accounts and activity from earlier browser-only versions are not automatically imported. Keep the extracted project folder between runs. To back up the database, stop the server and copy the entire backend/data folder. Restore that folder before restarting. The SQLite database also contains verification uploads and incident reports, so keep backups private.

## Optional paid boosts

Points boosts work locally. To enable paid boosts, configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env and set up automatic capture on your Razorpay account. Start with test keys. The server creates the order, checks the checkout signature and verifies the captured payment amount, order and currency before activating a boost. A live merchant payment was not tested for this release.

## Project layout

- The root and `backend/pages` contain the app interface, catalogue and page scripts.
- backend/server.js handles application routes, permissions, payments and page rendering.
- backend/store.js manages SQLite transactions and uploaded files.
- tests/workflows.test.js exercises the shared multi-user workflows.

## Updating an existing installation

Stop the old server and extract the update into a new folder. Copy your existing backend/data folder into the new backend folder before starting it. If you configured backend/.env, copy it as well. Keep your previous installation until you verify your account and listings in the updated app.

