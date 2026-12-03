# SportSphere — Technical Documentation

| Field | Value |
|---|---|
| Deliverable | DEPI Guidelines §10 Final Presentation & Reports: Technical Documentation (system architecture, database schema, API documentation) |
| Version / date | v1.0, 2 December 2026 |
| Sources | *System Analysis & Design v1.0* (SAD, 6 Nov 2026), *Prototype Documentation* (26 Nov 2026), *Project Management Plan v1.0* (16 Oct 2026) |
| Status labels | **Delivered**: exists in the delivered prototype. **Proposed**: designed for the future build, not implemented. |

---

## 1. System overview

SportSphere is a **mobile-first responsive web platform** that connects athletes with clubs, coaches, scouts and sponsors, with an admin role for verification and moderation.

### 1.1 What was delivered (change request CR-01)
The supervisor approved CR-01: deliver a **clickable prototype plus documentation instead of source code**. The delivered system is therefore:

| Item | Status |
|---|---|
| Interactive prototype, 12 screens and 4 role journeys | **Delivered**: source in [`prototype/`](../prototype/), public copy at <https://sportsphere-liard.vercel.app/> |
| Sample data (athletes, clubs, opportunities, messages) | **Delivered**: invented, held in the page |
| Backend API, database, authentication, file storage | **Proposed**: designed in this document and the SAD |

## 2. Architecture

### 2.1 Architecture style
**Proposed:** a three-layer client/server architecture with a **modular monolith** application layer (SAD §6). This keeps the system simple for a small team while separating responsibilities. Microservices were rejected as unnecessary operational complexity for this scope.

```mermaid
flowchart TB
    subgraph Client["Presentation layer: responsive web UI"]
        UI["12 role-aware screens<br/>(Athlete · Scout/Coach/Sponsor · Club · Admin)"]
    end

    subgraph App["Application layer: modular monolith (REST API over HTTPS)"]
        AUTH["Auth & Accounts<br/>register · login · lockout · guardian consent"]
        PROF["Profiles<br/>athlete profile · stats · videos · visibility"]
        DISC["Discovery<br/>athlete search & filters · shortlist"]
        OPP["Opportunities<br/>post · browse · apply · applicants"]
        MSG["Messaging & Notifications"]
        ADM["Admin<br/>verification · moderation · audit"]
        RBAC["Cross-cutting: role + ownership checks,<br/>validation, safe errors, audit events"]
    end

    subgraph Data["Data layer"]
        DB[("Relational database")]
        FS[("Video/object storage")]
    end

    UI -->|HTTPS / JSON| AUTH & PROF & DISC & OPP & MSG & ADM
    AUTH & PROF & DISC & OPP & MSG & ADM --- RBAC
    AUTH & PROF & DISC & OPP & MSG & ADM --> DB
    PROF --> FS
```

### 2.2 Prototype architecture (delivered)

```mermaid
flowchart LR
    B["User's browser"] -->|HTTPS| V["Vercel static hosting<br/>sportsphere-liard.vercel.app"]
    V --> P["Single-page prototype<br/>screens + in-memory sample data"]
```

The prototype has no server logic. It uses hash routes (`#/login`, `#/dashboard`, `#/discover`, `#/opportunities`, `#/post-opportunity`, `#/edit-profile`, `#/athlete-profile`, `#/shortlist`, `#/messages`, `#/scout-messages`, `#/admin`). State such as shortlists, notes and applications is kept in the browser's local storage, so it survives a reload but is never shared between devices.

### 2.3 Prototype source code (delivered)

| File | Purpose |
|---|---|
| `prototype/index.html` | Single page that loads the app |
| `prototype/assets/app.js` | All screens, sample data, routing (`#/…`), role rules and interactions (vanilla JavaScript, no framework) |
| `prototype/assets/app.css` | Styles, including phone and tablet layouts |
| `prototype/netlify.toml`, `_redirects` | Static hosting settings |

**Role rules (`app.js`):** `startRoute()` picks each role's first screen, `canPost()` limits posting to organisations and admins, and `allowed(route)` blocks Admin review for non-admins. Conversations store their two `members`, and `myConversations()` shows a user only their own.

**Run locally:** `npx http-server prototype -p 8080`, then open <http://localhost:8080>. No build step is needed.

### 2.4 Modules and responsibilities

