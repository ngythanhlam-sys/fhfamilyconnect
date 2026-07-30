/**
 * REST API for FH Family Connect.
 *
 * Every handler reads from and writes to SQLite. There is no in-memory state
 * and no hard-coded content: education copy, FAQs, chatbot answers, message
 * templates, clinics, slots, questionnaires and recommendations are all rows.
 */

import { hashPassword, verifyPassword, createSession, destroySession, userForToken, randomToken, audit } from './auth.js';
import { runEngine, promoteToIndexPatient, refreshInvitationStatus, rebuildWorklist } from './logic.js';
import { scoreDLCN, DLCN_ITEMS, LDL_BANDS } from './risk.js';
import { LANGUAGES } from './i18n.js';
import * as singpass from './singpass.js';
import { haversineKm, directionsUrl } from './clinics.js';
import { sendMessage, providerStatus, buildDeepLink } from './delivery.js';

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const bad = (msg) => { throw new HttpError(400, msg); };
const forbidden = (msg = 'Not permitted') => { throw new HttpError(403, msg); };
const notFound = (msg = 'Not found') => { throw new HttpError(404, msg); };

const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

/**
 * Public path for a cascade link.
 *
 * Reads as an official programme address — /healthhub/fh-testing/<token> — while
 * remaining a real path on the domain the app is actually served from. Combined
 * with PUBLIC_BASE_URL (or renaming the deployment host), the whole URL is both
 * credible and truthful. The one thing deliberately not done is displaying a
 * domain the service does not own; a link whose visible domain differs from its
 * destination is the defining mechanic of a phishing message.
 */
export const INVITE_PATH = '/healthhub/fh-testing';
const inviteUrl = (origin, token) => `${origin || ''}${INVITE_PATH}/${token}`;

/* ========================================================================== *
 * Shared read helpers
 * ========================================================================== */

function audienceFor(user) {
  return user.role === 'patient' ? 'patient' : 'relative';
}

function diagnosisFor(db, userId) {
  return db.get('SELECT * FROM diagnoses WHERE user_id = ? ORDER BY id DESC LIMIT 1', userId);
}

/** Look up a ui_string, falling back to English then to the supplied default. */
function uiString(db, key, lang, fallback) {
  if (!lang || lang === 'en') return fallback;
  return db.val('SELECT text FROM ui_strings WHERE key = ? AND lang = ?', key, lang) || fallback;
}

/** Swap service labels for the user's language in any rows that carry them. */
function localiseServices(db, lang, rows) {
  if (!lang || lang === 'en') return rows;
  return rows.map((r) => (r.service_key
    ? { ...r, service_label: uiString(db, `service.${r.service_key}`, lang, r.service_label) }
    : r));
}

function journeyFor(db, user) {
  const audience = audienceFor(user);
  const lang = user.language || 'en';
  const rows = db.all(
    `SELECT t.key, t.title, t.description, t.sort_order,
            COALESCE(m.status,'pending') AS status, m.completed_at
       FROM milestone_templates t
       LEFT JOIN user_milestones m ON m.milestone_key = t.key AND m.user_id = ?
      WHERE t.audience = ?
      ORDER BY t.sort_order`,
    user.id, audience
  );
  return rows.map((r) => ({ ...r, title: uiString(db, `milestone.${r.key}`, lang, r.title) }));
}

function ensureMilestones(db, userId, audience) {
  const rows = db.all('SELECT key FROM milestone_templates WHERE audience = ? ORDER BY sort_order', audience);
  const existing = new Set(db.all('SELECT milestone_key FROM user_milestones WHERE user_id = ?', userId).map((r) => r.milestone_key));
  rows.forEach((r, i) => {
    if (existing.has(r.key)) return;
    db.run('INSERT INTO user_milestones (user_id,milestone_key,status) VALUES (?,?,?)',
      userId, r.key, i === 0 ? 'active' : 'pending');
  });
}

function completeMilestone(db, userId, key) {
  const audience = db.val('SELECT audience FROM milestone_templates WHERE key = ?', key);
  if (!audience) return;
  db.run(
    `INSERT INTO user_milestones (user_id,milestone_key,status,completed_at)
     VALUES (?,?, 'complete', datetime('now'))
     ON CONFLICT(user_id,milestone_key)
     DO UPDATE SET status='complete', completed_at=datetime('now')`,
    userId, key
  );
  // advance: first non-complete milestone becomes active
  const list = db.all(
    `SELECT t.key, COALESCE(m.status,'pending') AS status
       FROM milestone_templates t
       LEFT JOIN user_milestones m ON m.milestone_key = t.key AND m.user_id = ?
      WHERE t.audience = ? ORDER BY t.sort_order`,
    userId, audience
  );
  const next = list.find((m) => m.status !== 'complete');
  if (next) {
    db.run(
      `INSERT INTO user_milestones (user_id,milestone_key,status) VALUES (?,?, 'active')
       ON CONFLICT(user_id,milestone_key) DO UPDATE SET status='active'`,
      userId, next.key
    );
  }
}

function familyFor(db, patientUserId) {
  return db.all(
    `SELECT r.id AS relationship_id, r.display_name, r.relation_type, r.degree,
            r.relative_user_id, r.contact_email, r.contact_phone,
            i.id AS invitation_id, i.token, i.channel, i.status AS invitation_status,
            i.sent_at, i.opened_at, i.registered_at, i.booked_at, i.screened_at,
            i.reminder_count, i.patient_nudged_at,
            d.status AS screening_outcome
       FROM relationships r
       LEFT JOIN invitations i ON i.relationship_id = r.id
       LEFT JOIN diagnoses d ON d.user_id = r.relative_user_id AND d.source = 'cascade'
      WHERE r.patient_user_id = ?
      ORDER BY r.id`,
    patientUserId
  );
}

function consentsFor(db, userId, lang = 'en') {
  const rows = db.all(
    `SELECT c.key, c.label, c.description, c.required, c.sort_order,
            COALESCE(uc.granted, 0) AS granted, uc.updated_at
       FROM consent_types c
       LEFT JOIN user_consents uc ON uc.consent_key = c.key AND uc.user_id = ?
      ORDER BY c.sort_order`,
    userId
  );
  if (!lang || lang === 'en') return rows;
  return rows.map((r) => ({
    ...r,
    label: uiString(db, `consent.${r.key}.label`, lang, r.label),
    description: uiString(db, `consent.${r.key}.desc`, lang, r.description),
  }));
}

function hasConsent(db, userId, key) {
  return db.val('SELECT granted FROM user_consents WHERE user_id = ? AND consent_key = ?', userId, key) === 1;
}

/* ========================================================================== *
 * Localisation — overlay translations onto content rows, English fallback
 * ========================================================================== */

function localise(db, entity, rows, fields, lang) {
  if (!lang || lang === 'en' || !rows.length) return rows;
  const ids = rows.map((r) => r.id);
  const translations = db.all(
    `SELECT entity_id, field, text FROM content_translations
      WHERE entity = ? AND lang = ? AND entity_id IN (${ids.map(() => '?').join(',')})`,
    entity, lang, ...ids
  );
  const byId = new Map();
  for (const t of translations) {
    if (!byId.has(t.entity_id)) byId.set(t.entity_id, {});
    byId.get(t.entity_id)[t.field] = t.text;
  }
  return rows.map((r) => {
    const tr = byId.get(r.id);
    if (!tr) return { ...r, translated: 0 };
    const out = { ...r, translated: 1 };
    for (const f of fields) if (tr[f]) out[f] = tr[f];
    return out;
  });
}

/* ========================================================================== *
 * Pedigree — walk the family graph outward from one index patient
 * ========================================================================== */

const GENERATION_OF = { parent: -1, sibling: 0, child: 1, other: 1 };

function pedigreeStatus(db, userId) {
  if (!userId) return 'untested';
  const d = db.get('SELECT status FROM diagnoses WHERE user_id = ? ORDER BY id DESC LIMIT 1', userId);
  if (!d) return 'untested';
  if (d.status === 'positive') return 'carrier';
  if (d.status === 'negative') return 'cleared';
  return 'untested';
}

function buildPedigree(db, rootId, depth = 2, seen = new Set(), generation = 0) {
  const nodes = [];
  const edges = [];
  if (seen.has(rootId) || depth < 0) return { nodes, edges };
  seen.add(rootId);

  const root = db.get('SELECT id, full_name, gender FROM users WHERE id = ?', rootId);
  if (!root) return { nodes, edges };

  nodes.push({
    key: `u${root.id}`, user_id: root.id, name: root.full_name, gender: root.gender,
    generation, status: pedigreeStatus(db, root.id), is_index: true, relation: 'index',
  });

  const relatives = db.all(
    `SELECT r.id, r.display_name, r.relation_type, r.relative_user_id,
            i.status AS invitation_status, i.opened_at, i.booked_at
       FROM relationships r
       LEFT JOIN invitations i ON i.relationship_id = r.id
      WHERE r.patient_user_id = ? ORDER BY r.id`, rootId);

  for (const rel of relatives) {
    const key = rel.relative_user_id ? `u${rel.relative_user_id}` : `r${rel.id}`;
    if (seen.has(rel.relative_user_id)) continue;
    const gen = generation + (GENERATION_OF[rel.relation_type] ?? 1);
    const status = pedigreeStatus(db, rel.relative_user_id);
    nodes.push({
      key, user_id: rel.relative_user_id, relationship_id: rel.id,
      name: rel.display_name, relation: rel.relation_type, generation: gen,
      status, gender: null, is_index: false,
      invitation_status: rel.invitation_status || 'not_notified',
    });
    edges.push({ from: `u${root.id}`, to: key, type: rel.relation_type });

    // A relative who tested positive becomes the root of their own branch.
    if (rel.relative_user_id && status === 'carrier' && depth > 0) {
      const sub = buildPedigree(db, rel.relative_user_id, depth - 1, seen, gen);
      // The sub-root is already represented; keep only its descendants.
      nodes.push(...sub.nodes.filter((n) => n.key !== key));
      edges.push(...sub.edges.filter((e) => e.from !== `u${rel.relative_user_id}` || true));
    }
  }

  return { nodes, edges };
}

/* ========================================================================== *
 * Chatbot: keyword scoring against the clinician-reviewed knowledge base
 * ========================================================================== */

/**
 * Requests for individualised clinical advice.
 *
 * Keyword matching alone is not enough: "should I change my statin dose to 40mg"
 * contains the word "statin" and would otherwise be answered with the general
 * treatment article. These patterns override any match and route the person to a
 * clinician, which is what keeps the assistant inside health education and
 * outside Healthcare Services Act territory.
 */
