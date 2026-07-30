/**
 * Cascade logic engine.
 *
 * Implements the three logic statements from the technical specification,
 * plus the cascade-restart rule. These run against live invitation rows on a
 * timer (and can be triggered manually from the clinician dashboard so the
 * behaviour is demonstrable without waiting two weeks).
 *
 *   R1  If a relative has opened their link but has not booked a check-up,
 *       send a reminder every 14 days.
 *   R2  If a personalised link has not been opened within 7 days, prompt the
 *       diagnosed patient to send a reminder.
 *   R3  If a user selects "Book Genetic Test", redirect them to the HealthHub
 *       booking page. (Implemented in the API as a booking redirect payload.)
 *   R4  If a relative's screening outcome is positive, they become an index
 *       patient for their own branch and the cascade restarts.
 */

const DAY = 86400000;

const ageInDays = (ts) => (ts ? (Date.now() - new Date(ts.replace(' ', 'T') + 'Z').getTime()) / DAY : Infinity);

/** R1 — biweekly reminder to relatives who opened but never booked. */
export function ruleRelativeNotBooked(db) {
  const created = [];
  const rows = db.all(`
    SELECT i.*, r.display_name, r.relative_user_id, r.contact_phone, u.full_name AS sender_name
      FROM invitations i
      JOIN relationships r ON r.id = i.relationship_id
      JOIN users u ON u.id = i.sender_user_id
     WHERE i.opened_at IS NOT NULL
       AND i.booked_at IS NULL`);

  for (const inv of rows) {
    const since = inv.last_reminder_at ? ageInDays(inv.last_reminder_at) : ageInDays(inv.opened_at);
    if (since < 14) continue;
    const firstName = inv.display_name.split(' ')[0];
    const body =
      `Hi ${firstName}, you looked at the FH screening information ${inv.sender_name} shared but have not booked yet. ` +
      `A subsidised blood test takes under 30 minutes — tap to see slots near you.`;
    db.run(
      `INSERT INTO reminders (invitation_id,user_id,rule_key,channel,body,status,sent_at)
       VALUES (?,?,?,?,?, 'sent', datetime('now'))`,
      inv.id, inv.relative_user_id ?? inv.sender_user_id, 'relative_not_booked', inv.channel, body
    );
    db.run(
      `UPDATE invitations SET reminder_count = reminder_count + 1, last_reminder_at = datetime('now') WHERE id = ?`,
      inv.id
    );
    db.run(`INSERT INTO invitation_events (invitation_id,event_type,detail) VALUES (?,?,?)`,
      inv.id, 'reminder_sent', 'rule: relative_not_booked');
    created.push({ rule: 'relative_not_booked', invitation_id: inv.id, to: inv.display_name });
  }
  return created;
}

/** R2 — nudge the diagnosed patient when a link sits unopened for 7+ days. */
export function ruleLinkUnopened(db) {
  const created = [];
  const rows = db.all(`
    SELECT i.*, r.display_name, u.full_name AS sender_name
      FROM invitations i
      JOIN relationships r ON r.id = i.relationship_id
      JOIN users u ON u.id = i.sender_user_id
     WHERE i.opened_at IS NULL`);

  for (const inv of rows) {
    if (ageInDays(inv.sent_at) < 7) continue;
    if (inv.patient_nudged_at && ageInDays(inv.patient_nudged_at) < 14) continue;
    const body =
      `${inv.display_name} has not opened the FH screening link you sent ${Math.floor(ageInDays(inv.sent_at))} days ago. ` +
      `A short personal follow-up message makes a real difference — tap to resend.`;
    db.run(
      `INSERT INTO reminders (invitation_id,user_id,rule_key,channel,body,status,sent_at)
       VALUES (?,?,?,?,?, 'sent', datetime('now'))`,
      inv.id, inv.sender_user_id, 'link_unopened_7d', 'email', body
    );
    db.run(`UPDATE invitations SET patient_nudged_at = datetime('now') WHERE id = ?`, inv.id);
    db.run(`INSERT INTO invitation_events (invitation_id,event_type,detail) VALUES (?,?,?)`,
      inv.id, 'patient_nudged', 'rule: link_unopened_7d');
    created.push({ rule: 'link_unopened_7d', invitation_id: inv.id, to: inv.sender_name });
  }
  return created;
}