| Module | Responsibilities | Screens | Requirements |
|---|---|---|---|
| Auth & Accounts | Register with a role, log in, lock after 5 failed attempts for 15 min, password reset, guardian approval for under-18s | 1–3 | REQ-01, NFR-02, NFR-03 |
| Profiles | Athlete basics, season stats, match videos (MP4/MOV, ≤100 MB, ≤5), visibility | 4–5 | REQ-02, REQ-03, REQ-04, REQ-10 |
| Discovery | Athlete search and filters, shortlist, private notes, comparison | 5–7 | REQ-05, REQ-08 |
| Opportunities | Post (trial, contract, sponsorship, camp), eligibility rules, browse, apply once, application status, applicants | 8–9 | REQ-06 |
| Messaging | Conversations between athletes and talent seekers, notifications | 10–11 | REQ-07 |
| Admin | Verify organizations, act on reports, record audit trail | 12 | REQ-09 |

### 2.5 Security and privacy design
- Authorization is enforced **on the server** (role and resource ownership), not only by hiding buttons. For example, a club may edit only its own opportunities.
- Passwords are stored as salted hashes (e.g. bcrypt or Argon2), never in plaintext. HTTPS is used everywhere.
- **Under-18 profiles are private by default**, and the account needs guardian approval. Exact date of birth is avoided where an age band is enough.
- **Email and phone are never exposed** on profiles. All contact happens through in-platform messaging.
- Only verified organizations can contact athletes.
- Every admin verification or moderation action records the admin, target, action, reason and timestamp.
- Out of scope by design: medical records, diagnosis, payments and AI prediction.

## 3. Requirements mapping

The three project documents number requirements differently (see BUG-07). This table is the single cross-reference.

| Prototype ID | Capability | SAD | PMP |
|---|---|---|---|
| REQ-01 | Accounts and roles, login | FR-01, FR-02, FR-03 | FR-01, FR-02 |
| REQ-02 | Athlete profile | FR-04 | FR-03 |
| REQ-03 | Season statistics | FR-04 (part) | FR-04 |
| REQ-04 | Match videos | — (not in SAD) | FR-06 |
| REQ-05 | Athlete search and filters | — (SAD FR-07 covers opportunity search only) | FR-08 |
| REQ-06 | Opportunities: post, browse, apply | FR-06 to FR-11 | FR-09, FR-10, FR-11 |
| REQ-07 | Messaging and notifications | — | FR-12, FR-13 |
| REQ-08 | Shortlist and compare | — | FR-14 |
| REQ-09 | Verification and moderation | FR-13, FR-14, FR-15 | FR-16 |
| REQ-10 | Profile visibility | FR-05 | FR-07 |
| NFR-03 (Prototype) | Guardian approval for under-18s | NFR-07 | NFR-07 |

## 4. Database design

### 4.1 Entity-relationship diagram
The **core** entities come from SAD §7. The **extension** entities (marked ⊕) are needed by the prototype's features (stats, videos, shortlist, messaging, notifications, reports, guardian consent) and are proposed here to complete the model.

```mermaid
erDiagram
    USER ||--o| ATHLETE_PROFILE : has
    USER ||--o| CLUB_PROFILE : has
    USER ||--o| PROFESSIONAL_PROFILE : has
    USER ||--o{ OPPORTUNITY : owns
    OPPORTUNITY ||--o{ INTEREST : receives
    USER ||--o{ INTEREST : submits
    USER ||--o{ VERIFICATION_RECORD : "is target of"
    USER ||--o{ MODERATION_ACTION : "performs (admin)"
    ATHLETE_PROFILE ||--o{ SEASON_STAT : "has ⊕"
    ATHLETE_PROFILE ||--o{ VIDEO : "has ⊕"
    USER ||--o{ SHORTLIST_ENTRY : "saves ⊕"
    ATHLETE_PROFILE ||--o{ SHORTLIST_ENTRY : "is saved in ⊕"
    CONVERSATION ||--o{ MESSAGE : "contains ⊕"
    USER ||--o{ CONVERSATION_MEMBER : "joins ⊕"
    CONVERSATION ||--o{ CONVERSATION_MEMBER : "has ⊕"
    USER ||--o{ NOTIFICATION : "receives ⊕"
    USER ||--o{ REPORT : "files ⊕"
    USER ||--o| GUARDIAN_CONSENT : "needs if under 18 ⊕"
```

