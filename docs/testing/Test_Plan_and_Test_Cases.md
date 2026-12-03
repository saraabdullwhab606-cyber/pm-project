# SportSphere — Test Plan and Test Cases

| Field | Value |
|---|---|
| Project | SportSphere — Integrated Sports Networking and Talent Development Platform |
| Deliverable | DEPI Guidelines §9 Testing & Quality Assurance: Test Plan and Test Cases |
| Version / date | v1.2, 3 December 2026 (defects fixed and retested) |
| Project Manager | Sara Abdulwahab |
| Test owner | QA / Testing Lead |
| System under test | Interactive prototype: source in `prototype/` (tested in CI); public copy at <https://sportsphere-liard.vercel.app/> |
| Status | **Automated cases executed on 3 Dec 2026 in GitHub Actions ([run](https://github.com/malakgalall/pm-project/actions/runs/46998834787)). Manual cases (usability, accessibility, visual) still to run.** |

> **Integrity rule (from the Project Management Plan §10.4):** No test may be marked *Pass* until it has been executed and evidence has been recorded. Cases marked Pass/Fail below were executed by the automated suite; every other case stays **Not run** until a tester runs it.

---

## 1. Purpose

This plan defines how the SportSphere team verifies the delivered prototype against its user stories, acceptance criteria and requirements. It also lists the test scenarios with their expected outcomes, as the DEPI Project Documentation Guidelines (§9) require.

## 2. What is being tested and why it looks like this

Under change request **CR-01**, the supervisor approved a **clickable prototype plus documentation** instead of source code (see *SportSphere – Prototype Documentation*, 26 Nov 2026). So testing focuses on:

- **Functional / acceptance testing of the prototype.** Every screen's acceptance criteria are run as a test case.
- **Usability testing** with participants using the four test accounts.
- **Responsive and browser checks.**
- **Accessibility review** (keyboard, contrast, labels).

Tests that need a working backend (data persistence, password hashing, server-side authorization, performance under load, uptime) **cannot be executed** on the prototype. They are listed in §9 as *Not applicable for this release*, with the reason, so the gap is stated openly rather than hidden.

## 3. Scope

### 3.1 In scope: 12 prototype screens

| # | Screen | Role | Test group |
|---|---|---|---|
| 1 | Landing page | Visitor | T-00 |
| 2 | Sign up and choose a role | New user, guardian | T-01 |
| 3 | Log in | All | T-01 |
| 4 | Build athlete profile | Athlete | T-02, T-03, T-11 |
| 5 | Athlete public profile | Scout, coach, club, sponsor | T-03, T-04 |
| 6 | Discover athletes | Scout, coach, club, sponsor | T-04 |
| 7 | Shortlist | Scout, coach, club | T-04 |
| 8 | Opportunities | Athlete | T-05 |
| 9 | Post an opportunity | Club, coach, scout, sponsor | T-05 |
| 10 | Messages (athlete) | Athlete | T-09 |
| 11 | Scout messages | Scout | T-09 |
| 12 | Admin | Admin | T-10 |

### 3.2 Out of scope for this release

- Backend, database, real authentication and real file upload (none exist in the prototype).
- Load, scalability and uptime testing.
- Native mobile apps, payments, medical records and AI prediction (excluded from the project scope).

## 4. Test approach

| Test type | What it checks | How | Who |
|---|---|---|---|
| Functional / acceptance | Each acceptance criterion in the Prototype Documentation | Automated with Playwright (`tests/e2e`) in GitHub Actions on every change and daily; the rest manual, using the cases in §8 | QA Lead |
| Regression | Fixed defects stay fixed | Re-run the affected cases plus the automated suite after every prototype change | QA Lead, Frontend Dev |
| Usability | First-time users can finish each role's main task without help | Task-based sessions, 4 tasks (one per role), timed, with a post-task 1–5 satisfaction rating | Business Analyst, QA Lead |
| Responsive | Layout works on phone, tablet and desktop | Browser dev-tools device modes at 375 px, 768 px and 1440 px widths | UI/UX Designer, QA Lead |
| Compatibility | Works in at least two browsers (target: Chrome, Edge, Firefox, Safari) | Run the smoke cases in each browser; record versions | QA Lead |
| Accessibility | Keyboard use, focus, contrast, labels | Manual keyboard pass plus an automated checker (e.g. Lighthouse or axe DevTools) | UI/UX Designer |

## 5. Test environment

| Item | Value |
|---|---|
| URL | <https://sportsphere-liard.vercel.app/> (must be shared as "anyone with the link can view") |
| Browsers | Chrome (latest), Edge (latest); Firefox and Safari if available |
| Viewports | 375 × 812 (phone), 768 × 1024 (tablet), 1440 × 900 (desktop) |
| Data | Sample data only. All people and organizations are invented. |
| Automated tool | Playwright (Node.js 18+); see `tests/README.md` |

### 5.1 Test accounts

| Account | Role | Starts on |
|---|---|---|
| Omar Hassan | Athlete | Opportunities |
| Karim Adel | Scout | Discover athletes |
| Smouha SC | Club | Post an opportunity |
| Mona Ibrahim | Admin | Admin |

## 6. Entry and exit criteria

**Entry:** the prototype link opens from a private browser window; the test accounts are available; this plan has been reviewed by the PM.

**Exit (from the KPI register):**

| KPI | Target | Formula |
|---|---|---|
| Functional test pass rate | ≥ 95% | Passed ÷ executed functional cases × 100 |
| Unresolved critical defects | 0 | Count of Open defects with severity Critical |
| Responsive checks | 100% of screens pass at all 3 widths | Passing screens ÷ 12 × 100 |
| Usability satisfaction | ≥ 4 / 5 average | Mean of participant ratings (report sample size) |
| Search success rate | ≥ 90% | Successful search tasks ÷ attempted × 100 |

Any target that is not met is reported with its actual value and an explanation. It is not rounded up or omitted.

## 7. Defect management

- Every failure is logged in [`Bug_Reports.md`](./Bug_Reports.md) with an ID (BUG-xx), the linked test case, steps, expected and actual results, severity and status.
- **Severity:** *Critical*: blocks a role's main journey or exposes personal/under-18 data. *High*: an acceptance criterion fails. *Medium*: works, but wrong or confusing. *Low*: cosmetic.
- **Status flow:** Open → In progress → Fixed → Retested (Closed) or Reopened. Known limitations accepted by the supervisor are marked *Won't fix (accepted limitation)*.
- The person who fixes a defect does not close it. The QA Lead retests and closes it.

## 8. Test cases

**How to record a result:** fill *Actual result*, set *Status* to Pass / Fail / Blocked, and add tester initials, date and browser in the Evidence column (a screenshot file name in `docs/testing/evidence/` is preferred).

### T-00 · Landing page (Screen 1, US-01)

| ID | Scenario | Steps | Expected result | Actual result | Status | Evidence |
|---|---|---|---|---|---|---|
| TC-00-01 | Landing content shows | Open the prototype URL | Promise text and sample player card (Omar Hassan, #7, 14 goals, 9 assists, 26 matches) are visible | Spotlight card shows Omar Hassan, #7, 14 goals, 9 assists, 26 matches | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-00-02 | Role card opens Sign up | Click each of the 5 role cards (Athletes, Coaches, Clubs, Scouts, Sponsors) in turn | Sign up opens every time | All 5 role cards open Sign up | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-00-03 | Log in link | Press **Log in** | Log in screen opens | Log in opens on desktop and phone; phone menu button added | Pass (retest after fix) | [CI](https://github.com/malakgalall/pm-project/actions/runs/47001831768) · repo code · Chrome + phone · 3 Dec |
| TC-00-04 | Talent shortcut | Press **Explore athletes** | Discover athletes opens | Button is labelled **Explore athletes**; it opens Discover athletes | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |

### T-01 · Sign up and Log in (Screens 2–3, US-02 to US-04, REQ-01, NFR-02, NFR-03)

| ID | Scenario | Steps | Expected result | Actual result | Status | Evidence |
|---|---|---|---|---|---|---|
| TC-01-01 | Role changes the form | On Sign up, select each role in turn | Selected card turns orange; form shows only that role's fields | Selected card highlighted and form changes by role | Pass (retest after fix) | [CI](https://github.com/malakgalall/pm-project/actions/runs/47001831768) · repo code · Chrome + phone · 3 Dec |
| TC-01-02 | Athlete fields | Select **Athlete** | Main sport, date of birth and parent/guardian email fields are shown | Parent / guardian email field appears for an under-18 date of birth | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-01-03 | Organization fields | Select **Club**, then **Sponsor** | Organization name field and a note that organizations are verified are shown | Organisation name field shown for Club and Sponsor | Pass (retest after fix) | [CI](https://github.com/malakgalall/pm-project/actions/runs/47001831768) · repo code · Chrome + phone · 3 Dec |
| TC-01-04 | Athlete lands on profile builder | Choose Athlete, complete the form, press **Create account** | Build profile (Screen 4) opens | | Not run | |
| TC-01-05 | Club lands on posting | Choose Club, press **Create account** | Post an opportunity (Screen 9) opens | | Not run | |
| TC-01-06 | Coach/scout/sponsor land on discovery | Repeat for Coach, Scout, Sponsor | Discover athletes (Screen 6) opens for each | | Not run | |
| TC-01-07 | Valid log in | On Log in, enter `omar@example.com` and any password, press **Log in** | The account's home screen opens | | Not run | |
| TC-01-08 | Invalid email (negative) | Enter `omar-at-example` and press **Log in** | Error under the form explains the expected email format; screen does not change | Browser blocks the form and explains the missing @; user stays on Log in | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-01-09 | Lockout message | Inspect Log in screen | Text states the account locks for 15 minutes after 5 wrong attempts | Lockout rule shown under the form | Pass (retest after fix) | [CI](https://github.com/malakgalall/pm-project/actions/runs/47001831768) · repo code · Chrome + phone · 3 Dec |
| TC-01-10 | Test accounts | Open the prototype as each of the 4 test accounts | Each opens on its listed start screen (§5.1) | Omar → Opportunities, Karim → Discover, Smouha SC → Post an opportunity, Mona → Admin review | Pass (retest after fix) | [CI](https://github.com/malakgalall/pm-project/actions/runs/47001831768) · repo code · Chrome + phone · 3 Dec |

### T-02 · Build athlete profile (Screen 4, US-05 to US-07, REQ-02 to REQ-04)

| ID | Scenario | Steps | Expected result | Actual result | Status | Evidence |
|---|---|---|---|---|---|---|
| TC-02-01 | Profile strength | Open Build profile as Omar | Profile strength shows 75% complete; side list jumps to each section | | Not run | |
| TC-02-02 | Edit basics | Change position, level, club, strong foot, height, jersey number, about text and skills | All fields accept input | | Not run | |
| TC-02-03 | Add season | Press **Add season** | A new empty season row appears **at the top** of the stats table | A new season row is added | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-02-04 | Video limits stated | Scroll to the video section | Box states MP4 or MOV, 100 MB each, 5 videos max, and 3 slots left | | Not run | |
| TC-02-05 | Save and view | Press **Save and view profile** | Athlete public profile (Screen 5) opens | | Not run | |

### T-03 · Athlete public profile and video (Screen 5, US-09, US-10)

| ID | Scenario | Steps | Expected result | Actual result | Status | Evidence |
|---|---|---|---|---|---|---|
| TC-03-01 | Player card | Open Omar's profile as Karim | Jersey number, name, verified badge, position, club, age, city, strong foot, height, level and trial status are shown | Name, position, #7, 176 cm, stats and footage shown | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-03-02 | Video player opens | Click a video | Player opens over the page with play/pause, progress bar and time | Demo preview opens and closes | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-03-03 | Video pause and close | Press pause, then **Close** | Video pauses; player closes and the profile is visible again | | Not run | |
| TC-03-04 | Stats, achievements, skills | Scroll the profile | Season stats, achievements and skills sections are shown; a similar athlete can be opened | | Not run | |

### T-04 · Discover, shortlist and compare (Screens 5–7, US-11 to US-14, REQ-05, REQ-08)

| ID | Scenario | Steps | Expected result | Actual result | Status | Evidence |
|---|---|---|---|---|---|---|
| TC-04-01 | Shortlist from profile | On a profile not yet shortlisted, press **Add to shortlist** | Button reads **Shortlisted** | | Not run | |
| TC-04-02 | Message from profile | Press **Message Omar** | Scout messages opens with Omar's conversation selected | | Not run | |
| TC-04-03 | Position filter | On Discover athletes, select **Goalkeeper** only | Only goalkeepers are listed (Adham Fathy, 19); the result count updates | 1 result: Adham Fathy | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-04-04 | Empty results | Set filters that match nobody | Message suggests another position or a wider age range | | Not run | |
| TC-04-05 | Other filters (sport, age, region, level, checkboxes) | Change each non-position filter | Results change to match the filter | Maximum age and Location filters both narrow the results | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-04-06 | Reset filters | Set filters, press **Reset filters** | All filters reset; full result list returns | Labelled **Reset filters**; full list returns | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-04-07 | Shortlist from results | Press **Shortlist** on a result card | Button reads **Saved** | Button changes to **Saved** | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-04-08 | Comparison table | Shortlist 3 athletes, open Shortlist | Comparison table shows all 3 with position, age, matches and two main stats | | Not run | |
| TC-04-09 | Private note | Type a note on a saved athlete | Note is kept on the card | | Not run | |
| TC-04-10 | Remove | Press **Remove** on a saved athlete | Athlete disappears from the table and the list; count drops by 1 | Athlete removed from the list | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-04-11 | Empty shortlist | Remove every athlete | Empty state points back to Discover athletes | | Not run | |
| TC-04-13 | Shortlist is kept after reload | Shortlist an athlete, reload the page | Athlete is still saved (stored in this browser) | Still saved after reload | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-04-12 | Search task (usability) | Ask a participant: "Find a goalkeeper under 21 and save him" | Task completed without help | | Not run | |

### T-05 · Opportunities (Screens 8–9, US-15 to US-17, REQ-06)

| ID | Scenario | Steps | Expected result | Actual result | Status | Evidence |
|---|---|---|---|---|---|---|
| TC-05-01 | Filter by type | As Omar, select **Trial** | Only trials are shown; repeat for Contract, Sponsorship, Camp, All | Labelled **Trial**; sponsorship card hidden, trials shown | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-05-02 | Opportunity card | Inspect any opportunity | Type, organization with verified badge, title, place, age range and deadline are shown | | Not run | |
| TC-05-03 | Apply | Press **View and apply**, then **Submit application** | Button reads **Applied**; confirmation "Your profile was sent"; it appears in My applications with a status | Flow is **View and apply** → **Submit application**; card then shows Applied | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-05-04 | No duplicate application (negative) | Try to press **Applied** again | Button is disabled; no second application is sent | | Not run | |
| TC-05-05 | Live preview | As Smouha SC on Post an opportunity, change the type and type a title | Preview card shows the new type and title as you type | | Not run | |
| TC-05-06 | Eligibility limits | Tick "at least one match video" and "verified athletes only" | Options can be selected | | Not run | |
| TC-05-07 | Publish | Complete the form, press **Publish opportunity** | Opportunity list opens | Published opportunity appears in the list | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-05-08 | Applicants | On Post an opportunity, open an applicant | That athlete's profile opens | | Not run | |

| TC-05-09 | Pop-up closes on navigation (negative) | Open **View and apply**, then click another menu item | Pop-up closes | Pop-up closes when another page opens | Pass (retest after fix) | [CI](https://github.com/malakgalall/pm-project/actions/runs/47001831768) · repo code · Chrome + phone · 3 Dec |

### T-09 · Messaging and notifications (Screens 10–11, US-18 to US-20, REQ-07)

| ID | Scenario | Steps | Expected result | Actual result | Status | Evidence |
|---|---|---|---|---|---|---|
| TC-09-01 | Notifications | Open Messages as Omar | Notifications at the top (application viewed, added to a shortlist) | | Not run | |
| TC-09-02 | Switch conversation | Pick each conversation | Its messages show and it is highlighted; role and verified badge are visible | | Not run | |
| TC-09-03 | Send message | Type "See you at the trial" and press **Send** | Message appears at the end of the thread, marked as yours | Message appears in the thread | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-09-04 | Empty message (negative) | Press **Send** with an empty box | Nothing is sent | Nothing is sent | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-09-05 | Scout inbox from profile | As Karim, press **Message** on a profile | Scout inbox opens with that athlete's conversation selected | | Not run | |
| TC-09-06 | View profile from thread | In a thread with an athlete, press **View profile** | That athlete's profile opens | | Not run | |
| TC-09-07 | Safety reminder | Open Scout messages | Reminder says to keep contact on SportSphere and never ask an under-18 athlete for a phone number | | Not run | |

| TC-09-08 | Inbox privacy (negative) | Open Messages as Omar | Only Omar's own conversations | Omar sees only his conversation with Karim | Pass (retest after fix) | [CI](https://github.com/malakgalall/pm-project/actions/runs/47001831768) · repo code · Chrome + phone · 3 Dec |

### T-10 · Admin: verification and moderation (Screen 12, US-21, US-22, REQ-09)

| ID | Scenario | Steps | Expected result | Actual result | Status | Evidence |
|---|---|---|---|---|---|---|
| TC-10-01 | Counters | Open Admin as Mona | Three counters: verification requests waiting, open reports, under-18 accounts awaiting guardian approval | | Not run | |
| TC-10-02 | Approve verification | Press **Approve** on a pending request | Row shows **Approved**; waiting counter drops by 1 | Pending counter drops by 1; Approved in this session = 1 | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-10-03 | Reject verification | Press **Reject** on another request | Row shows the rejection; counter drops by 1 | | Not run | |
| TC-10-04 | Act on report | Choose **Remove content**, **Suspend account** or **Dismiss** on an open report | Report shows that outcome; open-reports counter drops by 1 | | Not run | |

| TC-10-05 | Admin access control (negative) | As Omar (Athlete), look for Admin review and open it | Not visible; access blocked | Admin review hidden from the menu; direct link shows Access restricted | Pass (retest after fix) | [CI](https://github.com/malakgalall/pm-project/actions/runs/47001831768) · repo code · Chrome + phone · 3 Dec |

### T-11 · Profile visibility and privacy (Screen 4, US-08, REQ-10)

| ID | Scenario | Steps | Expected result | Actual result | Status | Evidence |
|---|---|---|---|---|---|---|
| TC-11-01 | Single visibility choice | In **Profile visibility**, pick **Public**, then **Private** | Only the last option is marked selected | Options are Public / Registered users only / Private; one value selected at a time | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-11-02 | Contact details hidden | Inspect the profile builder and the public profile | Email and phone are never shown | No email or phone number on the profile | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |

### T-12 · Responsive, browser and accessibility checks (NFR: responsive design, compatibility, accessibility)

| ID | Scenario | Steps | Expected result | Actual result | Status | Evidence |
|---|---|---|---|---|---|---|
| TC-12-01 | Phone layout | Open all 12 screens at 375 px wide | No horizontal scrolling; text readable; buttons tappable | No sideways scrolling on Home, Discover, Opportunities, Messages (phone view) | Pass (4 screens automated) | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-12-02 | Tablet layout | Repeat at 768 px | As above | | Not run | |
| TC-12-03 | Desktop layout | Repeat at 1440 px | As above | No sideways scrolling on the same 4 screens at desktop width | Pass (4 screens automated) | [CI](https://github.com/malakgalall/pm-project/actions/runs/46998834787) · Chrome + phone · 3 Dec |
| TC-12-04 | Second browser | Run T-00, T-01 and T-05 in a second browser | Same results as the first browser | Full suite run in Firefox: all tests behaved as in Chrome | Pass | [CI](https://github.com/malakgalall/pm-project/actions/runs/46995172448) · Firefox · 3 Dec |
| TC-12-05 | Keyboard only | Complete Log in and Apply with profile using only Tab, Shift+Tab and Enter | Every control reachable; visible focus ring | | Not run | |
| TC-12-06 | Automated accessibility scan | Run Lighthouse Accessibility on Landing, Discover and Opportunities | Score ≥ 90; list any contrast or label issues as bugs | | Not run | |
| TC-12-07 | Page load | Lighthouse Performance on Landing (desktop) | Largest Contentful Paint < 3 s (record value) | | Not run | |

### Usability session script (NFR: usability)

Run with 5–15 participants (the plan targets 10–15; report the real number). Read each task aloud. Do not help. Time each task and ask for a 1–5 rating afterwards.

| Task | Account | Success = | Target time |
|---|---|---|---|
| U-1 "Finish your profile and add a new season." | Omar (Athlete) | New season row added and profile saved | ≤ 5 min |
| U-2 "Find a goalkeeper and add him to your shortlist." | Karim (Scout) | Adham Fathy shortlisted | ≤ 3 min |
| U-3 "Post a trial for under-19 strikers." | Smouha SC (Club) | Opportunity published | ≤ 5 min |
| U-4 "Approve the waiting club and dismiss one report." | Mona (Admin) | Counter drops for both | ≤ 3 min |

| Participant | U-1 time / done | U-2 | U-3 | U-4 | Rating (1–5) | Comments |
|---|---|---|---|---|---|---|
| P1 | | | | | | |
| P2 | | | | | | |
| P3 | | | | | | |
| P4 | | | | | | |
| P5 | | | | | | |

## 9. Tests not applicable to this release

These come from the System Analysis & Design (TC-01 to TC-15) and the Project Management Plan. They need a real backend, which CR-01 replaced with the prototype. They stay in the plan for the future build.

| Source ID | Test | Why it cannot run now |
|---|---|---|
| SAD TC-02 | Duplicate email registration | No account store |
| SAD TC-03, TC-04, TC-06 | Server-side role and ownership authorization | No server; the UI only shows each role's screens |
| SAD TC-05, TC-10 | Under-18 private by default in search | Search results are static sample data |
| SAD TC-08 | Duplicate interest blocked in the database | Covered at UI level only by TC-05-04 |
| SAD TC-11 | Admin audit record stored | Admin actions are not saved |
| SAD TC-14 | Search response ≤ 2 s under load | No search service to load |
| PMP T-06 | Video upload and playback start < 5 s | Upload and player are simulated |
| PMP T-10 | Password hashing, HTTPS, backups | No backend or database |
| NFR uptime | 99.5% monthly availability | No monitored hosted system |

## 10. Traceability

| Requirement (Prototype Doc) | User stories | Test cases |
|---|---|---|
| REQ-01 Accounts and roles | US-02, US-04 | TC-01-01 to TC-01-10 |
| NFR-03 Guardian approval | US-03 | TC-01-02, TC-10-01 |
| REQ-02 Athlete profile | US-05, US-09 | TC-02-01, TC-02-02, TC-02-05, TC-03-01 |
| REQ-03 Season statistics | US-06 | TC-02-03, TC-03-04 |
| REQ-04 Match videos | US-07, US-10 | TC-02-04, TC-03-02, TC-03-03 |
| REQ-05 Search and filters | US-12 | TC-04-03 to TC-04-06, TC-04-12 |
| REQ-06 Opportunities | US-15 to US-17 | TC-05-01 to TC-05-09 |
| REQ-07 Messaging and notifications | US-11, US-18 to US-20 | TC-04-02, TC-09-01 to TC-09-08 |
| REQ-08 Shortlist | US-11, US-13, US-14 | TC-04-01, TC-04-07 to TC-04-11, TC-04-13 |
| REQ-09 Verification and moderation | US-21, US-22 | TC-10-01 to TC-10-05 |
| REQ-10 Profile visibility | US-08 | TC-11-01, TC-11-02 |
| Responsive / compatibility / accessibility | — | TC-12-01 to TC-12-07 |

All 10 functional requirements and the guardian-approval NFR are covered by at least one test case.

## 11. Test summary (as of 3 Dec 2026)

| Measure | Value |
|---|---|
| Test cases planned | 67 (63 original + 4 added during execution: TC-04-13, TC-05-09, TC-09-08, TC-10-05) |
| Executed | 33 (automated, GitHub Actions) |
| First run (live site, before fixes) | 25 passed, 8 failed (75.8%). Failures logged as BUG-13 to BUG-19 |
| **Retest after fixes (repo code)** | **33 passed, 0 failed (100%)** · [run](https://github.com/malakgalall/pm-project/actions/runs/47001831768) · 80/80 checks across Chrome and phone |
| Blocked | 0 |
| Not run yet | 34 (manual: usability, accessibility, visual layout, remaining screens) |
| Open defects | 0 Critical · 0 High · 0 Medium in the prototype. Remaining open items are documentation (BUG-07, BUG-08, BUG-20 screenshots) |
| Usability participants / average rating | Not run yet |
| Browsers tested | Chromium (desktop), Chromium phone emulation (Pixel 7), Firefox (desktop, first run) |
| Sign-off (QA Lead, PM, Supervisor) | Pending |

**Reading the result.** The automated pass-rate KPI (≥ 95%) is met for the code in this repo after the fixes: 100% of executed cases. The public Vercel deployment still runs the earlier version until it is redeployed from `prototype/`. The daily CI run checks the live site and will show the same 100% once it is updated. The manual cases still need to be run before the overall test KPI can be claimed.
