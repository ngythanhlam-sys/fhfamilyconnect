# FH Family Connect — how the application and database work

INFS3605 · BackT Healthcare Technology

This document explains what the system does, how it is built, and how every screen traces back to a
row in the database. It is written to be readable by a marker who has not seen the code.

---

## 1. What the product is

Singapore's National FH Genetic Testing Programme depends on one fragile human step: the diagnosed
patient telling their relatives. Our journey mapping identified that handoff as the point where the
pathway fails, because it is unsupported, paper-based and easy to postpone indefinitely.

FH Family Connect replaces that step with a tracked digital cascade. A diagnosed patient sends a
secure, clinically written message to each first-degree relative. Each message carries a unique link.
The relative lands on a page that explains their one-in-two risk, answers their questions, and books
a subsidised appointment in the same flow. Every stage is timestamped, so for the first time the
programme can see where in the funnel people are lost — and a clinician gets a worklist of exactly
who needs a phone call.

The application has three distinct experiences sharing one codebase and one database: the diagnosed
patient, the at-risk relative, and the clinician.

---

## 2. Technology and why

The whole system is a Node.js server with **no external dependencies at all** — not Express, not an
ORM, not a frontend framework. `package.json` lists zero packages. It uses Node's built-in HTTP
server and Node's built-in SQLite driver (`node:sqlite`, available from Node 22.5).

This was a deliberate choice for a university project that has to be run by a marker: `npm start`
works on any machine with a current Node, there is no install step that can fail, no version drift,
and nothing to go stale. It also means every line of behaviour in the system is ours and can be
explained, rather than delegated to a framework.

The frontend is a single-page application in plain JavaScript, styled mobile-first to match the
HealthHub visual language, since the deployment assumption in our proposal is a progressive web app
embedded inside HealthHub rather than a separate download.

```
Browser  (single-page app, mobile-first)
   │  fetch() with a Bearer session token
   ▼
Node HTTP server
   ├── static files                 index.html, app.js, styles.css
   ├── REST API — 49 routes         api.js
   ├── authentication               auth.js     scrypt hashing, DB-backed sessions
   ├── cascade logic engine         logic.js    the automation rules, on a timer
   ├── clinical risk scoring        risk.js     Dutch Lipid Clinic Network criteria
   ├── multilingual content         i18n.js     EN / ZH / MS / TA
   └── data access                  db.js       parameterised SQL, transactions
   ▼
SQLite   34 tables · 42 foreign keys · 14 indexes · 4 views · ~2,500 rows
```

---

## 3. The database

Nothing in the interface is hard-coded. Education copy, FAQs, chatbot answers, message templates,
clinic addresses, appointment slots, questionnaire wording, recommendations and every translation are
all rows. Changing what the app says means changing data, not code — which is what makes the claim
"clinician-reviewed content" meaningful rather than decorative.

Referential integrity is enforced (`PRAGMA foreign_keys = ON`), so the database refuses to create an
invitation for a relative who does not exist, or an appointment against a slot that was deleted. The
test suite proves this by attempting an orphan insert and asserting that it fails.

### The tables, grouped by purpose

**Identity and access** — `users`, `sessions`

`users` holds the Singpass-verified identity: NRIC, full name, contact details, role
(patient / relative / clinician / admin) and language preference. Passwords are stored as
scrypt hashes with a per-user salt, never plaintext. `sessions` maps an opaque random token to a
user with an expiry, so authentication state lives in the database rather than being trusted from
the client.

**Consent** — `consent_types`, `user_consents`, `consent_events`

PDPA 2012 requires consent that is explicit, informed and *granular*. Rather than one bundled
agreement, there are five separate purposes — core account, notification tracking, AI chat logging,
appointment data, and de-identified research — each independently toggleable. `user_consents` is the
current state; `consent_events` is the immutable history of every change, which is what a regulator
would ask to see. These toggles genuinely change behaviour: turning off chat logging stops the writes
entirely, and the test suite verifies that nothing is written afterwards.

**Clinical** — `clinics`, `diagnoses`, `risk_assessments`

