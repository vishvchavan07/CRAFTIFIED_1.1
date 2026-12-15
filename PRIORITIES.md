# CRAFTIFIED · Ten priorities

This pass follows the ten-item execution order. Further work is on hold. Keep Paper City, Maker Spotlight and the map unchanged. Preserve original media, seller records, authentication, pricing and payment behavior. Ask before spending credits or using paid APIs.

## Local implementation

| Priority | Area | Delivered in this pass |
| --- | --- | --- |
| 1 | Layout audit | Checked all 20 signed-out routes, including redirects. Aligned home and listing footer links, expanded tap targets and improved focus rings. |
| 2 | Marketplace and listing | Reserved two title lines for price alignment, kept long titles readable, improved mobile contact sizing and enabled double-click inspection centred on the clicked area. |
| 3 | Dashboards | Added role-aware shortcuts to requests, portfolios and listings. Admin section controls support arrows, Home and End. |
| 4 | Maker portfolios | Show available portfolio counts, wrap long specialties and titles and align portfolio actions. Counts use gallery entries with an image. |
| 5 | Chat | Added editable buyer and seller prompts for availability, price and pickup. Only Send or Enter submits. Preserve edits made during a send. |
| 6 | Selling and mentors | Preview includes location, category and negotiation preference. Added edit shortcuts, step focus, live mentor totals and filter reset. |
| 7 | Transitions | Extended optional native transitions to mentors, feedback, safety contacts, privacy and terms. Added press feedback on new actions. |
| 8 | Companion | A successful chat send triggers a letter reaction using the existing pet preference, motion and data-saving checks. |
| 9 | Accessibility and performance | Lazy decode mentor photos, keyboard navigation, visible focus, status announcements and motion preferences. |
| 10 | Regression checks | Local automated checks only. Production release remains on hold. |

## Verification record

- Local Express preview with external requests blocked for browser checks. Signed-out navigation at 1360 px in Chrome and 375 px in Playwright WebKit. Account-gated redirects do not cover private content.
- Run `node tests/member-ui.cjs` for isolated buyer, seller and admin sessions. Run `npm test` for isolated workflow and persistence checks.
- Against an isolated local Express preview, run `node tests/<name>.cjs <port>` with image-layout, layout-smoke, portfolio-smoke and shopping-smoke. Image-layout uses the pinned Playwright Test browser package.
- The server reads HTML from backend/pages. Keep matching root HTML and served versions synchronized.

## Held backlog

Do not start these items without a new request. These are proposed features or outstanding checks, not verified defects.

### Release checks
- Physical iOS Safari and Android testing including soft keyboards, touch zoom, landscape, memory pressure and low-end graphics. Measure loading, interaction latency and layout shift on hardware.
- Manual screen-reader and full light/dark contrast review. Check all role-specific flows on real devices.
- Review campus-only wording and legacy internal feedback identifiers without breaking routing.
- Review publication consent and attribution for the 64 external directory references. Keep staff notes and source files private. External references are separate from seller accounts.
- Verify Razorpay in test mode, failed and duplicate payments, production configuration, backups, recovery and deployment. No paid transactions or deployment authorized by this list.

### Additional design and creative work
- Personalized feeds, seasonal lighting and enhanced category motion.
- Login and signup presentation, whole-site footer standardization, mobile navigation and notification centre.
- Bespoke maker studios, richer commission tools and physically based materials. Accurate product models and 360-degree views require matching source assets.
- Shared image transitions, more responsive image loading states, expanded empty states, companion milestones and guided listing photography.
- Further dashboard redesign, seller inventory controls, admin queue filtering and deeper analytics.

### Marketplace and backend work
- Structured offers and counteroffers, attachments and shared read receipts. Current price prompts are ordinary chat drafts.
- Saved searches, price alerts, availability notifications, wishlist collections, maker follows, recommendations and richer browsing history.
- Rental calendars, booking status tracking, location and distance filtering with reliable coordinates, dispute tracking and financial reporting.

## Homepage follow-up

The original banner opens the homepage. Maker discovery follows immediately with all available portfolios in a responsive grid, directory search, saves and filters. The eight skill areas precede the existing shopping tools. The directory and Home use the same maker renderer. Keep their filter controls and dialog markup aligned. Other held work remains deferred.
