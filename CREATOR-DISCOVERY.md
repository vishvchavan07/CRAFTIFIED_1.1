# Creator discovery

The local admin tab uses a private shortlist, separate from user accounts and public makers. Open Admin → Creator discovery with the existing staff sign-in. Review the source description, role and reported location. The suggested services and portfolio prompts are ideas for onboarding. Saving a note or marking a source reviewed never contacts, approves or publishes anyone. A source review does not establish consent.

## Setup on another checkout

From the repository root, use Python 3 and the project's Node runtime. Point the command at the directory containing the two supplied CRAFTIFIED India creator files.

```sh
python3 scripts/prepare-discovery.py "/path/to/DATABASE"
npm start
```

The command checks all 11 shared fields by candidate ID, domain totals, profession mappings, source links, media and status flags. It atomically replaces only the validated local shortlist. Stable candidate IDs retain the same review history. The server reads the shortlist from backend/data/discovery. It saves review decisions in discovery/reviews.json under KALAA_DATA_DIR or the default backend/data directory. Changing the data directory changes the review history in view. Temporary previews use temporary storage.

Keep these files on a private filesystem. Never serve the repository with a static file server or include research in a public build or source archive. Use the project's Express server. A missing shortlist disables both discovery views. The admin GET and POST routes require the existing staff session and return no-store responses.

The public directory at profiles.html#creatorSources uses GET /api/creator-sources. It discloses names, category and profession mappings, and public source URLs for the selected 64 external references. No publication consent is recorded. The source records remain internal and separate from seller accounts. A SHA-256 digest in backend/discovery.js pins the sorted four-field selection. Changes to those fields disable the directory until a new selection is explicitly approved and its digest updated. Staff notes, review decisions and locations are excluded. No raw research files are tracked in Git.

## Checks

Run `node --test tests/discovery-validation.test.js` for fixture validation. With the private shortlist prepared and Playwright Core available, run `node tests/discovery.cjs` and `node tests/discovery.cjs webkit`. These start isolated servers, use temporary accounts and review files, and block external page requests. Run `npm test` for the existing workflow suite.
