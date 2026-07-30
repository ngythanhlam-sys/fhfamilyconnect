/**
 * Synthetic programme data generator.
 *
 * Builds ~30 index families with realistic Singaporean demographics and a
 * realistic cascade funnel, spread over the past six months, so the clinician
 * dashboard has enough volume for the charts, cohort analysis and worklist to
 * mean something.
 *
 * A fixed-seed PRNG is used so every run produces the same programme — the
 * numbers you rehearse with are the numbers you present.
 */

import { scoreDLCN } from './risk.js';
import { SERVICE_CLINICS } from './clinics.js';

/* ------------------------------------------------------------------ rng */

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* -------------------------------------------------------------- name data */

const FAMILIES = [
  { surname: 'Tan',      ethnicity: 'chinese' }, { surname: 'Lim',   ethnicity: 'chinese' },
  { surname: 'Lee',      ethnicity: 'chinese' }, { surname: 'Ng',    ethnicity: 'chinese' },
  { surname: 'Wong',     ethnicity: 'chinese' }, { surname: 'Goh',   ethnicity: 'chinese' },
  { surname: 'Chua',     ethnicity: 'chinese' }, { surname: 'Koh',   ethnicity: 'chinese' },
  { surname: 'Teo',      ethnicity: 'chinese' }, { surname: 'Ong',   ethnicity: 'chinese' },
  { surname: 'Sim',      ethnicity: 'chinese' }, { surname: 'Chan',  ethnicity: 'chinese' },
  { surname: 'Ismail', ethnicity: 'malay' }, { surname: 'Rahman', ethnicity: 'malay' },
  { surname: 'Osman',  ethnicity: 'malay' }, { surname: 'Hassan', ethnicity: 'malay' },
  { surname: 'Yusof',  ethnicity: 'malay' }, { surname: 'Salleh', ethnicity: 'malay' },
  { surname: 'Rajendran',    ethnicity: 'indian' }, { surname: 'Kumar',    ethnicity: 'indian' },
  { surname: 'Pillai',       ethnicity: 'indian' }, { surname: 'Subramaniam', ethnicity: 'indian' },
  { surname: 'Nair',         ethnicity: 'indian' }, { surname: 'Devi',     ethnicity: 'indian' },
  { surname: 'D\'Cruz',      ethnicity: 'eurasian' }, { surname: 'Pereira', ethnicity: 'eurasian' },
  { surname: 'Fernandez',    ethnicity: 'eurasian' }, { surname: 'Shah',   ethnicity: 'indian' },
  { surname: 'Yeo',          ethnicity: 'chinese' }, { surname: 'Low',    ethnicity: 'chinese' },
];

const GIVEN = {
  chinese: { m: ['Wei Jie', 'Jun Hao', 'Kai Xuan', 'Zhi Hao', 'Yi Ming', 'Cheng An', 'Boon Keng', 'Kok Wai', 'Hong Wei', 'Jia Wei'],
             f: ['Hui Ling', 'Mei Yi', 'Xin Yi', 'Jia Ying', 'Wan Ting', 'Shu Fen', 'Li Ping', 'Yan Ting', 'Pei Shan', 'Xiu Lan'] },
  malay:   { m: ['Muhammad Ariff', 'Faizal', 'Hakim', 'Iskandar', 'Danial', 'Zulkifli', 'Amirul', 'Ridzuan'],
             f: ['Nurul Aisyah', 'Siti Hajar', 'Farhana', 'Zulaikha', 'Nadiah', 'Rohana', 'Suriani', 'Aminah'] },
  indian:  { m: ['Ravi', 'Arjun', 'Dinesh', 'Suresh', 'Karthik', 'Vikram', 'Prakash', 'Anand'],
             f: ['Priya', 'Lakshmi', 'Deepa', 'Kavitha', 'Anitha', 'Meena', 'Shanti', 'Divya'] },
  eurasian:{ m: ['Nicholas', 'Gerald', 'Marcus', 'Damien', 'Julian'],
             f: ['Charmaine', 'Adeline', 'Nadine', 'Michelle', 'Cheryl'] },
};