### 4.2 Core tables (from SAD §7.4)

| Table | Key columns | Notes |
|---|---|---|
| **USER** | `user_id` UUID PK; `email` VARCHAR(254) UNIQUE NOT NULL; `password_hash` VARCHAR(255) NOT NULL; `role` VARCHAR(32) CHECK; `account_status` (PENDING / ACTIVE / SUSPENDED); `age_band` (UNDER_18 / ADULT / UNKNOWN); `visibility` (PUBLIC / PRIVATE; forced PRIVATE for under-18); `created_at` | One primary role per account |
| **ATHLETE_PROFILE** | `user_id` PK/FK; `display_name` NOT NULL; `sport` NOT NULL; `skill_level`; `city`; `bio` VARCHAR(500) | Prototype also shows position, current club, strong foot, height and jersey number. Add these columns. |
| **CLUB_PROFILE** | `user_id` PK/FK; `club_name` NOT NULL; `sport_focus`; `city`; `about` | |
| **PROFESSIONAL_PROFILE** | `user_id` PK/FK; `professional_type` (COACH_STAFF / HEALTH_PERFORMANCE); `display_name`; `sport`; `credentials_summary`; `city`; `verification_status` NOT NULL | Not a clinical record |
| **OPPORTUNITY** | `opportunity_id` PK; `owner_user_id` FK (Club); `title` NOT NULL; `description` NOT NULL; `sport` NOT NULL; `category` (trial / contract / sponsorship / camp); `location_text`; `status` (Draft / Published / Paused / Closed / Archived); `deadline`; `created_at` | Prototype also needs `min_age`, `max_age`, `trial_date`, `positions`, `requires_video`, `verified_only` |
| **INTEREST** (= application) | `interest_id` PK; `opportunity_id` FK; `athlete_user_id` FK; `message`; `status` (Sent / Viewed / …); `created_at`; `reviewed_at` | **UNIQUE (opportunity_id, athlete_user_id)** blocks duplicate applications |
| **VERIFICATION_RECORD** | `verification_id` PK; `target_user_id` FK; `reviewer_admin_id` FK (Admin); `status`; `review_note`; `created_at`; `reviewed_at` | |
| **MODERATION_ACTION** | `moderation_id` PK; `admin_user_id` FK (Admin); `target_type`; `target_id`; `action`; `reason` NOT NULL; `created_at` | Audit trail |

### 4.3 Extension tables (proposed to support the prototype features)

| Table | Columns | Constraints |
|---|---|---|
| **SEASON_STAT** ⊕ | `stat_id` PK; `athlete_user_id` FK; `season` VARCHAR(9); `matches`; `goals`; `assists`; `minutes` | UNIQUE (athlete_user_id, season); values ≥ 0 |
| **VIDEO** ⊕ | `video_id` PK; `athlete_user_id` FK; `storage_key`; `title`; `format` (MP4 / MOV); `size_bytes`; `created_at` | size ≤ 100 MB; at most 5 per athlete (application rule) |
| **SHORTLIST_ENTRY** ⊕ | `owner_user_id` FK; `athlete_user_id` FK; `private_note` VARCHAR(500); `created_at` | PK (owner_user_id, athlete_user_id); note visible to owner only |
| **CONVERSATION** ⊕ | `conversation_id` PK; `created_at` | |
| **CONVERSATION_MEMBER** ⊕ | `conversation_id` FK; `user_id` FK | PK (conversation_id, user_id) |
| **MESSAGE** ⊕ | `message_id` PK; `conversation_id` FK; `sender_user_id` FK; `body` VARCHAR(2000) NOT NULL, non-empty; `sent_at` | Sender must be a member |
| **NOTIFICATION** ⊕ | `notification_id` PK; `user_id` FK; `type`; `payload` JSON; `read_at`; `created_at` | |
| **REPORT** ⊕ | `report_id` PK; `reporter_user_id` FK; `target_type`; `target_id`; `reason`; `note`; `status` (Open / Resolved); `created_at` | Resolution recorded in MODERATION_ACTION |
| **GUARDIAN_CONSENT** ⊕ | `athlete_user_id` PK/FK; `guardian_email`; `status` (Pending / Approved / Rejected); `decided_at` | Required when `age_band = UNDER_18` |

