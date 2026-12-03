# SportSphere — Automated Tests

Playwright end-to-end tests for the SportSphere clickable prototype. Each test title starts with the manual test-case ID from [`docs/testing/Test_Plan_and_Test_Cases.md`](../docs/testing/Test_Plan_and_Test_Cases.md).

## Requirements
- Node.js 18 or newer
- Internet access to the prototype URL. The prototype must be shared as "anyone with the link can view" (see BUG-12).

## Run

```bash
cd tests
npm install
npx playwright install        # downloads Chrome, Firefox and the mobile emulation
npm test                      # runs every test on desktop Chrome and a phone viewport
FIREFOX=1 npm test            # also runs them in Firefox
npm run report                # opens the HTML report
```

To test a different deployment:

```bash
SPORTSPHERE_URL=https://your-preview-url.vercel.app npm test
```

## Continuous integration
`.github/workflows/e2e-tests.yml` runs this suite on GitHub Actions on every push to `tests/`, on pull requests, daily, and on demand (Actions tab → *E2E tests* → *Run workflow*). Each run uploads the HTML report and failure screenshots as the `playwright-report` artifact, which is the test evidence.

## What is covered

40 tests, each run in desktop Chrome and a phone view (Pixel 7), plus Firefox on demand.

| Group | Test cases automated |
|---|---|
| T-00 Landing | TC-00-01 to TC-00-04 |
| T-01 Sign up / Log in | TC-01-01, TC-01-02, TC-01-03, TC-01-08, TC-01-09, TC-01-10 |
| T-02 / T-11 Profile | TC-02-03, TC-11-01, TC-11-02 |
| T-03 Athlete profile | TC-03-01, TC-03-02 |
| T-04 Discover / Shortlist | TC-04-03, TC-04-05, TC-04-06, TC-04-07, TC-04-10, TC-04-13 |
| T-05 Opportunities | TC-05-01, TC-05-03, TC-05-07, TC-05-09 |
| T-09 Messaging | TC-09-03, TC-09-04, TC-09-08 |
| T-10 Admin | TC-10-02, TC-10-05 |
| T-12 Responsive | TC-12-01 (4 screens) |

Tests marked `knownDefect('BUG-xx')` check the documented behaviour and are expected to fail until that bug is fixed. CI stays green while the bug is reproduced, and turns red when it starts passing so the bug can be closed.

## Notes
- Locators use the real labels of the live prototype (mapped on 3 Dec 2026). If the prototype's wording changes, update the locator; log a bug only if the *behaviour* is wrong.
- Record each run's results in the Test Plan (§8 and §11). Save the HTML report or failure screenshots in `docs/testing/evidence/`.