/** Malay names are patronymic (bin = son of, binte = daughter of). */
function composeName(ethnicity, surname, given, gender) {
  if (ethnicity === 'malay') return `${given} ${gender === 'F' ? 'binte' : 'bin'} ${surname}`;
  if (ethnicity === 'eurasian') return `${given} ${surname}`;
  return `${surname} ${given}`;   // Chinese and Indian convention used here
}

const REGIONS = ['Central', 'East', 'West', 'North', 'North-East'];
const STREETS = {
  Central: ['Toa Payoh Lor 4', 'Kallang Bahru', 'Tiong Bahru Rd', 'Bendemeer Rd'],
  East: ['Tampines St 41', 'Bedok North Ave 3', 'Simei St 1', 'Pasir Ris Dr 6'],
  West: ['Jurong West St 52', 'Clementi Ave 4', 'Bukit Batok St 25', 'Boon Lay Dr'],
  North: ['Yishun Ring Rd', 'Woodlands Ave 6', 'Sembawang Cres', 'Admiralty Dr'],
  'North-East': ['Hougang Ave 8', 'Sengkang East Way', 'Punggol Field', 'Serangoon Ave 3'],
};

const GENES = ['LDLR', 'LDLR', 'LDLR', 'APOB', 'PCSK9'];  // LDLR dominates in practice
const CHANNELS = ['whatsapp', 'whatsapp', 'whatsapp', 'sms', 'sms', 'email'];
const LANGS = ['en', 'en', 'en', 'en', 'zh', 'zh', 'ms', 'ta'];

/* ------------------------------------------------------------- generator */

