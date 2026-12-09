# PRD: ScribeMatch — Finding Exam Scribes for Students Who Need Them

**Hackathon:** Amplify Your Ideas (AWS Builder Center)
**Category tag:** `#social-good` (education)
**Build window:** Dec 7, 2026 – Jan 15, 2027 (11:59 PM PST)
**Status:** Draft v1

---

## 1. One-liner

ScribeMatch is an accessible web app where students who need a scribe (writer or reader) for an exam post a request, and verified volunteers claim the slot, with conflict checks, backup scribes and reminders so no student arrives at an exam without support.

## 2. Problem

Students with visual impairments, and others with disabilities that make handwriting or reading difficult, are often permitted a scribe for exams. Finding one is the student's problem:

- Arrangements are made through scattered phone calls, WhatsApp groups and personal contacts.
- Scribes drop out late, or are double-booked, with no backup in place.
- Students in smaller towns or with fewer contacts have the fewest options.
- Volunteers who would help do not know who needs them, when or where.

A missed or last-minute scribe can cost a student an exam attempt.

## 3. Target users (name specific people)

**Primary — Meera, 17, Class 12 student with low vision.** Uses a phone screen reader and magnification, has board exams in two months, and her family has been asking around for a scribe. She wants: "Tell me, early, that someone reliable will be there, and who my backup is." *(Because students may be minors, see the safeguards in section 12.)*

**Secondary — Arjun, 21, college volunteer.** Has free mornings and wants to help, but does not know who needs a scribe for his subject and language.

**Tertiary — Ms. Das, disability-support coordinator at a school/college/NGO** (P1). Vets volunteers and sees unfilled requests for her students.

## 4. Goals and non-goals

**Goals**
1. A student can post a complete request in under 3 minutes, using only a screen reader if they choose.
2. Every open request is visible to suitable volunteers immediately, ranked by fit.
3. No volunteer can be double-booked; every matched request can have a standby scribe.
4. Both sides get reminders before the exam.
5. The app itself is fully usable by blind and low-vision users.
6. Runs inside the Amplify free tier.

**Non-goals (v1)**
- ScribeMatch does **not** certify scribes, grant exam permissions, or replace the rules of an exam board or institution. Those rules vary by country and exam body.
- No open-ended chat, voice or video calls. Contact is revealed only after acceptance.
- No payments, and no paid SMS or call alerts.
- No storing of government ID, disability certificates or medical details.
- No native mobile app. A responsive, installable web app only.

## 5. Hackathon requirements mapping

| # | Requirement (from the hackathon page) | How ScribeMatch meets it | Evidence to capture |
|---|---|---|---|
| 1 | Agent Toolkit: proof the Amplify skill was installed **and used** | Install the `aws-amplify` skill and build with a coding agent | Install screenshot, agent transcript, README note |
| 2 | Web app deployed on AWS Amplify, free tier | Hosting + Postgres + Auth + Data API on the Basic plan | Console screenshot showing plan and app |
| 3 | Live app at a public URL during judging | Production deploy, kept live through the Feb 2027 judging weeks | URL, uptime check |
| 4 | GitHub repo with README | Public repo, README with run steps and accessibility notes | Repo link |
| 5 | Demo video under 3 minutes | Script in section 15 | Video link |
| 6 | Article, 500+ words | Outline in section 16 | Builder Center post |
| 7 | One category tag | `#social-good` | Tag on the project |
| 8 | Original, unpublished work | Fresh repo, no prior release | First commit date |

> The page says entrants must be 18+ with a builder.aws.com profile, and that some countries and all Amazon/AWS employees cannot enter. The full list is on the Rules tab. **Check it before you start.**

## 6. Scoring strategy (25% each)

| Criterion | What ScribeMatch does about it |
|---|---|
| Technical innovation and originality | Slot-conflict prevention enforced in the database, a standby-scribe model, ranked matching, and contact details released by row-level security only after acceptance. A tool that is *itself* built to be used with a screen reader. |
| Craft and execution | Real accessibility testing (NVDA/VoiceOver/TalkBack, keyboard-only), automated accessibility checks, clean error states, tests for matching and conflict logic, strong README. |
| Usefulness and impact | A specific user (Meera), a clear before/after, and measurable pilot-style metrics (time to match, requests filled 48+ hours ahead). |
| Creativity and storytelling | Video opens with the student's problem and shows the app being used with a screen reader. Article includes an honest "aha." |

## 7. Features