`diagnoses` deliberately stores diagnosis *status* only — positive, negative or pending — plus the
variant name and LDL value. It never stores a genetic report. This is data minimisation in practice,
and the column is flagged `SENSITIVE_HEALTH_INFORMATION` so that future NEHR integration inherits the
right classification. The `source` column distinguishes an index diagnosis from one found through
cascade screening, which is what lets the dashboard report how many cases the programme itself found.

`risk_assessments` stores Dutch Lipid Clinic Network scores with each component broken out — family
history, cardiovascular history, physical signs, LDL band and DNA confirmation — rather than just a
total. That is what makes an eligibility decision explainable.

**The family graph** — `relationships`

A directed edge from an index patient to a relative. Crucially, `relative_user_id` is nullable: a
relative exists in the system as soon as the patient names them, before they have an account. It is
filled in when they register through their link. This is what allows the pedigree to show untested
branches — people the programme knows are at risk but has not yet reached.

**The cascade** — `message_templates`, `message_prompts`, `invitations`, `invitation_events`

`message_templates` holds clinically written messages keyed by relationship type and language, so the
app speaks differently to a parent than to a child, in any of the four official languages.
`message_prompts` are the optional personalisation chips ("it's a simple blood test").

`invitations` is the heart of the product. One row is one relative, one secure token, one funnel
position. Rather than storing a status string and hoping it stays accurate, the row carries a
timestamp for each stage — `sent_at`, `opened_at`, `registered_at`, `booked_at`, `screened_at` —
plus reminder counters and a `generation` number recording cascade depth. Every funnel metric in the
system is derived from those timestamps. `invitation_events` is the append-only audit trail.

**Appointments** — `services`, `appointment_slots`, `appointments`

Real bookable inventory across four clinics. Booking sets `is_booked` inside a transaction, so two
people cannot take the same slot; cancelling releases it back to the pool. Where an appointment came
from an invitation, `invitation_id` links them — which is how a booking automatically advances the
cascade funnel.

**Journey tracking** — `milestone_templates`, `user_milestones`

Templates define the pathway for each audience; `user_milestones` holds live per-user progress.
Milestones complete themselves as a side effect of real actions: sending a cascade alert completes
"notified family", booking completes "counselling" or "booked screening".

**Education and the assistant** — `education_content`, `faqs`, `kb_entries`, `chat_sessions`,
`chat_messages`

The FH Guide Assistant answers only from `kb_entries` — clinician-reviewed rows with keyword sets, an
audience scope and suggested follow-up questions. Incoming questions are scored against those
keywords, with multi-word phrases weighted higher. Below a confidence floor it declines and offers
topics rather than inventing an answer. This is the design decision that keeps the feature inside
health education and outside Healthcare Services Act licensing territory, and every response carries
the non-diagnostic disclaimer.

**Questionnaires** — `questionnaires`, `questions`, `question_options`, `recommendations`,
`questionnaire_responses`, `response_answers`

Each option carries a `concern_tag`, which joins to a recommendation. So the personalised advice a
user receives is a database join, not a hard-coded branch. The same responses are the de-identified
research dataset on barriers to family notification, which is what the clinician dashboard aggregates.

**Automation** — `reminders`, `clinician_tasks`

`reminders` are messages the logic engine generated. `clinician_tasks` is the derived worklist,
described in section 5.

**Multilingual** — `ui_strings`, `content_translations`

`ui_strings` covers interface chrome across all four languages; `content_translations` overlays
translations onto clinical content at read time. Anything untranslated falls back to English, and the
coverage percentage is *reported on the dashboard* rather than hidden — an honest treatment of a
partially complete translation effort.

**Security** — `audit_log`

Every authentication, cascade send, consent change, booking, screening outcome and language change is
recorded with actor, action, entity and timestamp. This is the IM8 / Cybersecurity Act 2024 security
operations baseline, and it is readable in the Cascade tab.

### The four reporting views

`v_cascade_funnel` computes the funnel; `v_family_status` joins a patient to their relatives and
those relatives' outcomes; `v_daily_cascade` and `v_regional_uptake` support the charts. These are
views rather than stored counters, so the dashboard cannot drift out of sync with reality — a number
on screen is a query against live rows at the moment you looked.