export function generateProgramme(db, ctx) {
  const {
    passwordHash, randomToken, clinicIds, clinicianId, templates, milestones,
    daysAgo, iso,
  } = ctx;

  const rnd = mulberry32(20260728);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const chance = (p) => rnd() < p;
  const between = (a, b) => a + rnd() * (b - a);
  const intBetween = (a, b) => Math.floor(between(a, b + 1));
  const round1 = (n) => Math.round(n * 10) / 10;

  const clinicList = Object.entries(clinicIds).map(([name, id]) => ({ name, id }));
  const stats = {
    families: 0, index_patients: 0, relatives: 0, accounts: 0,
    invitations: 0, opened: 0, registered: 0, booked: 0, screened: 0, positives: 0,
    generation2: 0, risk_assessments: 0, tasks: 0, questionnaires: 0,
  };

  /* Historical appointment slots — the seeded live slots only cover the next
     two weeks, so past bookings need past slots to point at. */
  const pastSlot = (serviceKey, daysBack) => {
    // Only offer a service at a clinic that actually provides it.
    const eligible = clinicList.filter((c) => (ctx.clinicMeta?.[c.name]
      ? (SERVICE_CLINICS[serviceKey] || (() => true))(ctx.clinicMeta[c.name]) : true));
    const clinic = pick(eligible.length ? eligible : clinicList);
    const d = new Date(Date.now() - daysBack * 86400000);
    d.setHours(intBetween(8, 16), pick([0, 30]), 0, 0);
    const startsAt = iso(d);
    const existing = db.get(
      'SELECT id FROM appointment_slots WHERE clinic_id = ? AND starts_at = ? AND service_key = ?',
      clinic.id, startsAt, serviceKey);
    if (existing) return existing.id;
    return db.run(
      `INSERT INTO appointment_slots (clinic_id,clinician_id,service_key,starts_at,duration_min,is_booked)
       VALUES (?,?,?,?,?,1)`,
      clinic.id, clinicianId, serviceKey, startsAt, 20
    ).lastInsertRowid;
  };

  const mkUser = (u) => {
    const region = u.region || pick(REGIONS);
    return db.run(
      `INSERT INTO users (nric,full_name,email,phone,date_of_birth,gender,address,role,password_hash,language,onboarded_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      u.nric, u.full_name, u.email, u.phone, u.dob, u.gender,
      `Blk ${intBetween(100, 799)} ${pick(STREETS[region])}, Singapore ${intBetween(100000, 829999)}`,
      u.role, passwordHash, u.language || 'en', u.onboarded_at
    ).lastInsertRowid;
  };

  const setMilestones = (userId, audience, completedCount) => {
    const rows = milestones.filter((m) => m[1] === audience);
    rows.forEach((m, i) => {
      const status = i < completedCount ? 'complete' : i === completedCount ? 'active' : 'pending';
      db.run(
        'INSERT OR IGNORE INTO user_milestones (user_id,milestone_key,status,completed_at) VALUES (?,?,?,?)',
        userId, m[0], status, i < completedCount ? daysAgo(intBetween(5, 100)) : null
      );
    });
  };

  const grantConsents = (userId, opts = {}) => {
    for (const c of db.all('SELECT key, required FROM consent_types')) {
      const granted = c.required ? 1
        : c.key === 'ai_chat_logging' ? (chance(0.7) ? 1 : 0)
        : c.key === 'research_deidentified' ? (chance(0.85) ? 1 : 0)
        : 1;
      db.run('INSERT OR IGNORE INTO user_consents (user_id,consent_key,granted) VALUES (?,?,?)', userId, c.key, granted);
      db.run('INSERT INTO consent_events (user_id,consent_key,granted) VALUES (?,?,?)', userId, c.key, granted);
    }
    return opts;
  };

  const nricFor = (n) => {
    const prefix = pick(['S', 'S', 'S', 'T', 'F']);
    const digits = String(1000000 + ((n * 7919) % 8999999)).slice(0, 7);
    const letter = 'ABCDEFGHIZJ'[n % 11];
    return `${prefix}${digits}${letter}`;
  };

  let nricCounter = 500;
  let emailCounter = 0;
  const emailFor = (name) =>
    `${name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}${++emailCounter}@demo.sg`;

  const relationTypes = ['parent', 'sibling', 'child'];

  /* ------------------------------------------------------ family builder */

  function buildFamily(fam, familyIndex, generation, seedPatient) {
    const region = pick(REGIONS);
    const ethnicity = fam.ethnicity;
    let indexId = seedPatient;
    let indexName;
    let diagnosedDaysAgo;

    if (!indexId) {
      const gender = chance(0.55) ? 'F' : 'M';
      const given = pick(GIVEN[ethnicity][gender === 'F' ? 'f' : 'm']);
      indexName = composeName(ethnicity, fam.surname, given, gender);
      diagnosedDaysAgo = intBetween(20, 175);
      indexId = mkUser({
        nric: nricFor(nricCounter++), full_name: indexName, email: emailFor(indexName),
        phone: `+65 ${intBetween(8, 9)}${intBetween(100, 999)} ${intBetween(1000, 9999)}`,
        dob: `19${intBetween(60, 92)}-${String(intBetween(1, 12)).padStart(2, '0')}-${String(intBetween(1, 28)).padStart(2, '0')}`,
        gender, region, role: 'patient', language: pick(LANGS),
        onboarded_at: daysAgo(diagnosedDaysAgo),
      });
      grantConsents(indexId);

      const ldl = round1(between(5.2, 9.4));
      db.run(
        `INSERT INTO diagnoses (user_id,status,variant_gene,ldl_mmol_l,dutch_score,diagnosed_on,clinic_id,clinician_id,source)
         VALUES (?,'positive',?,?,?,?,?,?,'index')`,
        indexId, pick(GENES), ldl, intBetween(6, 14),
        daysAgo(diagnosedDaysAgo).slice(0, 10), pick(clinicList).id, clinicianId
      );

      const assessment = scoreDLCN(
        ldl,
        [chance(0.6) ? 'fh_relative_premature_cad' : 'fh_relative_high_ldl',
         ...(chance(0.25) ? ['pe_corneal_arcus'] : []),
         ...(chance(0.15) ? ['ch_premature_cad'] : [])],
        true
      );
      db.run(
        `INSERT INTO risk_assessments (user_id,ldl_mmol_l,family_history_pts,clinical_history_pts,
           physical_exam_pts,ldl_pts,total_score,category,eligible_for_testing,assessed_at,assessed_by,source)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,'clinician')`,
        indexId, ldl, assessment.family_history_pts, assessment.clinical_history_pts,
        assessment.physical_exam_pts, assessment.ldl_pts, assessment.total_score,
        assessment.category, assessment.eligible_for_testing,
        daysAgo(diagnosedDaysAgo), clinicianId
      );
      stats.risk_assessments++;
      stats.index_patients++;
      stats.accounts++;
      setMilestones(indexId, 'patient', intBetween(2, 5));
    } else {
      indexName = db.val('SELECT full_name FROM users WHERE id = ?', indexId);
      diagnosedDaysAgo = intBetween(10, 40);
    }

    const relativeCount = generation === 1 ? intBetween(2, 5) : intBetween(1, 3);
    const newPositives = [];

    for (let r = 0; r < relativeCount; r++) {
      const relType = pick(relationTypes);
      const gender = chance(0.5) ? 'F' : 'M';
      const given = pick(GIVEN[ethnicity][gender === 'F' ? 'f' : 'm']);
      const relName = composeName(ethnicity, fam.surname, given, gender);
      if (db.get('SELECT id FROM relationships WHERE patient_user_id = ? AND display_name = ?', indexId, relName)) continue;

      const relId = db.run(
        `INSERT INTO relationships (patient_user_id,display_name,relation_type,degree,contact_phone,created_at)
         VALUES (?,?,?,1,?,?)`,
        indexId, relName, relType,
        `+65 ${intBetween(8, 9)}${intBetween(100, 999)} ${intBetween(1000, 9999)}`,
        daysAgo(diagnosedDaysAgo - 1)
      ).lastInsertRowid;
      stats.relatives++;

      // ---- the funnel, with realistic attrition at each step
      if (!chance(0.88)) continue;                     // 12% never get notified
      const sentDays = Math.max(2, diagnosedDaysAgo - intBetween(0, 6));
      const channel = pick(CHANNELS);
      const tplBody = templates.find((t) => t[0] === relType)[2]
        .replace('{{relative}}', given);   // greet by given name, not surname

      const opened = chance(0.72);
      const openDays = opened ? Math.max(1, sentDays - intBetween(0, 4)) : null;
      const registered = opened && chance(0.68);
      const regDays = registered ? Math.max(1, openDays - intBetween(0, 3)) : null;
      const booked = registered && chance(0.62);
      const bookDays = booked ? Math.max(1, regDays - intBetween(0, 8)) : null;
      const screened = booked && bookDays > 6 && chance(0.85);
      const screenDays = screened ? Math.max(1, bookDays - intBetween(2, 6)) : null;

      let status = 'sent';
      if (opened) status = 'opened';
      if (registered) status = 'registered';
      if (booked) status = 'booked';
      if (screened) status = 'screened';

      const invId = db.run(
        `INSERT INTO invitations (token,relationship_id,sender_user_id,channel,message_body,status,
           sent_at,opened_at,registered_at,booked_at,screened_at,reminder_count,last_reminder_at,generation)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        `g${familyIndex}-${r}-${randomToken(6)}`, relId, indexId, channel, tplBody, status,
        daysAgo(sentDays), opened ? daysAgo(openDays) : null,
        registered ? daysAgo(regDays) : null, booked ? daysAgo(bookDays) : null,
        screened ? daysAgo(screenDays) : null,
        opened && !booked ? intBetween(0, 2) : 0,
        opened && !booked ? daysAgo(intBetween(1, 20)) : null,
        generation
      ).lastInsertRowid;
      stats.invitations++;
      if (generation > 1) stats.generation2++;

      db.run('INSERT INTO invitation_events (invitation_id,event_type,detail,occurred_at) VALUES (?,?,?,?)',
        invId, 'sent', `via ${channel}`, daysAgo(sentDays));
      if (opened) db.run('INSERT INTO invitation_events (invitation_id,event_type,occurred_at) VALUES (?,?,?)',
        invId, 'opened', daysAgo(openDays));
      if (opened) stats.opened++;

      let relUserId = null;
      if (registered) {
        stats.registered++;
        relUserId = mkUser({
          nric: nricFor(nricCounter++), full_name: relName, email: emailFor(relName),
          phone: `+65 ${intBetween(8, 9)}${intBetween(100, 999)} ${intBetween(1000, 9999)}`,
          dob: `19${intBetween(65, 99)}-${String(intBetween(1, 12)).padStart(2, '0')}-${String(intBetween(1, 28)).padStart(2, '0')}`,
          gender, region, role: 'relative', language: pick(LANGS), onboarded_at: daysAgo(regDays),
        });
        stats.accounts++;
        grantConsents(relUserId);
        db.run('UPDATE relationships SET relative_user_id = ? WHERE id = ?', relUserId, relId);
        db.run('INSERT INTO invitation_events (invitation_id,event_type,occurred_at) VALUES (?,?,?)',
          invId, 'registered', daysAgo(regDays));
        setMilestones(relUserId, 'relative', booked ? (screened ? 5 : 3) : 2);

        // A share of relatives complete the concerns questionnaire.
        if (chance(0.45)) {
          const qn = db.get("SELECT id FROM questionnaires WHERE audience = 'relative'");
          const qs = db.all('SELECT id FROM questions WHERE questionnaire_id = ? ORDER BY sort_order', qn.id);
          const respId = db.run(
            'INSERT INTO questionnaire_responses (user_id,questionnaire_id,submitted_at) VALUES (?,?,?)',
            relUserId, qn.id, daysAgo(Math.max(1, regDays - 1))
          ).lastInsertRowid;
          for (const q of qs) {
            const opts = db.all('SELECT id FROM question_options WHERE question_id = ?', q.id);
            db.run('INSERT INTO response_answers (response_id,question_id,option_id) VALUES (?,?,?)',
              respId, q.id, pick(opts).id);
          }
          stats.questionnaires++;
        }
      }

      if (booked) {
        stats.booked++;
        const slotId = pastSlot('cascade_screening', bookDays);
        const outcome = screened ? (chance(0.42) ? 'positive' : 'negative') : 'pending';
        const apptUser = relUserId;
        if (apptUser) {
          db.run(
            `INSERT INTO appointments (user_id,slot_id,invitation_id,status,outcome,booked_at,updated_at)
             VALUES (?,?,?,?,?,?,?)`,
            apptUser, slotId, invId,
            screened ? 'attended' : (chance(0.9) ? 'booked' : 'no_show'),
            outcome, daysAgo(bookDays), screened ? daysAgo(screenDays) : null
          );
        }
        db.run('INSERT INTO invitation_events (invitation_id,event_type,occurred_at) VALUES (?,?,?)',
          invId, 'booked', daysAgo(bookDays));

        if (screened) {
          stats.screened++;
          db.run('INSERT INTO invitation_events (invitation_id,event_type,detail,occurred_at) VALUES (?,?,?,?)',
            invId, 'screened', outcome, daysAgo(screenDays));
          if (relUserId) {
            // Cascade relatives who test negative still span a real spread of
            // cholesterol levels — some warrant lipid management regardless.
            const ldl = outcome === 'positive' ? round1(between(4.8, 8.6)) : round1(between(2.4, 5.6));
            db.run(
              `INSERT INTO diagnoses (user_id,status,variant_gene,ldl_mmol_l,diagnosed_on,clinic_id,clinician_id,source)
               VALUES (?,?,?,?,?,?,?, 'cascade')`,
              relUserId, outcome, outcome === 'positive' ? pick(GENES) : null, ldl,
              daysAgo(screenDays).slice(0, 10), pick(clinicList).id, clinicianId
            );
            const a = scoreDLCN(ldl, ['fh_relative_high_ldl'], outcome === 'positive');
            db.run(
              `INSERT INTO risk_assessments (user_id,ldl_mmol_l,family_history_pts,clinical_history_pts,
                 physical_exam_pts,ldl_pts,total_score,category,eligible_for_testing,assessed_at,assessed_by,source)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,'clinician')`,
              relUserId, ldl, a.family_history_pts, a.clinical_history_pts, a.physical_exam_pts,
              a.ldl_pts, a.total_score, a.category, a.eligible_for_testing,
              daysAgo(screenDays), clinicianId
            );
            stats.risk_assessments++;
            if (outcome === 'positive') {
              stats.positives++;
              db.run("UPDATE users SET role = 'patient' WHERE id = ?", relUserId);
              setMilestones(relUserId, 'patient', 2);
              newPositives.push(relUserId);
            }
          }
        }
      }
    }
    stats.families++;
    return newPositives;
  }

  /* ------------------------------------------------------------ build it */

  const gen2Seeds = [];
  FAMILIES.forEach((fam, i) => {
    const positives = buildFamily(fam, i + 10, 1, null);
    // Roughly half of newly identified carriers go on to notify their own branch.
    for (const p of positives) if (chance(0.5)) gen2Seeds.push({ fam, userId: p });
  });

  gen2Seeds.forEach((s, i) => buildFamily(s.fam, 200 + i, 2, s.userId));

  return stats;
}