/**
 * R4 — a relative whose screening came back positive becomes an index patient.
 * Their role is upgraded, a cascade-source diagnosis row is written, and a
 * patient milestone set is created so they can notify their own branch.
 */
export function promoteToIndexPatient(db, userId, { clinicId = null, clinicianId = null } = {}) {
  const user = db.get('SELECT * FROM users WHERE id = ?', userId);
  if (!user) return null;

  db.run("UPDATE users SET role = 'patient' WHERE id = ?", userId);

  const existing = db.get("SELECT id FROM diagnoses WHERE user_id = ? AND source = 'cascade'", userId);
  if (existing) {
    db.run("UPDATE diagnoses SET status = 'positive', diagnosed_on = date('now') WHERE id = ?", existing.id);
  } else {
    db.run(
      `INSERT INTO diagnoses (user_id,status,diagnosed_on,clinic_id,clinician_id,source)
       VALUES (?,'positive',date('now'),?,?, 'cascade')`,
      userId, clinicId, clinicianId
    );
  }

  const templates = db.all("SELECT key FROM milestone_templates WHERE audience = 'patient' ORDER BY sort_order");
  templates.forEach((t, i) => {
    db.run(
      `INSERT OR IGNORE INTO user_milestones (user_id,milestone_key,status,completed_at)
       VALUES (?,?,?,?)`,
      userId, t.key, i === 0 ? 'complete' : i === 1 ? 'active' : 'pending',
      i === 0 ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null
    );
  });

  db.run('INSERT INTO audit_log (user_id,action,entity,entity_id,detail) VALUES (?,?,?,?,?)',
    userId, 'cascade.restart', 'user', userId, 'relative promoted to index patient after positive screening');

  return db.get('SELECT id, full_name, role FROM users WHERE id = ?', userId);
}

/* ========================================================================== *
 * CLINICIAN WORKLIST
 *
 * Derived, not hand-maintained: each rule below looks for a clinical state
 * that needs a human, and opens exactly one task for it. Re-running is safe —
 * a task is only created when there isn't already an open one of that type
 * for that person.
 * ========================================================================== */

const TASK_RULES = [
  {
    type: 'positive_needs_followup',
    priority: 'urgent',
    title: (r) => `${r.full_name} screened positive and has no follow-up booked`,
    detail: (r) => `Confirmed FH via cascade screening on ${r.diagnosed_on}. No counselling or lipid `
      + `appointment is scheduled, and their own first-degree relatives are not yet notified.`,
    query: `
      SELECT u.id AS subject_user_id, u.full_name, d.diagnosed_on, NULL AS invitation_id
        FROM users u
        JOIN diagnoses d ON d.user_id = u.id AND d.source = 'cascade' AND d.status = 'positive'
       WHERE NOT EXISTS (
              SELECT 1 FROM appointments a
                JOIN appointment_slots s ON s.id = a.slot_id
               WHERE a.user_id = u.id AND a.status = 'booked'
                 AND s.service_key IN ('genetic_counselling','lipid_review'))`,
  },
  {
    type: 'high_risk_unbooked',
    priority: 'high',
    title: (r) => `${r.full_name} scored ${r.total_score} (${r.category}) but has not booked`,
    detail: (r) => `Dutch Lipid Clinic Network score of ${r.total_score} indicates ${r.category} FH `
      + `and meets the threshold for subsidised genetic testing, but no appointment exists.`,
    query: `
      SELECT u.id AS subject_user_id, u.full_name, ra.total_score, ra.category, NULL AS invitation_id
        FROM users u
        JOIN risk_assessments ra ON ra.user_id = u.id
       WHERE ra.eligible_for_testing = 1
         AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.user_id = u.id AND a.status IN ('booked','attended'))`,
  },
  {
    type: 'stalled_cascade',
    priority: 'normal',
    title: (r) => `${r.display_name} has not opened their link (${r.days} days)`,
    detail: (r) => `Sent by ${r.sender_name} via ${r.channel}. Consider a direct call from the `
      + `counselling team, or confirm the contact details are current.`,
    query: `
      SELECT r.relative_user_id AS subject_user_id, r.display_name, r.id AS relationship_id,
             i.id AS invitation_id, i.channel, u.full_name AS sender_name,
             CAST(julianday('now') - julianday(i.sent_at) AS INTEGER) AS days
        FROM invitations i
        JOIN relationships r ON r.id = i.relationship_id
        JOIN users u ON u.id = i.sender_user_id
       WHERE i.opened_at IS NULL
         AND julianday('now') - julianday(i.sent_at) >= 21`,
  },
  {
    type: 'counselling_due',
    priority: 'normal',
    title: (r) => `${r.full_name} has notified family but not attended counselling`,
    detail: () => 'Index patients who have started the cascade benefit most from a counselling '
      + 'session to map remaining at-risk relatives.',
    query: `
      SELECT u.id AS subject_user_id, u.full_name, NULL AS invitation_id
        FROM users u
        JOIN user_milestones m ON m.user_id = u.id
             AND m.milestone_key = 'notified_family' AND m.status = 'complete'
       WHERE u.role = 'patient'
         AND NOT EXISTS (
              SELECT 1 FROM appointments a
                JOIN appointment_slots s ON s.id = a.slot_id
               WHERE a.user_id = u.id AND s.service_key = 'genetic_counselling'
                 AND a.status IN ('booked','attended'))`,
  },
];

