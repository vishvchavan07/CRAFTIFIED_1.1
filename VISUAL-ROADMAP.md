# CRAFTIFIED visual improvement pass

## Priority and outcome

1. **Maker portfolios** — Keep artwork readable and zoomable. Added lightweight 3D desk objects, directional lighting and shadows around the existing photos. The illustrated desk remains available when WebGL or motion is unavailable.
2. **Home** — Added time-of-day lighting, paper and ink details, category depth and a responsive Fresh finds grid using listing photos.
3. **Shopping** — Added quick previews, comparison for up to three listings, price distribution filters and location suggestions. Phones show two columns with a Next pair control for a third selection. Rental estimates use published rates and do not reserve items.
4. **Paper City** — Added a Monsoon scene, animated doors, shopkeepers, signs and a pedestrian.
5. **Motion** — Adjusted camera travel and pendulum limits. Rendering resolution can drop during sustained slow frames.
6. **Companion** — Added contextual expressions and props using the shared palette. The origami logo still toggles the pet.
7. **Selling and requests** — Reordering carries processed photos and files together. The final listing preview reflects the chosen order. Added a public listing preview and a larger reference image viewer inside requests.
8. **Conversations** — Added listing context, thumbnails, an illustrated empty state and a tab-local new reply indicator. Reading older messages keeps the scroll position during incoming updates.
9. **Resilience** — Added connection notices, unavailable listing feedback, image loading treatment and contrast and focus refinements.
10. **Verification** — Used isolated data and Chrome viewport tests. See the scripts below.

## Checks

- tests/shopping-smoke.cjs covers quick view, comparison, filters, rental estimates and connection notices at 320, 375 and 1280 px.
- tests/member-ui.cjs exercises photo order, previews, private references, chat scrolling and member layouts.
- The layout, motion, portfolio, atelier and tour smoke scripts cover responsive pages, galleries and animations.
- npm test covers existing server workflows. No authentication settings, account records or original listing photos were edited in this pass.

## Remaining work

Physical phone performance and Safari still need verification. The studio models represent tools around the original photographs. Product geometry and reliable map coordinates are unavailable. Full simulated materials, a larger isometric city, additional pet interactions and site-wide transitions remain open. Structured offers, chat attachments, shared read receipts and financial reporting would need backend work. This pass preserves the existing API.

## Follow-up motion and visual pass

1. Connected the five Paper City choices to the 3D renderer and the illustrated street. The selected shop follows the tour caption. Empty edge bays hide their signs.
2. Added rain trajectories, impact rings, snow drift and wet paving highlights. Precipitation uses fixed buffers, fades after four idle simulation seconds and pauses offscreen. The light footprints approximate reflections.
3. Reused the camera's critical damping model for pointer tilt and two-axis studio lighting. A pendant light moves with its bulb and the framed work casts a softer wall shadow as layers separate.
4. Reserved a separate canvas row for street captions and phone tours. Corrected the camera framing and observed canvas size changes separately.
5. Added a 220 ms browser-native transition between Home, Marketplace, listing details and Makers where supported. The opt-in excludes reduced motion and authentication pages.

### Reproduction

- Run `node --test tests/physics.test.mjs` for spring consistency, weather buffer bounds, idle settling and motion suppression.
- With an isolated preview and Playwright Core available, run `node tests/tour-smoke.cjs 39652` and `node tests/browse-motion.cjs 39652`. Substitute the preview port as needed.
- Review the desktop and phone captures in `../visual-review/physics/`. Those are Chrome viewport captures. Physical phone and Safari performance remain unverified.

## Mobile and WebKit follow-up

- Kept the portfolio request action visible on compact phones. Short landscape screens use parallel artwork and biography panes, with thumbnails above the biography at 320–370 px tall. The artwork remains available at full size. Narrow captions can truncate long titles.
- Preserved the workbench proportions and added a visible budget track that stays in sync with numeric entry. Compact comparison dialogs spend less space on padding and headings.
- Added finger tracking and spring return for portfolio swipes. Pinch zoom follows the moving midpoint. Enlarged images glide under exponential drag and stop on each constrained axis. Reduced motion disables the release glide.
- Added gravity, drag and tumbling to the seller confirmation animation. The original listing submission and redirect remain unchanged.

### Verification

The mobile browser suite passed in Playwright WebKit and Chrome at 320 × 568, 568 × 320, 844 × 390, 390 × 844, 768 × 1024 and 1280 × 800. It checks budget changes, synthetic touch sequences, pointer drag bounds, comparison and listing width. The final short landscape layout received an additional rotation check in both engines. Screenshots are in `../visual-review/webkit/`.

Use `node tests/mobile-webkit.cjs 39652` or append `chrome` for the Chrome run. Use an isolated local server and Playwright Core with WebKit installed. No project dependency was added. The installed Safari browser declined WebDriver automation and no iPhone simulator was available. Real iOS keyboard, physical multitouch and hardware performance remain unverified.
