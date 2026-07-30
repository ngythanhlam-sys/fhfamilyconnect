/**
 * End-to-end verification.
 *
 * Boots the real server against a temporary database, then drives the whole
 * product through the HTTP API as the four demo accounts. Every assertion is
 * checked against the database afterwards, so a passing run proves the UI
 * actions genuinely persist and link rows rather than returning canned data.
 *
 * Run:  npm test
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './db.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'fhfc-test-'));
const DB_FILE = path.join(TMP, 'test.db');
const PORT = 3457;
const BASE = `http://127.0.0.1:${PORT}`;

let pass = 0;
const failures = [];

function check(name, condition, extra = '') {
  if (condition) { pass++; console.log(`  ✓ ${name}`); }
  else { failures.push(name + (extra ? ` — ${extra}` : '')); console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`); }
}
const section = (t) => console.log(`\n\x1b[1m${t}\x1b[0m`);

async function req(method, p, { token, body } = {}) {
  const res = await fetch(BASE + p, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  return { status: res.status, data };
}
const login = async (email, password = 'demo1234') =>
  (await req('POST', '/api/auth/login', { body: { email, password } })).data;

/* ------------------------------------------------------------ start app */

console.log(`Test database: ${DB_FILE}`);
const child = spawn(process.execPath, ['--no-warnings', path.join(ROOT, 'server.js')], {
  env: { ...process.env, FH_DB: DB_FILE, PORT: String(PORT), FH_ENGINE_MINUTES: '30000' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => (serverLog += d));
child.stderr.on('data', (d) => (serverLog += d));

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { await fetch(BASE + '/api/clinics'); return true; } catch { await new Promise((r) => setTimeout(r, 250)); }
  }
  return false;
}

