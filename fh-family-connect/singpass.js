/**
 * Simulated Singpass / MyInfo identity provider.
 *
 * Mirrors the real handshake used by Singapore government digital services:
 *
 *   1. authorize   Singpass ID + password        -> authorisation code + OTP
 *   2. otp         second factor                 -> code becomes verified
 *   3. consent     user approves named fields    -> code becomes consented
 *   4. exchange    server swaps code for profile -> single use, audited
 *
 * The security property that matters is preserved: the browser never supplies
 * identity data. It only ever holds a short-lived one-time code, and the
 * application server exchanges that code and reads the verified fields itself.
 * A real deployment swaps this module for the Singpass OIDC client and MyInfo
 * Person API — the calling code does not change.
 */

import crypto from 'node:crypto';

/** MyInfo scopes this application requests, and why. */
export const REQUESTED_SCOPES = [
  { field: 'full_name',     label: 'Name',              reason: 'Shown on your health record and family notifications' },
  { field: 'nric',          label: 'NRIC/FIN',          reason: 'Links your account to your national health record' },
  { field: 'date_of_birth', label: 'Date of birth',     reason: 'Screening eligibility depends on age' },
  { field: 'sex',           label: 'Sex',               reason: 'Used in cardiovascular risk assessment' },
  { field: 'mobile',        label: 'Mobile number',     reason: 'Appointment reminders and screening alerts' },
  { field: 'email',         label: 'Email address',     reason: 'Account access and appointment confirmations' },
  { field: 'reg_address',   label: 'Registered address', reason: 'Suggests the polyclinics nearest to you' },
];

const SESSION_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 3;

class SingpassError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const nowPlus = (mins) =>
  new Date(Date.now() + mins * 60000).toISOString().slice(0, 19).replace('T', ' ');

/** Show only the final four digits, the way Singpass does. */
const maskMobile = (m) => {
  if (!m) return '';
  const digits = String(m).replace(/\D/g, '');
  if (digits.length <= 4) return '•'.repeat(digits.length);
  return `${'•'.repeat(digits.length - 4)}${digits.slice(-4)}`;
};
const maskEmail = (e) => {
  if (!e) return '';
  const [user, domain] = e.split('@');
  return `${user.slice(0, 2)}${'•'.repeat(Math.max(2, user.length - 2))}@${domain}`;
};
const maskNric = (n) => (n ? `${n[0]}••••${n.slice(-4)}` : '');

/** Step 1 — authenticate against the simulated national registry. */
export function authorize(db, singpassId, password) {
  const nric = String(singpassId || '').trim().toUpperCase();
  const person = db.get('SELECT * FROM myinfo_persons WHERE nric = ?', nric);

  // Constant-ish response regardless of which half failed, so the endpoint
  // cannot be used to enumerate which NRICs exist.
  if (!person || person.singpass_password !== String(password || '')) {
    throw new SingpassError(401, 'Singpass ID or password is incorrect', 'invalid_credentials');
  }

  const code = crypto.randomBytes(24).toString('base64url');
  const otp = String(crypto.randomInt(100000, 999999));

  db.run(
    `INSERT INTO singpass_sessions (code,nric,otp,scopes,expires_at)
     VALUES (?,?,?,?,?)`,
    code, nric, otp, REQUESTED_SCOPES.map((s) => s.field).join(','), nowPlus(SESSION_MINUTES)
  );

  return {
    code,
    expires_in: SESSION_MINUTES * 60,
    otp_destination: maskMobile(person.mobile),
    // In production the OTP is delivered by SMS and never returned by the API.
    // It is surfaced here only so the prototype is demonstrable offline.
    demo_otp: otp,
  };
}

function loadSession(db, code, { requireVerified = false, requireConsent = false } = {}) {
  const s = db.get('SELECT * FROM singpass_sessions WHERE code = ?', String(code || ''));
  if (!s) throw new SingpassError(400, 'This Singpass session is not valid', 'invalid_code');
  if (s.consumed) throw new SingpassError(400, 'This Singpass session has already been used', 'code_used');
  if (new Date(s.expires_at.replace(' ', 'T') + 'Z').getTime() < Date.now()) {
    throw new SingpassError(400, 'Your Singpass session has expired. Please log in again.', 'expired');
  }
  if (requireVerified && !s.otp_verified) throw new SingpassError(400, 'One-time password not verified', 'otp_required');
  if (requireConsent && !s.consented) throw new SingpassError(400, 'MyInfo consent has not been given', 'consent_required');
  return s;
}

/** Step 2 — second factor. */
export function verifyOtp(db, code, otp) {
  const s = loadSession(db, code);
  if (s.attempts >= MAX_OTP_ATTEMPTS) {
    throw new SingpassError(429, 'Too many incorrect attempts. Start again.', 'locked');
  }
  if (String(otp || '').trim() !== s.otp) {
    db.run('UPDATE singpass_sessions SET attempts = attempts + 1 WHERE code = ?', code);
    const left = MAX_OTP_ATTEMPTS - (s.attempts + 1);
    throw new SingpassError(401,
      left > 0 ? `Incorrect one-time password. ${left} attempt${left === 1 ? '' : 's'} remaining.`
               : 'Incorrect one-time password. Please start again.', 'bad_otp');
  }

  db.run('UPDATE singpass_sessions SET otp_verified = 1 WHERE code = ?', code);
  const person = db.get('SELECT * FROM myinfo_persons WHERE nric = ?', s.nric);

  return {
    code,
    // A preview only — masked, and never enough to impersonate anyone.
    preview: {
      full_name: person.full_name,
      nric: maskNric(person.nric),
      mobile: maskMobile(person.mobile),
      email: maskEmail(person.email),
    },
    scopes: REQUESTED_SCOPES,
  };
}

/** Step 3 — explicit, itemised consent to release MyInfo fields. */
export function giveConsent(db, code, granted) {
  const s = loadSession(db, code, { requireVerified: true });
  if (!granted) {
    db.run('UPDATE singpass_sessions SET consumed = 1 WHERE code = ?', code);
    throw new SingpassError(400, 'MyInfo consent was declined', 'consent_declined');
  }
  db.run('UPDATE singpass_sessions SET consented = 1 WHERE code = ?', code);
  return { code, consented: true };
}

/**
 * Step 4 — exchange the code for the verified profile. Single use.
 * Called only from the server; the result is never round-tripped via the client.
 */
export function exchange(db, code, { purpose = 'account_registration', userId = null } = {}) {
  const s = loadSession(db, code, { requireVerified: true, requireConsent: true });
  const person = db.get('SELECT * FROM myinfo_persons WHERE nric = ?', s.nric);

  db.run('UPDATE singpass_sessions SET consumed = 1 WHERE code = ?', code);
  db.run(
    'INSERT INTO myinfo_disclosures (nric,user_id,fields,purpose) VALUES (?,?,?,?)',
    s.nric, userId, s.scopes, purpose
  );

  return {
    nric: person.nric,
    full_name: person.full_name,
    date_of_birth: person.date_of_birth,
    sex: person.sex,
    nationality: person.nationality,
    race: person.race,
    mobile: person.mobile,
    email: person.email,
    reg_address: person.reg_address,
    marital_status: person.marital_status,
    verified: true,
    source: 'MyInfo (simulated)',
  };
}

/** Housekeeping — expired codes are not left lying around. */
export function purgeExpired(db) {
  return db.run("DELETE FROM singpass_sessions WHERE expires_at < datetime('now','-1 hour')").changes;
}

export { SingpassError, maskMobile, maskEmail, maskNric };