---

## 4. The core loop

The relationship that carries the whole product is this chain:

```
users (index patient)
   └─> relationships          who is at risk
         └─> invitations      the secure link and its funnel position
               └─> appointments   the booking it produced
                     └─> diagnoses    the screening outcome
                           └─> users (new index patient)   ← the cascade restarts
```

A relative who screens positive is promoted to index patient, gets their own patient milestone set,
and can notify their own branch. Their invitations are recorded at `generation` 2, then 3, and so on.
This is the exponential reach described in our sustainability section, and the dashboard reports
uptake by generation to show it happening.

---

## 5. The automation

Four rules run every thirty minutes against live rows, and can be triggered on demand from the
dashboard so the behaviour is demonstrable without waiting two weeks.

The first rule implements our specification's reminder logic: a relative who opened their link but
never booked receives a reminder every fourteen days. The second handles the opposite failure: a link
left unopened for seven days prompts the *patient* to follow up personally, because a message from a
sibling outperforms one from a system. The third routes any "book genetic test" action straight to
subsidised slots for the appropriate service. The fourth is the cascade restart described above.

The clinician worklist is derived, never hand-maintained. Four queries look for clinical states that
need a human: a positive screening with no follow-up booked (urgent), someone eligible for testing who
has not booked (high), a link unopened for twenty-one days, and an index patient who has notified
family but never attended counselling. Tasks deduplicate on rebuild, auto-close when the underlying
condition resolves, and will not reappear within seven days of being actioned. This turns a register
of ninety-three invitations into a list of the dozen people who need attention today.

---

## 6. Security and compliance decisions visible in the code

Passwords use scrypt with per-user salts and constant-time comparison. Sessions are server-side with
expiry, and every restricted route checks role. All SQL is parameterised, so the NRIC and free-text
message fields cannot be used for injection. All output is HTML-escaped. Multi-step writes — creating
an account, booking a slot, recording an outcome — run inside transactions, so a failure rolls back
completely rather than leaving a half-made record.

Against the six regulations identified in our proposal: PDPA 2012 is addressed by the granular
consent model and change history; the Healthcare Services Act by scoping the assistant to education
with no individualised clinical assessment; the Health Information Bill 2026 by an NEHR-compatible
schema with sensitivity flagging from day one; the Cybersecurity Act 2024 and IM8 by the audit log and
security baseline; the MOH Code of Practice by sourcing all clinical content from reviewable database
rows; and GovTech Digital Service Standards by the mobile-first accessible interface and full
multilingual support.

---

## 7. Verification

`npm test` boots the real server against a throwaway database and drives the entire product over
HTTP as all four demo accounts, asserting against the database after each step. **All 171 checks
pass.**

It covers schema integrity and foreign-key enforcement, authentication and role boundaries, the full
cascade from adding a relative through to a screening outcome, live account creation from an
invitation link, booking and double-booking prevention, funnel arithmetic reconciling with the
invitations table, the assistant's knowledge-base matching and its consent-gated logging,
questionnaire scoring and recommendation joins, all four automation rules, cascade restart on a
positive result, cancellation releasing a slot, the pedigree's structural consistency, DLCN scoring
arithmetic, worklist deduplication, translation fallback behaviour, orphan-row checks and SQLite's own
`integrity_check`.

---

## 8. Honest limitations

Messages are queued and displayed in-app rather than dispatched to the live WhatsApp Business API, SMS
gateway or email service, because those require production credentials and a registered business
sender. Everything the send triggers — the invitation record, the unique link, open tracking, funnel
movement and reminders — is fully implemented, so the integration is a credential swap rather than new
architecture.

Singpass is simulated by NRIC-format verification at registration; in production this is the MyInfo
handshake, which is also where name, contact and address would be pulled from.

Translation covers the interface, all cascade message templates and the highest-traffic clinical
content. Remaining content falls back to English, and the dashboard reports that gap rather than
concealing it.

SQLite suits a pilot of this size and makes the system trivially portable, but a national rollout
would move to PostgreSQL. The schema uses standard SQL and portable types specifically so that
migration is a configuration change rather than a redesign.
