# ScribeMatch — Production-Grade Accessible Exam Scribe Coordination

An accessible web application prototype matching students who need an exam scribe (reader/writer) with volunteer scribes, built from the P0, P1, and P2 requirements in the ScribeMatch PRD.

## Visual Direction: Desert Sand

ScribeMatch uses an earthy, calm, and reassuring **Desert Sand** palette derived from natural stone and sand tones, ensuring a welcoming environment for students, guardians, and volunteers while meeting WCAG 2.2 AA contrast standards:

- **Warm ivory (`#FFF6E8`) & Pale sand (`#F4D9B6`)**: Used for page canvases, card backgrounds, and surface containers.
- **Deep espresso (`#3E2A1F`)**: Used for body text, headings, navigation, and high-contrast surfaces (maintaining > 12:1 contrast against warm ivory).
- **Warm brown (`#6B4426`)**: Used for secondary controls, supporting borders, and muted copy.
- **Terracotta (`#A0673A`)**: Used for primary action buttons, selected states, and important links.
- **Sand (`#D9A870`)**: Used for highlights, subtle borders, and gentle emphasis.

Includes a persistent **High-Contrast Theme** toggle, root text-scale adjuster (Normal, Large, Extra Large), and bilingual UI support (English & Hindi).

## What Is Implemented (P0, P1 & P2 Scope)

### P0 Core Workflows
- **Onboarding & Role Selection (`src/components/OnboardingScreen.tsx`)**: Demo sign-in screen replacing Amplify Auth, supporting **Student** (with an explicit parent/guardian option for students under 18), **Volunteer Scribe** (requiring 18+ confirmation and venue-only meeting agreement), and **Coordinator**.
- **Demo Mode Banner & Role Switcher (`src/App.tsx`)**: Clearly labelled demo mode bar allowing instant switching between Student, Volunteer, and Coordinator views, switching between seeded demo accounts, resetting demo data, and triggering an error state to verify error handling.
- **Student Flow**:
  - **Create Exam Request (`src/components/CreateRequestForm.tsx`)**: Accessible form with visible `<label>`s, `aria-describedby`-linked error messages, live error summary, guardian-managed toggle, and preserved inputs on failure.
  - **My Requests (`src/components/StudentRequestsView.tsx`)**: Lists the student's requests, status labels, claim counts, and in-app alerts.
  - **Review & Accept Claims (`src/components/RequestDetailView.tsx`)**: Candidates ranked using Section 9 weights with plain-text fit explanations. Accepting a claim sets the request to `matched`, marks one remaining pending claim as `standby`, declines others, and reveals counterparty contact details **only** to the matched pair. Includes request cancellation with a required reason.
- **Volunteer Flow**:
  - **Browse & Filter Open Requests (`src/components/VolunteerBrowseView.tsx`)**: Filter by city, language, subject, and date range, with inline conflict warnings, availability match highlights, and plain-text fit summaries.
  - **Claim & Conflict Prevention (`src/components/RequestDetailView.tsx`, `src/logic/claims.ts`)**: Enforces hard filters (language match, future open slot, no overlapping accepted slot). Attempts to claim an overlapping slot are blocked with a clear, readable message announced via `aria-live`.
  - **My Schedule & Withdraw (`src/components/ScheduleView.tsx`)**: Highlights upcoming matches within 7 days, reveals matched contact details, allows withdrawing with a required reason, and provides a `.ics` calendar download (`src/utils/icsDownload.ts`).
