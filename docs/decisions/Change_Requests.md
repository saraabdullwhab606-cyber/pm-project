# SportSphere — Change Request Log (update)

Continues the Change Request Register in the Project Management Plan §12.2. Entries record what changed and why. **A change is approved only when the supervisor's decision and date are filled in.**

| ID | Change | Reason | Impact | Status |
|---|---|---|---|---|
| CR-01 | Deliver a clickable prototype plus documentation instead of source code | Fit the DEPI timeline; focus on design and PM deliverables | No backend: persistence, real auth, video upload and performance/security NFRs move to a future build (Test Plan §9) | Approved by supervisor (recorded in Prototype Documentation, 26 Nov 2026) |
| CR-05 | Rebaseline the schedule to the DEPI deadlines: testing, reports and presentation due **4 Dec 2026** instead of M4 = 27 Dec 2026 and M5 = 10 Jan 2027 | The PMP calendar was a planning assumption (PMP §5.1); the official DEPI date for *Final Presentation & Testing & Reports* is 4 Dec 2026 | Formal testing window compressed from W9–W10 to 2–4 Dec; usability sample likely below the 10–15 target, reported as a limitation | **Pending supervisor approval**. Decision: ____ Date: ____ |
| CR-06 | Adopt the Prototype Documentation's IDs (REQ-01 to REQ-10, T-00 to T-12) as the testing baseline, with the mapping in Technical Documentation §3 | Three documents used different requirement and test IDs (BUG-06, BUG-07) | PMP §10.4 test table to be updated to match | **Pending supervisor approval**. Decision: ____ Date: ____ |
| CR-03 | Final role set: Athlete, Coach, Club, Scout, Sponsor, Admin as built in the prototype. Health & Performance Professional is deferred to a future build | The SAD's 5-role model and the prototype differ (BUG-08) | SAD §3.3 roles to be noted as superseded for this release | **Pending supervisor decision** (open since PMP v1.0) |

## Deliverable numbering used in the final submission

| DEPI phase | Deliverable(s) in the repo |
|---|---|
| Project Planning & Management | Project Management Plan (.docx and .pdf) |
| Requirements Gathering, System Analysis & Design | System Analysis & Design v1.0 |
| Implementation (replaced by CR-01) | Interactive prototype + Prototype Documentation |
| Testing & Quality Assurance | `docs/testing/` (test plan, test cases, bug reports) + `tests/` (automated tests, CI) |
| Final Presentation & Reports | `docs/User_Manual.md`, `docs/Technical_Documentation.md`, presentation |