/** Rebuild the clinician worklist from current clinical state. Idempotent. */
export function rebuildWorklist(db) {
  const clinician = db.val("SELECT id FROM users WHERE role IN ('clinician','admin') ORDER BY id LIMIT 1");
  let created = 0;

  for (const rule of TASK_RULES) {
    for (const row of db.all(rule.query)) {
      if (!row.subject_user_id && !row.invitation_id) continue;
      // Deduplicate on whichever identifier this rule keys on — matching on a
      // NULL column would otherwise collapse every row into one task.
      // Open/in-progress tasks block a duplicate. So do recently resolved or
      // dismissed ones — a clinician who has just actioned something should
      // not see it reappear the next time the engine sweeps.
      const COOLDOWN = "datetime('now','-7 days')";
      const existing = row.invitation_id
        ? db.get(
            `SELECT id FROM clinician_tasks WHERE task_type = ? AND invitation_id = ?
               AND (status IN ('open','in_progress') OR resolved_at > ${COOLDOWN})`,
            rule.type, row.invitation_id)
        : db.get(
            `SELECT id FROM clinician_tasks WHERE task_type = ? AND subject_user_id = ?
               AND (status IN ('open','in_progress') OR resolved_at > ${COOLDOWN})`,
            rule.type, row.subject_user_id);
      if (existing) continue;
      db.run(
        `INSERT INTO clinician_tasks (clinician_id,subject_user_id,relationship_id,invitation_id,
           task_type,priority,title,detail) VALUES (?,?,?,?,?,?,?,?)`,
        clinician, row.subject_user_id ?? null, row.relationship_id ?? null,
        row.invitation_id ?? null, rule.type, rule.priority,
        rule.title(row), rule.detail(row)
      );
      created++;
    }
  }

  // Auto-close tasks whose underlying condition has been resolved.
  const closed = db.run(`
    UPDATE clinician_tasks
       SET status = 'resolved', resolved_at = datetime('now'),
           resolution_note = 'Condition resolved — closed automatically'
     WHERE status = 'open'
       AND task_type = 'high_risk_unbooked'
       AND EXISTS (SELECT 1 FROM appointments a
                    WHERE a.user_id = clinician_tasks.subject_user_id
                      AND a.status IN ('booked','attended'))`).changes;

  return { created, closed };
}

/** Run every scheduled rule once. Returns the reminders that fired. */
export function runEngine(db) {
  const fired = [...ruleRelativeNotBooked(db), ...ruleLinkUnopened(db)];
  rebuildWorklist(db);
  return fired;
}

/** Recompute an invitation's funnel status from its own timestamps. */
export function refreshInvitationStatus(db, invitationId) {
  const inv = db.get('SELECT * FROM invitations WHERE id = ?', invitationId);
  if (!inv) return null;
  let status = 'sent';
  if (inv.opened_at) status = 'opened';
  if (inv.registered_at) status = 'registered';
  if (inv.booked_at) status = 'booked';
  if (inv.screened_at) status = 'screened';
  if (status !== inv.status) db.run('UPDATE invitations SET status = ? WHERE id = ?', status, invitationId);
  return status;
}