- **Accessibility, Privacy & Installability**:
  - Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`), one `<h1>` per screen, "Skip to main content" link, `>= 44px` touch targets, `aria-live` polite/assertive announcements, no color-only status signaling, and a persistent **High-Contrast Theme** toggle.
  - Coordination-tool disclaimer, no sensitive documents (no ID numbers, disability certificates, or medical details), a **Report a problem** flow on match/request detail pages, and **Account & Data Deletion** (`src/components/ActionModals.tsx`).
  - Installable **Progressive Web App (PWA)** configured with `vite-plugin-pwa`, Web App Manifest (`standalone` display), `192x192` / `512x512` / maskable / iOS touch icons, offline connectivity notice, and in-app install prompt (`src/components/PWAControls.tsx`).

### P1 Features (Items 10–15)
- **P1 #10 — Automatic Standby Scribe Promotion (`src/logic/claims.ts`, `src/data/repository.ts`)**: When an accepted volunteer withdraws with a required reason, the earliest eligible `standby` scribe (having no overlapping accepted exam slot) is automatically promoted to `accepted`, keeping the request `matched`, transferring contact reveal, and alerting both student and promoted scribe in-app (falling back to `open` if no eligible standby exists).
- **P1 #11 — Match Ranking with Plain-Text Explanations**: Candidates and open requests display Section 9 fit scores alongside plain-text reason breakdowns and explicit organization verification status.
- **P1 #12 — Volunteer Verification & Coordinator Dashboard (`src/components/CoordinatorDashboardView.tsx`)**: Coordinator role (`Ms. Das (Demo Coordinator)`, partner org `Lighthouse Volunteer Network (Demo Org)`) approves or revokes volunteer verification badges.
- **P1 #13 — Post-Exam Completion & Structured Feedback (`src/components/RequestDetailView.tsx`, `src/data/repository.ts`)**: Matched students or accepted volunteers can mark an exam `completed`, which increments `completed_exams_count`, immediately removes counterparty contact details from view per Section 12 privacy rules, and unlocks structured feedback (`on_time`, `followed_instructions`, `would_work_again`).
- **P1 #14 — Language Switcher (`src/i18n/strings.ts`)**: Centralized UI string catalog supporting English (`en`) and Hindi (`hi`) with `localStorage` persistence and `<html lang>` sync.
- **P1 #15 — Adjustable Text Size (`src/index.css`, `src/App.tsx`)**: Root font-size scaling (`Normal` 100%, `Large` 112.5%, `Extra Large` 125%) persisted in `localStorage` alongside the High-Contrast theme toggle.

### P2 Features (Items 16–18) & Full-Stack Backend
- **P2 #16 — Volunteer Availability Windows & Matching Alerts (`src/components/VolunteerAvailabilityView.tsx`, `src/logic/availability.ts`)**: Volunteers can save recurring day/time/city availability windows with `"Notify me of matching requests"` enabled. Posting a matching request automatically dispatches an in-app alert to matching volunteers and highlights matching open requests on Browse.
- **P2 #17 — Organization Dashboard Enhancements (`src/components/CoordinatorDashboardView.tsx`)**: Adds deadline urgency filters (`All`, `Urgent <= 72h`, `Within 7 days`), local verified-scribe coverage counts per unfilled request, and a Safety & Problem Reports review queue.
- **P2 #18 — Zero-Cost Reminder Guardrails (`src/components/ScheduleView.tsx`, `src/components/VolunteerAvailabilityView.tsx`)**: Keeps `.ics` and in-app reminders free (`$0`) while exposing an opt-in email reminder preference disabled by default until production free-tier limits are verified.
- **Express + SQLite Persistent Backend (`server.ts`, `server/api.ts`, `server/auth.ts`, `server/db.ts`)**:
  - Real REST API under `/api/*` backed by persistent SQLite (`data/scribematch.sqlite` via `node:sqlite`) using parameterized SQL statements and cascading foreign keys.
  - Stateless HMAC-SHA256 Bearer token authentication (`POST /api/auth/session`) stored strictly in JS memory, enforcing ownership/role authorization (`401`/`403`) across all protected routes.
  - Serialized `BEGIN IMMEDIATE` transactions blocking concurrent double-booking on overlapping accepted slots (`409 Conflict`) and gating `contact_details` strictly while `status === 'matched'`.
  - Production PostgreSQL / AWS Amplify migration script with GIST overlap exclusion constraints and Row-Level Security (RLS) policies in `backend/postgres_amplify_rls.sql`.
- **Unit & Backend Integration Tests (`src/logic/rules.test.ts`, `server/backend.test.ts`, `src/data/repository.test.ts`)**: Covers pure rules, HTTP `401`/`403`/`409` enforcement, SQLite disk persistence, US-7 cross-user isolation, and repository contracts.

## What Is Simulated vs. Live

- **Live in This Build**: Full Express backend (`server.ts`), SQLite persistence (`data/scribematch.sqlite`), Bearer session tokens, server-side authorization and contact-detail gating, atomic transactions, and PostgreSQL RLS reference DDL (`backend/postgres_amplify_rls.sql`).
- **Demo / Offline Boundaries**:
  - **Sign-In UI**: `POST /api/auth/session` signs into seeded demo accounts (`src/data/seed.ts`) instead of an external OAuth/Cognito provider.
  - **Outbound Messaging**: Alerts are persisted in the SQLite `in_app_alerts` table; no external SMS, push, or paid email providers are called.

## Functions in `src/data/repository.ts` (Frontend API Boundary)

All UI components call async functions in `src/data/repository.ts` over `/api/*`, preserving clean signatures if you later swap the backend to AWS Amplify Data API (`backend/postgres_amplify_rls.sql`):

1. `listDemoProfiles(role?)` / `getProfileById(profileId)` / `updateDemoProfileSafeguards(profileId, patch, requesterId?)`
2. `listOpenRequests(filters?, viewerVolunteerId?)` / `listStudentRequests(studentId, requesterId?)` / `getRequestDetail(requestId, viewerId)`
3. `createRequest(studentId, input)` / `cancelRequest(requestId, studentId, reason)`
4. `claimRequest(requestId, volunteerId, eligibilityConfirmed)` / `acceptClaim(claimId, studentId)` / `declineClaim(claimId, studentId)` / `withdrawClaim(claimId, volunteerId, reason)`
5. `markRequestCompleted(requestId, userId)` / `submitFeedback(requestId, fromUserId, input)`
6. `getCoordinatorOverview(coordinatorId)` / `setVolunteerVerification(volunteerId, coordinatorId, verified)`
7. `listAvailabilityWindows(volunteerId, requesterId?)` / `createAvailabilityWindow(volunteerId, input)` / `setAvailabilityWindowNotify(windowId, volunteerId, notifyMatching)` / `deleteAvailabilityWindow(windowId, volunteerId)`
8. `getReminderPreferences(userId)` / `updateReminderPreferences(userId, emailOptIn)`
9. `getMySchedule(userId, role, requesterId?)` / `listMyAlerts(userId)` / `dismissAlert(alertId, userId?)`
10. `reportProblem(input)` / `deleteAccountAndData(userId, requesterId?)` / `resetDemoStore()`

## Assumptions & PRD Ambiguities Noted

1. **Adjacent Exam Slots**: Assumed back-to-back slots whose boundary touches exactly (e.g., `09:30–12:30` and `12:30–15:30`) do **not** overlap in `doTimeSlotsOverlap`. In a real rollout, venues may require a travel/buffer margin (e.g., 30–60 minutes) between exams.
2. **Standby Eligibility on Automatic Promotion (P1 #10)**: When an accepted scribe withdraws, a `standby` volunteer might have accepted another overlapping exam in the meantime. `withdrawClaim` checks `doTimeSlotsOverlap` against the standby scribe's active accepted slots before promoting; if conflicted, the request re-opens to `open` and notifies the student instead of breaking the overlap invariant.
3. **Distance Signal in Soft Ranking (Section 9)**: The SQL schema in Section 11 stores `city` and `venue_city` without latitude/longitude coordinates. For the 25-point "Distance to venue" ranking signal, `calculateMatchScore` awards full points when `volunteer.city === request.venue_city` and 0 points otherwise.
4. **Contact Details Removal Timing (Section 12)**: Section 12 specifies contact details are removed from view after the exam is `completed`. In `server/db.ts`, contact details are revealed strictly while `request.status === 'matched'` and hidden when `open`, `cancelled`, or `completed`.
5. **Email Reminders Cost Guardrail (P2 #18)**: To ensure `$0` cost and zero external API calls, email reminders are stored as an opt-in preference (defaulting to `false`) while `.ics` files and in-app alerts handle all reminders directly.

## Accessibility Audit Findings (Section 13)

- **Automated DOM & Contrast Verification (Headless Chromium)**:
  - Verified all primary screens (`Onboarding`, `Student Requests`, `Create Exam Request`, `Browse Open Requests`, `My Availability`, `My Schedule`, `Request Detail`, and `Coordinator Dashboard`) in both desktop (`1440x900`) and mobile (`390x844`) viewports, plus High-Contrast mode and English/Hindi localization.
  - Confirmed strictly 1 `<h1>` landmark and 1 `<main>` landmark per screen, zero unlabeled form controls (`<label>` or `aria-label`), zero unnamed buttons, `>= 44px` interactive targets, and zero horizontal overflow.
- **Keyboard & Screen-Reader Flows**:
  - Verified full Tab / Shift+Tab / Enter / Escape keyboard flow across onboarding, request creation (with error focus management and `aria-describedby`), claim acceptance/withdrawal dialogs, and account deletion confirmation.
  - Polite and assertive `aria-live` regions announce claim conflicts, standby promotions, problem reports, theme/text-size toggles, and account deletion.

## Running Locally & Tests

```bash
npm install
npm run dev
npx --yes tsx --test src/logic/rules.test.ts server/backend.test.ts src/data/repository.test.ts
npm run build && npm start
```


