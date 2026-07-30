-- ============================================================================
-- FH Family Connect — Relational Schema (SQLite)
-- INFS3605 / BackT Healthcare Technology
--
-- Every application feature reads and writes through these tables. Nothing in
-- the UI is hard-coded: education content, FAQs, chatbot knowledge, message
-- templates, clinics, appointment slots, questionnaires and recommendations
-- are all rows here.
--
-- Referential integrity is enforced (PRAGMA foreign_keys = ON).
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------------
-- 1. IDENTITY & ACCESS
--    Simulates Singpass / MyInfo verification: the NRIC is the verified
--    identifier, and full name / contact details are "pulled" at registration.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  nric              TEXT    NOT NULL UNIQUE,          -- Singpass verified id
  full_name         TEXT    NOT NULL,
  email             TEXT    NOT NULL UNIQUE,
  phone             TEXT,
  date_of_birth     TEXT,
  gender            TEXT    CHECK (gender IN ('F','M','X')),
  address           TEXT,
  role              TEXT    NOT NULL
                    CHECK (role IN ('patient','relative','clinician','admin')),
  password_hash     TEXT    NOT NULL,                 -- scrypt(salt:hash)
  language          TEXT    NOT NULL DEFAULT 'en'
                    CHECK (language IN ('en','zh','ms','ta')),
  singpass_verified INTEGER NOT NULL DEFAULT 1,
  onboarded_at      TEXT,                             -- consent screen passed
  deleted_at        TEXT,                             -- PDPA erasure timestamp
  created_at        TEXT    NOT NULL DEFAULT (datetime('now')),
  last_login_at     TEXT
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- Server-side sessions (token -> user). No JWT, no client-trusted state.
CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- ---------------------------------------------------------------------------
-- 2. GRANULAR CONSENT (PDPA 2012 — explicit, informed, granular)
--    One row per consent purpose per user, with a full change history.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS consent_types (
  key         TEXT PRIMARY KEY,
  label       TEXT NOT NULL,
  description TEXT NOT NULL,
  required    INTEGER NOT NULL DEFAULT 0,   -- 1 = app cannot run without it
  sort_order  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_consents (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent_key  TEXT    NOT NULL REFERENCES consent_types(key),
  granted      INTEGER NOT NULL DEFAULT 0,
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, consent_key)
);

CREATE TABLE IF NOT EXISTS consent_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent_key TEXT    NOT NULL REFERENCES consent_types(key),
  granted     INTEGER NOT NULL,
  occurred_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------------
-- 3. CLINICAL LAYER
--    Data minimisation: we store diagnosis STATUS, never the genetic report.
-- ---------------------------------------------------------------------------

-- Real Singapore public healthcare institutions. Coordinates are approximate
-- (block-level), which is accurate enough to rank clinics by distance.
CREATE TABLE IF NOT EXISTS clinics (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  short_name    TEXT,
  cluster       TEXT NOT NULL,                -- SingHealth / NUHS / NHG
  type          TEXT NOT NULL
                CHECK (type IN ('polyclinic','specialist','genetic_centre')),
  region        TEXT NOT NULL,
  address       TEXT NOT NULL,
  postal_code   TEXT,
  latitude      REAL,
  longitude     REAL,
  website       TEXT,
  phone         TEXT,
  opening_hours TEXT
);