### 4.4 Integrity and normalization
- Target: **Third Normal Form**. Role-specific data lives in separate profile tables. No comma-separated lists, so `positions` should become an OPPORTUNITY_POSITION child table.
- Use **soft deletion/archiving** for accounts and opportunities that have related records.
- **Suggested indexes:** `USER(email)`, `USER(role, account_status)`, `OPPORTUNITY(status, sport, category)`, `OPPORTUNITY(owner_user_id)`, `INTEREST(opportunity_id, status)`, `ATHLETE_PROFILE(sport, city, skill_level)`, `MESSAGE(conversation_id, sent_at)`.

## 5. API documentation (proposed REST API)

> **Status: Proposed.** The prototype does not call an API. These endpoints come from the Prototype Documentation's per-screen design and SAD §12. Base path `/api`, JSON over HTTPS, authenticated with a session cookie or bearer token. All errors use `{ "error": { "code": "...", "message": "..." } }`.

### 5.1 Endpoint summary

| Method | Path | Who can call | Purpose | Screen |
|---|---|---|---|---|
| POST | `/api/auth/register` | Public | Create account with role (+ guardian email if under 18) | 2 |
| POST | `/api/auth/login` | Public | Log in; locks for 15 min after 5 failures | 3 |
| POST | `/api/auth/logout` | Signed in | End session | — |
| GET | `/api/athletes` | Scout, coach, club, sponsor | Search athletes. Query: `sport, position, minAge, maxAge, region, level, hasVideo, verifiedOnly, q, page` | 6 |
| GET | `/api/athletes/{id}` | Signed in (respects visibility) | Athlete public profile | 5 |
| PUT | `/api/athletes/{id}` | That athlete | Update basics and visibility | 4 |
| POST | `/api/athletes/{id}/stats` | That athlete | Add a season row | 4 |
| POST | `/api/athletes/{id}/videos` | That athlete | Upload video (multipart; MP4/MOV ≤ 100 MB; max 5) | 4 |
| GET | `/api/shortlist` | Scout, coach, club | List saved athletes with notes | 7 |
| POST | `/api/shortlist/{athleteId}` | Scout, coach, club, sponsor | Save athlete (optional `note`) | 5, 6 |
| DELETE | `/api/shortlist/{athleteId}` | Owner | Remove from shortlist | 7 |
| GET | `/api/opportunities` | Signed in | List. Query: `type, sport, page` | 8 |
| POST | `/api/opportunities` | Club, coach, scout, sponsor (verified) | Publish an opportunity | 9 |
| POST | `/api/opportunities/{id}/applications` | Athlete | Apply with profile (one per opportunity) | 8 |
| GET | `/api/conversations` | Signed in | List my conversations | 10, 11 |
| POST | `/api/conversations/{id}/messages` | Member of the conversation | Send a message | 10, 11 |
| GET | `/api/notifications` | Signed in | My notifications | 10, 11 |
| POST | `/api/reports` | Signed in | Report a profile or content | 5 |
| GET | `/api/admin/verification-requests` | Admin | Pending verification requests | 12 |
| PATCH | `/api/admin/verification-requests/{id}` | Admin | Approve or reject (`status`, `note`) | 12 |
| PATCH | `/api/admin/reports/{id}` | Admin | Resolve (`action`: remove_content / suspend_account / dismiss, `reason`) | 12 |

### 5.2 Key endpoints in detail

**POST `/api/auth/register`**
```json
// Request
{ "email": "omar@example.com", "password": "********", "role": "athlete",
  "sport": "Football", "dateOfBirth": "2009-04-12", "guardianEmail": "parent@example.com" }
// 201 Created
{ "userId": "8f1c…", "role": "athlete", "accountStatus": "PENDING_GUARDIAN" }
```
Errors: `400 VALIDATION_ERROR` (bad email or missing role field), `409 EMAIL_TAKEN`, `422 GUARDIAN_REQUIRED` (under 18 without a guardian email).

