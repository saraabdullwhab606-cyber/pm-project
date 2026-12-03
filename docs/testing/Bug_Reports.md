# SportSphere — Bug Reports and Defect Log

| Field | Value |
|---|---|
| Deliverable | DEPI Guidelines §9 Testing & Quality Assurance: Bug Reports |
| Version / date | v1.2, 3 December 2026 (BUG-13 to BUG-19 fixed and retested) |
| Owner | QA / Testing Lead (log); Project Manager (review) |
| Linked plan | [`Test_Plan_and_Test_Cases.md`](./Test_Plan_and_Test_Cases.md) |

## How this log works

- **Severity:** *Critical*: blocks a role's main journey or exposes personal/under-18 data. *High*: an acceptance criterion or a submission requirement fails. *Medium*: works, but wrong, inconsistent or confusing. *Low*: cosmetic.
- **Status:** Open → In progress → Fixed → Closed (retested by QA) · Reopened · *Accepted limitation* (supervisor agreed not to fix in this release).
- **Source:** where the defect was found. The entries below come from a **documentation and prototype review on 2 Dec 2026**: the Prototype Documentation's *Known limitations* section and a cross-check of the project documents against each other. BUG-13 to BUG-20 were found on **3 Dec 2026** by running the automated tests against the live prototype in GitHub Actions ([CI run](https://github.com/malakgalall/pm-project/actions/runs/46995754232)). Each one has a test that reproduces it.

## Summary