### P0 — must ship
1. **Sign up / sign in** with Amplify auth. Choose a role at onboarding: *Student* or *Volunteer scribe*.
2. **Create exam request** (student): exam name, subject, language, level, date, start/end time, venue name and city, optional notes (for example "needs a reader as well").
3. **Browse and filter open requests** (volunteer): by city, date range, subject, language.
4. **Claim a request** (volunteer): sends a claim for the student's approval.
5. **Accept a claim** (student, or guardian): accepting reveals the counterparty's contact details to both sides only. Other pending claims become *standby* or *declined*.
6. **Conflict prevention:** a volunteer cannot hold two accepted slots that overlap in time. The database enforces it, and the UI explains it.
7. **My schedule:** both roles see upcoming matches, with status and a downloadable calendar file (`.ics`) for free reminders.
8. **Cancel / withdraw** with a required reason, which re-opens the request and alerts the standby scribe in-app.
9. **Accessibility baseline:** semantic HTML, keyboard navigation, visible focus, labelled forms, screen-reader tested flows for the student journey.

### P1 — should ship
10. **Standby scribe:** a second accepted claim is held as backup and promoted automatically on withdrawal.
11. **Match ranking** with an explanation ("Matches your language and subject, 3 km away, 12 completed exams").
12. **Volunteer verification:** coordinator/organization approves volunteers; a "Verified by [org]" badge shows on claims.
13. **Post-exam feedback:** mark completed; short structured feedback (on time, followed instructions, would work with again).
14. **Language switcher:** English plus one or two more.
15. **Adjustable text size and a high-contrast theme.**

### P2 — only if time remains
16. Availability windows for volunteers, with "notify me of matching requests."
17. Organization dashboard (unfilled requests by deadline).
18. Optional email reminders (check free-tier and cost before adding).

## 8. User stories and acceptance criteria

| ID | Story | Acceptance criteria |
|---|---|---|
| US-1 | As Meera, I post an exam request using only my screen reader. | Every control has a label and logical order; errors are announced and linked to the field; the form can be completed by keyboard alone. |
| US-2 | As Arjun, I see requests that fit my language and subject. | Filters work; list shows date, city, subject, language; empty state explains what to do. |
| US-3 | As Arjun, I claim a request. | One claim per request per volunteer; he is blocked with a clear message if the slot overlaps one he already holds. |
| US-4 | As Meera (or my guardian), I accept a claim. | Contact details appear only after acceptance, and only to the two people matched. |
| US-5 | As Meera, I want a backup. | A second claimant can be held as standby; if the main scribe withdraws, the standby is promoted and Meera is told in-app. |
| US-6 | As either party, I get a reminder. | A `.ics` file is downloadable from the match page; "Upcoming" shows within 7 days. |
| US-7 | As a user, I only see data I am allowed to see. | Tests prove a volunteer cannot read another volunteer's schedule, and a non-matched volunteer cannot see a student's contact details. |
| US-8 | As Ms. Das, I approve a volunteer (P1). | Approved volunteers show a verified badge on their claims. |

## 9. Matching and ranking logic

**Hard filters (must pass)**
- Language matches the request.
- No overlapping accepted slot for the volunteer.
- Request is still open and in the future.
- Optional per-request eligibility note (for example "must hold a qualification below the student's level") is shown to volunteers. Exam bodies differ, so v1 displays the rule and asks the volunteer to confirm; it does not enforce legal eligibility.

**Soft ranking (score 0–100, weights configurable)**
| Signal | Weight |
|---|---|
| Subject familiarity | 30 |
| Distance to venue | 25 |
| Verified by an organization | 20 |
| Completed-exam history / on-time feedback | 15 |
| Time since volunteer last matched (spread the load) | 10 |

Show the reasons in plain text next to each candidate. Write unit tests for hard filters and tie-breaking.

## 10. Architecture on the new AWS Amplify

```
Browser (responsive, accessible-first)
   │
   ▼
AWS Amplify Hosting ──► Amplify Auth (sign-in, roles)
   │
   ▼
Amplify autogenerated Data API ──► Managed PostgreSQL
                                   • tables + row-level security
                                   • constraints for conflicts
                                   • migrations applied before release
```

Platform facts from AWS launch material that shape the design:
- The new Amplify bundles **hosting, a PostgreSQL database, authentication and an autogenerated Data API** in one service.
- **Preview environments get their own databases**, and **database changes are applied before a new version goes live.** Use preview for testing and production for the final release only.
- Local development runs the backend in a container, so Docker or Finch must be running.
- The Amplify skill makes the agent ask for approval before production deploys or destructive actions. Show that in the video.

**Design decisions**
1. **Conflicts enforced in the database,** not just the UI, so double-booking is impossible even with two tabs open.
2. **Contact reveal by row-level security:** contact details live in their own table, readable only by the other party of an *accepted* claim.
3. **No free-form chat in v1,** which cuts moderation risk and build time.
4. **No paid services.** Reminders are `.ics` files and in-app notices.
5. **Minimal data:** collect only what matching needs.