const CLINICAL_ADVICE_PATTERNS = [
  /\b\d+\s?(mg|mcg|milligram)/,                        // a specific dose
  /\bdos(e|es|age|ing)\b/,
  /\b(stop|start|change|increase|reduce|double|halve|switch)\b[^.?]*\b(statin|medication|medicine|tablet|drug|treatment)\b/,
  /\bmy\b[^.?]*\b(result|results|report|reading|readings|scan|blood test result)\b/,
  /\bis (my|this) (level|reading|result|ldl)\b/,
  /\b(prescribe|prescription|diagnose me|interpret my)\b/,
  /\bside effects? (i|for me)\b/,
  /\bam i (positive|a carrier|going to)\b/,
];

function answerQuestion(db, user, text) {
  const q = String(text || '').toLowerCase();
  const audience = audienceFor(user);

  const wantsClinicalAdvice = CLINICAL_ADVICE_PATTERNS.some((re) => re.test(q));
  const entries = db.all(
    "SELECT * FROM kb_entries WHERE audience = 'both' OR audience = ?",
    audience
  );

  let best = null;
  let bestScore = 0;
  for (const e of entries) {
    let score = 0;
    for (const kw of e.keywords.split(',').map((k) => k.trim()).filter(Boolean)) {
      if (!q.includes(kw)) continue;
      // longer, more specific keywords are worth more
      score += kw.includes(' ') ? kw.length * 2 : kw.length;
    }
    if (score > bestScore) { bestScore = score; best = e; }
  }

  if (wantsClinicalAdvice || !best || bestScore < 3) {
    // Handed to a human rather than guessed at. These are the real published
    // contact points, read from the contacts table.
    const escalate = db.all(
      `SELECT organisation, purpose, phone, website FROM contacts
        WHERE key IN ('hpb_healthline','moh','gac') ORDER BY sort_order`);
    const list = escalate
      .map((c) => `• ${c.organisation}${c.phone ? ` — ${c.phone}` : ''}\n  ${c.purpose}`).join('\n');

    const answer = wantsClinicalAdvice
      ? 'That is a question about your own care, and I am not able to advise on medication, doses '
        + 'or what your results mean — only a clinician who can see your record should do that. '
        + 'I will not guess about something this important.\n\nPlease speak to a person:\n' + list
      : 'I can help with general questions about FH — what it is, how it is inherited, what '
        + 'screening and treatment involve, cost and subsidies, how to talk to your family, and how '
        + 'your data is handled. I could not match that question, and I will not guess about '
        + 'something this important.\n\nFor anything about your own care, please speak to a person:\n' + list;

    return {
      matched: false,
      clinical_advice_request: wantsClinicalAdvice,
      answer,
      followups: wantsClinicalAdvice
        ? ['Contact a real person', 'What treatment is used for FH?', 'Why is diet alone not enough?']
        : ['What is FH?', 'How likely am I to have inherited it?', 'What does screening involve?', 'Contact a real person'],
      kb_id: null,
      escalate,
    };
  }

  // Keyword matching runs against the English keywords (users often type in
  // English even when the interface is in another language), but the answer is
  // returned in the user's language when a translation exists.
  const lang = user.language || 'en';
  const translated = lang === 'en' ? null : db.val(
    `SELECT text FROM content_translations
      WHERE entity = 'kb_entries' AND entity_id = ? AND field = 'answer' AND lang = ?`,
    best.id, lang);

  return {
    matched: true,
    answer: translated || best.answer,
    translated: !!translated,
    followups: (best.suggested_followups || '').split('|').filter(Boolean),
    kb_id: best.id,
    topic: best.topic,
    clinician_reviewed: best.clinician_reviewed === 1,
  };
}

/* ========================================================================== *
 * Route table
 * ========================================================================== */