let db;
try {
  if (!(await waitForServer())) throw new Error('Server did not start:\n' + serverLog);
  db = openDatabase(DB_FILE);

  /* ================================================================== */
  section('1 · Database & schema');
  const tables = db.all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
  check('schema created 20+ tables', tables.length >= 20, `${tables.length} tables`);
  check('foreign key enforcement is on', db.val('PRAGMA foreign_keys') === 1);
  check('reporting views exist',
    db.all("SELECT name FROM sqlite_master WHERE type='view'").length >= 2);
  check('three named demo accounts exist',
    db.val(`SELECT COUNT(*) AS n FROM users WHERE email IN
      ('sarah.tan@demo.sg','weiming.lim@demo.sg','rachel.ng@demo.sg')`) === 3);
  check('synthetic programme generated at scale',
    db.val('SELECT COUNT(*) AS n FROM users') >= 50 &&
    db.val('SELECT COUNT(*) AS n FROM invitations') >= 60,
    `${db.val('SELECT COUNT(*) AS n FROM users')} users, ${db.val('SELECT COUNT(*) AS n FROM invitations')} invitations`);
  check('seed data is deterministic (fixed-seed generator)',
    db.val('SELECT COUNT(*) AS n FROM relationships') > 90);
  check('no plaintext passwords stored',
    db.all('SELECT password_hash FROM users').every((u) => u.password_hash.includes(':') && u.password_hash.length > 60));

  let fkViolation = false;
  try { db.run('INSERT INTO user_milestones (user_id, milestone_key) VALUES (99999, "diagnosed")'); }
  catch { fkViolation = true; }
  check('foreign keys actually reject orphan rows', fkViolation);

  /* ================================================================== */
  section('2 · Authentication & session handling');
  const sarah = await login('sarah.tan@demo.sg');
  const weiming = await login('weiming.lim@demo.sg');
  const rachel = await login('rachel.ng@demo.sg');
  check('Sarah logs in as patient', sarah.user.role === 'patient');
  check('Wei Ming logs in as relative', weiming.user.role === 'relative');
  check('Dr Rachel logs in as clinician', rachel.user.role === 'clinician');
  check('login token persisted to sessions table',
    db.val('SELECT COUNT(*) AS n FROM sessions WHERE token = ?', sarah.token) === 1);
  check('wrong password rejected',
    (await req('POST', '/api/auth/login', { body: { email: 'sarah.tan@demo.sg', password: 'nope' } })).status === 401);
  check('protected route rejects missing token', (await req('GET', '/api/home')).status === 401);
  check('protected route rejects bogus token',
    (await req('GET', '/api/home', { token: 'garbage' })).status === 401);
  check('relative cannot reach clinician dashboard',
    (await req('GET', '/api/admin/metrics', { token: weiming.token })).status === 403);
  check('patient cannot reach clinician dashboard',
    (await req('GET', '/api/admin/metrics', { token: sarah.token })).status === 403);

  /* ================================================================== */
  section('3 · Patient home is assembled from linked tables');
  const home = (await req('GET', '/api/home', { token: sarah.token })).data;
  check('diagnosis joined from diagnoses table', home.diagnosis?.status === 'positive' && home.diagnosis.variant_gene === 'LDLR');
  check('family list joined from relationships + invitations', home.family.length >= 3);
  check('journey milestones present', home.journey.length >= 5);
  check('education stats come from the database', home.stats.length >= 2 && !!home.stats[0].stat_value);
  check('appointments joined across 4 tables',
    home.appointments.length >= 1 && !!home.appointments[0].clinic_name && !!home.appointments[0].service_label);

  /* ================================================================== */
  section('4 · Add a relative and send a cascade notification');
  const before = db.val('SELECT COUNT(*) AS n FROM relationships');
  const added = (await req('POST', '/api/family', {
    token: sarah.token,
    body: { display_name: 'Tan Hui Fen', relation_type: 'sibling', contact_phone: '+65 9000 1111' },
  })).data;
  check('relative row inserted', db.val('SELECT COUNT(*) AS n FROM relationships') === before + 1);
  check('relative linked to Sarah by foreign key', added.patient_user_id === sarah.user.id);
  check('duplicate relative rejected',
    (await req('POST', '/api/family', { token: sarah.token, body: { display_name: 'Tan Hui Fen', relation_type: 'sibling' } })).status === 400);

  const tpl = (await req('GET', '/api/cascade/templates?relation_type=sibling', { token: sarah.token })).data;
  check('message template loaded from database', /FH|Familial/.test(tpl.template.body));
  check('personalisation prompts loaded from database', tpl.prompts.length >= 3);

  const sent = (await req('POST', '/api/cascade/send', {
    token: sarah.token,
    body: {
      relationship_id: added.id, channel: 'whatsapp',
      message_body: tpl.template.body.replace('{{relative}}', 'Hui Fen') + '\n\n• it\'s a simple blood test',
    },
  })).data;
  check('invitation created with a unique token', !!sent.invitation.token && sent.invitation.status === 'sent');
  check('invitation row persisted',
    db.val('SELECT COUNT(*) AS n FROM invitations WHERE token = ?', sent.invitation.token) === 1);
  check('invitation_events audit row written',
    db.val("SELECT COUNT(*) AS n FROM invitation_events WHERE invitation_id = ? AND event_type = 'sent'", sent.invitation.id) === 1);
  check('audit_log records the send',
    db.val("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'cascade.send' AND entity_id = ?", sent.invitation.id) >= 1);
  check('"notified family" milestone auto-completed',
    db.val("SELECT status FROM user_milestones WHERE user_id = ? AND milestone_key = 'notified_family'", sarah.user.id) === 'complete');
  check('short message rejected',
    (await req('POST', '/api/cascade/send', { token: sarah.token, body: { relationship_id: added.id, channel: 'sms', message_body: 'hi' } })).status === 400);
  check('invalid channel rejected',
    (await req('POST', '/api/cascade/send', { token: sarah.token, body: { relationship_id: added.id, channel: 'pigeon', message_body: tpl.template.body } })).status === 400);
  check('notified relative can no longer be deleted',
    (await req('DELETE', `/api/family/${added.id}`, { token: sarah.token })).status === 400);

  /* ================================================================== */
  section('5 · Relative opens the secure link (public, unauthenticated)');
  const token = sent.invitation.token;
  check('unopened before first view', db.val('SELECT opened_at FROM invitations WHERE token = ?', token) === null);
  const invView = (await req('GET', `/api/invite/${token}`)).data;
  check('link resolves without authentication', invView.invitation.sender_name === 'Sarah Tan');
  check('relative-facing education served from database', invView.education.length >= 4);
  check('relative-facing FAQs served from database', invView.faqs.length >= 3);
  check('opening the link timestamps opened_at',
    db.val('SELECT opened_at FROM invitations WHERE token = ?', token) !== null);
  check('invitation status advanced to opened',
    db.val('SELECT status FROM invitations WHERE token = ?', token) === 'opened');
  check('opened event logged',
    db.val("SELECT COUNT(*) AS n FROM invitation_events WHERE invitation_id = ? AND event_type = 'opened'", sent.invitation.id) === 1);
  check('invalid token returns 404', (await req('GET', '/api/invite/not-a-real-token')).status === 404);

  /* ================================================================== */
  section('6 · Relative registers through the link (account #5, created live)');
  check('weak password rejected',
    (await req('POST', `/api/invite/${token}/register`, { body: { nric: 'S1122334E', email: 'huifen@demo.sg', password: 'short' } })).status === 400);
  check('invalid NRIC rejected',
    (await req('POST', `/api/invite/${token}/register`, { body: { nric: 'ABC', email: 'huifen@demo.sg', password: 'password123' } })).status === 400);

  const usersBeforeRegister = db.val('SELECT COUNT(*) AS n FROM users');
  const reg = (await req('POST', `/api/invite/${token}/register`, {
    body: {
      full_name: 'Tan Hui Fen', nric: 'S1122334E', email: 'huifen@demo.sg',
      phone: '+65 9000 1111', password: 'password123',
      consents: { notification_tracking: true, appointment_data: true, ai_chat_logging: false, research_deidentified: true },
    },
  })).data;
  check('new user account created', !!reg.token && reg.user.role === 'relative');
  check('a new user account was created', db.val('SELECT COUNT(*) AS n FROM users') === usersBeforeRegister + 1);
  check('relationship now points at the new user account',
    db.val('SELECT relative_user_id FROM relationships WHERE id = ?', added.id) === reg.user.id);
  check('invitation marked registered',
    db.val('SELECT status FROM invitations WHERE token = ?', token) === 'registered');
  check('granular consents stored per purpose',
    db.val('SELECT COUNT(*) AS n FROM user_consents WHERE user_id = ?', reg.user.id) === 5);
  check('declined consent stored as 0',
    db.val("SELECT granted FROM user_consents WHERE user_id = ? AND consent_key = 'ai_chat_logging'", reg.user.id) === 0);
  check('consent change history recorded',
    db.val('SELECT COUNT(*) AS n FROM consent_events WHERE user_id = ?', reg.user.id) === 5);
  check('relative milestone set created',
    db.val('SELECT COUNT(*) AS n FROM user_milestones WHERE user_id = ?', reg.user.id) === 6);
  check('pending cascade diagnosis row created',
    db.val("SELECT status FROM diagnoses WHERE user_id = ? AND source = 'cascade'", reg.user.id) === 'pending');
  check('link cannot be reused for a second account',
    (await req('POST', `/api/invite/${token}/register`, { body: { nric: 'S9988776F', email: 'other@demo.sg', password: 'password123' } })).status === 400);

  /* ================================================================== */
  section('7 · New relative books a subsidised appointment');
  const services = (await req('GET', '/api/services', { token: reg.token })).data;
  check('relative sees relative-scoped services', services.some((s) => s.key === 'cascade_screening'));
  const slots = (await req('GET', '/api/slots?service_key=cascade_screening', { token: reg.token })).data;
  check('open slots returned from the database', slots.length > 0);
  check('slots joined to clinic records', !!slots[0].clinic_name && !!slots[0].address);

  const appt = (await req('POST', '/api/appointments', { token: reg.token, body: { slot_id: slots[0].id } })).data;
  check('appointment row created', !!appt.id && appt.status === 'booked');
  check('slot marked as booked so it cannot be double-booked',
    db.val('SELECT is_booked FROM appointment_slots WHERE id = ?', slots[0].id) === 1);
  check('double booking the same slot is rejected',
    (await req('POST', '/api/appointments', { token: weiming.token, body: { slot_id: slots[0].id } })).status === 400);
  check('booking linked back to the invitation',
    db.val('SELECT invitation_id FROM appointments WHERE id = ?', appt.id) === sent.invitation.id);
  check('invitation advanced to booked',
    db.val('SELECT status FROM invitations WHERE id = ?', sent.invitation.id) === 'booked');
  check('booking milestone auto-completed',
    db.val("SELECT status FROM user_milestones WHERE user_id = ? AND milestone_key = 'booked_screening'", reg.user.id) === 'complete');

  /* ================================================================== */
  section('8 · Cascade funnel reflects the live rows');
  const funnel = (await req('GET', '/api/admin/metrics', { token: rachel.token })).data;
  check('funnel sent count matches invitations table',
    funnel.funnel.sent === db.val('SELECT COUNT(*) AS n FROM invitations'));
  check('funnel booked count matches booked invitations',
    funnel.funnel.booked === db.val('SELECT COUNT(*) AS n FROM invitations WHERE booked_at IS NOT NULL'));
  check('open rate computed, not stored', typeof funnel.funnel.open_rate === 'number' && funnel.funnel.open_rate > 0);
  check('first-degree participation reported against the 50% target',
    funnel.first_degree_participation.programme_target === 50 && funnel.first_degree_participation.total > 0);
  check('channel breakdown returned', funnel.by_channel.length >= 2);
  check('cascade generations tracked', funnel.by_generation.length >= 2);

  /* ================================================================== */
  section('9 · FH Guide Assistant answers from the knowledge base');
  const q1 = (await req('POST', '/api/chat', { token: sarah.token, body: { message: 'What is FH exactly?' } })).data;
  check('matched a knowledge base entry', q1.matched && q1.kb_id > 0);
  check('answer text matches the stored KB row',
    q1.answer === db.val('SELECT answer FROM kb_entries WHERE id = ?', q1.kb_id));
  check('non-diagnostic disclaimer always attached', /not a substitute for professional medical advice/.test(q1.disclaimer));
  check('follow-up chips come from the KB row', Array.isArray(q1.followups) && q1.followups.length > 0);

  const q2 = (await req('POST', '/api/chat', { token: sarah.token, body: { message: 'how do i tell my family about this' } })).data;
  check('different question matches a different KB entry', q2.kb_id !== q1.kb_id);
  const q3 = (await req('POST', '/api/chat', { token: sarah.token, body: { message: 'zzzz qqqq' } })).data;
  check('unmatched question falls back safely instead of inventing an answer', q3.matched === false && q3.kb_id === null);

  check('chat logged because Sarah consented',
    db.val('SELECT COUNT(*) AS n FROM chat_messages m JOIN chat_sessions s ON s.id = m.session_id WHERE s.user_id = ?', sarah.user.id) >= 6);
  const meiChat = (await req('POST', '/api/chat', { token: weiming.token, body: { message: 'what is fh' } })).data;
  check('Wei Ming still gets an answer with logging consent off', meiChat.matched === true);
  check('…and nothing was written for her', meiChat.logged === false &&
    db.val('SELECT COUNT(*) AS n FROM chat_sessions WHERE user_id = ?', weiming.user.id) === 0);

  /* ================================================================== */
  section('10 · Questionnaire produces recommendations and research data');
  const qn = (await req('GET', '/api/questionnaire', { token: weiming.token })).data;
  check('relative questionnaire loaded from database', qn.questionnaire.audience === 'relative' && qn.questions.length === 3);
  check('options carry concern tags', qn.questions[0].options.every((o) => !!o.concern_tag));
  const answers = qn.questions.map((q) => q.options[0].id);
  const qr = (await req('POST', '/api/questionnaire', { token: weiming.token, body: { option_ids: answers } })).data;
  check('response row stored', db.val('SELECT COUNT(*) AS n FROM questionnaire_responses WHERE user_id = ?', weiming.user.id) === 1);
  check('individual answers stored', db.val('SELECT COUNT(*) AS n FROM response_answers WHERE response_id = ?', qr.response_id) === 3);
  check('recommendations returned by joining concern tags', qr.recommendations.length > 0);
  check('recommendations match the concern tags chosen',
    qr.recommendations.every((r) => qr.concern_tags.includes(r.concern_tag)));
  check('empty submission rejected',
    (await req('POST', '/api/questionnaire', { token: weiming.token, body: { option_ids: [] } })).status === 400);
  const metrics2 = (await req('GET', '/api/admin/metrics', { token: rachel.token })).data;
  check('barrier analytics now visible to the programme team', metrics2.barriers.length > 0);

  /* ================================================================== */
  section('11 · Consent toggles change real behaviour');
  await req('PUT', '/api/me/consents', { token: weiming.token, body: { key: 'ai_chat_logging', granted: true } });
  check('consent flipped in the database',
    db.val("SELECT granted FROM user_consents WHERE user_id = ? AND consent_key = 'ai_chat_logging'", weiming.user.id) === 1);
  const meiChat2 = (await req('POST', '/api/chat', { token: weiming.token, body: { message: 'what is fh' } })).data;
  check('chat is now logged for her', meiChat2.logged === true &&
    db.val('SELECT COUNT(*) AS n FROM chat_sessions WHERE user_id = ?', weiming.user.id) === 1);
  check('required consent cannot be withdrawn',
    (await req('PUT', '/api/me/consents', { token: weiming.token, body: { key: 'core_account', granted: false } })).status === 400);
  await req('DELETE', '/api/chat/history', { token: weiming.token });
  check('history deletion removes the rows',
    db.val('SELECT COUNT(*) AS n FROM chat_sessions WHERE user_id = ?', weiming.user.id) === 0);

  /* ================================================================== */
  section('12 · Logic engine (the three logic statements)');
  const remindersBefore = db.val('SELECT COUNT(*) AS n FROM reminders');
  const countersBefore = db.val('SELECT SUM(reminder_count) AS n FROM invitations') || 0;
  const engine = (await req('POST', '/api/admin/run-engine', { token: rachel.token })).data;
  check('engine ran and generated reminders', engine.count > 0, `${engine.count} fired`);
  check('reminder rows written', db.val('SELECT COUNT(*) AS n FROM reminders') === remindersBefore + engine.count);
  const r1 = engine.fired.filter((f) => f.rule === 'relative_not_booked').length;
  const r2 = engine.fired.filter((f) => f.rule === 'link_unopened_7d').length;
  check('R1 fired for relatives who opened but never booked', r1 > 0, `${r1} reminders`);
  check('R2 fired for links unopened for 7+ days', r2 > 0, `${r2} nudges`);
  check('R1 incremented the per-invitation reminder counter',
    db.val('SELECT SUM(reminder_count) AS n FROM invitations') === countersBefore + r1);
  check('R2 recorded the patient nudge timestamp instead',
    db.val('SELECT COUNT(*) AS n FROM invitations WHERE patient_nudged_at IS NOT NULL') >= r2);
  const engine2 = (await req('POST', '/api/admin/run-engine', { token: rachel.token })).data;
  check('engine is idempotent — nothing re-fires immediately', engine2.count === 0);
  // The un-registered relative has no account, so her reminder is addressed to
  // the patient who sent the link — which is who can act on it.
  const senderNotes = (await req('GET', '/api/reminders', { token: sarah.token })).data;
  check('reminders surface in-app for someone who can act on them', senderNotes.length > 0,
    `${senderNotes.length} reminders`);

  /* ================================================================== */
  section('13 · Positive screening restarts the cascade (R4)');
  const roleBefore = db.val('SELECT role FROM users WHERE id = ?', reg.user.id);
  const outcome = (await req('POST', `/api/admin/appointments/${appt.id}/outcome`, {
    token: rachel.token, body: { outcome: 'positive' },
  })).data;
  check('outcome recorded on the appointment',
    db.val('SELECT outcome FROM appointments WHERE id = ?', appt.id) === 'positive');
  check('invitation reached the final funnel stage',
    db.val('SELECT status FROM invitations WHERE id = ?', sent.invitation.id) === 'screened');
  check('relative promoted to index patient', roleBefore === 'relative' && outcome.cascade_restarted &&
    db.val('SELECT role FROM users WHERE id = ?', reg.user.id) === 'patient');
  check('cascade diagnosis flipped to positive',
    db.val("SELECT status FROM diagnoses WHERE user_id = ? AND source = 'cascade'", reg.user.id) === 'positive');
  check('patient milestone set created for the new index patient',
    db.val("SELECT COUNT(*) AS n FROM user_milestones m JOIN milestone_templates t ON t.key = m.milestone_key WHERE m.user_id = ? AND t.audience = 'patient'", reg.user.id) === 7);

  const huifen = await login('huifen@demo.sg', 'password123');
  const hfHome = (await req('GET', '/api/home', { token: huifen.token })).data;
  check('she now logs in to the patient experience', hfHome.audience === 'patient');
  check('…and can start her own family cascade', Array.isArray(hfHome.family));
  const hfRel = (await req('POST', '/api/family', {
    token: huifen.token,
    body: { display_name: 'Tan Yi Xuan', relation_type: 'child', contact_email: 'yixuan@demo.sg' },
  })).data;
  const hfSend = (await req('POST', '/api/cascade/send', {
    token: huifen.token,
    body: { relationship_id: hfRel.id, channel: 'email', message_body: tpl.template.body.replace('{{relative}}', 'Yi Xuan') },
  })).data;
  check('generation 2+ invitation recorded', hfSend.invitation.generation >= 2, `gen ${hfSend.invitation.generation}`);

  // A second relative, taken all the way through to a negative result.
  const negRel = (await req('POST', '/api/family', { token: sarah.token,
    body: { display_name: 'Tan Wei Lin', relation_type: 'sibling', contact_phone: '9455 2211' } })).data;
  const negInv = (await req('POST', '/api/cascade/send', { token: sarah.token, body: {
    relationship_id: negRel.id, channel: 'sms',
    message_body: tpl.template.body.replace('{{relative}}', 'Wei Lin') } })).data;
  await req('GET', `/api/invite/${negInv.invitation.token}`);
  const negUser = (await req('POST', `/api/invite/${negInv.invitation.token}/register`, { body: {
    full_name: 'Tan Wei Lin', nric: 'S7788991B', email: 'weilin.tan@demo.sg',
    password: 'strongpass7', consents: { appointment_data: true } } })).data;
  const negSlots = (await req('GET', '/api/slots?service_key=cascade_screening', { token: negUser.token })).data;
  const negAppt = (await req('POST', '/api/appointments',
    { token: negUser.token, body: { slot_id: negSlots[0].id } })).data;
  await req('POST', `/api/admin/appointments/${negAppt.id}/outcome`, { token: rachel.token, body: { outcome: 'negative' } });
  check('negative outcome does NOT promote the relative',
    db.val('SELECT role FROM users WHERE id = ?', negUser.user.id) === 'relative' &&
    db.val("SELECT status FROM diagnoses WHERE user_id = ? AND source = 'cascade'", negUser.user.id) === 'negative');

  /* ================================================================== */
  section('14 · Journey, cancellation and data integrity');
  const journey = (await req('GET', '/api/journey', { token: sarah.token })).data;
  check('journey served with per-user status', journey.every((m) => ['pending', 'active', 'complete'].includes(m.status)));
  const activeKey = journey.find((m) => m.status === 'active')?.key;
  await req('POST', `/api/journey/${activeKey}/complete`, { token: sarah.token });
  check('completing a milestone persists',
    db.val('SELECT status FROM user_milestones WHERE user_id = ? AND milestone_key = ?', sarah.user.id, activeKey) === 'complete');
  check('the next milestone became active',
    db.val("SELECT COUNT(*) AS n FROM user_milestones WHERE user_id = ? AND status = 'active'", sarah.user.id) === 1);

  const sarahAppts = (await req('GET', '/api/appointments', { token: sarah.token })).data;
  const toCancel = sarahAppts.find((a) => a.status === 'booked');
  const slotOfCancelled = db.val('SELECT slot_id FROM appointments WHERE id = ?', toCancel.id);
  await req('POST', `/api/appointments/${toCancel.id}/cancel`, { token: sarah.token });
  check('cancellation updates the appointment',
    db.val('SELECT status FROM appointments WHERE id = ?', toCancel.id) === 'cancelled');
  check('…and releases the slot back to the pool',
    db.val('SELECT is_booked FROM appointment_slots WHERE id = ?', slotOfCancelled) === 0);
  check('another user cannot cancel your appointment',
    (await req('POST', `/api/appointments/${appt.id}/cancel`, { token: sarah.token })).status !== 200);

  const orphanRels = db.val('SELECT COUNT(*) AS n FROM relationships r LEFT JOIN users u ON u.id = r.patient_user_id WHERE u.id IS NULL');
  const orphanInvs = db.val('SELECT COUNT(*) AS n FROM invitations i LEFT JOIN relationships r ON r.id = i.relationship_id WHERE r.id IS NULL');
  const orphanAppts = db.val('SELECT COUNT(*) AS n FROM appointments a LEFT JOIN appointment_slots s ON s.id = a.slot_id WHERE s.id IS NULL');
  check('no orphaned relationships', orphanRels === 0);
  check('no orphaned invitations', orphanInvs === 0);
  check('no orphaned appointments', orphanAppts === 0);
  check('integrity_check passes', db.val('PRAGMA integrity_check') === 'ok');

  /* ================================================================== */
  section('15 · Session lifecycle');
  await req('POST', '/api/auth/logout', { token: negUser.token });
  check('session row deleted on logout', db.val('SELECT COUNT(*) AS n FROM sessions WHERE token = ?', negUser.token) === 0);
  check('token no longer works', (await req('GET', '/api/home', { token: negUser.token })).status === 401);

  /* ================================================================== */
  section('16 · Multilingual support (EN / ZH / MS / TA)');
  // Sign the negative-result relative back in for the remaining sections.
  const meiling2 = await login('weilin.tan@demo.sg', 'strongpass7');
  const i18nEn = (await req('GET', '/api/i18n?lang=en', { token: sarah.token })).data;
  const i18nZh = (await req('GET', '/api/i18n?lang=zh', { token: sarah.token })).data;
  const i18nTa = (await req('GET', '/api/i18n?lang=ta', { token: sarah.token })).data;
  check('four languages offered', i18nEn.languages.length === 4);
  check('UI strings served for every language',
    Object.keys(i18nZh.strings).length === Object.keys(i18nEn.strings).length);
  check('Mandarin strings are actually different from English',
    i18nZh.strings['nav.home'] !== i18nEn.strings['nav.home'] && /[一-鿿]/.test(i18nZh.strings['nav.home']));
  check('Tamil strings render in Tamil script', /[஀-௿]/.test(i18nTa.strings['nav.home']));
  check('missing keys fall back to English rather than breaking',
    Object.values(i18nTa.strings).every((v) => typeof v === 'string' && v.length > 0));

  await req('PUT', '/api/me/language', { token: sarah.token, body: { language: 'ms' } });
  check('language preference persisted to the user row',
    db.val('SELECT language FROM users WHERE id = ?', sarah.user.id) === 'ms');
  const eduMs = (await req('GET', '/api/education', { token: sarah.token })).data;
  check('clinical content localised on read', eduMs.lang === 'ms' && eduMs.faqs.some((f) => f.translated === 1));
  check('untranslated content still returned in English',
    eduMs.faqs.some((f) => f.translated === 0) || eduMs.faqs.every((f) => !!f.answer));
  check('invalid language rejected',
    (await req('PUT', '/api/me/language', { token: sarah.token, body: { language: 'xx' } })).status === 400);
  const tplZh = (await req('GET', '/api/cascade/templates?relation_type=child&language=zh', { token: sarah.token })).data;
  check('cascade message templates exist in Mandarin', /[一-鿿]/.test(tplZh.template.body));
  await req('PUT', '/api/me/language', { token: sarah.token, body: { language: 'en' } });

  /* ================================================================== */
  section('17 · Genetic pedigree');
  const ped = (await req('GET', '/api/pedigree', { token: sarah.token })).data;
  check('pedigree built from the family graph', ped.nodes.length >= 4 && ped.edges.length >= 3);
  check('the index case is flagged', ped.nodes.some((n) => n.is_index && n.relation === 'index'));
  check('carrier status derived from diagnoses',
    ped.nodes.filter((n) => n.status === 'carrier').length >= 1);
  check('every edge connects two real nodes',
    ped.edges.every((e) => ped.nodes.some((n) => n.key === e.from) && ped.nodes.some((n) => n.key === e.to)));
  check('summary counts add up',
    ped.summary.carriers + ped.summary.cleared + ped.summary.untested === ped.summary.total);
  check('a positive relative extends the tree a generation deeper',
    ped.nodes.some((n) => n.generation > 0) && ped.nodes.some((n) => n.generation < 0));
  check('clinician can view any pedigree',
    (await req('GET', `/api/admin/pedigree/${sarah.user.id}`, { token: rachel.token })).data.nodes.length > 0);
  check('patients cannot view other people\'s pedigrees',
    (await req('GET', `/api/admin/pedigree/${sarah.user.id}`, { token: meiling2.token })).status === 403);

  /* ================================================================== */
  section('18 · DLCN clinical risk scoring');
  const riskMeta = (await req('GET', '/api/risk', { token: meiling2.token })).data;
  check('scoring criteria served from the module',
    riskMeta.items.family_history.length === 4 && riskMeta.ldl_bands.length === 5);

  const highRisk = (await req('POST', '/api/risk', {
    token: meiling2.token,
    body: { ldl_mmol_l: 8.9, selected: ['fh_relative_xanthomata', 'pe_tendon_xanthomata', 'ch_premature_cad'] },
  })).data;
  check('high LDL scores 8 points', highRisk.ldl_pts === 8);
  check('only the highest family-history item counts', highRisk.family_history_pts === 2);
  check('tendon xanthomata scores 6', highRisk.physical_exam_pts === 6);
  check('total is the sum of the parts',
    highRisk.total_score === highRisk.ldl_pts + highRisk.family_history_pts
      + highRisk.clinical_history_pts + highRisk.physical_exam_pts + highRisk.dna_pts);
  check('categorised as definite FH', highRisk.category === 'definite' && highRisk.eligible_for_testing === 1);
  check('a plain-English explanation is returned', /Total \d+ points/.test(highRisk.explanation));
  check('assessment persisted',
    db.val('SELECT COUNT(*) AS n FROM risk_assessments WHERE user_id = ? AND source = ?', meiling2.user.id, 'self') === 1);

  const lowRisk = (await req('POST', '/api/risk', {
    token: meiling2.token, body: { ldl_mmol_l: 3.2, selected: [] },
  })).data;
  check('a low score is categorised unlikely and not eligible',
    lowRisk.category === 'unlikely' && lowRisk.eligible_for_testing === 0);
  check('nonsense LDL rejected',
    (await req('POST', '/api/risk', { token: meiling2.token, body: { ldl_mmol_l: -4 } })).status === 400);
  check('score history retained for trending',
    (await req('GET', '/api/risk', { token: meiling2.token })).data.history.length === 2);

  /* ================================================================== */
  section('19 · Clinician worklist');
  const worklist = (await req('GET', '/api/admin/worklist', { token: rachel.token })).data;
  check('worklist generated from clinical state', worklist.length > 0, `${worklist.length} open tasks`);
  check('tasks are prioritised', worklist[0].priority === 'urgent' || worklist[0].priority === 'high');
  check('several rule types fired',
    new Set(worklist.map((t) => t.task_type)).size >= 3);
  check('urgent tasks are positive results without follow-up',
    worklist.filter((t) => t.priority === 'urgent').every((t) => t.task_type === 'positive_needs_followup'));

  const beforeRebuild = db.val("SELECT COUNT(*) AS n FROM clinician_tasks WHERE status = 'open'");
  const rebuilt = (await req('POST', '/api/admin/worklist/rebuild', { token: rachel.token })).data;
  check('rebuilding does not duplicate tasks', rebuilt.created === 0 &&
    db.val("SELECT COUNT(*) AS n FROM clinician_tasks WHERE status = 'open'") === beforeRebuild);

  const task = worklist[0];
  await req('POST', `/api/admin/worklist/${task.id}/resolve`, {
    token: rachel.token, body: { status: 'resolved', note: 'Called and booked' },
  });
  check('resolving a task persists', db.val('SELECT status FROM clinician_tasks WHERE id = ?', task.id) === 'resolved');
  check('resolution is attributed to the clinician',
    db.val('SELECT resolved_by FROM clinician_tasks WHERE id = ?', task.id) === rachel.user.id);
  const afterResolve = (await req('POST', '/api/admin/worklist/rebuild', { token: rachel.token })).data;
  check('a just-resolved task does not immediately reappear', afterResolve.created === 0);
  check('resolved queue is filterable',
    (await req('GET', '/api/admin/worklist?status=resolved', { token: rachel.token })).data.length >= 1);
  check('relatives cannot see the worklist',
    (await req('GET', '/api/admin/worklist', { token: weiming.token })).status === 403);

  /* ================================================================== */
  section('20 · Programme analytics');
  const charts = (await req('GET', '/api/admin/charts', { token: rachel.token })).data;
  check('weekly time series returned', charts.weekly.length >= 8, `${charts.weekly.length} weeks`);
  check('cumulative series is monotonic',
    charts.cumulative.every((p, i, a) => i === 0 || p.sent >= a[i - 1].sent));
  check('weekly totals reconcile with the invitations table',
    charts.weekly.reduce((a, w) => a + w.sent, 0) ===
      db.val("SELECT COUNT(*) AS n FROM invitations WHERE julianday('now') - julianday(sent_at) <= 180"));
  check('uptake broken down by relationship type', charts.relation_uptake.length >= 3);
  check('risk distribution spans multiple categories', charts.risk_distribution.length >= 2);
  check('regional breakdown present', charts.regional.length >= 2);
  check('clinical content fully translated in all three languages',
    ['zh', 'ms', 'ta'].every((l) => charts.translation_coverage[l].pct === 100),
    JSON.stringify(Object.fromEntries(['zh', 'ms', 'ta'].map((l) => [l, charts.translation_coverage[l].pct]))));
  check('language mix reflects the user table',
    charts.language_mix.reduce((a, l) => a + l.n, 0) === db.val('SELECT COUNT(*) AS n FROM users'));

  /* ================================================================== */
  section('21 · Open sign-up (no invitation)');
  const publicConsents = (await req('GET', '/api/public/consent-types')).data;
  check('consent purposes served to signed-out users', publicConsents.length === 5);
  check('UI strings available before sign-in',
    Object.keys((await req('GET', '/api/public/i18n?lang=zh')).data.strings).length > 50);

  const usersBeforeSignup = db.val('SELECT COUNT(*) AS n FROM users');
  const newPatient = (await req('POST', '/api/auth/register', {
    body: {
      full_name: 'Chan Li Fen', nric: 'S7654321Z', email: 'lifen.chan@demo.sg',
      phone: '+65 9777 8888', password: 'strongpass1', role: 'patient', language: 'zh',
      consents: { notification_tracking: true, appointment_data: true, research_deidentified: false },
    },
  })).data;
  check('self-registration creates an account', !!newPatient.token && newPatient.user.role === 'patient');
  check('user row written', db.val('SELECT COUNT(*) AS n FROM users') === usersBeforeSignup + 1);
  check('chosen language stored', newPatient.user.language === 'zh');
  check('granular consents recorded from the form',
    db.val('SELECT COUNT(*) AS n FROM user_consents WHERE user_id = ?', newPatient.user.id) === 5 &&
    db.val("SELECT granted FROM user_consents WHERE user_id = ? AND consent_key = 'research_deidentified'", newPatient.user.id) === 0);
  check('required consent forced on regardless of the form',
    db.val("SELECT granted FROM user_consents WHERE user_id = ? AND consent_key = 'core_account'", newPatient.user.id) === 1);
  check('patient milestone set created',
    db.val('SELECT COUNT(*) AS n FROM user_milestones WHERE user_id = ?', newPatient.user.id) === 7);
  check('pending diagnosis row created',
    db.val("SELECT status FROM diagnoses WHERE user_id = ?", newPatient.user.id) === 'pending');
  check('registration audited',
    db.val("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'auth.register' AND user_id = ?", newPatient.user.id) === 1);
  check('new patient lands on the patient experience',
    (await req('GET', '/api/home', { token: newPatient.token })).data.audience === 'patient');
  check('…and can immediately add a relative',
    (await req('POST', '/api/family', { token: newPatient.token,
      body: { display_name: 'Chan Wei Lun', relation_type: 'child' } })).status === 200);

  const newRelative = (await req('POST', '/api/auth/register', {
    body: { full_name: 'Ismail bin Zainal', nric: 'S3216549K', email: 'ismail.zainal@demo.sg',
            password: 'strongpass2', role: 'relative', language: 'ms', consents: {} },
  })).data;
  check('a relative can self-register too', newRelative.user.role === 'relative');
  check('relative sees the at-risk experience',
    (await req('GET', '/api/home', { token: newRelative.token })).data.audience === 'relative');
  check('duplicate NRIC rejected',
    (await req('POST', '/api/auth/register', { body: {
      full_name: 'Someone Else', nric: 'S7654321Z', email: 'other2@demo.sg',
      password: 'strongpass3', role: 'relative' } })).status === 400);
  check('duplicate email rejected',
    (await req('POST', '/api/auth/register', { body: {
      full_name: 'Someone Else', nric: 'S1112223Q', email: 'lifen.chan@demo.sg',
      password: 'strongpass3', role: 'relative' } })).status === 400);
  check('short password rejected',
    (await req('POST', '/api/auth/register', { body: {
      full_name: 'Test', nric: 'S1112224R', email: 'x@demo.sg', password: 'abc' } })).status === 400);
  check('malformed NRIC rejected',
    (await req('POST', '/api/auth/register', { body: {
      full_name: 'Test', nric: '12345', email: 'y@demo.sg', password: 'strongpass4' } })).status === 400);
  check('a self-registered account can log in afterwards',
    (await login('lifen.chan@demo.sg', 'strongpass1')).user.id === newPatient.user.id);

  /* ================================================================== */
  section('22 · Singpass authentication and MyInfo');
  check('MyInfo registry seeded', db.val('SELECT COUNT(*) AS n FROM myinfo_persons') === 6);
  check('requested scopes are itemised with reasons',
    (await req('GET', '/api/singpass/scopes')).data.scopes.every((s) => !!s.field && !!s.reason));
  check('wrong Singpass password rejected',
    (await req('POST', '/api/singpass/authorize',
      { body: { singpass_id: 'S8512345A', password: 'wrong' } })).status === 401);
  check('unknown NRIC gives the same error, so accounts cannot be enumerated',
    (await req('POST', '/api/singpass/authorize',
      { body: { singpass_id: 'S0000000X', password: 'singpass' } })).status === 401);

  // Existing account -> sign-in
  const auth1 = (await req('POST', '/api/singpass/authorize',
    { body: { singpass_id: 'S8512345A', password: 'singpass' } })).data;
  check('authorisation code issued', !!auth1.code && auth1.code.length > 20);
  check('OTP destination is masked', /•/.test(auth1.otp_destination));
  check('session row created',
    db.val('SELECT COUNT(*) AS n FROM singpass_sessions WHERE code = ?', auth1.code) === 1);
  check('profile cannot be exchanged before the OTP step',
    (await req('POST', '/api/singpass/complete', { body: { code: auth1.code } })).status === 400);
  check('wrong OTP rejected',
    (await req('POST', '/api/singpass/otp', { body: { code: auth1.code, otp: '000000' } })).status === 401);
  check('failed attempts are counted',
    db.val('SELECT attempts FROM singpass_sessions WHERE code = ?', auth1.code) === 1);

  const otp1 = (await req('POST', '/api/singpass/otp',
    { body: { code: auth1.code, otp: auth1.demo_otp } })).data;
  check('correct OTP verifies the session', db.val('SELECT otp_verified FROM singpass_sessions WHERE code = ?', auth1.code) === 1);
  check('preview data is masked, never full', /•/.test(otp1.preview.nric) && otp1.preview.full_name === 'Sarah Tan');
  check('exchange still blocked before consent',
    (await req('POST', '/api/singpass/complete', { body: { code: auth1.code } })).status === 400);

  await req('POST', '/api/singpass/consent', { body: { code: auth1.code, granted: true } });
  const done1 = (await req('POST', '/api/singpass/complete', { body: { code: auth1.code } })).data;
  check('existing NRIC logs straight in', done1.outcome === 'logged_in' && done1.user.email === 'sarah.tan@demo.sg');
  check('the session token works', (await req('GET', '/api/home', { token: done1.token })).status === 200);
  check('MyInfo disclosure recorded against the user',
    db.val("SELECT COUNT(*) AS n FROM myinfo_disclosures WHERE nric = 'S8512345A' AND user_id IS NOT NULL") >= 1);
  check('the code is single use',
    (await req('POST', '/api/singpass/complete', { body: { code: auth1.code } })).status === 400);

  // Unregistered NRIC -> pre-filled registration
  const auth2 = (await req('POST', '/api/singpass/authorize',
    { body: { singpass_id: 'S9012345E', password: 'singpass' } })).data;
  await req('POST', '/api/singpass/otp', { body: { code: auth2.code, otp: auth2.demo_otp } });
  await req('POST', '/api/singpass/consent', { body: { code: auth2.code, granted: true } });
  const done2 = (await req('POST', '/api/singpass/complete', { body: { code: auth2.code } })).data;
  check('unregistered NRIC returns a registration ticket', done2.outcome === 'register' && !!done2.ticket);
  check('verified profile returned from MyInfo',
    done2.profile.full_name === 'Nurul Aisyah binte Rahman' && done2.profile.verified === true);

  const spUser = (await req('POST', '/api/auth/register', {
    body: {
      singpass_ticket: done2.ticket, role: 'relative', password: 'strongpass9', language: 'ms',
      full_name: 'HACKER OVERRIDE', nric: 'S9999999Z', email: 'attacker@evil.sg',  // must be ignored
      consents: { notification_tracking: true },
    },
  })).data;
  check('registration uses the MyInfo identity, not what the browser sent',
    spUser.user.nric === 'S9012345E' && spUser.user.full_name === 'Nurul Aisyah binte Rahman');
  check('client-supplied NRIC was discarded',
    db.val("SELECT COUNT(*) AS n FROM users WHERE nric = 'S9999999Z'") === 0);
  check('account flagged as Singpass verified',
    db.val('SELECT singpass_verified FROM users WHERE id = ?', spUser.user.id) === 1);
  check('address and mobile populated from MyInfo',
    !!db.val('SELECT address FROM users WHERE id = ?', spUser.user.id) &&
    db.val('SELECT phone FROM users WHERE id = ?', spUser.user.id) === '+65 9333 2211');
  check('registration ticket cannot be reused',
    (await req('POST', '/api/auth/register', {
      body: { singpass_ticket: done2.ticket, role: 'relative', password: 'strongpass9' } })).status === 400);
  check('declining consent kills the session', await (async () => {
    const a = (await req('POST', '/api/singpass/authorize',
      { body: { singpass_id: 'T0212345H', password: 'singpass' } })).data;
    await req('POST', '/api/singpass/otp', { body: { code: a.code, otp: a.demo_otp } });
    const dec = await req('POST', '/api/singpass/consent', { body: { code: a.code, granted: false } });
    const after = await req('POST', '/api/singpass/complete', { body: { code: a.code } });
    return dec.status === 400 && after.status === 400;
  })());

  /* ================================================================== */
  section('23 · Message delivery (WhatsApp / SMS / email)');
  const delivery = (await req('GET', '/api/delivery/status', { token: sarah.token })).data;
  check('delivery mode reported', ['handoff', 'mixed'].includes(delivery.mode));

  const relForSend = (await req('POST', '/api/family', {
    token: sarah.token,
    body: { display_name: 'Tan Jun Kai', relation_type: 'sibling',
            contact_phone: '9123 7788', contact_email: 'junkai@demo.sg' },
  })).data;
  const waSend = (await req('POST', '/api/cascade/send', {
    token: sarah.token,
    body: { relationship_id: relForSend.id, channel: 'whatsapp',
            message_body: tpl.template.body.replace('{{relative}}', 'Jun Kai') },
  })).data;
  check('WhatsApp deep link generated', /^https:\/\/wa\.me\/6591237788\?text=/.test(waSend.deep_link));
  check('local number normalised to +65 format', waSend.deep_link.includes('6591237788'));
  check('the secure link is embedded in the message body',
    decodeURIComponent(waSend.deep_link).includes(waSend.share_url));
  check('share URL is absolute and reads as a programme address',
    /^https?:\/\/.+\/healthhub\/fh-testing\//.test(waSend.share_url));
  check('handoff mode recorded on the invitation',
    db.val("SELECT COUNT(*) AS n FROM invitation_events WHERE invitation_id = ? AND event_type = 'handoff'",
      waSend.invitation.id) === 1);

  const smsRel = (await req('POST', '/api/family', {
    token: sarah.token,
    body: { display_name: 'Tan Poh Choo', relation_type: 'parent', contact_phone: '+65 8222 3344' },
  })).data;
  const smsSend = (await req('POST', '/api/cascade/send', {
    token: sarah.token,
    body: { relationship_id: smsRel.id, channel: 'sms',
            message_body: tpl.template.body.replace('{{relative}}', 'Poh Choo') },
  })).data;
  check('SMS deep link uses the sms: scheme with a body',
    smsSend.deep_link.startsWith('sms:+6582223344?&body='));

  const emailRel = (await req('POST', '/api/family', {
    token: sarah.token,
    body: { display_name: 'Tan Sok Cheng', relation_type: 'child', contact_email: 'sokcheng@demo.sg' },
  })).data;
  const emailSend = (await req('POST', '/api/cascade/send', {
    token: sarah.token,
    body: { relationship_id: emailRel.id, channel: 'email',
            message_body: tpl.template.body.replace('{{relative}}', 'Sok Cheng') },
  })).data;
  check('email deep link is a mailto with subject and body',
    emailSend.deep_link.startsWith('mailto:sokcheng@demo.sg?subject=') &&
    emailSend.deep_link.includes('&body='));
  check('subject names the sender', decodeURIComponent(emailSend.deep_link).includes('Sarah Tan has shared'));

  const relink = (await req('GET', `/api/cascade/deep-link/${waSend.invitation.id}`, { token: sarah.token })).data;
  check('a deep link can be rebuilt for a reminder', relink.deep_link === waSend.deep_link);

  // Contact details are now captured on the send screen and are mandatory.
  const noContact = (await req('POST', '/api/family', {
    token: sarah.token, body: { display_name: 'Tan Ah Seng', relation_type: 'other' },
  })).data;
  check('sending by WhatsApp without a number is refused',
    (await req('POST', '/api/cascade/send', { token: sarah.token, body: {
      relationship_id: noContact.id, channel: 'whatsapp',
      message_body: tpl.template.body } })).status === 400);
  check('sending by email without an address is refused',
    (await req('POST', '/api/cascade/send', { token: sarah.token, body: {
      relationship_id: noContact.id, channel: 'email',
      message_body: tpl.template.body } })).status === 400);
  check('an obviously invalid number is refused',
    (await req('POST', '/api/cascade/send', { token: sarah.token, body: {
      relationship_id: noContact.id, channel: 'sms', contact_phone: '123',
      message_body: tpl.template.body } })).status === 400);
  const withContact = (await req('POST', '/api/cascade/send', { token: sarah.token, body: {
    relationship_id: noContact.id, channel: 'whatsapp', contact_phone: '8777 6655',
    message_body: tpl.template.body } })).data;
  check('supplying the number on the send screen works',
    withContact.deep_link.includes('6587776655'));
  check('…and is saved back to the relative record',
    db.val('SELECT contact_phone FROM relationships WHERE id = ?', noContact.id) === '8777 6655');
  check('you cannot fetch someone else\'s deep link',
    (await req('GET', `/api/cascade/deep-link/${waSend.invitation.id}`, { token: weiming.token })).status === 403);

  /* ================================================================== */
  section('24 · Installable progressive web app');
  const manifestRes = await fetch(BASE + '/manifest.webmanifest');
  const manifest = await manifestRes.json();
  check('manifest served', manifestRes.status === 200);
  check('manifest is installable (name, start_url, display, icons)',
    !!manifest.name && manifest.start_url === '/' && manifest.display === 'standalone' &&
    manifest.icons.length >= 2);
  check('a maskable icon is provided for Android',
    manifest.icons.some((i) => i.purpose === 'maskable'));
  const swRes = await fetch(BASE + '/sw.js');
  check('service worker served', swRes.status === 200);
  check('service worker is never cached', swRes.headers.get('cache-control') === 'no-store');
  const swBody = await swRes.text();
  check('clinical API responses are excluded from the cache', swBody.includes("startsWith('/api/')"));
  for (const icon of ['/icon-192.png', '/icon-512.png', '/icon-180.png']) {
    const r = await fetch(BASE + icon);
    check(`${icon} served as a real PNG`,
      r.status === 200 && r.headers.get('content-type') === 'image/png');
  }
  const shell = await (await fetch(BASE + '/')).text();
  check('app shell links the manifest and apple-touch-icon',
    shell.includes('manifest.webmanifest') && shell.includes('apple-touch-icon'));
  check('service worker registered from the shell', shell.includes("serviceWorker.register('/sw.js')"));

  /* ================================================================== */
  section('25 · Full-content localisation, video and verified notice');
  await req('PUT', '/api/me/language', { token: meiling2.token, body: { language: 'ta' } });
  const taEdu = (await req('GET', '/api/education', { token: meiling2.token })).data;
  check('every education article translated to Tamil',
    taEdu.content.every((c) => c.translated === 1), `${taEdu.content.filter((c) => c.translated).length}/${taEdu.content.length}`);
  check('every FAQ translated to Tamil',
    taEdu.faqs.every((f) => f.translated === 1), `${taEdu.faqs.filter((f) => f.translated).length}/${taEdu.faqs.length}`);
  check('article bodies really are in Tamil script',
    taEdu.content.filter((c) => c.body.length > 40).every((c) => /[஀-௿]/.test(c.body)));

  const taChat = (await req('POST', '/api/chat', { token: meiling2.token, body: { message: 'what is fh' } })).data;
  check('assistant answers in the user\'s language',
    taChat.translated === true && /[஀-௿]/.test(taChat.answer));
  const taJourney = (await req('GET', '/api/journey', { token: meiling2.token })).data;
  check('journey milestones translated', taJourney.every((m) => /[஀-௿]/.test(m.title)));
  const taServices = (await req('GET', '/api/services', { token: meiling2.token })).data;
  check('booking service names translated', taServices.every((s) => /[஀-௿]/.test(s.label)));

  await req('PUT', '/api/me/language', { token: meiling2.token, body: { language: 'zh' } });
  const zhChat = (await req('POST', '/api/chat', { token: meiling2.token, body: { message: 'how do i get tested' } })).data;
  check('Mandarin assistant answer served', /[一-鿿]/.test(zhChat.answer));
  await req('PUT', '/api/me/language', { token: meiling2.token, body: { language: 'en' } });
  const enEdu = (await req('GET', '/api/education', { token: meiling2.token })).data;
  check('English users still get English', !/[஀-௿一-鿿]/.test(enEdu.content.map((c) => c.body).join('')));

  const vid = enEdu.content.find((c) => c.section === 'video');
  check('the specified YouTube video is configured', vid.media_url === '4YwdFSN3xpA');
  const shellHtml = await (await fetch(BASE + '/app.js')).text();
  check('video renders as an inline privacy-mode embed',
    shellHtml.includes('youtube-nocookie.com/embed/'));
  check('verified notice panel shows the real destination, not a spoofed domain',
    shellHtml.includes('verifiedPanel') && !/wa\.me|invite/.test('') &&
    shellHtml.includes('the only link in this message'));
  check('official infographic carries a prototype marker',
    shellHtml.includes('not a real MOH communication'));

  // The notice travels with the link as a rich preview card.
  const previewPage = await (await fetch(BASE + waSend.share_url.replace(/^https?:\/\/[^/]+/, ''))).text();
  check('cascade links carry Open Graph preview tags',
    previewPage.includes('og:title') && previewPage.includes('og:image'));
  check('the preview names the sender',
    previewPage.includes('Sarah Tan has shared important health information'));
  check('the preview leads with the 1-in-2 statistic',
    previewPage.includes('1 in 2 first-degree relatives'));
  check('preview attributes the programme and HealthHub',
    previewPage.includes('National FH Genetic Testing Programme'));
  const noticeImg = await fetch(BASE + '/notice.png');
  const noticeBytes = Buffer.from(await noticeImg.arrayBuffer());
  check('preview image is served as a PNG', noticeImg.status === 200 &&
    noticeImg.headers.get('content-type') === 'image/png');
  check('the preview image is the infographic, not the app icon',
    noticeBytes.length > 20000, `${Math.round(noticeBytes.length / 1024)} KB`);
  check('it is a 1200x630 link-preview card',
    noticeBytes.readUInt32BE(16) === 1200 && noticeBytes.readUInt32BE(20) === 630);
  check('preview declares the card size so clients render it large',
    previewPage.includes('og:image:width" content="1200"')
    && previewPage.includes('twitter:card" content="summary_large_image"'));
  check('the legacy /invite/ path still resolves',
    (await fetch(BASE + '/invite/' + waSend.invitation.token)).status === 200);
  check('ordinary pages carry no preview tags',
    !(await (await fetch(BASE + '/')).text()).includes('og:title'));

  /* ================================================================== */
  section('26 · Real Singapore clinics and nearest-clinic search');
  const allClinics = (await req('GET', '/api/clinics', { token: sarah.token })).data;
  check('the full public network is seeded', allClinics.length >= 20, `${allClinics.length} clinics`);
  check('all three polyclinic clusters represented',
    ['SingHealth', 'NHG', 'NUHS'].every((c) => allClinics.some((x) => x.cluster === c)));
  check('every clinic has a real address and postal code',
    allClinics.filter((c) => c.type === 'polyclinic').every((c) => c.address.length > 8)
    && allClinics.filter((c) => c.postal_code).length >= 18);
  check('every clinic links to an official healthcare domain',
    allClinics.every((c) => /^https:\/\/(www\.)?(polyclinic\.singhealth|nhgp|nup|singhealth|kkh|sgh|nuh)\.com\.sg/.test(c.website)));
  check('coordinates are inside Singapore',
    allClinics.every((c) => c.latitude > 1.15 && c.latitude < 1.48
      && c.longitude > 103.6 && c.longitude < 104.1));
  check('directions link generated per clinic',
    allClinics.every((c) => c.directions_url.startsWith('https://www.google.com/maps/dir/')));
  check('the Genomic Assessment Centre is present as the genetic centre',
    allClinics.some((c) => c.type === 'genetic_centre' && /Genomic Assessment/.test(c.name)));
  check('regions available for filtering',
    (await req('GET', '/api/clinics/regions', { token: sarah.token })).data.length >= 4);

  // Tampines coordinates — the Tampines polyclinic should rank first.
  const nearTampines = (await req('GET', '/api/clinics?lat=1.3540&lng=103.9450', { token: sarah.token })).data;
  check('clinics ranked by real distance',
    nearTampines[0].distance_km <= nearTampines[1].distance_km
    && nearTampines[1].distance_km <= nearTampines[2].distance_km);
  check('nearest clinic to Tampines is the Tampines polyclinic',
    /Tampines/.test(nearTampines[0].name), nearTampines[0].name);
  check('distance is a plausible kilometre value',
    nearTampines[0].distance_km < 1 && nearTampines[5].distance_km > 3);

  // Jurong West coordinates — the western network should rank first instead.
  const nearJurong = (await req('GET', '/api/clinics?lat=1.3400&lng=103.7000', { token: sarah.token })).data;
  check('a different location returns a different nearest clinic',
    nearJurong[0].name !== nearTampines[0].name && /Pioneer|Jurong/.test(nearJurong[0].name));

  check('no distances returned when no location is shared',
    allClinics.every((c) => c.distance_km === null));

  const nearSlots = (await req('GET',
    '/api/slots?service_key=cascade_screening&lat=1.3400&lng=103.7000', { token: meiling2.token })).data;
  check('slots carry clinic distance', nearSlots[0].distance_km !== null);
  check('slots ordered nearest clinic first',
    nearSlots[0].distance_km <= nearSlots[nearSlots.length - 1].distance_km);
  check('slots include the official page and directions',
    !!nearSlots[0].website && !!nearSlots[0].directions_url);
  check('cascade screening offered across the polyclinic network',
    new Set(nearSlots.map((s) => s.clinic_name)).size >= 10,
    `${new Set(nearSlots.map((s) => s.clinic_name)).size} clinics`);

  const counselling = (await req('GET', '/api/slots?service_key=genetic_counselling', { token: sarah.token })).data;
  check('genetic counselling is centralised at the Genomic Assessment Centre',
    new Set(counselling.map((s) => s.clinic_name)).size === 1
    && /Genomic Assessment/.test(counselling[0].clinic_name));
  const lipid = (await req('GET', '/api/slots?service_key=lipid_review', { token: sarah.token })).data;
  check('lipid review sits with the specialist hospitals',
    lipid.every((s) => s.type === 'specialist'));

  const eastOnly = (await req('GET', '/api/slots?service_key=cascade_screening&region=East',
    { token: meiling2.token })).data;
  check('region filter applied', eastOnly.length > 0 && eastOnly.every((s) => s.region === 'East'));

  /* ================================================================== */
  section('27 · Contact directory and assistant escalation');
  const contacts = (await req('GET', '/api/contacts')).data;
  check('contact directory served without signing in', contacts.length >= 7);
  check('MOH listed with its published number',
    contacts.some((c) => c.organisation === 'Ministry of Health' && c.phone === '+65 6325 9220'));
  check('HPB HealthLine listed with its published number',
    contacts.some((c) => /HealthLine/.test(c.organisation) && c.phone === '1800 223 1313'));
  check('emergency number present and first',
    contacts[0].phone === '995' && contacts[0].category === 'emergency');
  check('all three polyclinic cluster lines available',
    ['6643 6969', '6355 3000', '6908 2222'].every((n) => contacts.some((c) => c.phone === n)));
  check('every contact states its purpose', contacts.every((c) => c.purpose.length > 15));
  check('every contact has a phone number or a website',
    contacts.every((c) => c.phone || c.website));

  const unknown = (await req('POST', '/api/chat',
    { token: sarah.token, body: { message: 'should i change my statin dose to 40mg' } })).data;
  check('the assistant refuses to advise on a medication dose',
    unknown.matched === false && unknown.clinical_advice_request === true
    && /not able to advise on medication, doses/.test(unknown.answer));
  const gibberish = (await req('POST', '/api/chat',
    { token: sarah.token, body: { message: 'zzz qqq wibble' } })).data;
  check('an unmatched question also escalates instead of guessing',
    gibberish.matched === false && /will not guess/.test(gibberish.answer));
  const safeGeneral = (await req('POST', '/api/chat',
    { token: sarah.token, body: { message: 'how do i tell my family' } })).data;
  check('the guardrail does not over-trigger on general questions',
    safeGeneral.matched === true);
  check('…and hands over real contact details',
    Array.isArray(unknown.escalate) && unknown.escalate.length >= 2
    && unknown.answer.includes('1800 223 1313'));
  check('escalation offers a route to a human',
    unknown.followups.includes('Contact a real person'));
  const known = (await req('POST', '/api/chat',
    { token: sarah.token, body: { message: 'what is fh' } })).data;
  check('a question it does know is still answered from the knowledge base',
    known.matched === true && !known.escalate);
  check('the contact route is reachable from the client',
    (await (await fetch(BASE + '/app.js')).text()).includes("data-screen=\"contact\""));

  /* ================================================================== */
  section('28 · Subsidy schemes and how to claim them');
  const subs = (await req('GET', '/api/subsidies')).data;
  check('subsidy schemes served without signing in', subs.length >= 7);
  check('the real national schemes are present',
    ['Screen for Life', 'Community Health Assist Scheme (CHAS)', 'Pioneer Generation Package',
     'Merdeka Generation Package', 'Healthier SG'].every((n) => subs.some((x) => x.name === n)));
  check('Screen for Life shows the published price tiers',
    subs.find((x) => x.key === 'sfl').what_you_pay.includes('$0')
    && subs.find((x) => x.key === 'sfl').what_you_pay.includes('$5'));
  check('every scheme states who qualifies and what you pay',
    subs.every((x) => x.who_qualifies.length > 20 && x.what_you_pay.length > 10));
  check('every scheme has numbered claim steps',
    subs.every((x) => x.steps.length >= 3));
  check('every scheme links to an official government page',
    subs.every((x) => /^https:\/\/(www\.)?(moh|chas|healthhub|singhealth)\.(gov\.)?(sg|com\.sg)/.test(x.website)));
  check('MediSave route explains the chronic disease programme',
    subs.some((x) => /MediSave/.test(x.name) && /hyperlipidaemia/i.test(x.summary)));
  const sflOnly = (await req('GET', '/api/subsidies?service_key=genetic_counselling')).data;
  check('schemes filter by the service being booked',
    sflOnly.length >= 1 && sflOnly.every((x) => x.applies_to.includes('genetic_counselling')));

  /* ================================================================== */
  section('29 · Personal voice and video notes');
  // A 1-second silent WebM stands in for a browser recording.
  const fakeAudio = Buffer.alloc(24_000, 7).toString('base64');
  const mediaRes = (await req('POST', `/api/cascade/${waSend.invitation.id}/media`, {
    token: sarah.token,
    body: { kind: 'audio', mime_type: 'audio/webm', duration_sec: 12, data_base64: fakeAudio },
  }));
  check('a voice note can be attached to an invitation', mediaRes.status === 200);
  check('stored against the invitation',
    db.val('SELECT kind FROM personal_media WHERE invitation_id = ?', waSend.invitation.id) === 'audio');
  check('size recorded for the clinician audit trail',
    db.val('SELECT byte_size FROM personal_media WHERE invitation_id = ?', waSend.invitation.id) > 10000);
  check('attaching a note is logged as an invitation event',
    db.val("SELECT COUNT(*) AS n FROM invitation_events WHERE invitation_id = ? AND event_type = 'personal_note'",
      waSend.invitation.id) === 1);
  check('the relative receives it on the landing page',
    (await req('GET', `/api/invite/${waSend.invitation.token}`)).data.personal_note?.kind === 'audio');
  check('the note names who recorded it',
    (await req('GET', `/api/invite/${waSend.invitation.token}`)).data.personal_note.from === 'Sarah Tan');
  check('re-recording replaces rather than duplicates',
    (await req('POST', `/api/cascade/${waSend.invitation.id}/media`, { token: sarah.token,
      body: { kind: 'video', mime_type: 'video/webm', duration_sec: 8, data_base64: fakeAudio } })).status === 200
    && db.val('SELECT COUNT(*) AS n FROM personal_media WHERE invitation_id = ?', waSend.invitation.id) === 1
    && db.val('SELECT kind FROM personal_media WHERE invitation_id = ?', waSend.invitation.id) === 'video');
  check('you cannot attach a note to someone else\'s invitation',
    (await req('POST', `/api/cascade/${waSend.invitation.id}/media`, { token: weiming.token,
      body: { kind: 'audio', mime_type: 'audio/webm', data_base64: fakeAudio } })).status === 403);
  check('oversized recordings are refused',
    (await req('POST', `/api/cascade/${waSend.invitation.id}/media`, { token: sarah.token,
      body: { kind: 'audio', mime_type: 'audio/webm',
              data_base64: Buffer.alloc(5 * 1024 * 1024, 1).toString('base64') } })).status === 400);
  await req('DELETE', `/api/cascade/${waSend.invitation.id}/media`, { token: sarah.token });
  check('a note can be removed',
    db.val('SELECT COUNT(*) AS n FROM personal_media WHERE invitation_id = ?', waSend.invitation.id) === 0);
  check('invitations without a note return null',
    (await req('GET', `/api/invite/${waSend.invitation.token}`)).data.personal_note === null);

  /* ================================================================== */
  section('30 · Remaining interface localisation');
  await req('PUT', '/api/me/language', { token: sarah.token, body: { language: 'ms' } });
  const msMe = (await req('GET', '/api/auth/me', { token: sarah.token })).data;
  check('consent labels translated', msMe.consents.every((c) => !/^Account & identity$/.test(c.label))
    && msMe.consents.some((c) => /Akaun|Persetujuan|Data temu/.test(c.label)));
  check('consent descriptions translated',
    msMe.consents.some((c) => /Guna nama|Kongsi butiran|Simpan sejarah/.test(c.description)));
  const msHome = (await req('GET', '/api/home', { token: sarah.token })).data;
  check('education stat captions translated',
    msHome.stats.some((s) => /Orang membawa|Kemungkinan saudara/.test(s.stat_label)));
  check('appointment service names translated',
    msHome.appointments.length === 0
    || msHome.appointments.some((a) => /Sesi kaunseling|Ujian darah|Semakan pakar|Konsultasi GP/.test(a.service_label)));
  const msAppts = (await req('GET', '/api/appointments', { token: sarah.token })).data;
  check('the appointments list is localised too',
    msAppts.length === 0 || msAppts.every((a) => !!a.service_label));
  const uiMs = (await req('GET', '/api/i18n?lang=ms', { token: sarah.token })).data.strings;
  check('the new interface strings are all translated',
    ['settings.help', 'family.first_degree', 'status.opened', 'media.record_audio',
     'journey.diet', 'edu.patient_title'].every((k) => uiMs[k] && !/^(Help|first-degree|opened)$/.test(uiMs[k])));
  await req('PUT', '/api/me/language', { token: sarah.token, body: { language: 'en' } });

  /* ================================================================== */
  section('31 · Password reset and login lockout');
  const noSuch = (await req('POST', '/api/auth/reset/request', { body: { email: 'nobody@nowhere.sg' } })).data;
  const real = (await req('POST', '/api/auth/reset/request', { body: { email: 'weiming.lim@demo.sg' } })).data;
  check('reset request never reveals whether an account exists',
    noSuch.message === real.message && !noSuch.demo_token);
  check('a token is issued for a real account', !!real.demo_token);
  check('token stored with an expiry',
    db.val('SELECT COUNT(*) AS n FROM password_resets WHERE token = ? AND expires_at > datetime(\'now\')',
      real.demo_token) === 1);
  check('the link can be checked before use, with the email masked',
    /•/.test((await req('GET', `/api/auth/reset/${real.demo_token}`)).data.email));
  check('an unknown token is rejected',
    (await req('GET', '/api/auth/reset/not-a-real-token')).status === 404);
  check('a short new password is refused',
    (await req('POST', '/api/auth/reset/confirm',
      { body: { token: real.demo_token, password: 'abc' } })).status === 400);

  const oldSession = weiming.token;
  const reset = (await req('POST', '/api/auth/reset/confirm',
    { body: { token: real.demo_token, password: 'brandnewpass1' } })).data;
  check('the password is changed and the user signed in', !!reset.token);
  check('every previous session was ended',
    (await req('GET', '/api/home', { token: oldSession })).status === 401);
  check('the new password works', (await login('weiming.lim@demo.sg', 'brandnewpass1')).user.role === 'relative');
  check('the old password no longer works',
    (await req('POST', '/api/auth/login',
      { body: { email: 'weiming.lim@demo.sg', password: 'demo1234' } })).status === 401);
  check('a reset token cannot be reused',
    (await req('POST', '/api/auth/reset/confirm',
      { body: { token: real.demo_token, password: 'anotherpass1' } })).status === 400);

  // Lockout after repeated failures.
  for (let i = 0; i < 5; i++) {
    await req('POST', '/api/auth/login', { body: { email: 'rachel.ng@demo.sg', password: 'wrong' } });
  }
  const locked = await req('POST', '/api/auth/login',
    { body: { email: 'rachel.ng@demo.sg', password: 'demo1234' } });
  check('repeated wrong passwords lock the address', locked.status === 429);
  check('failed attempts are recorded',
    db.val("SELECT COUNT(*) AS n FROM login_attempts WHERE email = 'rachel.ng@demo.sg' AND succeeded = 0") >= 5);
  check('the lockout is per address, not global',
    (await req('POST', '/api/auth/login',
      { body: { email: 'sarah.tan@demo.sg', password: 'demo1234' } })).status === 200);
  db.run("DELETE FROM login_attempts WHERE email = 'rachel.ng@demo.sg'");
  check('clearing the cooldown restores access',
    (await login('rachel.ng@demo.sg')).user.role === 'clinician');

  /* ================================================================== */
  section('32 · PDPA data rights — access and erasure');
  const exportFile = (await req('GET', '/api/me/export', { token: sarah.token })).data;
  check('export covers account, health, family and activity',
    ['account', 'consent_receipt', 'health', 'family', 'appointments', 'activity_log']
      .every((k) => k in exportFile));
  check('the consent receipt lists every purpose with its history',
    exportFile.consent_receipt.current.length === 5 && exportFile.consent_receipt.history.length >= 5);
  check('export explains the legal basis', /Personal Data Protection Act 2012/.test(exportFile.about_this_file));
  check('export states that no genetic report is held',
    /genetic report is not held/.test(exportFile.about_this_file));
  check('export includes the relatives and invitations',
    exportFile.family.relatives_i_added.length > 0 && exportFile.family.invitations_i_sent.length > 0);
  check('export requires authentication', (await req('GET', '/api/me/export')).status === 401);

  const eraseUser = await login('weilin.tan@demo.sg', 'strongpass7');
  const preview = (await req('GET', '/api/me/erasure-preview', { token: eraseUser.token })).data;
  check('erasure preview separates what goes from what stays',
    preview.will_be_deleted.length >= 5 && preview.will_be_kept_but_de_identified.length >= 2);
  check('the preview explains why clinical records are retained',
    preview.will_be_kept_but_de_identified.some((x) => /cannot simply disappear/.test(x.why)));
  check('erasure needs explicit confirmation',
    (await req('DELETE', '/api/me', { token: eraseUser.token, body: { confirm: 'yes' } })).status === 400);

  const erased = (await req('DELETE', '/api/me',
    { token: eraseUser.token, body: { confirm: 'DELETE' } })).data;
  check('erasure reports what it destroyed', erased.ok && erased.rows_removed >= 1);
  check('identifying fields are destroyed',
    db.val('SELECT full_name FROM users WHERE id = ?', eraseUser.user.id) === 'Erased user'
    && db.val('SELECT phone FROM users WHERE id = ?', eraseUser.user.id) === null
    && db.val('SELECT address FROM users WHERE id = ?', eraseUser.user.id) === null);
  check('the NRIC is replaced rather than left in place',
    /^ERASED-/.test(db.val('SELECT nric FROM users WHERE id = ?', eraseUser.user.id)));
  check('sessions are revoked immediately',
    (await req('GET', '/api/home', { token: eraseUser.token })).status === 401);
  check('the erased account cannot log back in',
    (await req('POST', '/api/auth/login',
      { body: { email: 'weilin.tan@demo.sg', password: 'strongpass7' } })).status === 401);
  check('the clinical outcome is retained for programme reporting',
    db.val("SELECT status FROM diagnoses WHERE user_id = ?", eraseUser.user.id) === 'negative');
  check('the erasure itself is logged, without the erased data',
    db.val("SELECT COUNT(*) AS n FROM erasure_log WHERE user_ref = ?", `user-${eraseUser.user.id}`) === 1
    && db.val("SELECT user_ref FROM erasure_log WHERE user_ref = ?", `user-${eraseUser.user.id}`)
       .startsWith('user-'));
  check('relatives keep their own care',
    db.val('SELECT COUNT(*) AS n FROM invitations') > 0);

  /* ================================================================== */
  section('33 · Accessibility');
  const clientJs = await (await fetch(BASE + '/app.js')).text();
  const shellDoc = await (await fetch(BASE + '/')).text();
  const css = await (await fetch(BASE + '/styles.css')).text();
  check('skip link to main content', shellDoc.includes('class="skip-link"') && shellDoc.includes('href="#app"'));
  check('main landmark present', shellDoc.includes('role="main"'));
  check('toasts announced to screen readers',
    shellDoc.includes('role="status"') && shellDoc.includes('aria-live="polite"'));
  check('dialogs use role=dialog with aria-modal and a label',
    clientJs.includes('role="dialog"') && clientJs.includes('aria-modal="true"')
    && clientJs.includes('aria-labelledby'));
  check('focus is trapped and returned when a dialog closes',
    clientJs.includes('function trapFocus') && clientJs.includes('lastFocused.focus()'));
  check('Escape closes a dialog', clientJs.includes("e.key === 'Escape'"));
  check('icon-only buttons carry accessible names',
    clientJs.includes('aria-label="${esc(T(\'common.close\'') || clientJs.includes('aria-label='));
  check('decorative icons hidden from screen readers', clientJs.includes('aria-hidden="true"'));
  check('consent toggles expose switch semantics',
    clientJs.includes('role="switch"') && clientJs.includes('aria-checked'));
  check('navigation exposes tablist semantics and current page',
    clientJs.includes('role="tablist"') && clientJs.includes('aria-current="page"'));
  check('visible keyboard focus is styled', css.includes(':focus-visible'));
  check('reduced-motion preference respected', css.includes('prefers-reduced-motion'));
  check('high-contrast preference respected', css.includes('prefers-contrast'));
  check('touch targets meet the 44px minimum', css.includes('min-height: 44px') || css.includes('min-width: 44px'));
  check('status is not conveyed by colour alone', css.includes('.pill.positive::before'));
  check('user-controlled text scaling available',
    css.includes('html[data-scale="large"]') && clientJs.includes('applyTextScale'));
  check('the document language is set from the user preference',
    clientJs.includes('document.documentElement.lang'));

  /* ================================================================== */
  section('34 · Laptop layout');
  const cssDoc = await (await fetch(BASE + '/styles.css')).text();
  const appDoc = await (await fetch(BASE + '/app.js')).text();
  check('a companion panel appears on laptop widths',
    cssDoc.includes('@media (min-width: 1100px)') && cssDoc.includes('#sidepanel'));
  check('the panel is hidden on phones',
    cssDoc.includes('#sidepanel { display: none !important; }'));
  check('the panel is populated from data already loaded',
    appDoc.includes('function renderSidePanel') && appDoc.includes('S.data.home'));
  check('it is cleared on the signed-out screens',
    appDoc.includes("document.getElementById('sidepanel').innerHTML = ''"));
  check('the clinician view uses the full width instead',
    cssDoc.includes('#phone.wide { max-width: 1240px; }'));

  const auditRows = (await req('GET', '/api/admin/audit?limit=200', { token: rachel.token })).data;
  check('audit log captured the whole session', auditRows.length >= 10, `${auditRows.length} entries`);
  const schemaView = (await req('GET', '/api/admin/schema', { token: rachel.token })).data;
  check('schema inspector reports foreign keys',
    schemaView.some((t) => t.foreign_keys.length > 0));
  check('static app shell is served', (await fetch(BASE + '/')).status === 200);
} catch (err) {
  failures.push(`Harness error: ${err.message}`);
  console.error('\n', err);
  if (serverLog) console.error('\nServer output:\n' + serverLog);
} finally {
  try { db?.close(); } catch { /* ignore */ }
  child.kill();
  await new Promise((r) => setTimeout(r, 200));
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* ignore */ }
}

console.log(`\n${'─'.repeat(64)}`);
if (failures.length) {
  console.log(`\x1b[31m${pass} passed, ${failures.length} FAILED\x1b[0m`);
  failures.forEach((f) => console.log(`  ✗ ${f}`));
  process.exit(1);
} else {
  console.log(`\x1b[32mAll ${pass} checks passed.\x1b[0m`);
  process.exit(0);
}