> **To verify early (day 1–2):** whether a time-range exclusion constraint (Postgres `tstzrange` with `EXCLUDE USING gist`) is available in Amplify's database; if not, use a transaction-level check inside a database function. Also verify how roles are represented in auth claims and used in RLS policies, and the free-plan limits.

## 11. Data model (draft)

```sql
create table profiles (
  id uuid primary key,                       -- matches the auth user id
  role text not null check (role in ('student','volunteer','coordinator')),
  display_name text not null,
  city text,
  languages text[] not null default '{}',
  subjects text[] not null default '{}',
  education_level text,
  org_id uuid,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table contact_details (               -- never exposed in lists
  user_id uuid primary key references profiles(id) on delete cascade,
  phone text,
  email text
);

create table exam_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id),
  exam_name text not null,
  subject text not null,
  language text not null,
  level text,
  start_at timestamptz not null,
  end_at timestamptz not null check (end_at > start_at),
  venue_name text not null,
  venue_city text not null,
  notes text,
  status text not null default 'open'
    check (status in ('open','matched','completed','cancelled','unfilled')),
  created_at timestamptz not null default now()
);

create table claims (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references exam_requests(id) on delete cascade,
  volunteer_id uuid not null references profiles(id),
  status text not null default 'pending'
    check (status in ('pending','accepted','standby','declined','withdrawn')),
  withdraw_reason text,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (request_id, volunteer_id)
);

-- Prevent a volunteer holding overlapping accepted slots.
-- Needs the time range copied onto the claim (or enforced via a function/trigger).
-- Preferred: EXCLUDE USING gist (volunteer_id WITH =, slot WITH &&) WHERE (status = 'accepted')

create table feedback (                      -- P1
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references exam_requests(id),
  from_user uuid not null references profiles(id),
  on_time boolean,
  followed_instructions boolean,
  would_work_again boolean,
  created_at timestamptz not null default now()
);
```

**RLS intent**
- `profiles`: users read their own; others see only display name, city, languages, subjects, verified flag (a limited view).
- `contact_details`: readable only by the owner and by the counterparty on an *accepted* claim for the same request.
- `exam_requests`: students manage their own; volunteers read *open* requests; matched parties read their own match.
- `claims`: volunteers create/withdraw their own; the request's student accepts or declines.
- `feedback`: only the two matched parties can create or read it.

## 12. Safety, privacy and ethics

| Area | Requirement |
|---|---|
| Minors | Students may be under 18. Show a clear guardian flow: a guardian can create and accept on a minor's behalf; volunteers must be adults (18+) confirmed at sign-up; meetings happen only at the exam venue. |
| No sensitive documents | Do not collect or store ID numbers, disability certificates or medical diagnoses. A student only states what the *request* needs. |
| Contact exposure | Phone/email revealed only after acceptance, only to the matched pair, and removed from view after the exam is completed. |
| Verification | Self-declared in v1, with an optional organization-approval badge in P1. Be honest in the UI that "Verified" means approved by a named organization. |
| Reporting | One-tap "Report a problem" on any match, stored for review. |
| Data deletion | Users can delete their account and data. |
| Regulation | State clearly that ScribeMatch is a coordination tool; students must confirm scribe rules with their exam body. |
| Demo data | Use clearly labelled demo accounts. Do not invent testimonials or fake real-user quotes. |

## 13. Accessibility requirements (core to the product)

- WCAG 2.2 AA as the target; semantic landmarks and headings, one `h1` per page.
- Full keyboard operation, visible focus, no keyboard traps, logical tab order.
- Form errors announced to screen readers and associated with their fields.
- Status changes (claim accepted, conflict) announced via live regions.
- Contrast at AA or better, plus a high-contrast option (P1); 200% text zoom without loss of function.
- Touch targets of at least 44 px; no information conveyed by color alone.
- Test manually with NVDA (Windows), VoiceOver (iOS/macOS) and TalkBack (Android); run automated checks (axe or Lighthouse) in CI. Record findings in the README.

## 14. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Core pages render under 3 s on throttled 4G; small JS bundle |
| Reliability | Clear loading, empty and error states; no lost form data on error |
| Security | RLS on every table; no secrets in the client; tests for cross-user access |
| Cost | Stay on the free tier; document real costs in the article (target: $0) |
| i18n | Strings in one file; English required, one more language in P1 |
| Browsers | Latest Chrome, Safari, Firefox on mobile and desktop |

## 15. Demo video script (target 2:30, hard cap 3:00)