| ID | Title | Area | Severity | Status | Owner |
|---|---|---|---|---|---|
| BUG-01 | Only the position filter changes search results | Prototype · Discover athletes | High | **Closed: not reproduced.** Age and location filters work (TC-04-05a/b pass) | QA Lead |
| BUG-02 | Shortlists, applications and messages reset on reload | Prototype · all screens | Medium | **Closed: not reproduced.** Data persists in the browser (TC-04-13 passes); Prototype Documentation must be corrected | UI/UX Designer |
| BUG-03 | Video upload and player are simulated | Prototype · Build profile / Profile | Medium | Accepted limitation (CR-01) | — |
| BUG-04 | Sign up and Log in do not create or check real accounts; any email and password logs in | Prototype · Screens 2–3 | Medium | Accepted limitation (CR-01) | — |
| BUG-05 | Screenshot placeholders never replaced in the Prototype Documentation | Documentation | High | **Fixed 3 Dec.** Leftover placeholder lines removed (screenshots were already in the PDF) | PM |
| BUG-06 | Test IDs T-09 and T-10 mean different things in two documents | Documentation | Medium | **Fixed 3 Dec.** PMP §10.4 renumbered (T-09 to T-13) with results | PM |
| BUG-07 | Three different requirement-ID schemes across the documents | Documentation | Medium | Open | Business Analyst |
| BUG-08 | User roles in the design do not match the prototype | Documentation / scope | Medium | Open | PM, Business Analyst |
| BUG-09 | Plan schedule ends after the DEPI deadline; deliverable numbers clash | Project management | High | Change request CR-05 raised; awaiting supervisor | PM |
| BUG-10 | Supervisor shown as "To be confirmed" in the SAD | Documentation | Low | **Fixed 3 Dec.** Name added on the cover, document control and stakeholder table | PM |
| BUG-11 | README banner alt text is a WhatsApp file name; stray `</div>` | Repository | Low | Fixed (README updated 2 Dec); retest on GitHub | PM |
| BUG-12 | Prototype link may still be private | Delivery | Critical until verified | **Closed.** Link is public: CI opened it without signing in | PM |
| BUG-13 | Every role can open Admin review and approve verifications | Prototype · Admin / navigation | **High** | **Fixed & retested 3 Dec** (menu and routes are role-based; non-admins get an "Access restricted" page) | Frontend Dev |
| BUG-14 | Sign-up form is the same for every role; no organisation name for clubs and sponsors | Prototype · Sign up | **High** | **Fixed & retested 3 Dec** (sign-up fields depend on role; clubs and sponsors give an organisation name) | Frontend Dev |
| BUG-15 | Demo accounts all open Overview, which shows athlete metrics to scouts and clubs | Prototype · Log in / Overview | Medium | **Fixed & retested 3 Dec** (demo accounts open their role's start screen; Overview metrics depend on role) | Frontend Dev |
| BUG-16 | Account lockout rule is not shown on Log in | Prototype · Log in | Medium | **Fixed & retested 3 Dec** (lockout rule now stated under the Log in form) | Frontend Dev |
| BUG-17 | On phones the header menu (Log in, Discover, Opportunities) is hidden with no menu button | Prototype · Landing (mobile) | Medium | **Fixed & retested 3 Dec** (Log in stays visible on phones and a menu button opens the other links) | Frontend Dev |
| BUG-18 | Athlete inbox lists other users' private conversations | Prototype · Messages | **High** (privacy) | **Fixed & retested 3 Dec** (each conversation is visible only to its two members) | Frontend Dev |
| BUG-19 | Apply pop-up stays open after moving to another page | Prototype · Opportunities | Medium | **Fixed & retested 3 Dec** (dialogs close when the page changes) | Frontend Dev |
| BUG-20 | Prototype Documentation uses labels and flows that differ from the real screens | Documentation | Medium | **Mitigated 3 Dec.** Addendum page added; wrong limitations corrected; screenshots still show an older design | UI/UX Designer |

---

## Detailed reports

### BUG-01 · Only the position filter changes search results
- **Area:** Screen 6 Discover athletes · **Requirement:** REQ-05 · **Test case:** TC-04-05
- **Steps:** Log in as Karim Adel (Scout) → Discover athletes → change *Sport*, *Age from–to*, *Region*, *Level*, *Has match videos* or *Verified only*.
- **Expected:** The result list and count change to match each filter (US-12).
- **Actual:** Only the position chips change the results. The other filters are shown but not applied (stated in Prototype Documentation, *Known limitations*).
- **Impact:** US-12 is only partly met. A usability participant who uses the age filter will think search is broken.
- **Severity:** High · **Status:** **Closed (not reproduced), 3 Dec 2026.** The automated tests TC-04-05a (maximum age 18) and TC-04-05b (location = Cairo) both reduced the result count in Chrome, Firefox and the phone view. The *Known limitations* section of the Prototype Documentation is out of date. Remove that line (see BUG-20).

### BUG-02 · Shortlists, applications and messages reset on reload
- **Area:** Screens 5–12 · **Test cases:** TC-04-07, TC-05-03, TC-09-03
- **Steps:** Shortlist an athlete (or apply, or send a message) → reload the page.
- **Expected (future build):** The action is saved.
- **Actual:** Nothing is saved. Reloading resets the screen because the prototype has no backend.
- **Severity:** Medium · **Status:** **Closed (not reproduced), 3 Dec 2026.** TC-04-13 shows the shortlist survives a reload. The prototype keeps data in the browser's local storage (the screens say *"Your notes are saved in this browser"*). Data is still not shared between browsers or devices, because there is no server. Correct the Prototype Documentation (BUG-20).

### BUG-03 · Video upload and player are simulated
- **Area:** Screens 4–5 · **Requirement:** REQ-04 · **Test cases:** TC-02-04, TC-03-02
- **Actual:** No real file is uploaded or played. The player UI (play/pause, progress, close) is a simulation.
- **Severity:** Medium · **Status:** Accepted limitation (CR-01). PMP test T-06 (playback < 5 s) cannot be measured.

### BUG-04 · Sign up and Log in do not create or check real accounts
- **Area:** Screens 2–3 · **Requirement:** REQ-01, NFR-02 · **Test cases:** TC-01-07, TC-01-09
- **Actual:** No real account is created and passwords are not checked. Logging in with any well-formed email and a 6-character password opens a workspace (for example, `new@example.com` opened a *Club* workspace named "New"). Password reset is not functional.
- **Severity:** Medium · **Status:** Accepted limitation (CR-01). Must be implemented and tested in a future build (SAD TC-01 to TC-03).

### BUG-05 · Screenshot placeholders never replaced in the Prototype Documentation
- **Area:** *SportSphere – Prototype Documentation.pdf*, all 12 screen sections
- **Steps:** Open the PDF and read any screen section.
- **Expected:** Each screen section shows the screenshot of that screen.
- **Actual:** Every section contains the placeholder text *"Screenshot: insert prototype/screens/0X_Name.png here."* (12 occurrences, pages 3–20).
- **Impact:** Looks unfinished to the assessor at final submission.
- **Severity:** High (submission quality) · **Status:** **Fixed, 3 Dec 2026.** The screenshots were already embedded. The 12 leftover placeholder lines were removed from the PDF. Note: the screenshots show an earlier design than the live site (see BUG-20).

### BUG-06 · Test IDs T-09 and T-10 mean different things in two documents
- **Area:** Prototype Documentation (Traceability) vs Project Management Plan §10.4
- **Actual:** In the Prototype Documentation, T-09 = messaging, T-10 = admin verification and T-11 = profile visibility. In the PMP, T-09 = responsive/browser check and T-10 = security/privacy/backup review. The Prototype Documentation says T-09 to T-11 "must also be added to Section 10 of the project management plan", but this was not done.
- **Severity:** Medium · **Status:** **Fixed, 3 Dec 2026.** PMP §10.4 now uses T-09 messaging, T-10 admin verification, T-11 visibility, T-12 responsive and T-13 security review, each with its execution result.

### BUG-07 · Three different requirement-ID schemes across the documents
- **Area:** SAD (FR-01 to FR-18, NFR-01 to NFR-15), PMP (FR-01 to FR-19, NFR-01 to NFR-13), Prototype Documentation (REQ-01 to REQ-10, NFR-01 to NFR-05)
- **Example:** NFR-03 is *Quality, 95% pass rate* in the SAD, *video playback < 5 s* in the PMP, and *guardian approval for under-18s* in the Prototype Documentation.
- **Impact:** An assessor cannot trace a requirement from design to test.
- **Severity:** Medium · **Status:** Open
- **Fix:** Add a one-page mapping table (REQ ↔ SAD FR ↔ PMP FR) to the Technical Documentation or the SAD appendix. The Technical Documentation §3 includes a starting mapping.

### BUG-08 · User roles in the design do not match the prototype
- **Area:** SAD §3.3 vs Prototype
- **Actual:** The SAD defines five roles (Athlete, Club, Coach/Staff, Health & Performance Professional, Admin). The prototype has Athlete, Coach, Club, Scout, Sponsor and Admin, and has no Health & Performance Professional screens. Change request CR-03 (is Sponsor a role?) is still marked *Pending* in the PMP.
- **Severity:** Medium · **Status:** Open
- **Fix:** Record the supervisor's decision on CR-03 and add a change-log line explaining the final role set.

### BUG-09 · Plan schedule ends after the DEPI deadline; deliverable numbers clash
- **Area:** PMP schedule and deliverables vs DEPI guidelines
- **Actual:** The PMP plans formal testing in W9–W10 (M4 = 27 Dec 2026) and final delivery on 10 Jan 2027. The DEPI deadline for *Final Presentation & Testing & Reports* is **4 Dec 2026**. Separately, the Prototype Documentation calls itself deliverable **D5** and the SAD **D4**, while the PMP defines D4 = Functional MVP and D5 = Testing and evaluation report.
- **Severity:** High · **Status:** Open
- **Fix:** CR-05 and a single deliverable list were added in [`../decisions/Change_Requests.md`](../decisions/Change_Requests.md). This closes when the supervisor approves.

### BUG-10 · Supervisor shown as "To be confirmed" in the SAD
- **Area:** SAD cover page and Document Control
- **Actual:** The supervisor is "To be confirmed", while the PMP names Eng./Dr. Yasmain ElSharakwy.
- **Severity:** Low · **Status:** **Fixed, 3 Dec 2026.** The supervisor's name now appears on the SAD cover, in Document Control ("approval pending") and in the stakeholder table.

### BUG-11 · README banner alt text is a WhatsApp file name; stray `</div>`
- **Area:** `README.md` line 1 and the end of the header block
- **Actual:** The banner's `alt` text is *"WhatsApp Image 2026-11-27 at 11 00 41 PM"*, which is meaningless to screen readers. A closing `</div>` has no matching opening tag.
- **Severity:** Low · **Status:** Fixed in the updated README (2 Dec 2026); QA to retest on GitHub
- **Fix applied:** Changed the alt text to `alt="SportSphere banner"` and added the missing `<div align="center">` before the title.

### BUG-12 · Prototype link may still be private
- **Area:** Delivery
- **Actual:** The Prototype Documentation warns that the prototype is private to its owner until shared.
- **Steps to verify:** Open <https://sportsphere-liard.vercel.app/> in a private/incognito window, not signed in.
- **Severity:** Critical until verified · **Status:** **Closed, 3 Dec 2026.** GitHub Actions opened every screen without signing in, so the link is public.

---

## Defects found by automated testing (3 Dec 2026)

Found by running `tests/e2e/sportsphere.spec.js` in GitHub Actions against <https://sportsphere-liard.vercel.app/> in Chrome, Firefox and a phone view (Pixel 7). Evidence: [CI run](https://github.com/malakgalall/pm-project/actions/runs/46995754232). Download the `playwright-report` artifact for screenshots and traces. All seven were **fixed on 3 Dec 2026** in `prototype/` (the prototype source, now in this repo) and retested: every test passes ([run](https://github.com/malakgalall/pm-project/actions/runs/47001831768)). The public Vercel site shows the fixes only after it is redeployed from `prototype/`.

### BUG-13 · Every role can open Admin review and approve verifications
- **Area:** Left-hand menu, Admin review (Screen 12) · **Requirement:** REQ-09, NFR (role-based access) · **Test case:** TC-10-05
- **Steps:** Log in as **Omar Hassan** (Athlete) → look at the menu → open **Admin review** → press **Approve**.
- **Expected:** Only admins see Admin review. Other roles are blocked.
- **Actual:** Athletes, scouts and clubs all see **Admin review** and **Post an opportunity** in the menu, and can approve or reject verification requests.
- **Impact:** This breaks the trust-and-safety design. Anyone could verify an organisation.
- **Severity:** High · **Status:** **Fixed and retested, 3 Dec 2026.** The fix is in `prototype/assets/app.js`: menu and routes are role-based; non-admins get an "Access restricted" page. The test passes in CI ([run](https://github.com/malakgalall/pm-project/actions/runs/47001831768)). Redeploy the live site to publish it.
- **Fix:** Show menu items by role, and redirect non-admins away from `#/admin`.

### BUG-14 · Sign-up form is the same for every role
- **Area:** Sign up (Screen 2) · **Requirement:** REQ-01, US-02 · **Test case:** TC-01-01, TC-01-03
- **Steps:** Open **Create an account** → choose **Club** (or Sponsor).
- **Expected:** The form changes to that role and asks for an organisation name.
- **Actual:** The card is highlighted, but the form stays the same for every role (full name, email, password, city, primary sport, date of birth). There is no organisation field. The guardian-email field does appear correctly for under-18 athletes (TC-01-02 passes).
- **Severity:** High · **Status:** **Fixed and retested, 3 Dec 2026.** The fix is in `prototype/assets/app.js`: sign-up fields depend on role; clubs and sponsors give an organisation name. The test passes in CI ([run](https://github.com/malakgalall/pm-project/actions/runs/47001831768)). Redeploy the live site to publish it.

### BUG-15 · Demo accounts all open Overview, with athlete metrics for every role
- **Area:** Log in → Overview · **Test case:** TC-01-10b
- **Expected (Prototype Documentation):** Omar → Opportunities, Karim → Discover athletes, Smouha SC → Post an opportunity.
- **Actual:** All three open **Overview**. Only Mona (Admin) opens Admin review. The Overview for **Karim (Scout)** and **Smouha SC (Club)** shows athlete metrics (*Applications sent*, *Profile strength 86%*, *Shortlisted by scouts*).
- **Severity:** Medium · **Status:** **Fixed and retested, 3 Dec 2026.** The fix is in `prototype/assets/app.js`: demo accounts open their role's start screen; Overview metrics depend on role. The test passes in CI ([run](https://github.com/malakgalall/pm-project/actions/runs/47001831768)). Redeploy the live site to publish it.
- **Fix:** Either change the landing screens or update the documentation. Make the Overview cards depend on the role.

### BUG-16 · Account lockout rule is not shown on Log in
- **Area:** Log in (Screen 3) · **Requirement:** NFR-02 · **Test case:** TC-01-09
- **Expected:** The screen says the account locks for 15 minutes after 5 wrong attempts.
- **Actual:** No lockout text is shown.
- **Severity:** Medium · **Status:** **Fixed and retested, 3 Dec 2026.** The fix is in `prototype/assets/app.js`: lockout rule now stated under the Log in form. The test passes in CI ([run](https://github.com/malakgalall/pm-project/actions/runs/47001831768)). Redeploy the live site to publish it.

### BUG-17 · On phones the header menu is hidden with no menu button
- **Area:** Landing page at phone width · **Requirement:** Responsive design NFR · **Test case:** TC-00-03 (phone)
- **Steps:** Open the home page on a phone, or at 390 px width.
- **Expected:** Log in, Discover athletes and Opportunities are reachable from the top of the page.
- **Actual:** The header links are hidden and there is no hamburger/menu button. Only **Create an account** shows at the top. Log in is reachable only through **Demo access** in the footer.
- **Severity:** Medium · **Status:** **Fixed and retested, 3 Dec 2026.** The fix is in `prototype/assets/app.js`: Log in stays visible on phones and a menu button opens the other links. The test passes in CI ([run](https://github.com/malakgalall/pm-project/actions/runs/47001831768)). Redeploy the live site to publish it.
- **Note:** No page scrolls sideways on phones (TC-12-01 passes on all four screens tested).

### BUG-18 · Athlete inbox lists other users' private conversations
- **Area:** Messages (Screen 10) · **Requirement:** REQ-07, privacy NFR · **Test case:** TC-09-08
- **Steps:** Log in as **Omar Hassan** → **Messages**.
- **Expected:** Omar sees only his own conversations.
- **Actual:** Omar's inbox also lists *Karim Adel ↔ Youssef Samir* ("Hi Youssef, are you available for a trial…") and *Smouha SC ↔ Karim* ("we've shortlisted two of the wingers…"). It is the same list as the scout inbox.
- **Impact:** This exposes other users' messages, including a minor's.
- **Severity:** High (privacy) · **Status:** **Fixed and retested, 3 Dec 2026.** The fix is in `prototype/assets/app.js`: each conversation is visible only to its two members. The test passes in CI ([run](https://github.com/malakgalall/pm-project/actions/runs/47001831768)). Redeploy the live site to publish it.

### BUG-19 · Apply pop-up stays open after moving to another page
- **Area:** Opportunities (Screen 8) · **Test case:** TC-05-09
- **Steps:** Opportunities → **View and apply** → without closing, click another menu item (for example Overview or Admin review).
- **Expected:** The pop-up closes when you leave the page.
- **Actual:** The *Submit application* pop-up stays on top of the next page.
- **Severity:** Medium · **Status:** **Fixed and retested, 3 Dec 2026.** The fix is in `prototype/assets/app.js`: dialogs close when the page changes. The test passes in CI ([run](https://github.com/malakgalall/pm-project/actions/runs/47001831768)). Redeploy the live site to publish it.

### BUG-20 · Prototype Documentation does not match the real screens
- **Area:** *SportSphere – Prototype Documentation.pdf*
- **Differences found:** *I'm looking for talent* → really **Explore athletes**. *Apply with profile* → **View and apply** then **Submit application**. *Trials/Contracts/Sponsorships/Camps* → **Trial/Contract/Sponsorship/Camp**. *Clear all* → **Reset filters**. Visibility *Everyone / Registered users* → **Public / Registered users only / Private**. *Shortlisted* on result cards → **Saved**. There is no *preview card* on Post an opportunity and no *My applications* list. Demo start screens differ (BUG-15). *Known limitations* wrongly says data resets on reload and that only the position filter works (BUG-01, BUG-02).
- **Severity:** Medium · **Status:** **Mitigated, 3 Dec 2026.** An addendum page listing every difference was added to the PDF, the two wrong *Known limitations* bullets were corrected, and the User Manual uses the real labels. **Still open:** retake the screenshots from the live site, which has been restyled since they were captured.

---

## Template for new defects (BUG-21 onward)

```
### BUG-XX · <short title>
- **Area:** Screen # / document · **Requirement:** REQ-xx · **Test case:** TC-xx-xx
- **Found by / date / browser:** 
- **Steps:** 1. … 2. … 3. …
- **Expected:** 
- **Actual:** 
- **Evidence:** docs/testing/evidence/<file>.png
- **Severity:** Critical / High / Medium / Low · **Status:** Open
- **Fix / resolution:** 
- **Retested by / date:** 
```