CREATE TABLE IF NOT EXISTS diagnoses (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status         TEXT    NOT NULL
                 CHECK (status IN ('pending','positive','negative')),
  variant_gene   TEXT,                       -- LDLR / APOB / PCSK9
  ldl_mmol_l     REAL,
  dutch_score    INTEGER,                    -- Dutch Lipid Clinic Network score
  diagnosed_on   TEXT,
  clinic_id      INTEGER REFERENCES clinics(id),
  clinician_id   INTEGER REFERENCES users(id),
  source         TEXT NOT NULL DEFAULT 'index'
                 CHECK (source IN ('index','cascade')),
  sensitivity    TEXT NOT NULL DEFAULT 'SENSITIVE_HEALTH_INFORMATION',
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_diagnoses_user ON diagnoses(user_id);

-- ---------------------------------------------------------------------------
-- 4. FAMILY GRAPH
--    Directed edge: patient (index) -> relative. A relative row may exist
--    before that person has an account (relative_user_id stays NULL until
--    they register through their invitation link).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS relationships (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  relative_user_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  display_name      TEXT    NOT NULL,
  relation_type     TEXT    NOT NULL
                    CHECK (relation_type IN
                          ('parent','sibling','child','other')),
  degree            INTEGER NOT NULL DEFAULT 1,   -- 1 = first-degree (50% risk)
  contact_email     TEXT,
  contact_phone     TEXT,
  created_at        TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (patient_user_id, display_name)
);

CREATE INDEX IF NOT EXISTS idx_rel_patient ON relationships(patient_user_id);
CREATE INDEX IF NOT EXISTS idx_rel_relative ON relationships(relative_user_id);

-- ---------------------------------------------------------------------------
-- 5. CASCADE NOTIFICATION
--    The core of the product. One invitation = one secure link = one funnel
--    row. Every stage transition is timestamped so the clinician dashboard
--    can compute the funnel from real data.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS message_templates (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  relation_type TEXT NOT NULL,               -- parent/sibling/child/other
  language      TEXT NOT NULL DEFAULT 'en',
  label         TEXT NOT NULL,
  body          TEXT NOT NULL,               -- supports {{relative}} {{patient}}
  UNIQUE (relation_type, language)
);

CREATE TABLE IF NOT EXISTS message_prompts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  text       TEXT NOT NULL UNIQUE,           -- "+ it's a simple blood test"
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS invitations (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  token              TEXT    NOT NULL UNIQUE,
  relationship_id    INTEGER NOT NULL REFERENCES relationships(id)
                       ON DELETE CASCADE,
  sender_user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel            TEXT    NOT NULL
                     CHECK (channel IN ('whatsapp','sms','email')),
  message_body       TEXT    NOT NULL,
  status             TEXT    NOT NULL DEFAULT 'sent'
                     CHECK (status IN
                           ('sent','opened','registered','booked','screened')),
  sent_at            TEXT    NOT NULL DEFAULT (datetime('now')),
  opened_at          TEXT,
  registered_at      TEXT,
  booked_at          TEXT,
  screened_at        TEXT,
  reminder_count     INTEGER NOT NULL DEFAULT 0,
  last_reminder_at   TEXT,
  patient_nudged_at  TEXT,        -- 7-day "link unopened" nudge to the sender
  generation         INTEGER NOT NULL DEFAULT 1   -- cascade depth
);

CREATE INDEX IF NOT EXISTS idx_inv_sender ON invitations(sender_user_id);
CREATE INDEX IF NOT EXISTS idx_inv_status ON invitations(status);

-- Immutable audit trail of every send / open / click on an invitation.
CREATE TABLE IF NOT EXISTS invitation_events (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  invitation_id INTEGER NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  event_type    TEXT    NOT NULL,   -- sent|opened|clicked_book|registered|...
  detail        TEXT,
  occurred_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------------
-- 6. APPOINTMENTS (HealthHub booking integration surface)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS services (
  key         TEXT PRIMARY KEY,
  label       TEXT NOT NULL,
  description TEXT NOT NULL,
  audience    TEXT NOT NULL CHECK (audience IN ('patient','relative','both')),
  subsidised  INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS appointment_slots (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  clinic_id    INTEGER NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  clinician_id INTEGER REFERENCES users(id),
  service_key  TEXT    NOT NULL REFERENCES services(key),
  starts_at    TEXT    NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 30,
  is_booked    INTEGER NOT NULL DEFAULT 0,
  UNIQUE (clinic_id, starts_at, service_key)
);

CREATE INDEX IF NOT EXISTS idx_slots_open
  ON appointment_slots(service_key, is_booked, starts_at);

CREATE TABLE IF NOT EXISTS appointments (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot_id       INTEGER NOT NULL UNIQUE REFERENCES appointment_slots(id),
  invitation_id INTEGER REFERENCES invitations(id) ON DELETE SET NULL,
  status        TEXT    NOT NULL DEFAULT 'booked'
                CHECK (status IN ('booked','attended','cancelled','no_show')),
  outcome       TEXT    CHECK (outcome IN ('positive','negative','pending')),
  booked_at     TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT
);

CREATE INDEX IF NOT EXISTS idx_appt_user ON appointments(user_id);

-- ---------------------------------------------------------------------------
-- 7. JOURNEY TRACKER
--    Templates define the pathway; user_milestones are the live per-user rows.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS milestone_templates (
  key         TEXT PRIMARY KEY,
  audience    TEXT NOT NULL CHECK (audience IN ('patient','relative')),
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  sort_order  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS user_milestones (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  milestone_key TEXT    NOT NULL REFERENCES milestone_templates(key),
  status        TEXT    NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','active','complete')),
  completed_at  TEXT,
  UNIQUE (user_id, milestone_key)
);

-- ---------------------------------------------------------------------------
-- 8. EDUCATION HUB (content is data, not markup)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS education_content (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  audience    TEXT NOT NULL CHECK (audience IN ('patient','relative','both')),
  section     TEXT NOT NULL,   -- summary|video|guide|family_support|action
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  media_url   TEXT,
  stat_value  TEXT,            -- e.g. "1 in 250"
  stat_label  TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS faqs (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  audience   TEXT NOT NULL CHECK (audience IN ('patient','relative','both')),
  question   TEXT NOT NULL,
  answer     TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------------
-- 9. FH GUIDE ASSISTANT (education-scoped chatbot)
--    Answers come from a clinician-reviewed knowledge base table. Every
--    exchange is logged (only when the user consented to ai_chat_logging).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS kb_entries (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  topic           TEXT NOT NULL,
  keywords        TEXT NOT NULL,        -- comma separated match terms
  answer          TEXT NOT NULL,
  audience        TEXT NOT NULL DEFAULT 'both'
                  CHECK (audience IN ('patient','relative','both')),
  clinician_reviewed INTEGER NOT NULL DEFAULT 1,
  reviewed_by     INTEGER REFERENCES users(id),
  suggested_followups TEXT               -- pipe separated chips
);

CREATE TABLE IF NOT EXISTS chat_sessions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id    INTEGER NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  sender        TEXT    NOT NULL CHECK (sender IN ('user','assistant')),
  body          TEXT    NOT NULL,
  matched_kb_id INTEGER REFERENCES kb_entries(id),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------------
-- 10. CONCERNS QUESTIONNAIRE -> PERSONALISED RECOMMENDATIONS
--     Answers are also the de-identified research dataset on barriers.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS questionnaires (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  key      TEXT NOT NULL UNIQUE,
  audience TEXT NOT NULL CHECK (audience IN ('patient','relative')),
  title    TEXT NOT NULL,
  intro    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS questions (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  questionnaire_id INTEGER NOT NULL REFERENCES questionnaires(id)
                     ON DELETE CASCADE,
  text             TEXT NOT NULL,
  sort_order       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS question_options (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  question_id  INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  label        TEXT NOT NULL,
  concern_tag  TEXT NOT NULL,          -- joins to recommendations.concern_tag
  sort_order   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS recommendations (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  concern_tag  TEXT NOT NULL UNIQUE,
  title        TEXT NOT NULL,
  body         TEXT NOT NULL,
  action_label TEXT,
  action_route TEXT                     -- in-app route the CTA jumps to
);

CREATE TABLE IF NOT EXISTS questionnaire_responses (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  questionnaire_id INTEGER NOT NULL REFERENCES questionnaires(id),
  submitted_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS response_answers (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  response_id INTEGER NOT NULL REFERENCES questionnaire_responses(id)
                ON DELETE CASCADE,
  question_id INTEGER NOT NULL REFERENCES questions(id),
  option_id   INTEGER NOT NULL REFERENCES question_options(id)
);

-- ---------------------------------------------------------------------------
-- 11. AUTOMATED REMINDER ENGINE (the logic statements)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS reminders (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  invitation_id INTEGER REFERENCES invitations(id) ON DELETE CASCADE,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rule_key      TEXT    NOT NULL,   -- relative_not_booked | link_unopened_7d
  channel       TEXT    NOT NULL,
  body          TEXT    NOT NULL,
  status        TEXT    NOT NULL DEFAULT 'queued'
                CHECK (status IN ('queued','sent','read')),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  sent_at       TEXT
);

CREATE INDEX IF NOT EXISTS idx_reminders_user ON reminders(user_id, status);

-- ---------------------------------------------------------------------------
-- 12. AUDIT LOG (Cybersecurity Act 2024 / IM8 security operations baseline)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action      TEXT    NOT NULL,
  entity      TEXT,
  entity_id   INTEGER,
  detail      TEXT,
  occurred_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_time ON audit_log(occurred_at);

-- ---------------------------------------------------------------------------
-- 13. REPORTING VIEWS — the clinician dashboard reads these, so the funnel
--     numbers are always derived from live rows, never stored counters.
-- ---------------------------------------------------------------------------

DROP VIEW IF EXISTS v_cascade_funnel;
CREATE VIEW v_cascade_funnel AS
SELECT
  COUNT(*)                                                      AS sent,
  SUM(CASE WHEN opened_at     IS NOT NULL THEN 1 ELSE 0 END)    AS opened,
  SUM(CASE WHEN registered_at IS NOT NULL THEN 1 ELSE 0 END)    AS registered,
  SUM(CASE WHEN booked_at     IS NOT NULL THEN 1 ELSE 0 END)    AS booked,
  SUM(CASE WHEN screened_at   IS NOT NULL THEN 1 ELSE 0 END)    AS screened
FROM invitations;

-- ---------------------------------------------------------------------------
-- 14. MULTILINGUAL SUPPORT (English, Mandarin, Malay, Tamil)
--     ui_strings covers the interface chrome; content_translations covers
--     database-driven content. Anything untranslated falls back to English,
--     and the coverage percentage is reported on the clinician dashboard.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS ui_strings (
  key   TEXT NOT NULL,
  lang  TEXT NOT NULL CHECK (lang IN ('en','zh','ms','ta')),
  text  TEXT NOT NULL,
  PRIMARY KEY (key, lang)
);

CREATE TABLE IF NOT EXISTS content_translations (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  entity    TEXT NOT NULL,          -- education_content | faqs | kb_entries
  entity_id INTEGER NOT NULL,
  field     TEXT NOT NULL,          -- title | body | question | answer
  lang      TEXT NOT NULL CHECK (lang IN ('zh','ms','ta')),
  text      TEXT NOT NULL,
  UNIQUE (entity, entity_id, field, lang)
);

CREATE INDEX IF NOT EXISTS idx_ct_lookup
  ON content_translations(entity, entity_id, lang);

-- ---------------------------------------------------------------------------
-- 15. CLINICAL RISK SCORING
--     Dutch Lipid Clinic Network criteria — the scoring instrument the
--     national programme uses to decide who is eligible for genetic testing.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS risk_assessments (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ldl_mmol_l        REAL    NOT NULL,
  family_history_pts INTEGER NOT NULL DEFAULT 0,
  clinical_history_pts INTEGER NOT NULL DEFAULT 0,
  physical_exam_pts INTEGER NOT NULL DEFAULT 0,
  ldl_pts           INTEGER NOT NULL DEFAULT 0,
  total_score       INTEGER NOT NULL,
  category          TEXT    NOT NULL
                    CHECK (category IN ('unlikely','possible','probable','definite')),
  eligible_for_testing INTEGER NOT NULL DEFAULT 0,
  assessed_at       TEXT    NOT NULL DEFAULT (datetime('now')),
  assessed_by       INTEGER REFERENCES users(id),
  source            TEXT    NOT NULL DEFAULT 'self'
                    CHECK (source IN ('self','clinician'))
);

CREATE INDEX IF NOT EXISTS idx_risk_user ON risk_assessments(user_id);

-- ---------------------------------------------------------------------------
-- 16. CLINICIAN WORKLIST
--     Generated by the logic engine and by clinical events, so the counsellor
--     has a triaged queue rather than having to read the whole register.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS clinician_tasks (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  clinician_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  subject_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  relationship_id INTEGER REFERENCES relationships(id) ON DELETE CASCADE,
  invitation_id   INTEGER REFERENCES invitations(id) ON DELETE CASCADE,
  task_type       TEXT    NOT NULL,
                  -- high_risk_unbooked | stalled_cascade | counselling_due
                  -- | positive_needs_followup | eligible_untested
  priority        TEXT    NOT NULL DEFAULT 'normal'
                  CHECK (priority IN ('urgent','high','normal','low')),
  title           TEXT    NOT NULL,
  detail          TEXT,
  status          TEXT    NOT NULL DEFAULT 'open'
                  CHECK (status IN ('open','in_progress','resolved','dismissed')),
  created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
  resolved_at     TEXT,
  resolved_by     INTEGER REFERENCES users(id),
  resolution_note TEXT
);

CREATE INDEX IF NOT EXISTS idx_tasks_status ON clinician_tasks(status, priority);

-- ---------------------------------------------------------------------------
-- 17. SIMULATED SINGPASS / MYINFO IDENTITY PROVIDER
--
--     Real Singpass integration requires government-issued client credentials
--     and a registered application, which a student project cannot obtain. This
--     is a faithful simulation of the same OIDC-style handshake: authenticate,
--     second factor, explicit consent to release named MyInfo fields, then a
--     one-time code exchanged server-side for the verified profile.
--
--     The important architectural property is preserved: the application never
--     trusts identity data supplied by the browser. It exchanges the code on
--     the server and reads the verified fields itself.
-- ---------------------------------------------------------------------------

-- Stands in for the national person registry that MyInfo reads from.
CREATE TABLE IF NOT EXISTS myinfo_persons (
  nric              TEXT PRIMARY KEY,
  singpass_password TEXT NOT NULL,          -- demo only; never a real pattern
  full_name         TEXT NOT NULL,
  date_of_birth     TEXT,
  sex               TEXT CHECK (sex IN ('F','M','X')),
  nationality       TEXT,
  race              TEXT,
  mobile            TEXT,
  email             TEXT,
  reg_address       TEXT,
  marital_status    TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

-- One row per authorisation attempt, mirroring an OIDC authorisation code.
CREATE TABLE IF NOT EXISTS singpass_sessions (
  code         TEXT PRIMARY KEY,
  nric         TEXT NOT NULL REFERENCES myinfo_persons(nric) ON DELETE CASCADE,
  otp          TEXT NOT NULL,
  otp_verified INTEGER NOT NULL DEFAULT 0,
  scopes       TEXT NOT NULL,               -- comma separated MyInfo fields
  consented    INTEGER NOT NULL DEFAULT 0,
  consumed     INTEGER NOT NULL DEFAULT 0,  -- codes are single use
  attempts     INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at   TEXT NOT NULL
);

-- PDPA-style record of exactly which fields were released, and to whom.
CREATE TABLE IF NOT EXISTS myinfo_disclosures (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nric        TEXT NOT NULL,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  fields      TEXT NOT NULL,
  purpose     TEXT NOT NULL DEFAULT 'account_registration',
  occurred_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_sp_expiry ON singpass_sessions(expires_at);

-- ---------------------------------------------------------------------------
-- 18. CONTACT DIRECTORY
--     Real published contact points. The assistant hands these out whenever a
--     question goes beyond general education, which is the safe boundary for a
--     tool scoped to health information rather than clinical advice.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS contacts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  key         TEXT NOT NULL UNIQUE,
  organisation TEXT NOT NULL,
  purpose     TEXT NOT NULL,
  phone       TEXT,
  phone_alt   TEXT,
  email       TEXT,
  website     TEXT,
  hours       TEXT,
  address     TEXT,
  category    TEXT NOT NULL DEFAULT 'general'
              CHECK (category IN ('general','clinical','programme','emergency')),
  sort_order  INTEGER NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------------
-- 19. SUBSIDY SCHEMES
--     Real Singapore healthcare financing schemes. Cost is the single biggest
--     stated barrier in our questionnaire data, so the app answers it directly
--     rather than saying "subsidised" and leaving people to find out how.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS subsidies (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  key           TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  administered_by TEXT NOT NULL,
  summary       TEXT NOT NULL,
  who_qualifies TEXT NOT NULL,
  what_you_pay  TEXT NOT NULL,
  how_to_claim  TEXT NOT NULL,          -- newline separated steps
  website       TEXT,
  applies_to    TEXT,                   -- comma separated service keys
  sort_order    INTEGER NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------------
-- 20. PERSONAL VOICE / VIDEO NOTES
--     A recorded message from the diagnosed patient, attached to one cascade
--     invitation. Stored base64 so it moves with the database, capped in size,
--     and deleted with the invitation.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS personal_media (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  invitation_id INTEGER NOT NULL UNIQUE REFERENCES invitations(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL CHECK (kind IN ('audio','video')),
  mime_type     TEXT NOT NULL,
  duration_sec  REAL,
  byte_size     INTEGER NOT NULL,
  data_base64   TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------------
-- 21. PASSWORD RESET
--     Single-use, short-lived tokens. The request endpoint always reports the
--     same thing whether or not the address exists, so it cannot be used to
--     discover which emails have accounts.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS password_resets (
  token       TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at  TEXT NOT NULL,
  used_at     TEXT,
  requested_ip TEXT
);

CREATE INDEX IF NOT EXISTS idx_reset_user ON password_resets(user_id);

-- ---------------------------------------------------------------------------
-- 22. FAILED LOGIN TRACKING
--     Feeds the lockout that stops unlimited password guessing.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS login_attempts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT NOT NULL,
  succeeded   INTEGER NOT NULL DEFAULT 0,
  occurred_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_attempts ON login_attempts(email, occurred_at);

-- ---------------------------------------------------------------------------
-- 23. ERASURE LOG (PDPA right to withdraw)
--     Records that an erasure happened, without keeping what was erased.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS erasure_log (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_ref      TEXT NOT NULL,          -- anonymised reference, not the NRIC
  scope         TEXT NOT NULL,
  rows_removed  INTEGER NOT NULL DEFAULT 0,
  rows_anonymised INTEGER NOT NULL DEFAULT 0,
  occurred_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------------
-- 24. ADDITIONAL REPORTING VIEWS
-- ---------------------------------------------------------------------------

DROP VIEW IF EXISTS v_daily_cascade;
CREATE VIEW v_daily_cascade AS
SELECT
  date(sent_at)                                                  AS day,
  COUNT(*)                                                       AS sent,
  SUM(CASE WHEN opened_at IS NOT NULL THEN 1 ELSE 0 END)         AS opened,
  SUM(CASE WHEN booked_at IS NOT NULL THEN 1 ELSE 0 END)         AS booked
FROM invitations
GROUP BY date(sent_at);

DROP VIEW IF EXISTS v_regional_uptake;
CREATE VIEW v_regional_uptake AS
SELECT
  c.region,
  COUNT(DISTINCT a.id)                                           AS appointments,
  SUM(CASE WHEN a.outcome = 'positive' THEN 1 ELSE 0 END)        AS positives,
  SUM(CASE WHEN a.status = 'no_show'  THEN 1 ELSE 0 END)         AS no_shows
FROM appointments a
JOIN appointment_slots s ON s.id = a.slot_id
JOIN clinics c ON c.id = s.clinic_id
GROUP BY c.region;

DROP VIEW IF EXISTS v_family_status;
CREATE VIEW v_family_status AS
SELECT
  r.id                AS relationship_id,
  r.patient_user_id,
  p.full_name         AS patient_name,
  r.display_name      AS relative_name,
  r.relation_type,
  r.degree,
  r.relative_user_id,
  i.id                AS invitation_id,
  i.token,
  i.channel,
  i.status            AS invitation_status,
  i.sent_at,
  i.opened_at,
  i.booked_at,
  i.reminder_count,
  d.status            AS screening_outcome
FROM relationships r
JOIN users p ON p.id = r.patient_user_id
LEFT JOIN invitations i ON i.relationship_id = r.id
LEFT JOIN diagnoses  d ON d.user_id = r.relative_user_id
                      AND d.source = 'cascade';