**POST `/api/auth/login`**
```json
{ "email": "omar@example.com", "password": "********", "keepLoggedIn": true }
// 200 OK
{ "userId": "8f1c…", "role": "athlete", "home": "/opportunities" }
```
Errors: `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `423 ACCOUNT_LOCKED` (with `retryAfterSeconds`).

**GET `/api/athletes?position=Goalkeeper&maxAge=21`**
```json
{ "total": 1, "page": 1,
  "results": [ { "id": "a12", "name": "Adham Fathy", "number": 1, "position": "Goalkeeper",
                 "age": 19, "city": "…", "club": "…", "verified": true,
                 "lastSeason": { "matches": "…", "stat1": "…", "stat2": "…" } } ] }
```
Under-18 and private profiles are excluded unless the caller is allowed to see them. Email and phone are never returned.

**POST `/api/opportunities/{id}/applications`**
```json
// 201 Created
{ "applicationId": "ap77", "status": "Sent" }
```
Errors: `403 NOT_ELIGIBLE` (age, video or verification rule not met), `409 ALREADY_APPLIED`, `410 OPPORTUNITY_CLOSED`.

**POST `/api/conversations/{id}/messages`**
```json
{ "body": "See you at the trial" }
// 201 Created
{ "messageId": "m901", "sentAt": "2026-12-02T10:15:00Z" }
```
Errors: `400 EMPTY_MESSAGE`, `403 NOT_A_MEMBER`, `403 ORG_NOT_VERIFIED` (unverified organization contacting an athlete).

**PATCH `/api/admin/verification-requests/{id}`**
```json
{ "status": "APPROVED", "note": "Club registration certificate checked" }
// 200 OK — also writes a MODERATION_ACTION / audit record
```

### 5.3 Common status codes
`200` OK · `201` Created · `400` Validation error · `401` Not signed in · `403` Role, ownership or eligibility denied · `404` Not found or not visible to you · `409` Conflict (duplicate) · `423` Locked · `500` Unexpected error (no stack traces returned).

## 6. Technology stack

| Layer | Delivered prototype | Recommended for the future build (to be confirmed by the team) |
|---|---|---|
| Frontend | Single-page web prototype | React or Next.js, responsive CSS |
| Hosting | **Vercel** (`sportsphere-liard.vercel.app`) | Vercel (frontend) |
| Backend | None | Node.js (Express/NestJS) or Django, as a modular monolith |
| Database | None (in-memory sample data) | PostgreSQL |
| File storage | None (simulated) | S3-compatible object storage for videos |
| Auth | None (demo accounts) | Session or JWT with bcrypt/Argon2 password hashing |
| Testing | Playwright end-to-end suite (`tests/`) | + unit and API tests; 70% coverage target |
| Version control | GitHub | GitHub with feature branches and pull-request review |

The SAD deliberately left the future stack TBC. The right-hand column is a recommendation only.

## 7. Deployment

### 7.1 Current (prototype)
Static deployment on Vercel. Before submission, confirm the link is public (BUG-12).

### 7.2 Proposed (future build)

```mermaid
flowchart LR
    U["Browser<br/>(phone / tablet / desktop)"] -->|HTTPS| FE["Frontend<br/>(Vercel)"]
    FE -->|HTTPS REST| API["Application server<br/>modular monolith"]
    API --> DB[("PostgreSQL<br/>daily backups")]
    API --> OBJ[("Object storage<br/>videos")]
    GH["GitHub repo"] -->|CI: tests on every PR| CI["CI pipeline"] -->|deploy main| FE & API
```

| Stage | Activity | Exit condition |
|---|---|---|
| Development | Build modules with synthetic data | Code reviewed; README setup steps work |
| Test / staging | Run automated and manual tests | Pass rate ≥ 95%; 0 open critical defects |
| Release | Set environment variables, HTTPS, migrations, backups, rollback plan | Checklist approved by PM/supervisor |
| Monitoring | Error logs; restore previous version on critical failure | Issue log, release notes |

Secrets are never committed. An `.env.example` with placeholders only is provided.

## 8. Known limitations

| Limitation | Reference |
|---|---|
| No backend: data is kept only in the browser's local storage, not shared between devices | (BUG-02 closed: data does persist per browser) |
| Video upload and playback simulated | BUG-03 |
| No real accounts, lockout or password reset | BUG-04 |
| Performance, security and uptime NFRs cannot be measured without a live system | Test Plan §9 |
| Role checks run in the browser only. A real build must enforce them on the server (NFR-05) | Design §2.4 |
| Health & Performance Professional role designed but not in the prototype | BUG-08 |