| Time | Content |
|---|---|
| 0:00–0:25 | The problem: a student with an exam in a few weeks and no scribe; phone calls, uncertainty. Cite a statistic only if you can source it. |
| 0:25–1:05 | Student creates a request with a screen reader running (show captions for the spoken output). |
| 1:05–1:35 | Volunteer filters requests, claims one; the student accepts and contact details appear. |
| 1:35–1:55 | Conflict demo: the volunteer tries to claim an overlapping slot and is blocked with a clear message. |
| 1:55–2:15 | Withdrawal and standby promotion. |
| 2:15–2:30 | Quick look at the build: Amplify skill, one deploy command, console on the free plan; closing line with the live URL. |

## 16. Article outline (500+ words; all required parts)

1. **Overview of the build** — what ScribeMatch is and the stack.
2. **Why it matters / problem solved** — Meera's story, written with care and without exaggeration.
3. **The "aha" moment** — candidate: moving conflict prevention and contact reveal into the database so the UI could not get it wrong.
4. **A tip or community resource that helped** — name the actual doc, tool or person that helped (for example a screen-reader testing guide).
5. **What I learned and would do differently.**
6. **What the app costs to run** — real numbers from the Amplify console.

## 17. Build plan (Dec 9 – Jan 15)

| Dates | Milestone |
|---|---|
| Dec 9–11 | Read the Rules tab; set up builder.aws.com profile; install tooling (Node 22.12+, npm 10+, latest AWS CLI v2, Docker/Finch); install the Amplify skill; resolve the open questions in section 10; deploy a "hello world" to preview |
| Dec 12–18 | Schema, RLS, auth with roles, profile onboarding (P0 1) |
| Dec 19–25 | Create/browse/claim/accept flow with contact reveal (P0 2–5) |
| Dec 26–31 | Conflict prevention, schedule + `.ics`, cancel/withdraw (P0 6–8) |
| Jan 1–5 | Accessibility pass with real screen readers (P0 9); standby promotion (P1 10) |
| Jan 6–9 | Ranking with explanations, feedback, i18n, polish (P1) |
| Jan 10–12 | Production deploy, final accessibility/cross-user tests, record demo |
| Jan 13–14 | Write and publish article; tag `#social-good`; submit |
| Jan 15 | Buffer. Deadline 11:59 PM PST |

**Keep the app live through:** Gate 1 week of Jan 18, Gate 2 week of Jan 25, revisions week of Feb 1, Gate 3 week of Feb 8, winners week of Feb 22.

## 18. Commands reference

From the AWS Builder Center write-up on the new Amplify (verify against current docs):

```bash
aws agent-toolkit add-skill --skill-name aws-amplify

aws amplifygen3 create --name scribematch
aws amplifygen3 local backend add
aws amplifygen3 local migration create --description "profiles, requests, claims, rls"
aws amplifygen3 local run

aws amplifygen3 deploy                    # preview
aws amplifygen3 deploy --env production   # production (the skill asks for approval first)
```

Early users hit two issues: an expired sign-in (re-run `aws login`) and an outdated AWS CLI (`invalid choice` for `amplifygen3`).

## 19. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Safety concerns around minors and strangers | High | Guardian flow, adult-only volunteers, contact reveal only after acceptance, meetings at the exam venue only, report button, clear disclaimers |
| App is not truly accessible | High | Test with real screen readers early (week 3), not at the end; automated checks in CI |
| Cold-start problem (no real users) | High | Be honest: clearly labelled demo data; try to get one coordinator or NGO to review the flow and give feedback you can quote with permission |
| Database constraint not available | Medium | Fallback to a transactional check in a database function; test it concurrently |
| Rules differ across exam bodies | Medium | Show a free-text eligibility note, avoid claiming compliance |
| Scope creep | Medium | P0 is a complete demo; P1/P2 only after P0 is tested |
| Free-tier limits | Low | Monitor usage; no images or file uploads in v1 |

## 20. Success metrics (for the article and video)

- Student can post a request in under 3 minutes (measure with a timed test).
- Zero double-bookings in a concurrent-claim test.
- Student journey completed end to end with NVDA, VoiceOver and TalkBack.
- Lighthouse accessibility score above 95 on key pages.
- If a pilot happens: median time from post to accepted match, and share of requests matched at least 48 hours before the exam.
- Running cost: $0 on the free plan.

## 21. Open questions

1. Full Rules tab exclusions and eligibility, and whether team entries are allowed.
2. Exact free-plan limits for database storage, requests and bandwidth.
3. Whether Amplify's Postgres supports the extension needed for the exclusion constraint.
4. How to model roles (student, volunteer, coordinator) in auth for use in RLS.
5. Which country, exam bodies and languages to configure first, and what the scribe rules there say.
6. Whether a disability-support office or NGO can review the flow before submission.