export function createRouter(db) {
  const routes = [];
  const route = (method, pattern, handler, opts = {}) => {
    const keys = [];
    const regex = new RegExp(
      '^' +
        pattern.replace(/:([A-Za-z_]+)/g, (_, k) => {
          keys.push(k);
          return '([^/]+)';
        }) +
        '$'
    );
    routes.push({ method, regex, keys, handler, auth: opts.auth ?? true, roles: opts.roles });
  };

  /* ------------------------------------------------------------- auth ---- */

  /* Lockout: five wrong passwords for one address buys a 15-minute cooldown. */
  const MAX_LOGIN_ATTEMPTS = 5;
  const LOCKOUT_MINUTES = 15;

  const recentFailures = (email) => db.val(
    `SELECT COUNT(*) AS n FROM login_attempts
      WHERE email = ? AND succeeded = 0 AND occurred_at > datetime('now', ?)`,
    email, `-${LOCKOUT_MINUTES} minutes`);

  route('POST', '/api/auth/login', ({ body }) => {
    const email = String(body.email || '').trim().toLowerCase();

    if (recentFailures(email) >= MAX_LOGIN_ATTEMPTS) {
      throw new HttpError(429,
        `Too many failed attempts. Try again in ${LOCKOUT_MINUTES} minutes, or reset your password.`);
    }

    const user = db.get('SELECT * FROM users WHERE lower(email) = ?', email);
    const ok = user && !user.deleted_at && verifyPassword(String(body.password || ''), user.password_hash);

    db.run('INSERT INTO login_attempts (email, succeeded) VALUES (?, ?)', email, ok ? 1 : 0);
    if (!ok) {
      const left = MAX_LOGIN_ATTEMPTS - recentFailures(email);
      throw new HttpError(401, left > 0 && left <= 2
        ? `Invalid email or password. ${left} attempt${left === 1 ? '' : 's'} left before a temporary lock.`
        : 'Invalid email or password');
    }

    // A successful sign-in clears the counter.
    db.run("DELETE FROM login_attempts WHERE email = ? AND succeeded = 0", email);
    const token = createSession(db, user.id);
    audit(db, user.id, 'auth.login', 'user', user.id, null);
    delete user.password_hash;
    return { token, user };
  }, { auth: false });

  /* ------------------------------------------------- password reset ------ */

  route('POST', '/api/auth/reset/request', ({ body }) => {
    const email = String(body.email || '').trim().toLowerCase();
    const user = db.get('SELECT * FROM users WHERE lower(email) = ? AND deleted_at IS NULL', email);

    // Always the same answer, so this cannot be used to discover which
    // addresses have accounts.
    const generic = {
      ok: true,
      message: 'If that email has an account, a reset link is on its way. '
        + 'The link expires in 30 minutes.',
    };
    if (!user) return generic;

    db.run('DELETE FROM password_resets WHERE user_id = ? AND used_at IS NULL', user.id);
    const token = randomToken(32);
    db.run(
      `INSERT INTO password_resets (token,user_id,expires_at)
       VALUES (?,?, datetime('now','+30 minutes'))`, token, user.id);
    audit(db, user.id, 'auth.reset_requested', 'user', user.id, null);

    // A production build emails this. With no mail gateway configured the token
    // is returned so the flow is demonstrable — the same compromise as the OTP.
    return { ...generic, demo_token: token, demo_note: 'Returned only because no mail gateway is configured.' };
  }, { auth: false });

  route('GET', '/api/auth/reset/:token', ({ params }) => {
    const row = db.get(
      `SELECT r.token, u.email FROM password_resets r JOIN users u ON u.id = r.user_id
        WHERE r.token = ? AND r.used_at IS NULL AND r.expires_at > datetime('now')`, params.token);
    if (!row) notFound('That reset link has expired or has already been used');
    return { valid: true, email: row.email.replace(/^(.{2}).*(@.*)$/, '$1•••$2') };
  }, { auth: false });

  route('POST', '/api/auth/reset/confirm', ({ body }) => {
    const password = String(body.password || '');
    if (password.length < 8) bad('Password must be at least 8 characters');

    const row = db.get(
      `SELECT * FROM password_resets
        WHERE token = ? AND used_at IS NULL AND expires_at > datetime('now')`, String(body.token || ''));
    if (!row) bad('That reset link has expired or has already been used');

    db.tx(() => {
      db.run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(password), row.user_id);
      db.run("UPDATE password_resets SET used_at = datetime('now') WHERE token = ?", row.token);
      // Every existing session is ended, in case someone else was signed in.
      db.run('DELETE FROM sessions WHERE user_id = ?', row.user_id);
      db.run('DELETE FROM login_attempts WHERE email = (SELECT lower(email) FROM users WHERE id = ?)', row.user_id);
    });

    audit(db, row.user_id, 'auth.reset_completed', 'user', row.user_id, 'all sessions ended');
    const token = createSession(db, row.user_id);
    const user = db.get('SELECT id,full_name,email,role,language FROM users WHERE id = ?', row.user_id);
    return { token, user };
  }, { auth: false });

  /**
   * Open registration. Relatives who arrive through a cascade link register via
   * /api/invite/:token/register, which additionally binds them to the sending
   * patient's family record. This route covers everyone else: a newly diagnosed
   * patient arriving from a HealthHub banner or pharmacy QR code, and relatives
   * who heard informally and came looking.
   */
  route('POST', '/api/auth/register', ({ body }) => {
    const role = body.role === 'patient' ? 'patient' : 'relative';
    const language = LANGUAGES.some((l) => l.code === body.language) ? body.language : 'en';
    const password = String(body.password || '');

    // A Singpass ticket means the identity was verified server-side. Those
    // fields are taken from MyInfo and whatever the browser sent is ignored.
    let verified = null;
    if (body.singpass_ticket) {
      try {
        verified = singpass.exchange(db, body.singpass_ticket, { purpose: 'account_registration' });
      } catch (err) {
        throw new HttpError(err.status || 400, err.message);
      }
    }

    const nric = verified ? verified.nric : String(body.nric || '').trim().toUpperCase();
    const email = (verified?.email || String(body.email || '')).trim().toLowerCase();
    const fullName = (verified?.full_name || String(body.full_name || '')).trim();

    if (fullName.length < 2) bad('Enter your full name');
    if (!/^[STFGM]\d{7}[A-Z]$/.test(nric)) bad('Enter a valid NRIC/FIN, for example S1234567A');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad('Enter a valid email address');
    if (password.length < 8) bad('Password must be at least 8 characters');
    if (db.get('SELECT id FROM users WHERE nric = ?', nric)) bad('An account already exists for that NRIC');
    if (db.get('SELECT id FROM users WHERE lower(email) = ?', email)) bad('An account already exists for that email');

    const userId = db.tx(() => {
      const id = db.run(
        `INSERT INTO users (nric,full_name,email,phone,date_of_birth,gender,address,role,
           password_hash,language,singpass_verified,onboarded_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?, datetime('now'))`,
        nric, fullName, email,
        verified?.mobile || body.phone || null,
        verified?.date_of_birth || body.date_of_birth || null,
        verified?.sex || (['F', 'M', 'X'].includes(body.gender) ? body.gender : null),
        verified?.reg_address || null,
        role, hashPassword(password), language, verified ? 1 : 0
      ).lastInsertRowid;

      if (verified) {
        db.run('UPDATE myinfo_disclosures SET user_id = ? WHERE nric = ? AND user_id IS NULL', id, nric);
      }

      for (const c of db.all('SELECT key, required FROM consent_types')) {
        const granted = c.required ? 1 : (body.consents && body.consents[c.key] ? 1 : 0);
        db.run('INSERT INTO user_consents (user_id,consent_key,granted) VALUES (?,?,?)', id, c.key, granted);
        db.run('INSERT INTO consent_events (user_id,consent_key,granted) VALUES (?,?,?)', id, c.key, granted);
      }

      // A self-registering patient has been diagnosed elsewhere; a relative has
      // not been screened yet. Either way the status starts as pending until a
      // clinician records a result.
      db.run('INSERT INTO diagnoses (user_id,status,source) VALUES (?, ?, ?)',
        id, 'pending', role === 'patient' ? 'index' : 'cascade');

      const audience = role === 'patient' ? 'patient' : 'relative';
      const templates = db.all('SELECT key FROM milestone_templates WHERE audience = ? ORDER BY sort_order', audience);
      templates.forEach((t, i) =>
        db.run('INSERT INTO user_milestones (user_id,milestone_key,status) VALUES (?,?,?)',
          id, t.key, i === 0 ? 'active' : 'pending'));

      audit(db, id, 'auth.register', 'user', id, `self-registered as ${role}`);
      return id;
    });

    const token = createSession(db, userId);
    const user = db.get('SELECT id,nric,full_name,email,phone,role,language FROM users WHERE id = ?', userId);
    return { token, user };
  }, { auth: false });

  /* ------------------------------------------- Singpass / MyInfo ---- */

  const sp = (fn) => (ctx) => {
    try { return fn(ctx); }
    catch (err) {
      if (err instanceof singpass.SingpassError) throw new HttpError(err.status, err.message);
      throw err;
    }
  };

  route('POST', '/api/singpass/authorize', sp(({ body }) => {
    const r = singpass.authorize(db, body.singpass_id, body.password);
    audit(db, null, 'singpass.authorize', null, null, 'authorisation code issued');
    return r;
  }), { auth: false });

  route('POST', '/api/singpass/otp', sp(({ body }) =>
    singpass.verifyOtp(db, body.code, body.otp)), { auth: false });

  route('POST', '/api/singpass/consent', sp(({ body }) =>
    singpass.giveConsent(db, body.code, body.granted !== false)), { auth: false });

  /**
   * Finish a Singpass journey. If an account already exists for the verified
   * NRIC we log that person in; otherwise we return the verified profile so the
   * sign-up form can be pre-filled with fields the user cannot edit.
   */
  route('POST', '/api/singpass/complete', sp(({ body }) => {
    const profile = singpass.exchange(db, body.code, { purpose: 'authentication' });
    const existing = db.get('SELECT * FROM users WHERE nric = ?', profile.nric);

    if (existing) {
      const token = createSession(db, existing.id);
      db.run('UPDATE myinfo_disclosures SET user_id = ? WHERE nric = ? AND user_id IS NULL',
        existing.id, profile.nric);
      audit(db, existing.id, 'auth.login', 'user', existing.id, 'via Singpass');
      delete existing.password_hash;
      return { outcome: 'logged_in', token, user: existing };
    }

    // No account yet — hand back a short-lived registration ticket bound to the
    // verified identity, so the client still cannot invent its own NRIC.
    const ticket = randomToken(24);
    db.run(
      `INSERT INTO singpass_sessions (code,nric,otp,otp_verified,scopes,consented,expires_at)
       VALUES (?,?,?,1,?,1,datetime('now','+15 minutes'))`,
      ticket, profile.nric, '000000', REQUESTED_SCOPES_CSV
    );
    return { outcome: 'register', ticket, profile };
  }), { auth: false });

  const REQUESTED_SCOPES_CSV = singpass.REQUESTED_SCOPES.map((s) => s.field).join(',');

  route('GET', '/api/singpass/scopes', () => ({ scopes: singpass.REQUESTED_SCOPES }), { auth: false });

  /** Consent purposes, needed by the public sign-up and invite screens. */
  route('GET', '/api/public/consent-types', () =>
    db.all('SELECT key, label, description, required, sort_order FROM consent_types ORDER BY sort_order'),
    { auth: false });

  /** UI strings for signed-out screens (login and sign-up). */
  route('GET', '/api/public/i18n', ({ query }) => {
    const lang = LANGUAGES.some((l) => l.code === query.lang) ? query.lang : 'en';
    const rows = db.all('SELECT key, text FROM ui_strings WHERE lang = ?', lang);
    const fallback = db.all("SELECT key, text FROM ui_strings WHERE lang = 'en'");
    const strings = Object.fromEntries(fallback.map((r) => [r.key, r.text]));
    for (const r of rows) strings[r.key] = r.text;
    return { lang, languages: LANGUAGES, strings };
  }, { auth: false });

  route('POST', '/api/auth/logout', ({ token, user }) => {
    destroySession(db, token);
    audit(db, user.id, 'auth.logout', 'user', user.id, null);
    return { ok: true };
  });

  route('GET', '/api/auth/me', ({ user }) => {
    const diagnosis = diagnosisFor(db, user.id);
    return {
      user,
      diagnosis,
      consents: consentsFor(db, user.id, user.language),
      audience: audienceFor(user),
    };
  });

  /* ------------------------------------------------------- consent ------- */

  route('GET', '/api/me/consents', ({ user }) => consentsFor(db, user.id, user.language));

  route('PUT', '/api/me/consents', ({ user, body }) => {
    const key = String(body.key || '');
    const type = db.get('SELECT * FROM consent_types WHERE key = ?', key);
    if (!type) bad('Unknown consent key');
    const granted = body.granted ? 1 : 0;
    if (type.required && !granted) bad('This consent is required to use the service');
    db.run(
      `INSERT INTO user_consents (user_id,consent_key,granted,updated_at)
       VALUES (?,?,?, datetime('now'))
       ON CONFLICT(user_id,consent_key) DO UPDATE SET granted=excluded.granted, updated_at=datetime('now')`,
      user.id, key, granted
    );
    db.run('INSERT INTO consent_events (user_id,consent_key,granted) VALUES (?,?,?)', user.id, key, granted);
    audit(db, user.id, 'consent.update', 'consent', null, `${key}=${granted}`);
    return consentsFor(db, user.id, user.language);
  });

  /* ------------------------------------------- PDPA data rights --------- */

  /**
   * Right of access. Everything held about this person, in one portable JSON
   * file — including the consent history, which doubles as a consent receipt.
   */
  route('GET', '/api/me/export', ({ user }) => {
    const id = user.id;
    const one = (sql) => db.get(sql, id);
    const many = (sql) => db.all(sql, id);

    return {
      export_generated_at: new Date().toISOString(),
      generated_for: user.full_name,
      about_this_file:
        'This is every record FH Family Connect holds about you, produced under your right of '
        + 'access in the Personal Data Protection Act 2012. Diagnosis status is stored; your full '
        + 'genetic report is not held by this application.',
      account: one(`SELECT id,nric,full_name,email,phone,date_of_birth,gender,address,role,
                           language,singpass_verified,onboarded_at,created_at,last_login_at
                      FROM users WHERE id = ?`),
      consent_receipt: {
        note: 'Every consent decision you have made, with the time you made it.',
        current: consentsFor(db, id, 'en').map((c) => ({
          purpose: c.label, granted: !!c.granted, required: !!c.required, updated_at: c.updated_at })),
        history: many(`SELECT consent_key, granted, occurred_at FROM consent_events
                        WHERE user_id = ? ORDER BY occurred_at`),
      },
      health: {
        diagnoses: many('SELECT status,variant_gene,ldl_mmol_l,diagnosed_on,source,created_at FROM diagnoses WHERE user_id = ?'),
        risk_assessments: many(`SELECT ldl_mmol_l,total_score,category,eligible_for_testing,
                                       assessed_at,source FROM risk_assessments WHERE user_id = ?`),
        milestones: many(`SELECT milestone_key,status,completed_at FROM user_milestones WHERE user_id = ?`),
      },
      family: {
        relatives_i_added: many(`SELECT display_name,relation_type,degree,contact_email,contact_phone,created_at
                                   FROM relationships WHERE patient_user_id = ?`),
        invitations_i_sent: many(`SELECT i.channel,i.status,i.sent_at,i.opened_at,i.booked_at,i.screened_at,
                                         r.display_name AS sent_to
                                    FROM invitations i JOIN relationships r ON r.id = i.relationship_id
                                   WHERE i.sender_user_id = ?`),
      },
      appointments: many(`SELECT a.status,a.outcome,a.booked_at,s.starts_at,c.name AS clinic
                            FROM appointments a
                            JOIN appointment_slots s ON s.id = a.slot_id
                            JOIN clinics c ON c.id = s.clinic_id
                           WHERE a.user_id = ?`),
      assistant_chat: many(`SELECT m.sender,m.body,m.created_at FROM chat_messages m
                              JOIN chat_sessions s ON s.id = m.session_id WHERE s.user_id = ?`),
      questionnaire_responses: many(`SELECT q.title, qr.submitted_at
                                       FROM questionnaire_responses qr
                                       JOIN questionnaires q ON q.id = qr.questionnaire_id
                                      WHERE qr.user_id = ?`),
      reminders_received: many('SELECT rule_key,channel,body,status,created_at FROM reminders WHERE user_id = ?'),
      activity_log: many(`SELECT action,entity,detail,occurred_at FROM audit_log
                           WHERE user_id = ? ORDER BY occurred_at DESC LIMIT 200`),
    };
  });

  /** What erasure will and will not remove — shown before anything is deleted. */
  route('GET', '/api/me/erasure-preview', ({ user }) => {
    const id = user.id;
    const n = (sql) => db.val(sql, id);
    return {
      will_be_deleted: [
        { item: 'Your name, NRIC, contact details and address', count: 1 },
        { item: 'Assistant chat history', count: n('SELECT COUNT(*) AS n FROM chat_messages m JOIN chat_sessions s ON s.id = m.session_id WHERE s.user_id = ?') },
        { item: 'Voice or video notes you recorded', count: n('SELECT COUNT(*) AS n FROM personal_media pm JOIN invitations i ON i.id = pm.invitation_id WHERE i.sender_user_id = ?') },
        { item: 'Your risk assessments', count: n('SELECT COUNT(*) AS n FROM risk_assessments WHERE user_id = ?') },
        { item: 'Contact details you saved for relatives', count: n('SELECT COUNT(*) AS n FROM relationships WHERE patient_user_id = ?') },
        { item: 'Active sign-ins', count: n('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?') },
      ],
      will_be_kept_but_de_identified: [
        { item: 'Screening outcomes already recorded by a clinician',
          why: 'Clinical records cannot simply disappear, and the programme needs to know how many cases were found. They are detached from your identity.' },
        { item: 'Cascade funnel timestamps (sent, opened, booked)',
          why: 'Kept as counts only, with no link to you, so programme reporting stays accurate.' },
        { item: 'Questionnaire answers',
          why: 'Already stored without anything identifying you — that is what you consented to for research.' },
      ],
      note: 'Relatives you have already notified keep their own links and appointments. '
        + 'Erasing your account does not withdraw their care.',
    };
  });

  /**
   * Right to withdraw. Personal data is destroyed and the account is retired;
   * clinical and programme records are de-identified rather than deleted, which
   * is the standard position for health data and is stated plainly to the user
   * before they confirm.
   */
  route('DELETE', '/api/me', ({ user, body }) => {
    if (String(body.confirm || '') !== 'DELETE') {
      bad('Type DELETE to confirm you want your account erased');
    }
    const id = user.id;
    let removed = 0;

    db.tx(() => {
      removed += db.run('DELETE FROM chat_sessions WHERE user_id = ?', id).changes;
      removed += db.run(
        `DELETE FROM personal_media WHERE invitation_id IN
           (SELECT id FROM invitations WHERE sender_user_id = ?)`, id).changes;
      removed += db.run('DELETE FROM risk_assessments WHERE user_id = ?', id).changes;
      removed += db.run('DELETE FROM reminders WHERE user_id = ?', id).changes;
      removed += db.run('DELETE FROM sessions WHERE user_id = ?', id).changes;
      removed += db.run('DELETE FROM password_resets WHERE user_id = ?', id).changes;

      // Relatives' contact details were personal data this user supplied.
      db.run('UPDATE relationships SET contact_email = NULL, contact_phone = NULL WHERE patient_user_id = ?', id);

      // Retire the identity but keep the row, so clinical records stay coherent.
      db.run(
        `UPDATE users SET
           full_name = 'Erased user', nric = ?, email = ?, phone = NULL, address = NULL,
           date_of_birth = NULL, gender = NULL, password_hash = 'ERASED',
           deleted_at = datetime('now')
         WHERE id = ?`,
        `ERASED-${id}`, `erased-${id}@removed.invalid`, id);

      db.run(
        `INSERT INTO erasure_log (user_ref, scope, rows_removed, rows_anonymised)
         VALUES (?,?,?,?)`, `user-${id}`, 'account_erasure', removed, 1);
    });

    audit(db, null, 'pdpa.erasure', 'user', id, `${removed} records destroyed, identity retired`);
    return {
      ok: true,
      rows_removed: removed,
      message: 'Your personal data has been destroyed and your account retired. '
        + 'Clinical outcomes already recorded remain in the programme in de-identified form.',
    };
  });

  route('POST', '/api/me/onboard', ({ user }) => {
    db.run("UPDATE users SET onboarded_at = datetime('now') WHERE id = ? AND onboarded_at IS NULL", user.id);
    ensureMilestones(db, user.id, audienceFor(user));
    return { ok: true };
  });

  /* --------------------------------------------------------- home -------- */

  route('GET', '/api/home', ({ user }) => {
    const audience = audienceFor(user);
    const diagnosis = diagnosisFor(db, user.id);
    ensureMilestones(db, user.id, audience);

    const payload = {
      user,
      audience,
      diagnosis,
      stats: localise(db, 'education_content', db.all(
        `SELECT id, stat_value, stat_label FROM education_content
          WHERE stat_value IS NOT NULL AND (audience = 'both' OR audience = ?)
          ORDER BY sort_order`, audience), ['stat_label'], user.language),
      journey: journeyFor(db, user),
      appointments: localiseServices(db, user.language, db.all(
        `SELECT a.id, a.status, a.outcome, a.booked_at, s.starts_at, s.duration_min,
                sv.label AS service_label, sv.key AS service_key, c.name AS clinic_name, c.address
           FROM appointments a
           JOIN appointment_slots s ON s.id = a.slot_id
           JOIN services sv ON sv.key = s.service_key
           JOIN clinics c ON c.id = s.clinic_id
          WHERE a.user_id = ? AND a.status IN ('booked','attended')
          ORDER BY s.starts_at`, user.id)),
      notifications: db.all(
        `SELECT id, rule_key, channel, body, status, created_at
           FROM reminders WHERE user_id = ? ORDER BY id DESC LIMIT 10`, user.id),
      questionnaire_done: db.val(
        `SELECT COUNT(*) AS n FROM questionnaire_responses qr
           JOIN questionnaires q ON q.id = qr.questionnaire_id
          WHERE qr.user_id = ? AND q.audience = ?`, user.id, audience) > 0,
    };

    if (audience === 'patient') {
      payload.family = familyFor(db, user.id);
      payload.family_summary = {
        total: payload.family.length,
        notified: payload.family.filter((f) => f.invitation_id).length,
        opened: payload.family.filter((f) => f.opened_at).length,
        booked: payload.family.filter((f) => f.booked_at).length,
      };
    } else {
      const inv = db.get(
        `SELECT i.*, u.full_name AS sender_name, r.relation_type
           FROM invitations i
           JOIN relationships r ON r.id = i.relationship_id
           JOIN users u ON u.id = i.sender_user_id
          WHERE r.relative_user_id = ? ORDER BY i.id DESC LIMIT 1`, user.id);
      payload.invitation = inv || null;
      payload.risk = inv
        ? { headline: '1 in 2', label: 'Close relatives may carry FH', from: inv.sender_name, relation: inv.relation_type }
        : null;
    }
    return payload;
  });

  /* ------------------------------------------------------- family -------- */

  route('GET', '/api/family', ({ user }) => {
    if (user.role !== 'patient') forbidden('Only diagnosed patients have a family cascade list');
    return familyFor(db, user.id);
  });

  route('POST', '/api/family', ({ user, body }) => {
    if (user.role !== 'patient') forbidden('Only diagnosed patients can add relatives');
    const name = String(body.display_name || '').trim();
    const type = String(body.relation_type || '');
    if (!name) bad('A name is required');
    if (!['parent', 'sibling', 'child', 'other'].includes(type)) bad('Invalid relation type');
    if (db.get('SELECT id FROM relationships WHERE patient_user_id = ? AND display_name = ?', user.id, name)) {
      bad('You have already added a relative with that name');
    }
    const id = db.run(
      `INSERT INTO relationships (patient_user_id,display_name,relation_type,degree,contact_email,contact_phone)
       VALUES (?,?,?,?,?,?)`,
      user.id, name, type, type === 'other' ? 2 : 1,
      body.contact_email || null, body.contact_phone || null
    ).lastInsertRowid;
    audit(db, user.id, 'family.add', 'relationship', id, `${type}: ${name}`);
    return db.get('SELECT * FROM relationships WHERE id = ?', id);
  });

  route('DELETE', '/api/family/:id', ({ user, params }) => {
    const rel = db.get('SELECT * FROM relationships WHERE id = ?', Number(params.id));
    if (!rel) notFound();
    if (rel.patient_user_id !== user.id) forbidden();
    if (db.get('SELECT id FROM invitations WHERE relationship_id = ?', rel.id)) {
      bad('This relative has already been notified and cannot be removed');
    }
    db.run('DELETE FROM relationships WHERE id = ?', rel.id);
    audit(db, user.id, 'family.remove', 'relationship', rel.id, rel.display_name);
    return { ok: true };
  });

  /* ------------------------------------------------------ cascade -------- */

  route('GET', '/api/cascade/templates', ({ query }) => {
    const rel = query.relation_type || 'sibling';
    const tpl = db.get('SELECT * FROM message_templates WHERE relation_type = ? AND language = ?', rel, query.language || 'en')
      || db.get("SELECT * FROM message_templates WHERE relation_type = 'other' AND language = 'en'");
    return { template: tpl, prompts: db.all('SELECT * FROM message_prompts ORDER BY sort_order') };
  });

  route('POST', '/api/cascade/send', async ({ user, body, origin }) => {
    if (user.role !== 'patient') forbidden('Only diagnosed patients can send cascade alerts');
    const rel = db.get('SELECT * FROM relationships WHERE id = ?', Number(body.relationship_id));
    if (!rel) notFound('Relative not found');
    if (rel.patient_user_id !== user.id) forbidden();
    const channel = String(body.channel || '');
    if (!['whatsapp', 'sms', 'email'].includes(channel)) bad('Choose WhatsApp, SMS or email');
    const message = String(body.message_body || '').trim();
    if (message.length < 20) bad('Message is too short to send');

    // Contact details are captured on the send screen, so save any update and
    // require the one the chosen channel actually needs.
    const phone = body.contact_phone !== undefined
      ? String(body.contact_phone || '').trim() : rel.contact_phone;
    const email = body.contact_email !== undefined
      ? String(body.contact_email || '').trim() : rel.contact_email;

    if (channel === 'email') {
      if (!email) bad(`Enter an email address for ${rel.display_name} before sending`);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad('That email address does not look valid');
    } else {
      if (!phone) bad(`Enter a mobile number for ${rel.display_name} before sending`);
      const digits = phone.replace(/\D/g, '');
      if (digits.length < 8) bad('That mobile number does not look valid');
    }

    if (phone !== rel.contact_phone || email !== rel.contact_email) {
      db.run('UPDATE relationships SET contact_phone = ?, contact_email = ? WHERE id = ?',
        phone || null, email || null, rel.id);
      rel.contact_phone = phone;
      rel.contact_email = email;
    }

    const existing = db.get('SELECT * FROM invitations WHERE relationship_id = ?', rel.id);
    let invitationId;
    if (existing) {
      db.run(
        `UPDATE invitations SET channel = ?, message_body = ?, sent_at = datetime('now'),
                                patient_nudged_at = NULL WHERE id = ?`,
        channel, message, existing.id
      );
      invitationId = existing.id;
      db.run('INSERT INTO invitation_events (invitation_id,event_type,detail) VALUES (?,?,?)',
        invitationId, 'resent', `via ${channel}`);
    } else {
      const token = randomToken(12);
      const generation = (db.val(
        `SELECT MAX(i.generation) AS g FROM invitations i
           JOIN relationships r ON r.id = i.relationship_id
          WHERE r.relative_user_id = ?`, user.id) || 0) + 1;
      invitationId = db.run(
        `INSERT INTO invitations (token,relationship_id,sender_user_id,channel,message_body,generation)
         VALUES (?,?,?,?,?,?)`,
        token, rel.id, user.id, channel, message, generation
      ).lastInsertRowid;
      db.run('INSERT INTO invitation_events (invitation_id,event_type,detail) VALUES (?,?,?)',
        invitationId, 'sent', `via ${channel}`);
    }

    completeMilestone(db, user.id, 'notified_family');
    audit(db, user.id, 'cascade.send', 'invitation', invitationId, `channel=${channel}`);

    const inv = db.get('SELECT * FROM invitations WHERE id = ?', invitationId);
    const shareUrl = inviteUrl(origin, inv.token);

    // Dispatch through a configured provider if one exists, otherwise return a
    // deep link so the patient sends it from their own WhatsApp / Messages /
    // mail app — which is what we argue for in the proposal anyway.
    const delivery = await sendMessage({
      channel,
      phone: rel.contact_phone,
      email: rel.contact_email,
      body: message,
      url: shareUrl,
      senderName: user.full_name,
    });

    db.run('INSERT INTO invitation_events (invitation_id,event_type,detail) VALUES (?,?,?)',
      invitationId, delivery.sent ? 'dispatched' : 'handoff',
      delivery.sent ? `${delivery.provider} id=${delivery.id}` : `deep link via ${channel}`);

    return {
      invitation: inv,
      share_url: shareUrl,
      deep_link: delivery.deep_link,
      delivery_mode: delivery.mode,
      delivered: delivery.sent,
      delivery: delivery.sent
        ? `Sent via ${channel} to ${rel.display_name}`
        : `Ready to send to ${rel.display_name} from your own ${
            channel === 'whatsapp' ? 'WhatsApp' : channel === 'sms' ? 'Messages app' : 'email'}`,
      family: familyFor(db, user.id),
    };
  });

  /** Which delivery providers are configured on this deployment. */
  route('GET', '/api/delivery/status', () => ({
    providers: providerStatus(),
    mode: Object.values(providerStatus()).some(Boolean) ? 'mixed' : 'handoff',
  }));

  /** Rebuild a deep link for an existing invitation (used by "Send reminder"). */
  route('GET', '/api/cascade/deep-link/:id', ({ user, params, origin }) => {
    const inv = db.get('SELECT * FROM invitations WHERE id = ?', Number(params.id));
    if (!inv) notFound();
    if (inv.sender_user_id !== user.id) forbidden();
    const rel = db.get('SELECT * FROM relationships WHERE id = ?', inv.relationship_id);
    return {
      deep_link: buildDeepLink({
        channel: inv.channel, phone: rel.contact_phone, email: rel.contact_email,
        body: inv.message_body, url: inviteUrl(origin, inv.token),
        senderName: user.full_name,
      }),
      channel: inv.channel,
    };
  });

  route('POST', '/api/cascade/nudge/:id', ({ user, params }) => {
    const inv = db.get('SELECT * FROM invitations WHERE id = ?', Number(params.id));
    if (!inv) notFound();
    if (inv.sender_user_id !== user.id) forbidden();
    const rel = db.get('SELECT * FROM relationships WHERE id = ?', inv.relationship_id);
    db.run(
      `INSERT INTO reminders (invitation_id,user_id,rule_key,channel,body,status,sent_at)
       VALUES (?,?,?,?,?, 'sent', datetime('now'))`,
      inv.id, rel.relative_user_id ?? user.id, 'manual_nudge', inv.channel,
      `A gentle reminder from ${user.full_name}: your FH screening link is still waiting for you.`
    );
    db.run(`UPDATE invitations SET reminder_count = reminder_count + 1, last_reminder_at = datetime('now') WHERE id = ?`, inv.id);
    db.run('INSERT INTO invitation_events (invitation_id,event_type,detail) VALUES (?,?,?)', inv.id, 'reminder_sent', 'manual');
    audit(db, user.id, 'cascade.nudge', 'invitation', inv.id, null);
    return db.get('SELECT * FROM invitations WHERE id = ?', inv.id);
  });

  /* ------------------------------------------- public invitation link ---- */

  route('GET', '/api/invite/:token', ({ params }) => {
    const inv = db.get(
      `SELECT i.*, r.display_name, r.relation_type, r.relative_user_id, r.contact_email, r.contact_phone,
              u.full_name AS sender_name
         FROM invitations i
         JOIN relationships r ON r.id = i.relationship_id
         JOIN users u ON u.id = i.sender_user_id
        WHERE i.token = ?`, params.token);
    if (!inv) notFound('This link is not valid');

    if (!inv.opened_at) {
      db.run("UPDATE invitations SET opened_at = datetime('now'), status = 'opened' WHERE id = ?", inv.id);
      db.run('INSERT INTO invitation_events (invitation_id,event_type) VALUES (?,?)', inv.id, 'opened');
      inv.opened_at = now();
      inv.status = 'opened';
    }

    return {
      invitation: {
        token: inv.token, sender_name: inv.sender_name, display_name: inv.display_name,
        relation_type: inv.relation_type, message_body: inv.message_body,
        status: inv.status, already_registered: !!inv.relative_user_id,
        contact_email: inv.contact_email, contact_phone: inv.contact_phone,
      },
      personal_note: (() => {
        const m = db.get(
          'SELECT kind, mime_type, duration_sec, data_base64 FROM personal_media WHERE invitation_id = ?',
          inv.id);
        return m ? { ...m, from: inv.sender_name } : null;
      })(),
      risk: { headline: '1 in 2', label: 'Close relatives may carry FH' },
      education: db.all(
        "SELECT * FROM education_content WHERE audience IN ('relative','both') ORDER BY sort_order"),
      faqs: db.all("SELECT * FROM faqs WHERE audience IN ('relative','both') ORDER BY sort_order"),
    };
  }, { auth: false });

  route('POST', '/api/invite/:token/register', ({ params, body }) => {
    const inv = db.get(
      `SELECT i.*, r.id AS relationship_id, r.display_name, r.relative_user_id
         FROM invitations i JOIN relationships r ON r.id = i.relationship_id
        WHERE i.token = ?`, params.token);
    if (!inv) notFound('This link is not valid');
    if (inv.relative_user_id) bad('An account has already been created from this link');

    const nric = String(body.nric || '').trim().toUpperCase();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!/^[STFGM]\d{7}[A-Z]$/.test(nric)) bad('Enter a valid NRIC/FIN (Singpass verification)');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad('Enter a valid email address');
    if (password.length < 8) bad('Password must be at least 8 characters');
    if (db.get('SELECT id FROM users WHERE nric = ? OR lower(email) = ?', nric, email)) {
      bad('An account already exists for that NRIC or email');
    }

    const result = db.tx(() => {
      const userId = db.run(
        `INSERT INTO users (nric,full_name,email,phone,date_of_birth,gender,role,password_hash,language,onboarded_at)
         VALUES (?,?,?,?,?,?, 'relative', ?,?, datetime('now'))`,
        nric, String(body.full_name || inv.display_name), email, body.phone || null,
        body.date_of_birth || null, body.gender || null,
        hashPassword(password), body.language || 'en'
      ).lastInsertRowid;

      db.run('UPDATE relationships SET relative_user_id = ? WHERE id = ?', userId, inv.relationship_id);
      db.run("UPDATE invitations SET registered_at = datetime('now'), status = 'registered' WHERE id = ?", inv.id);
      db.run('INSERT INTO invitation_events (invitation_id,event_type) VALUES (?,?)', inv.id, 'registered');
      db.run("INSERT INTO diagnoses (user_id,status,source) VALUES (?, 'pending', 'cascade')", userId);

      for (const c of db.all('SELECT key, required FROM consent_types')) {
        const granted = c.required ? 1 : (body.consents && body.consents[c.key] ? 1 : 0);
        db.run('INSERT INTO user_consents (user_id,consent_key,granted) VALUES (?,?,?)', userId, c.key, granted);
        db.run('INSERT INTO consent_events (user_id,consent_key,granted) VALUES (?,?,?)', userId, c.key, granted);
      }

      const templates = db.all("SELECT key FROM milestone_templates WHERE audience = 'relative' ORDER BY sort_order");
      templates.forEach((t, i) =>
        db.run('INSERT INTO user_milestones (user_id,milestone_key,status,completed_at) VALUES (?,?,?,?)',
          userId, t.key, i === 0 ? 'complete' : i === 1 ? 'active' : 'pending', i === 0 ? now() : null)
      );

      audit(db, userId, 'invite.register', 'invitation', inv.id, 'relative account created from cascade link');
      return userId;
    });

    const token = createSession(db, result);
    const user = db.get('SELECT id,nric,full_name,email,role,language FROM users WHERE id = ?', result);
    return { token, user };
  }, { auth: false });

  /* ---------------------------------------------------- education -------- */

  route('GET', '/api/education', ({ user, query }) => {
    const audience = query.audience || audienceFor(user);
    const lang = query.lang || user.language || 'en';
    const content = db.all(
      "SELECT * FROM education_content WHERE audience = 'both' OR audience = ? ORDER BY sort_order", audience);
    const faqs = db.all(
      "SELECT * FROM faqs WHERE audience = 'both' OR audience = ? ORDER BY sort_order", audience);
    return {
      lang,
      content: localise(db, 'education_content', content, ['title', 'body'], lang),
      faqs: localise(db, 'faqs', faqs, ['question', 'answer'], lang),
    };
  });

  /* ---------------------------------------------------------- i18n ------- */

  route('GET', '/api/i18n', ({ user, query }) => {
    const lang = query.lang || user.language || 'en';
    const rows = db.all('SELECT key, text FROM ui_strings WHERE lang = ?', lang);
    const fallback = db.all("SELECT key, text FROM ui_strings WHERE lang = 'en'");
    const strings = Object.fromEntries(fallback.map((r) => [r.key, r.text]));
    for (const r of rows) strings[r.key] = r.text;
    return { lang, languages: LANGUAGES, strings };
  });

  route('PUT', '/api/me/language', ({ user, body }) => {
    const lang = String(body.language || '');
    if (!LANGUAGES.some((l) => l.code === lang)) bad('Unsupported language');
    db.run('UPDATE users SET language = ? WHERE id = ?', lang, user.id);
    audit(db, user.id, 'language.change', 'user', user.id, lang);
    return { language: lang };
  });

  /* ------------------------------------------------------- pedigree ------ */

  route('GET', '/api/pedigree', ({ user }) => {
    const rootId = user.role === 'patient'
      ? user.id
      : db.val(`SELECT r.patient_user_id FROM relationships r WHERE r.relative_user_id = ? LIMIT 1`, user.id);
    if (!rootId) return { nodes: [], edges: [], root: null };
    const tree = buildPedigree(db, rootId);
    const root = db.get('SELECT id, full_name FROM users WHERE id = ?', rootId);
    return {
      ...tree, root,
      summary: {
        total: tree.nodes.length,
        carriers: tree.nodes.filter((n) => n.status === 'carrier').length,
        cleared: tree.nodes.filter((n) => n.status === 'cleared').length,
        untested: tree.nodes.filter((n) => n.status === 'untested').length,
      },
    };
  });

  /* --------------------------------------------------- risk scoring ------ */

  route('GET', '/api/risk', ({ user }) => ({
    items: DLCN_ITEMS,
    ldl_bands: LDL_BANDS,
    latest: db.get(
      'SELECT * FROM risk_assessments WHERE user_id = ? ORDER BY id DESC LIMIT 1', user.id),
    history: db.all(
      'SELECT total_score, category, assessed_at FROM risk_assessments WHERE user_id = ? ORDER BY id', user.id),
  }));

  route('POST', '/api/risk', ({ user, body }) => {
    const ldl = Number(body.ldl_mmol_l);
    if (!(ldl > 0) || ldl > 30) bad('Enter an LDL value in mmol/L (typically 2–12)');
    const selected = Array.isArray(body.selected) ? body.selected.map(String) : [];
    const dnaConfirmed = !!db.get(
      "SELECT id FROM diagnoses WHERE user_id = ? AND status = 'positive'", user.id);

    const result = scoreDLCN(ldl, selected, dnaConfirmed);
    const id = db.run(
      `INSERT INTO risk_assessments (user_id,ldl_mmol_l,family_history_pts,clinical_history_pts,
         physical_exam_pts,ldl_pts,total_score,category,eligible_for_testing,assessed_by,source)
       VALUES (?,?,?,?,?,?,?,?,?,?, 'self')`,
      user.id, ldl, result.family_history_pts, result.clinical_history_pts,
      result.physical_exam_pts, result.ldl_pts, result.total_score,
      result.category, result.eligible_for_testing, user.id
    ).lastInsertRowid;

    audit(db, user.id, 'risk.assess', 'risk_assessment', id, `${result.total_score} (${result.category})`);
    rebuildWorklist(db);
    return { id, ...result };
  });

  /* --------------------------------------------------------- chat -------- */

  route('POST', '/api/chat', ({ user, body }) => {
    const text = String(body.message || '').trim();
    if (!text) bad('Type a question first');
    if (text.length > 150) bad('Please keep questions under 150 characters');

    const result = answerQuestion(db, user, text);
    const logging = hasConsent(db, user.id, 'ai_chat_logging');

    if (logging) {
      let sessionId = body.session_id
        ? Number(body.session_id)
        : db.val('SELECT id FROM chat_sessions WHERE user_id = ? ORDER BY id DESC LIMIT 1', user.id);
      if (!sessionId) sessionId = db.run('INSERT INTO chat_sessions (user_id) VALUES (?)', user.id).lastInsertRowid;
      db.run('INSERT INTO chat_messages (session_id,sender,body) VALUES (?,?,?)', sessionId, 'user', text);
      db.run('INSERT INTO chat_messages (session_id,sender,body,matched_kb_id) VALUES (?,?,?,?)',
        sessionId, 'assistant', result.answer, result.kb_id);
      result.session_id = sessionId;
    }

    result.logged = logging;
    result.disclaimer =
      'This AI assistant provides general information only and is not a substitute for professional medical advice, diagnosis, or treatment. Always consult your doctor or other qualified healthcare providers regarding medical concerns.';
    return result;
  });

  route('GET', '/api/chat/history', ({ user }) => {
    if (!hasConsent(db, user.id, 'ai_chat_logging')) return { logging: false, messages: [] };
    return {
      logging: true,
      messages: db.all(
        `SELECT m.id, m.sender, m.body, m.created_at
           FROM chat_messages m JOIN chat_sessions s ON s.id = m.session_id
          WHERE s.user_id = ? ORDER BY m.id`, user.id),
    };
  });

  route('DELETE', '/api/chat/history', ({ user }) => {
    db.run('DELETE FROM chat_sessions WHERE user_id = ?', user.id);
    audit(db, user.id, 'chat.clear', 'chat_sessions', null, null);
    return { ok: true };
  });

  /* ----------------------------------------------- questionnaire --------- */

  route('GET', '/api/questionnaire', ({ user, query }) => {
    const audience = query.audience || audienceFor(user);
    const q = db.get('SELECT * FROM questionnaires WHERE audience = ?', audience);
    if (!q) notFound('No questionnaire for this audience');
    const questions = db.all('SELECT * FROM questions WHERE questionnaire_id = ? ORDER BY sort_order', q.id);
    for (const question of questions) {
      question.options = db.all('SELECT id,label,concern_tag FROM question_options WHERE question_id = ? ORDER BY sort_order', question.id);
    }
    const previous = db.get(
      'SELECT * FROM questionnaire_responses WHERE user_id = ? AND questionnaire_id = ? ORDER BY id DESC LIMIT 1',
      user.id, q.id);
    return { questionnaire: q, questions, previous_response_at: previous ? previous.submitted_at : null };
  });

  route('POST', '/api/questionnaire', ({ user, body }) => {
    const optionIds = Array.isArray(body.option_ids) ? body.option_ids.map(Number).filter(Boolean) : [];
    if (!optionIds.length) bad('Select at least one answer');

    const options = db.all(
      `SELECT o.id, o.concern_tag, o.question_id FROM question_options o
        WHERE o.id IN (${optionIds.map(() => '?').join(',')})`, ...optionIds);
    if (options.length !== optionIds.length) bad('One or more answers were not recognised');

    const questionnaireId = db.val(
      'SELECT questionnaire_id FROM questions WHERE id = ?', options[0].question_id);

    const responseId = db.tx(() => {
      const rid = db.run('INSERT INTO questionnaire_responses (user_id,questionnaire_id) VALUES (?,?)',
        user.id, questionnaireId).lastInsertRowid;
      for (const o of options) {
        db.run('INSERT INTO response_answers (response_id,question_id,option_id) VALUES (?,?,?)',
          rid, o.question_id, o.id);
      }
      return rid;
    });

    const tags = [...new Set(options.map((o) => o.concern_tag))];
    const recos = db.all(
      `SELECT * FROM recommendations WHERE concern_tag IN (${tags.map(() => '?').join(',')})`, ...tags);

    audit(db, user.id, 'questionnaire.submit', 'questionnaire_response', responseId, tags.join(','));
    return { response_id: responseId, concern_tags: tags, recommendations: recos };
  });

  /* -------------------------------------------------------- booking ------ */

  route('GET', '/api/services', ({ user, query }) => {
    const audience = query.audience || audienceFor(user);
    const lang = query.lang || user.language || 'en';
    return db.all("SELECT * FROM services WHERE audience = 'both' OR audience = ? ORDER BY key", audience)
      .map((s) => ({ ...s, label: uiString(db, `service.${s.key}`, lang, s.label) }));
  });

  /**
   * Clinics, optionally ranked by distance from the user.
   *
   * Coordinates arrive from the browser's geolocation API and are used for this
   * request only — nothing about the user's position is stored, which keeps a
   * location feature out of scope for consent entirely.
   */
  route('GET', '/api/clinics', ({ query }) => {
    const lat = query.lat !== undefined ? Number(query.lat) : null;
    const lng = query.lng !== undefined ? Number(query.lng) : null;
    const hasPos = Number.isFinite(lat) && Number.isFinite(lng);

    let rows = db.all('SELECT * FROM clinics ORDER BY type, name').map((c) => ({
      ...c,
      distance_km: hasPos ? haversineKm(lat, lng, c.latitude, c.longitude) : null,
      directions_url: directionsUrl(c),
    }));

    if (hasPos) {
      rows.sort((a, b) => (a.distance_km ?? 1e9) - (b.distance_km ?? 1e9));
    }
    if (query.type) rows = rows.filter((c) => c.type === query.type);
    if (query.region) rows = rows.filter((c) => c.region === query.region);
    return rows;
  });

  /** Subsidy schemes, optionally narrowed to one service. */
  route('GET', '/api/subsidies', ({ query }) => {
    const rows = db.all('SELECT * FROM subsidies ORDER BY sort_order');
    const filtered = query.service_key
      ? rows.filter((r) => (r.applies_to || '').split(',').includes(query.service_key))
      : rows;
    return filtered.map((r) => ({ ...r, steps: r.how_to_claim.split('\n').filter(Boolean) }));
  }, { auth: false });

  /* ------------------------------------------ personal voice / video ----- */

  // Comfortably fits a 60-second voice note or a short video clip.
  const MAX_MEDIA_BYTES = 4 * 1024 * 1024;

  route('POST', '/api/cascade/:id/media', ({ user, params, body }) => {
    const inv = db.get('SELECT * FROM invitations WHERE id = ?', Number(params.id));
    if (!inv) notFound();
    if (inv.sender_user_id !== user.id) forbidden();

    const kind = body.kind === 'video' ? 'video' : 'audio';
    const data = String(body.data_base64 || '');
    if (!data) bad('No recording was received');
    const bytes = Math.floor(data.length * 0.75);
    if (bytes > MAX_MEDIA_BYTES) bad('That recording is too long — keep it under about a minute');

    db.run(
      `INSERT INTO personal_media (invitation_id,kind,mime_type,duration_sec,byte_size,data_base64)
       VALUES (?,?,?,?,?,?)
       ON CONFLICT(invitation_id) DO UPDATE SET
         kind=excluded.kind, mime_type=excluded.mime_type, duration_sec=excluded.duration_sec,
         byte_size=excluded.byte_size, data_base64=excluded.data_base64, created_at=datetime('now')`,
      inv.id, kind, String(body.mime_type || 'audio/webm').slice(0, 60),
      Number(body.duration_sec) || null, bytes, data
    );
    db.run('INSERT INTO invitation_events (invitation_id,event_type,detail) VALUES (?,?,?)',
      inv.id, 'personal_note', `${kind}, ${Math.round(bytes / 1024)} KB`);
    audit(db, user.id, 'cascade.media', 'invitation', inv.id, kind);
    return { ok: true, kind, byte_size: bytes };
  });

  route('DELETE', '/api/cascade/:id/media', ({ user, params }) => {
    const inv = db.get('SELECT * FROM invitations WHERE id = ?', Number(params.id));
    if (!inv) notFound();
    if (inv.sender_user_id !== user.id) forbidden();
    db.run('DELETE FROM personal_media WHERE invitation_id = ?', inv.id);
    return { ok: true };
  });

  /** Published contact directory — also served to signed-out users. */
  route('GET', '/api/contacts', () =>
    db.all('SELECT * FROM contacts ORDER BY sort_order, organisation'), { auth: false });

  route('GET', '/api/clinics/regions', () =>
    db.all('SELECT region, COUNT(*) AS n FROM clinics GROUP BY region ORDER BY region'));

  route('GET', '/api/slots', ({ query }) => {
    const service = query.service_key;
    if (!service) bad('service_key is required');
    const params = [service];
    let sql = `SELECT s.id, s.starts_at, s.duration_min, s.service_key,
                      c.id AS clinic_id, c.name AS clinic_name, c.short_name, c.region,
                      c.address, c.postal_code, c.type, c.cluster, c.website, c.phone,
                      c.opening_hours, c.latitude, c.longitude,
                      sv.label AS service_label, sv.subsidised
                 FROM appointment_slots s
                 JOIN clinics c ON c.id = s.clinic_id
                 JOIN services sv ON sv.key = s.service_key
                WHERE s.is_booked = 0 AND s.service_key = ?`;
    if (query.clinic_id) { sql += ' AND c.id = ?'; params.push(Number(query.clinic_id)); }
    if (query.region) { sql += ' AND c.region = ?'; params.push(query.region); }
    sql += ' ORDER BY s.starts_at LIMIT 400';

    const lat = query.lat !== undefined ? Number(query.lat) : null;
    const lng = query.lng !== undefined ? Number(query.lng) : null;
    const hasPos = Number.isFinite(lat) && Number.isFinite(lng);

    const rows = db.all(sql, ...params).map((s) => ({
      ...s,
      distance_km: hasPos ? haversineKm(lat, lng, s.latitude, s.longitude) : null,
      directions_url: directionsUrl({
        name: s.clinic_name, address: s.address, postal_code: s.postal_code }),
    }));

    // Nearest clinic first when we know where the user is, then soonest slot.
    if (hasPos) {
      rows.sort((a, b) =>
        (a.distance_km ?? 1e9) - (b.distance_km ?? 1e9) || a.starts_at.localeCompare(b.starts_at));
    }
    return rows;
  });

  route('POST', '/api/appointments', ({ user, body }) => {
    const slotId = Number(body.slot_id);
    if (!slotId) bad('Choose an appointment slot');

    const booked = db.tx(() => {
      const slot = db.get('SELECT * FROM appointment_slots WHERE id = ?', slotId);
      if (!slot) notFound('That slot no longer exists');
      if (slot.is_booked) bad('That slot has just been taken — please choose another');
      db.run('UPDATE appointment_slots SET is_booked = 1 WHERE id = ?', slotId);

      const invitation = db.get(
        `SELECT i.id FROM invitations i JOIN relationships r ON r.id = i.relationship_id
          WHERE r.relative_user_id = ? ORDER BY i.id DESC LIMIT 1`, user.id);

      const id = db.run(
        `INSERT INTO appointments (user_id,slot_id,invitation_id,status,outcome)
         VALUES (?,?,?, 'booked', 'pending')`,
        user.id, slotId, invitation ? invitation.id : null
      ).lastInsertRowid;

      if (invitation) {
        db.run("UPDATE invitations SET booked_at = datetime('now'), status = 'booked' WHERE id = ? AND booked_at IS NULL", invitation.id);
        db.run('INSERT INTO invitation_events (invitation_id,event_type,detail) VALUES (?,?,?)',
          invitation.id, 'booked', `slot ${slotId}`);
      }
      return id;
    });

    completeMilestone(db, user.id, user.role === 'patient' ? 'counselling' : 'booked_screening');
    audit(db, user.id, 'appointment.book', 'appointment', booked, `slot=${slotId}`);

    return db.get(
      `SELECT a.id, a.status, a.outcome, a.booked_at, s.starts_at, s.duration_min,
              sv.label AS service_label, c.name AS clinic_name, c.address
         FROM appointments a
         JOIN appointment_slots s ON s.id = a.slot_id
         JOIN services sv ON sv.key = s.service_key
         JOIN clinics c ON c.id = s.clinic_id
        WHERE a.id = ?`, booked);
  });

  route('GET', '/api/appointments', ({ user }) =>
    localiseServices(db, user.language, db.all(
      `SELECT a.id, a.status, a.outcome, a.booked_at, s.starts_at, s.duration_min,
              sv.label AS service_label, sv.key AS service_key, c.name AS clinic_name, c.address
         FROM appointments a
         JOIN appointment_slots s ON s.id = a.slot_id
         JOIN services sv ON sv.key = s.service_key
         JOIN clinics c ON c.id = s.clinic_id
        WHERE a.user_id = ? ORDER BY s.starts_at`, user.id)));

  route('POST', '/api/appointments/:id/cancel', ({ user, params }) => {
    const appt = db.get('SELECT * FROM appointments WHERE id = ?', Number(params.id));
    if (!appt) notFound();
    if (appt.user_id !== user.id) forbidden();
    if (appt.status !== 'booked') bad('Only upcoming appointments can be cancelled');
    db.tx(() => {
      db.run("UPDATE appointments SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?", appt.id);
      db.run('UPDATE appointment_slots SET is_booked = 0 WHERE id = ?', appt.slot_id);
      if (appt.invitation_id) {
        const stillBooked = db.val(
          "SELECT COUNT(*) AS n FROM appointments WHERE invitation_id = ? AND status = 'booked'", appt.invitation_id);
        if (!stillBooked) {
          db.run('UPDATE invitations SET booked_at = NULL WHERE id = ?', appt.invitation_id);
          refreshInvitationStatus(db, appt.invitation_id);
        }
      }
    });
    audit(db, user.id, 'appointment.cancel', 'appointment', appt.id, null);
    return { ok: true };
  });

  /* -------------------------------------------------------- journey ------ */

  route('GET', '/api/journey', ({ user }) => {
    ensureMilestones(db, user.id, audienceFor(user));
    return journeyFor(db, user);
  });

  route('POST', '/api/journey/:key/complete', ({ user, params }) => {
    if (!db.get('SELECT key FROM milestone_templates WHERE key = ?', params.key)) notFound('Unknown milestone');
    completeMilestone(db, user.id, params.key);
    audit(db, user.id, 'journey.complete', 'milestone', null, params.key);
    return journeyFor(db, user);
  });

  /* ------------------------------------------------------ reminders ------ */

  route('GET', '/api/reminders', ({ user }) =>
    db.all('SELECT * FROM reminders WHERE user_id = ? ORDER BY id DESC', user.id));

  route('POST', '/api/reminders/:id/read', ({ user, params }) => {
    db.run("UPDATE reminders SET status = 'read' WHERE id = ? AND user_id = ?", Number(params.id), user.id);
    return { ok: true };
  });

  /* -------------------------------------------- clinician dashboard ------ */

  const clinician = { roles: ['clinician', 'admin'] };

  route('GET', '/api/admin/metrics', () => {
    const funnel = db.get('SELECT * FROM v_cascade_funnel') || {};
    const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
    return {
      funnel: {
        ...funnel,
        open_rate: pct(funnel.opened, funnel.sent),
        click_through_rate: pct(funnel.registered, funnel.opened),
        booking_uptake: pct(funnel.booked, funnel.sent),
        screening_completion: pct(funnel.screened, funnel.booked),
      },
      first_degree_participation: (() => {
        const total = db.val('SELECT COUNT(*) AS n FROM relationships WHERE degree = 1');
        const booked = db.val(
          `SELECT COUNT(*) AS n FROM relationships r JOIN invitations i ON i.relationship_id = r.id
            WHERE r.degree = 1 AND i.booked_at IS NOT NULL`);
        return { total, booked, rate: pct(booked, total), programme_target: 50, baseline: 25 };
      })(),
      by_channel: db.all(
        `SELECT channel, COUNT(*) AS sent,
                SUM(CASE WHEN opened_at IS NOT NULL THEN 1 ELSE 0 END) AS opened,
                SUM(CASE WHEN booked_at IS NOT NULL THEN 1 ELSE 0 END) AS booked
           FROM invitations GROUP BY channel ORDER BY sent DESC`),
      by_generation: db.all(
        `SELECT generation, COUNT(*) AS invitations,
                SUM(CASE WHEN booked_at IS NOT NULL THEN 1 ELSE 0 END) AS booked
           FROM invitations GROUP BY generation ORDER BY generation`),
      diagnoses: db.all('SELECT status, source, COUNT(*) AS n FROM diagnoses GROUP BY status, source'),
      barriers: db.all(
        `SELECT o.concern_tag, COUNT(*) AS n
           FROM response_answers ra JOIN question_options o ON o.id = ra.option_id
          GROUP BY o.concern_tag ORDER BY n DESC`),
      appointments: db.all('SELECT status, COUNT(*) AS n FROM appointments GROUP BY status'),
      reminders_sent: db.val("SELECT COUNT(*) AS n FROM reminders WHERE status IN ('sent','read')"),
      median_days_to_book: (() => {
        const rows = db.all(
          `SELECT julianday(booked_at) - julianday(sent_at) AS d FROM invitations
            WHERE booked_at IS NOT NULL ORDER BY d`);
        if (!rows.length) return null;
        return Math.round(rows[Math.floor(rows.length / 2)].d * 10) / 10;
      })(),
    };
  }, clinician);

  route('GET', '/api/admin/patients', () =>
    db.all(
      `SELECT u.id, u.full_name, u.role, u.email, d.status AS diagnosis, d.source, d.variant_gene,
              d.ldl_mmol_l, d.diagnosed_on,
              (SELECT COUNT(*) FROM relationships r WHERE r.patient_user_id = u.id) AS relatives,
              (SELECT COUNT(*) FROM relationships r JOIN invitations i ON i.relationship_id = r.id
                WHERE r.patient_user_id = u.id) AS notified,
              (SELECT COUNT(*) FROM relationships r JOIN invitations i ON i.relationship_id = r.id
                WHERE r.patient_user_id = u.id AND i.booked_at IS NOT NULL) AS booked
         FROM users u
         LEFT JOIN diagnoses d ON d.user_id = u.id
        WHERE u.role IN ('patient','relative')
        ORDER BY u.id`), clinician);

  route('GET', '/api/admin/invitations', () =>
    db.all(
      `SELECT i.id, i.token, i.channel, i.status, i.sent_at, i.opened_at, i.registered_at,
              i.booked_at, i.screened_at, i.reminder_count, i.generation,
              sender.full_name AS sender_name, r.display_name AS relative_name, r.relation_type
         FROM invitations i
         JOIN relationships r ON r.id = i.relationship_id
         JOIN users sender ON sender.id = i.sender_user_id
        ORDER BY i.sent_at DESC`), clinician);

  route('GET', '/api/admin/appointments', () =>
    db.all(
      `SELECT a.id, a.status, a.outcome, a.booked_at, s.starts_at,
              u.id AS user_id, u.full_name, u.role, sv.label AS service_label, c.name AS clinic_name
         FROM appointments a
         JOIN users u ON u.id = a.user_id
         JOIN appointment_slots s ON s.id = a.slot_id
         JOIN services sv ON sv.key = s.service_key
         JOIN clinics c ON c.id = s.clinic_id
        ORDER BY s.starts_at DESC`), clinician);

  /** Record a screening outcome. A positive result restarts the cascade. */
  route('POST', '/api/admin/appointments/:id/outcome', ({ user, params, body }) => {
    const outcome = String(body.outcome || '');
    if (!['positive', 'negative', 'pending'].includes(outcome)) bad('Outcome must be positive, negative or pending');
    const appt = db.get('SELECT * FROM appointments WHERE id = ?', Number(params.id));
    if (!appt) notFound();

    let promoted = null;
    db.tx(() => {
      db.run("UPDATE appointments SET outcome = ?, status = 'attended', updated_at = datetime('now') WHERE id = ?",
        outcome, appt.id);

      if (appt.invitation_id && outcome !== 'pending') {
        db.run("UPDATE invitations SET screened_at = datetime('now'), status = 'screened' WHERE id = ?", appt.invitation_id);
        db.run('INSERT INTO invitation_events (invitation_id,event_type,detail) VALUES (?,?,?)',
          appt.invitation_id, 'screened', outcome);
      }

      completeMilestone(db, appt.user_id, 'attended_screening');
      if (outcome !== 'pending') completeMilestone(db, appt.user_id, 'received_results');

      if (outcome === 'positive') {
        const slot = db.get('SELECT clinic_id FROM appointment_slots WHERE id = ?', appt.slot_id);
        promoted = promoteToIndexPatient(db, appt.user_id, { clinicId: slot?.clinic_id, clinicianId: user.id });
      } else if (outcome === 'negative') {
        const existing = db.get("SELECT id FROM diagnoses WHERE user_id = ? AND source = 'cascade'", appt.user_id);
        if (existing) db.run("UPDATE diagnoses SET status = 'negative', diagnosed_on = date('now') WHERE id = ?", existing.id);
        else db.run("INSERT INTO diagnoses (user_id,status,diagnosed_on,source) VALUES (?, 'negative', date('now'), 'cascade')", appt.user_id);
      }
    });

    audit(db, user.id, 'screening.outcome', 'appointment', appt.id, outcome);
    return { ok: true, outcome, cascade_restarted: !!promoted, promoted };
  }, clinician);

  /* ------------------------------------------------- charts & analytics -- */

  route('GET', '/api/admin/charts', () => {
    const days = 180;
    // Weekly buckets are more readable than daily at this volume.
    const weekly = db.all(`
      SELECT strftime('%Y-%W', sent_at) AS week,
             MIN(date(sent_at))         AS week_start,
             COUNT(*)                   AS sent,
             SUM(CASE WHEN opened_at IS NOT NULL THEN 1 ELSE 0 END) AS opened,
             SUM(CASE WHEN booked_at IS NOT NULL THEN 1 ELSE 0 END) AS booked,
             SUM(CASE WHEN screened_at IS NOT NULL THEN 1 ELSE 0 END) AS screened
        FROM invitations
       WHERE julianday('now') - julianday(sent_at) <= ?
       GROUP BY week ORDER BY week_start`, days);

    const cumulative = [];
    let runSent = 0, runBooked = 0;
    for (const w of weekly) {
      runSent += w.sent; runBooked += w.booked;
      cumulative.push({ week_start: w.week_start, sent: runSent, booked: runBooked });
    }

    return {
      weekly,
      cumulative,
      regional: db.all(`
        SELECT c.region,
               COUNT(DISTINCT a.id) AS appointments,
               SUM(CASE WHEN a.outcome = 'positive' THEN 1 ELSE 0 END) AS positives,
               COUNT(DISTINCT u.id) AS people
          FROM appointments a
          JOIN appointment_slots s ON s.id = a.slot_id
          JOIN clinics c ON c.id = s.clinic_id
          JOIN users u ON u.id = a.user_id
         GROUP BY c.region ORDER BY appointments DESC`),
      risk_distribution: db.all(`
        SELECT category, COUNT(*) AS n, ROUND(AVG(total_score),1) AS avg_score,
               ROUND(AVG(ldl_mmol_l),1) AS avg_ldl
          FROM risk_assessments GROUP BY category
          ORDER BY CASE category WHEN 'definite' THEN 1 WHEN 'probable' THEN 2
                                 WHEN 'possible' THEN 3 ELSE 4 END`),
      relation_uptake: db.all(`
        SELECT r.relation_type,
               COUNT(*) AS invited,
               SUM(CASE WHEN i.opened_at IS NOT NULL THEN 1 ELSE 0 END) AS opened,
               SUM(CASE WHEN i.booked_at IS NOT NULL THEN 1 ELSE 0 END) AS booked
          FROM invitations i JOIN relationships r ON r.id = i.relationship_id
         GROUP BY r.relation_type ORDER BY invited DESC`),
      language_mix: db.all('SELECT language, COUNT(*) AS n FROM users GROUP BY language ORDER BY n DESC'),
      translation_coverage: (() => {
        // Every translatable clinical item: articles, FAQs and assistant answers.
        const items = db.val('SELECT COUNT(*) AS n FROM education_content')
          + db.val('SELECT COUNT(*) AS n FROM faqs')
          + db.val('SELECT COUNT(*) AS n FROM kb_entries');
        const out = {};
        for (const l of ['zh', 'ms', 'ta']) {
          const done = db.val(
            'SELECT COUNT(DISTINCT entity || entity_id) AS n FROM content_translations WHERE lang = ?', l);
          out[l] = {
            translated: Math.min(done, items),
            total: items,
            pct: items ? Math.min(100, Math.round((done / items) * 100)) : 0,
          };
        }
        return out;
      })(),
    };
  }, clinician);

  /* ------------------------------------------------------- worklist ------ */

  route('GET', '/api/admin/worklist', ({ query }) => {
    const status = query.status || 'open';
    return db.all(`
      SELECT t.*, u.full_name AS subject_name, u.email AS subject_email,
             i.token AS invitation_token
        FROM clinician_tasks t
        LEFT JOIN users u ON u.id = t.subject_user_id
        LEFT JOIN invitations i ON i.id = t.invitation_id
       WHERE t.status = ?
       ORDER BY CASE t.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2
                                WHEN 'normal' THEN 3 ELSE 4 END, t.created_at DESC
       LIMIT 200`, status);
  }, clinician);

  route('POST', '/api/admin/worklist/:id/resolve', ({ user, params, body }) => {
    const status = ['resolved', 'dismissed', 'in_progress'].includes(body.status) ? body.status : 'resolved';
    const task = db.get('SELECT * FROM clinician_tasks WHERE id = ?', Number(params.id));
    if (!task) notFound();
    db.run(
      `UPDATE clinician_tasks SET status = ?, resolved_at = datetime('now'),
              resolved_by = ?, resolution_note = ? WHERE id = ?`,
      status, user.id, body.note || null, task.id
    );
    audit(db, user.id, 'worklist.update', 'clinician_task', task.id, status);
    return { ok: true, status };
  }, clinician);

  route('POST', '/api/admin/worklist/rebuild', ({ user }) => {
    const r = rebuildWorklist(db);
    audit(db, user.id, 'worklist.rebuild', null, null, `${r.created} created, ${r.closed} auto-closed`);
    return r;
  }, clinician);

  route('GET', '/api/admin/pedigree/:userId', ({ params }) => {
    const id = Number(params.userId);
    if (!db.get('SELECT id FROM users WHERE id = ?', id)) notFound('No such person');
    return buildPedigree(db, id);
  }, clinician);

  route('POST', '/api/admin/run-engine', ({ user }) => {
    const fired = runEngine(db);
    audit(db, user.id, 'engine.run', null, null, `${fired.length} reminders`);
    return { fired, count: fired.length };
  }, clinician);

  route('GET', '/api/admin/audit', ({ query }) =>
    db.all(
      `SELECT a.*, u.full_name FROM audit_log a LEFT JOIN users u ON u.id = a.user_id
        ORDER BY a.id DESC LIMIT ?`, Number(query.limit) || 100), clinician);

  route('GET', '/api/admin/schema', () => {
    const tables = db.all(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
    return tables.map((t) => ({
      table: t.name,
      rows: db.val(`SELECT COUNT(*) AS n FROM "${t.name}"`),
      columns: db.all(`PRAGMA table_info("${t.name}")`).map((c) => c.name),
      foreign_keys: db.all(`PRAGMA foreign_key_list("${t.name}")`).map((f) => `${f.from} -> ${f.table}.${f.to}`),
    }));
  }, clinician);

  /* --------------------------------------------------------- dispatch ---- */

  return async function handle(req, res, ctx) {
    const match = routes.find((r) => r.method === ctx.method && r.regex.test(ctx.pathname));
    if (!match) return false;

    const params = {};
    const m = ctx.pathname.match(match.regex);
    match.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));

    try {
      let user = null;
      if (match.auth || ctx.token) {
        user = userForToken(db, ctx.token);
        if (match.auth && !user) throw new HttpError(401, 'Please sign in');
      }
      if (match.roles && (!user || !match.roles.includes(user.role))) {
        throw new HttpError(403, 'This area is restricted to healthcare professionals');
      }

      const data = await match.handler({
        db, user, params, query: ctx.query, body: ctx.body, token: ctx.token, origin: ctx.origin,
      });
      ctx.json(200, data);
    } catch (err) {
      const status = err.status || 500;
      if (status === 500) console.error('[api]', ctx.method, ctx.pathname, err);
      ctx.json(status, { error: err.message || 'Server error' });
    }
    return true;
  };
}
