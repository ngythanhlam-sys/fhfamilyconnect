/**
 * Seed the FH Family Connect database.
 *
 * Creates the three demo accounts and every piece of reference data the app
 * reads at runtime (clinics, slots, education, FAQs, chatbot knowledge base,
 * message templates, questionnaires, recommendations, milestones).
 *
 * The demo state is deliberately mid-cascade so every logic rule and every
 * dashboard metric has real data behind it:
 *
 *   Sarah Tan   (patient)   - FH positive, 3 relatives notified
 *   Wei Ming    (relative)  - opened -> registered -> booked  (happy path)
 *   Tan Sok Hoon (no acct)  - opened, never booked            (reminder rule)
 *   Tan Boon Huat (no acct) - link never opened, 9 days ago   (nudge rule)
 *   Dr Rachel Ng (clinician)- owns the slots and the dashboard
 *
 * Run:  node seed.js         (add --force to wipe an existing database)
 */

import fs from 'node:fs';
import path from 'node:path';
import { openDatabase, applySchema, ROOT } from './db.js';
import { hashPassword, randomToken } from './auth.js';
import { UI_STRINGS, TEMPLATE_TRANSLATIONS } from './i18n.js';
import {
  EDUCATION_FULL, FAQ_FULL, KB_FULL, MILESTONE_STRINGS, SERVICE_STRINGS,
  CONSENT_STRINGS, STAT_STRINGS,
} from './i18n-content.js';
import { generateProgramme } from './generate.js';
import { CLINICS, SERVICE_CLINICS } from './clinics.js';
import { scoreDLCN } from './risk.js';
import { rebuildWorklist } from './logic.js';

const DEMO_PASSWORD = 'demo1234';

const iso = (d) => new Date(d).toISOString().slice(0, 19).replace('T', ' ');
const daysAgo = (n) => iso(Date.now() - n * 86400000);
const daysAhead = (n, hour = 9, minute = 0) => {
  const d = new Date(Date.now() + n * 86400000);
  d.setHours(hour, minute, 0, 0);
  return iso(d);
};

export function seed(db) {
  db.tx(() => {
    // ---------------------------------------------------------------- consent
    const consents = [
      ['core_account', 'Account & identity', 'Use my Singpass-verified name and contact details to run my FH Family Connect account.', 1, 1],
      ['notification_tracking', 'Family notification tracking', 'Record when the secure links I send are opened and whether a relative books, so I can see who still needs a nudge.', 0, 2],
      ['ai_chat_logging', 'FH Guide Assistant chat history', 'Save my chat history so I can return to previous answers. Turning this off keeps the assistant usable but stores nothing.', 0, 3],
      ['appointment_data', 'Appointment data', 'Share my booking details with the polyclinic or genetic centre so the appointment can be confirmed.', 0, 4],
      ['research_deidentified', 'De-identified programme research', 'Include my questionnaire answers, stripped of anything identifying me, in MOH programme evaluation.', 0, 5],
    ];
    for (const c of consents) {
      db.run(
        'INSERT OR REPLACE INTO consent_types (key,label,description,required,sort_order) VALUES (?,?,?,?,?)',
        ...c
      );
    }

    // ----------------------------------------------------------------- users
    const pw = hashPassword(DEMO_PASSWORD);
    const mkUser = (u) =>
      db.run(
        `INSERT INTO users (nric,full_name,email,phone,date_of_birth,gender,address,role,password_hash,language,onboarded_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        u.nric, u.full_name, u.email, u.phone, u.dob, u.gender, u.address,
        u.role, pw, u.language || 'en', u.onboarded_at || null
      ).lastInsertRowid;

    const sarah = mkUser({
      nric: 'S8512345A', full_name: 'Sarah Tan', email: 'sarah.tan@demo.sg',
      phone: '+65 9123 4567', dob: '1985-03-11', gender: 'F',
      address: 'Blk 118 Tampines St 12, #09-221, Singapore 521118',
      role: 'patient', onboarded_at: daysAgo(43),
    });

    const weiming = mkUser({
      nric: 'S8567890B', full_name: 'Wei Ming Lim', email: 'weiming.lim@demo.sg',
      phone: '+65 9876 5432', dob: '1985-07-22', gender: 'M',
      address: 'Blk 402 Bedok North Ave 3, #12-88, Singapore 460402',
      role: 'relative', onboarded_at: daysAgo(38),
    });

    const rachel = mkUser({
      nric: 'S8033221D', full_name: 'Dr Rachel Ng', email: 'rachel.ng@demo.sg',
      phone: '+65 6321 4000', dob: '1980-01-19', gender: 'F',
      address: 'SingHealth Genomic Assessment Centre, Outram Road',
      role: 'clinician', onboarded_at: daysAgo(400),
    });

    const grant = (uid, key, val) => {
      db.run(
        'INSERT OR REPLACE INTO user_consents (user_id,consent_key,granted) VALUES (?,?,?)',
        uid, key, val ? 1 : 0
      );
      db.run('INSERT INTO consent_events (user_id,consent_key,granted) VALUES (?,?,?)', uid, key, val ? 1 : 0);
    };
    // Wei Ming declined chat logging, which is what makes the consent gate
    // demonstrable: the assistant still answers him, but stores nothing.
    for (const uid of [sarah, weiming, rachel]) {
      grant(uid, 'core_account', 1);
      grant(uid, 'notification_tracking', 1);
      grant(uid, 'ai_chat_logging', uid !== weiming);
      grant(uid, 'appointment_data', 1);
      grant(uid, 'research_deidentified', uid !== rachel);
    }

    // --------------------------------------------------------------- clinics
    // Real Singapore public healthcare institutions — see clinics.js.
    const clinicIds = {};
    for (const c of CLINICS) {
      clinicIds[c.name] = db.run(
        `INSERT INTO clinics (name,short_name,cluster,type,region,address,postal_code,
           latitude,longitude,website,phone,opening_hours)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        c.name, c.short_name, c.cluster, c.type, c.region, c.address, c.postal_code,
        c.latitude, c.longitude, c.website, c.phone, c.opening_hours
      ).lastInsertRowid;
    }
    const clinicsFor = (serviceKey) => CLINICS.filter(SERVICE_CLINICS[serviceKey] || (() => true));

    // -------------------------------------------------------------- services
    const services = [
      ['genetic_counselling', 'Genetic counselling session', 'Discuss familial risk patterns and set up DNA diagnostic screening with a genetic counsellor.', 'patient', 1],
      ['cascade_screening', 'Cascade screening blood test', 'A simple subsidised blood test for first-degree relatives of a diagnosed FH patient.', 'relative', 1],
      ['lipid_review', 'Lipid specialist review', 'Review of your cholesterol levels and treatment plan with a lipid specialist.', 'both', 1],
      ['gp_consult', 'Polyclinic GP consultation', 'General consultation to talk through FH, your results and next steps.', 'both', 1],
    ];
    for (const s of services) {
      db.run('INSERT INTO services (key,label,description,audience,subsidised) VALUES (?,?,?,?,?)', ...s);
    }

    // ----------------------------------------------------------------- slots
    // Two weeks of bookable slots. Cascade screening runs across the whole
    // polyclinic network; genetic counselling only at the Genomic Assessment
    // Centre; specialist lipid review at the hospitals.
    const slotHours = {
      cascade_screening: [8, 10, 15],
      gp_consult: [11, 16],
      genetic_counselling: [9, 11, 14],
      lipid_review: [10, 14],
    };
    for (let day = 2; day <= 16; day++) {
      const dow = new Date(Date.now() + day * 86400000).getDay();
      if (dow === 0) continue;                       // polyclinics closed Sunday
      for (const [serviceKey, hours] of Object.entries(slotHours)) {
        for (const clinic of clinicsFor(serviceKey)) {
          // Saturday is a morning-only session across the polyclinic network.
          const useHours = dow === 6 ? hours.filter((h) => h < 12) : hours;
          for (const h of useHours) {
            db.run(
              `INSERT OR IGNORE INTO appointment_slots
                 (clinic_id,clinician_id,service_key,starts_at,duration_min)
               VALUES (?,?,?,?,?)`,
              clinicIds[clinic.name], rachel, serviceKey, daysAhead(day, h, 0),
              serviceKey === 'genetic_counselling' ? 45 : 20
            );
          }
        }
      }
    }

    // ------------------------------------------------------------- diagnoses
    db.run(
      `INSERT INTO diagnoses (user_id,status,variant_gene,ldl_mmol_l,dutch_score,diagnosed_on,clinic_id,clinician_id,source)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      sarah, 'positive', 'LDLR', 6.8, 9, daysAgo(43).slice(0, 10),
      clinicIds['SingHealth Genomic Assessment Centre'], rachel, 'index'
    );
    // Wei Ming has been screened through the cascade and is also positive:
    // this is what restarts the cascade for his own family branch.
    db.run(
      `INSERT INTO diagnoses (user_id,status,variant_gene,ldl_mmol_l,dutch_score,diagnosed_on,clinic_id,clinician_id,source)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      weiming, 'positive', 'LDLR', 5.9, 7, daysAgo(9).slice(0, 10),
      clinicIds['SHP-Tampines'], rachel, 'cascade'
    );

    // ---------------------------------------------------- message templates
    const templates = [
      ['sibling', 'For Siblings (Brother / Sister)',
       "Hey {{relative}}, I recently did a routine health check and found out I have an inherited cholesterol trait called FH (Familial Hypercholesterolaemia). Because it runs in families, our parents, siblings and kids have a 50% chance of carrying it too. It is completely genetic and highly manageable with early screening. I highly recommend you take a quick look and consider booking a subsidised consultation."],
      ['parent', 'For Parents (Mum / Dad)',
       "Hi {{relative}}, my recent test showed I carry Familial Hypercholesterolaemia (FH) — an inherited high-cholesterol condition. It is passed down through families, so it may have come from your side. A simple subsidised blood test can check. I've included a secure link with the information and a booking option."],
      ['child', 'For Children (Son / Daughter)',
       "Hi {{relative}}, I found out I carry a gene for Familial Hypercholesterolaemia (FH). It means you have up to a 50% chance of carrying it too. It's nothing to worry about — it just means a simple blood test now protects your heart for life. The link below explains everything and lets you book."],
      ['other', 'For Other Relatives',
       "Hi {{relative}}, I recently found out I have Familial Hypercholesterolaemia (FH) — an inherited cholesterol condition. Because it runs in bloodlines, close relatives may also be at risk. This secure link explains what it means and how to arrange a subsidised check."],
    ];
    for (const t of templates) {
      db.run('INSERT INTO message_templates (relation_type,language,label,body) VALUES (?,?,?,?)', t[0], 'en', t[1], t[2]);
    }
    const prompts = [
      "it's a simple blood test", 'testing is subsidised', 'no need to worry — manageable',
      'I can come with you', 'takes less than 30 minutes',
    ];
    prompts.forEach((p, i) =>
      db.run('INSERT INTO message_prompts (text,sort_order) VALUES (?,?)', p, i)
    );

    // ---------------------------------------------------- family + cascade
    const mkRel = (r) =>
      db.run(
        `INSERT INTO relationships (patient_user_id,relative_user_id,display_name,relation_type,degree,contact_email,contact_phone)
         VALUES (?,?,?,?,?,?,?)`,
        r.patient, r.relative ?? null, r.name, r.type, r.degree ?? 1, r.email ?? null, r.phone ?? null
      ).lastInsertRowid;

    const relWeiming = mkRel({ patient: sarah, relative: weiming, name: 'Wei Ming Lim', type: 'sibling', email: 'weiming.lim@demo.sg', phone: '+65 9876 5432' });
    const relDaughter = mkRel({ patient: sarah, name: 'Tan Sok Hoon', type: 'child', phone: '+65 8123 9900' });
    const relFather = mkRel({ patient: sarah, name: 'Tan Boon Huat', type: 'parent', phone: '+65 9011 2233' });

    const body = (relName, tpl) =>
      templates.find((t) => t[0] === tpl)[2].replace('{{relative}}', relName.split(' ')[0]);

    const mkInvite = (inv) => {
      const id = db.run(
        `INSERT INTO invitations (token,relationship_id,sender_user_id,channel,message_body,status,sent_at,opened_at,registered_at,booked_at,screened_at,reminder_count,last_reminder_at,generation)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        inv.token, inv.relationship_id, inv.sender, inv.channel, inv.body, inv.status,
        inv.sent_at, inv.opened_at ?? null, inv.registered_at ?? null, inv.booked_at ?? null,
        inv.screened_at ?? null, inv.reminder_count ?? 0, inv.last_reminder_at ?? null, inv.generation ?? 1
      ).lastInsertRowid;
      const ev = (type, at, detail) =>
        db.run('INSERT INTO invitation_events (invitation_id,event_type,detail,occurred_at) VALUES (?,?,?,?)', id, type, detail ?? null, at);
      ev('sent', inv.sent_at, `via ${inv.channel}`);
      if (inv.opened_at) ev('opened', inv.opened_at);
      if (inv.registered_at) ev('registered', inv.registered_at);
      if (inv.booked_at) ev('clicked_book', inv.booked_at);
      if (inv.screened_at) ev('screened', inv.screened_at);
      return id;
    };

    const invWeiming = mkInvite({
      token: 'wm-' + randomToken(8), relationship_id: relWeiming, sender: sarah,
      channel: 'whatsapp', body: body('Wei Ming Lim', 'sibling'), status: 'screened',
      sent_at: daysAgo(40), opened_at: daysAgo(40), registered_at: daysAgo(38),
      booked_at: daysAgo(37), screened_at: daysAgo(9),
    });

    const invDaughter = mkInvite({
      token: 'sh-' + randomToken(8), relationship_id: relDaughter, sender: sarah,
      channel: 'sms', body: body('Tan Sok Hoon', 'child'), status: 'opened',
      // Opened but never booked, and her last biweekly reminder was 15 days
      // ago — so rule R1 is due to fire again.
      sent_at: daysAgo(38), opened_at: daysAgo(37),
      reminder_count: 1, last_reminder_at: daysAgo(15),
    });

    const invFather = mkInvite({
      token: 'bh-' + randomToken(8), relationship_id: relFather, sender: sarah,
      channel: 'sms', body: body('Tan Boon Huat', 'parent'), status: 'sent',
      sent_at: daysAgo(9),
    });

    // Generation 2: Wei Ming tested positive, so he restarts the cascade.
    const relWmSon = mkRel({ patient: weiming, name: 'Lim Jia Hao', type: 'child', phone: '+65 8455 1122' });
    mkInvite({
      token: 'jh-' + randomToken(8), relationship_id: relWmSon, sender: weiming,
      channel: 'whatsapp', body: body('Lim Jia Hao', 'child'), status: 'opened',
      sent_at: daysAgo(5), opened_at: daysAgo(4), generation: 2,
    });

    // --------------------------------------------------------- appointments
    const bookSlot = (userId, serviceKey, invitationId, status, outcome, bookedAt) => {
      const slot = db.get(
        'SELECT id FROM appointment_slots WHERE service_key = ? AND is_booked = 0 ORDER BY starts_at LIMIT 1',
        serviceKey
      );
      if (!slot) return null;
      db.run('UPDATE appointment_slots SET is_booked = 1 WHERE id = ?', slot.id);
      return db.run(
        'INSERT INTO appointments (user_id,slot_id,invitation_id,status,outcome,booked_at) VALUES (?,?,?,?,?,?)',
        userId, slot.id, invitationId ?? null, status, outcome ?? null, bookedAt
      ).lastInsertRowid;
    };
    bookSlot(sarah, 'genetic_counselling', null, 'booked', 'pending', daysAgo(2));
    bookSlot(weiming, 'cascade_screening', invWeiming, 'attended', 'positive', daysAgo(37));
    bookSlot(weiming, 'lipid_review', null, 'booked', 'pending', daysAgo(8));

    // ------------------------------------------------------------ milestones
    const milestones = [
      ['diagnosed', 'patient', 'Diagnosed with FH', 'Your genetic test confirmed Familial Hypercholesterolaemia.', 1],
      ['learned_fh', 'patient', 'Learned about FH', 'You explored what FH means for you and your family.', 2],
      ['notified_family', 'patient', 'Notified family', 'You sent a secure cascade screening alert to your relatives.', 3],
      ['counselling', 'patient', 'Genetic counselling appointment', 'Discuss familial risk patterns and set up DNA diagnostic screening.', 4],
      ['results', 'patient', 'Receive genetic test results', 'Your full results are reviewed with your clinician.', 5],
      ['treatment', 'patient', 'Start or adjust treatment', 'Begin lipid-lowering therapy tailored to your LDL target.', 6],
      ['monitoring', 'patient', 'Ongoing monitoring', 'Regular lipid checks and cardiovascular risk review.', 7],
      ['alert_received', 'relative', 'Received a family health alert', 'A close relative shared their FH diagnosis with you.', 1],
      ['learned_risk', 'relative', 'Understood your risk', 'You reviewed what a 1-in-2 inheritance chance means.', 2],
      ['booked_screening', 'relative', 'Booked a screening consultation', 'A subsidised appointment is confirmed at your chosen clinic.', 3],
      ['attended_screening', 'relative', 'Attended screening', 'Your blood test or consultation has been completed.', 4],
      ['received_results', 'relative', 'Received your results', 'Your clinician has explained what your result means.', 5],
      ['shared_onward', 'relative', 'Shared with your own family', 'Positive or negative, the cascade continues down the family tree.', 6],
    ];
    for (const m of milestones) {
      db.run('INSERT INTO milestone_templates (key,audience,title,description,sort_order) VALUES (?,?,?,?,?)', ...m);
    }
    const setMilestone = (uid, key, status, at) =>
      db.run(
        'INSERT OR REPLACE INTO user_milestones (user_id,milestone_key,status,completed_at) VALUES (?,?,?,?)',
        uid, key, status, at ?? null
      );
    const seedMilestones = (uid, audience, done) => {
      const rows = milestones.filter((m) => m[1] === audience);
      let activeSet = false;
      for (const m of rows) {
        if (done[m[0]]) setMilestone(uid, m[0], 'complete', done[m[0]]);
        else if (!activeSet) { setMilestone(uid, m[0], 'active'); activeSet = true; }
        else setMilestone(uid, m[0], 'pending');
      }
    };
    seedMilestones(sarah, 'patient', {
      diagnosed: daysAgo(43), learned_fh: daysAgo(42), notified_family: daysAgo(40),
    });
    seedMilestones(weiming, 'relative', {
      alert_received: daysAgo(40), learned_risk: daysAgo(39),
      booked_screening: daysAgo(37), attended_screening: daysAgo(9), received_results: daysAgo(9),
    });

    // ------------------------------------------------------------- education
    const edu = [
      ['both', 'summary', 'People carry the FH gene globally', 'FH is one of the most common inherited conditions in the world, yet fewer than 5% of people who have it know.', null, '1 in 250', 'People carry the FH gene globally', 1],
      ['both', 'summary', 'Chance close relatives are also at risk', 'FH is autosomal dominant: each first-degree relative of a diagnosed person has a one-in-two chance of carrying the same variant.', null, 'Up to 50%', 'Chance close relatives are also at risk', 2],
      ['both', 'video', 'FEATURED: Understanding FH', 'Watch this explainer detailing how Familial Hypercholesterolaemia affects families, and why taking action matters.', '4YwdFSN3xpA', null, null, 3],
      ['patient', 'guide', 'Your voice is lifesaving', 'Sharing your FH diagnosis is not about causing worry or stigma. Because FH is fully genetic, it is 100% preventable when caught early. Starting this conversation is the single most powerful gift of health you can offer your first-degree blood relatives.', null, null, null, 4],
      ['patient', 'guide', 'The impact of early action', 'By identifying FH early through cascade screening, your family members can start simple, highly effective treatments (like statins) that lower heart risk back to a completely normal baseline.', null, null, null, 5],
      ['patient', 'family_support', 'Normalising the journey', 'FH is not a disease of diet or lifestyle failure. Framing it as a shared family trait — like blood type or eye colour — removes blame and makes the conversation far easier to start.', null, null, null, 6],
      ['patient', 'family_support', 'Give relatives a next step, not just news', 'Information without an action creates anxiety. Always pair the news with the concrete next step: one subsidised blood test at their nearest polyclinic.', null, null, null, 7],
      ['relative', 'guide', 'The power of proactive cascade screening', 'FH is often called an "invisible risk". Many individuals feel perfectly healthy and athletic while high LDL cholesterol silently builds inside their arteries from birth. Testing early acts as a massive life shield.', null, null, null, 4],
      ['relative', 'guide', '100% manageable & preventable', 'With early detection, FH carries no extra risk. Standard daily tablets completely bypass the liver issue, reducing your risk back to exactly that of the general population.', null, null, null, 5],
      ['relative', 'guide', 'Why diet alone is not enough', 'FH is a fault in how the liver clears LDL cholesterol, not a result of what you eat. Diet and exercise help, but they cannot correct the underlying genetic mechanism on their own.', null, null, null, 6],
      ['relative', 'family_support', 'How to support your relative', 'Finding out about genetic cholesterol can feel isolating. Your support plays an invaluable role in reducing stress and normalising heart-healthy living: normalise the daily routine, partner on low-saturated-fat meals, and attend appointments together.', null, null, null, 7],
      ['relative', 'action', 'Schedule your evaluation', 'A simple evaluation or diagnostic blood test at your nearest polyclinic will provide absolute clarity. Protect yourself and your future generations.', null, null, null, 8],
    ];
    for (const e of edu) {
      db.run('INSERT INTO education_content (audience,section,title,body,media_url,stat_value,stat_label,sort_order) VALUES (?,?,?,?,?,?,?,?)', ...e);
    }

    const faqs = [
      ['both', 'What is FH?', 'Familial Hypercholesterolaemia (FH) is a genetic, inherited condition that prevents the liver from naturally clearing low-density lipoprotein (LDL, or "bad") cholesterol from your bloodstream. Unlike standard high cholesterol, which can fluctuate based on lifestyle, diet or weight, FH is present from birth due to a gene variation. It requires proactive clinical intervention to maintain a healthy cardiovascular system.', 1],
      ['patient', 'I tested positive — what is my risk?', 'Untreated FH raises lifetime risk of early coronary heart disease substantially. Treated early, that risk falls back towards the general population level. The most important immediate action is treatment adherence plus notifying first-degree relatives.', 2],
      ['both', "Why lifestyle alone isn't enough (medications)", 'Statins and other lipid-lowering medications correct the specific receptor problem that causes FH. Diet and exercise are valuable, but on their own they typically lower LDL by a fraction of what is needed in FH.', 3],
      ['relative', 'How likely am I to have inherited it?', 'FH is autosomal dominant. If a parent, sibling or child has a confirmed FH variant, you have up to a 50% chance of carrying the same variant, regardless of how healthy you feel.', 4],
      ['relative', 'What does screening actually involve?', 'For most first-degree relatives it is a single blood test at a polyclinic, taking under 30 minutes. If a familial variant is already known, a targeted genetic test may be offered at the Genomic Assessment Centre.', 5],
      ['both', 'Is my genetic data safe?', 'FH Family Connect stores diagnosis status only — never your full genetic report. Data is handled under PDPA 2012 and MOH data governance, with granular consent toggles you control in Settings and a documented retention policy.', 6],
      ['both', 'Will this affect my insurance?', 'This app does not share your data with insurers. Questions about disclosure obligations should be directed to your insurer or your genetic counsellor, who can advise on your specific policy.', 7],
    ];
    for (const f of faqs) {
      db.run('INSERT INTO faqs (audience,question,answer,sort_order) VALUES (?,?,?,?)', ...f);
    }

    // ------------------------------------------------------- chatbot knowledge
    const kb = [
      ['what_is_fh', 'what is fh,what fh,define fh,familial hypercholesterolaemia,familial hypercholesterolemia,explain fh',
       'Familial Hypercholesterolaemia (FH) is an inherited condition where a gene variation stops your liver from clearing LDL ("bad") cholesterol properly. LDL is therefore high from birth rather than from lifestyle. It affects roughly 1 in 250 people worldwide and is very manageable once identified.',
       'both', 'How do I get tested?|Why do I need to tell my family?'],
      ['inheritance_risk', 'risk,50%,chance,inherit,inherited,passed down,my children,my kids,probability',
       'FH is autosomal dominant, which means each first-degree relative — parents, siblings and children — has up to a 50% chance of carrying the same variant. That is why cascade screening works: one diagnosis identifies a whole branch of the family.',
       'both', 'What does screening involve?|What if I feel healthy?'],
      ['testing', 'test,testing,screening,blood test,how do i get tested,book,appointment,genetic test',
       'For most relatives, screening is a single subsidised blood test at a polyclinic and takes under 30 minutes. If your family variant is already known, a targeted genetic test may be offered at the SingHealth Genomic Assessment Centre. You can book directly from the Book a consultation button in this app.',
       'both', 'Is testing subsidised?|Where can I book?'],
      ['treatment', 'treatment,statin,statins,medication,medicine,tablets,cure,manage,lower cholesterol',
       'FH is treated with lipid-lowering medication — usually a statin, sometimes combined with ezetimibe or newer agents. Treatment is highly effective: started early, it brings cardiovascular risk back towards that of the general population. Your clinician sets your personal LDL target.',
       'both', 'Why is diet alone not enough?|Are there side effects?'],
      ['diet', 'diet,food,eating,lifestyle,exercise,gym,healthy,weight',
       'A heart-healthy diet and regular activity genuinely help, but FH is caused by a receptor fault rather than by what you eat, so lifestyle alone usually cannot bring LDL to target. Think of diet and exercise as working alongside medication, not instead of it.',
       'both', 'What treatment is used?|What should I eat?'],
      ['telling_family', 'tell my family,talk to family,notify,how do i tell,conversation,share,awkward,difficult conversation',
       'Start with the fact rather than the fear: FH is a shared family trait, not anyone\'s fault, and it is highly treatable when caught early. Always pair the news with a concrete next step — one subsidised blood test. The Share with family screen gives you a clinically reviewed message you can personalise and send by WhatsApp, SMS or email.',
       'patient', 'What should I say to my parents?|Can I send a reminder?'],
      ['privacy', 'privacy,data,pdpa,secure,who can see,consent,confidential,delete my data',
       'FH Family Connect stores diagnosis status only — never your full genetic report. Everything is handled under PDPA 2012 and MOH data governance. You control granular consent toggles for notification tracking, chat history, appointment data and de-identified research in Settings, and you can withdraw any of them at any time.',
       'both', 'What data is collected?|Can I turn off chat history?'],
      ['feel_healthy', 'feel fine,feel healthy,no symptoms,young,fit,athletic,do i really need',
       'FH usually has no symptoms at all until damage has already accumulated, which is why it is described as an invisible risk. Many people diagnosed through cascade screening feel completely well and are physically fit. The blood test is what tells you, not how you feel.',
       'relative', 'What does screening involve?|What happens if I am positive?'],
      ['cost', 'cost,price,subsidised,subsidized,how much,pay,expensive,free',
       'Screening for first-degree relatives is subsidised under Singapore\'s National FH Genetic Testing Programme when arranged through the programme pathway. Booking through this app routes you to those subsidised polyclinic and Genomic Assessment Centre slots.',
       'both', 'Where can I book?|What does screening involve?'],
      ['positive_result', 'positive,i tested positive,what happens if positive,bad news,diagnosed',
       'A positive result is actionable news, not bad news. It means you can start effective treatment before any damage occurs, and it means your own first-degree relatives can be screened. The app will guide you through counselling, treatment and sharing onward with your branch of the family.',
       'both', 'What treatment is used?|How do I tell my family?'],
      ['negative_result', 'negative,not carry,clear,all clear,do i still need',
       'A negative result for a known familial variant means you did not inherit it and cannot pass it on. You are still encouraged to share the information further down the family tree — a negative result for you does not rule out other branches.',
       'both', 'Why should I still share?|What is cascade screening?'],
      ['counselling', 'counselling,counsellor,genetic counsellor,counseling,who do i talk to,support',
       'Genetic counsellors at the SingHealth Genomic Assessment Centre help you interpret results, map which relatives are at risk and plan the conversation with your family. You can book a counselling session from the Journey tab.',
       'patient', 'How do I book counselling?|What happens in a session?'],
    ];
    for (const k of kb) {
      db.run(
        'INSERT INTO kb_entries (topic,keywords,answer,audience,clinician_reviewed,reviewed_by,suggested_followups) VALUES (?,?,?,?,1,?,?)',
        k[0], k[1], k[2], k[3], rachel, k[4]
      );
    }

    // ---------------------------------------------- questionnaires + recos
    const mkQuestionnaire = (q, questions) => {
      const qid = db.run('INSERT INTO questionnaires (key,audience,title,intro) VALUES (?,?,?,?)', q.key, q.audience, q.title, q.intro).lastInsertRowid;
      questions.forEach((qq, qi) => {
        const questionId = db.run('INSERT INTO questions (questionnaire_id,text,sort_order) VALUES (?,?,?)', qid, qq.text, qi).lastInsertRowid;
        qq.options.forEach((o, oi) =>
          db.run('INSERT INTO question_options (question_id,label,concern_tag,sort_order) VALUES (?,?,?,?)', questionId, o[0], o[1], oi)
        );
      });
      return qid;
    };

    mkQuestionnaire(
      { key: 'patient_concerns', audience: 'patient', title: 'My Concerns Assessment',
        intro: 'Finding out you carry the FH gene can spark many questions. Take this 1-minute check-in to receive personalised, Singapore-specific recommendations tailored to your immediate concerns.' },
      [
        { text: 'What is weighing on you most right now?', options: [
          ['I am worried about my own heart health', 'own_health'],
          ['I do not know how to tell my family', 'telling_family'],
          ['I am worried about how my family will react', 'family_reaction'],
          ['I am unsure what happens next clinically', 'next_steps'],
        ]},
        { text: 'How confident do you feel explaining FH to a relative?', options: [
          ['Confident — I just need the right words', 'needs_template'],
          ['Somewhat — I would like a script', 'needs_template'],
          ['Not at all — I would rather someone else explained it', 'needs_counsellor'],
        ]},
        { text: 'What would make notifying your family easier?', options: [
          ['A pre-written message I can send', 'needs_template'],
          ['Being able to book their appointment for them', 'booking_help'],
          ['Talking to a genetic counsellor first', 'needs_counsellor'],
          ['Nothing — I have already told them', 'already_told'],
        ]},
      ]
    );

    mkQuestionnaire(
      { key: 'relative_concerns', audience: 'relative', title: 'Screening Concern Check-in',
        intro: 'It is completely normal to have questions or hesitate before genetic cardiovascular screening. Take this 1-minute quick check-in to receive direct, tailored answers based on your concerns.' },
      [
        { text: 'What is holding you back from booking a screening?', options: [
          ['I feel perfectly healthy', 'feel_healthy'],
          ['I am worried about what a positive result would mean', 'fear_result'],
          ['I do not know what the test involves', 'unclear_process'],
          ['I am concerned about cost or time', 'cost_time'],
          ['Nothing — I am ready to book', 'ready'],
        ]},
        { text: 'How well do you understand what FH is?', options: [
          ['Clearly', 'understands'],
          ['Roughly', 'unclear_process'],
          ['Not at all', 'needs_education'],
        ]},
        { text: 'Would you want support at your appointment?', options: [
          ['Yes, I would bring a family member', 'wants_support'],
          ['No, I am comfortable going alone', 'ready'],
          ['I would prefer to speak to a counsellor first', 'needs_counsellor'],
        ]},
      ]
    );

    const recos = [
      ['own_health', 'Your risk is manageable from today', 'Untreated FH raises lifetime cardiovascular risk, but treatment started now brings it back towards the general population baseline. Book a lipid review to agree your personal LDL target.', 'Book a lipid review', 'booking'],
      ['telling_family', 'Use a clinically reviewed message', 'You do not have to find the words yourself. Open Share with family for a message written by clinicians, personalise it with a prompt or two, and send it in under 60 seconds.', 'Open Share with family', 'share'],
      ['family_reaction', 'Frame it as a shared family trait', 'Most negative reactions come from surprise, not from the news itself. Leading with "this is inherited, it is treatable, and here is the one next step" removes blame and lowers anxiety.', 'Read family support guidance', 'education'],
      ['next_steps', 'Your pathway is already mapped', 'Your Journey tab shows every step from counselling through to ongoing monitoring, with the next action highlighted. Nothing is left for you to work out alone.', 'Open my journey', 'journey'],
      ['needs_template', 'Pre-written messages are ready for you', 'Templates exist for parents, siblings and children, each with optional prompts such as "it is a simple blood test" and "testing is subsidised".', 'Open Share with family', 'share'],
      ['needs_counsellor', 'Speak to a genetic counsellor first', 'A counsellor at the SingHealth Genomic Assessment Centre can help you plan the conversation and identify exactly which relatives to approach.', 'Book genetic counselling', 'booking'],
      ['booking_help', 'Send a link that books for them', 'Your secure cascade link takes relatives straight to subsidised slots. They do not have to find the clinic, check eligibility or call anyone.', 'Open Share with family', 'share'],
      ['already_told', 'Track who has actually acted', 'Telling someone is not the same as them booking. Your Family tab shows who opened the link, who booked and who needs a nudge.', 'Open my family', 'family'],
      ['feel_healthy', 'Feeling healthy does not rule out FH', 'FH is symptomless until damage accumulates. Many people diagnosed through cascade screening are fit and well. A blood test is the only way to know.', 'Book a screening', 'booking'],
      ['fear_result', 'A positive result is actionable, not bad news', 'It means treatment can start before any damage occurs, and it means your own relatives can be protected. Diagnosis at 25 rather than 55 changes lifetime outcomes.', 'Learn what FH means', 'education'],
      ['unclear_process', 'It is one blood test, under 30 minutes', 'For most first-degree relatives, screening is a single subsidised blood test at a polyclinic. No referral letter, no phone calls.', 'See available appointments', 'booking'],
      ['cost_time', 'Screening is subsidised and quick', 'Cascade screening for first-degree relatives is subsidised under the national programme. Booking through this app routes you straight to those subsidised slots.', 'See available appointments', 'booking'],
      ['needs_education', 'Start with the two-minute explainer', 'The About FH tab has a short video, plain-English summaries and an FH Guide Assistant you can ask anything.', 'Open About FH', 'education'],
      ['understands', 'You are ready for the next step', 'You already understand the risk. The single most useful thing now is to convert that into a booked appointment.', 'Book a screening', 'booking'],
      ['wants_support', 'Bring someone with you', 'Attending together is strongly encouraged. You can also share this app with the relative supporting you so they see the same information.', 'See available appointments', 'booking'],
      ['ready', 'Book while it is front of mind', 'Motivation fades fast. Subsidised slots are available at polyclinics near you in the next two weeks.', 'Book now', 'booking'],
    ];
    for (const r of recos) {
      db.run('INSERT INTO recommendations (concern_tag,title,body,action_label,action_route) VALUES (?,?,?,?,?)', ...r);
    }

    // -------------------------------------------------------------- chat log
    const cs = db.run('INSERT INTO chat_sessions (user_id,started_at) VALUES (?,?)', sarah, daysAgo(41)).lastInsertRowid;
    db.run('INSERT INTO chat_messages (session_id,sender,body,created_at) VALUES (?,?,?,?)', cs, 'user', 'What does FH mean for my kids?', daysAgo(41));
    const kbRisk = db.get("SELECT id, answer FROM kb_entries WHERE topic = 'inheritance_risk'");
    db.run('INSERT INTO chat_messages (session_id,sender,body,matched_kb_id,created_at) VALUES (?,?,?,?,?)', cs, 'assistant', kbRisk.answer, kbRisk.id, daysAgo(41));

    // -------------------------------------------------------------- reminders
    db.run(
      'INSERT INTO reminders (invitation_id,user_id,rule_key,channel,body,status,created_at,sent_at) VALUES (?,?,?,?,?,?,?,?)',
      invDaughter, sarah, 'relative_not_booked', 'sms',
      'Hi Sok Hoon, you looked at the FH screening information Sarah shared but have not booked yet. A subsidised blood test takes under 30 minutes — tap to see slots near you.',
      'sent', daysAgo(15), daysAgo(15)
    );

    // --------------------------------------------------------------- audit
    db.run("INSERT INTO audit_log (user_id,action,entity,entity_id,detail,occurred_at) VALUES (?,?,?,?,?,?)",
      sarah, 'cascade.send', 'invitation', invWeiming, 'channel=whatsapp', daysAgo(40));
    db.run("INSERT INTO audit_log (user_id,action,entity,entity_id,detail,occurred_at) VALUES (?,?,?,?,?,?)",
      sarah, 'cascade.send', 'invitation', invDaughter, 'channel=sms', daysAgo(38));
    db.run("INSERT INTO audit_log (user_id,action,entity,entity_id,detail,occurred_at) VALUES (?,?,?,?,?,?)",
      sarah, 'cascade.send', 'invitation', invFather, 'channel=sms', daysAgo(9));

    // ------------------------------------------------------ risk assessment
    // Sarah's own DLCN score, computed by the same function the app uses.
    const sarahRisk = scoreDLCN(6.8, ['fh_relative_premature_cad', 'pe_corneal_arcus'], true);
    db.run(
      `INSERT INTO risk_assessments (user_id,ldl_mmol_l,family_history_pts,clinical_history_pts,
         physical_exam_pts,ldl_pts,total_score,category,eligible_for_testing,assessed_at,assessed_by,source)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,'clinician')`,
      sarah, 6.8, sarahRisk.family_history_pts, sarahRisk.clinical_history_pts,
      sarahRisk.physical_exam_pts, sarahRisk.ldl_pts, sarahRisk.total_score,
      sarahRisk.category, sarahRisk.eligible_for_testing, daysAgo(43), rachel
    );

    // --------------------------------------------------------- subsidies
    // Real Singapore healthcare financing schemes. Cost and "how do I actually
    // claim it" were the two things our questionnaire data flagged most, so
    // each scheme carries concrete steps rather than a link alone.
    const subsidyRows = [
      ['sfl', 'Screen for Life', 'Health Promotion Board',
       'National subsidised screening programme. The lipid panel it includes is exactly the cholesterol test used to check for FH in relatives.',
       'All Singapore Citizens and Permanent Residents aged 25 and above.',
       '$0 for Pioneer Generation · $2 for CHAS and Merdeka Generation cardholders · $5 for all other eligible Singaporeans and PRs.',
       'Check which screenings you are eligible for on HealthHub.\nBook an appointment at a polyclinic or a CHAS-accredited GP clinic.\nBring your NRIC and your CHAS, Merdeka or Pioneer card if you have one.\nFast for 8 hours beforehand if a lipid or glucose test is included.\nOne post-screening consultation to discuss your results is included in the price.',
       'https://www.healthhub.sg/programmes/screen-for-life', 'cascade_screening,gp_consult', 1],

      ['chas', 'Community Health Assist Scheme (CHAS)', 'Ministry of Health',
       'Subsidises consultations, chronic disease care and screening at participating GP and dental clinics. Tiers are Blue, Orange and Green.',
       'Singapore Citizens. Blue and Orange tiers are means-tested on household income per person; Green is open to all Singaporeans for chronic care.',
       'Varies by tier and condition. CHAS cardholders pay $2 for Screen for Life screenings, and receive per-visit subsidies for chronic conditions such as hyperlipidaemia.',
       'Apply online at chas.sg, or at any CHAS clinic or Community Centre.\nYou need your NRIC and household income details.\nThe card arrives by post, usually within three weeks.\nShow it at every visit — the subsidy is applied at the counter, not claimed back afterwards.',
       'https://www.chas.sg/chas-subsidies', 'cascade_screening,gp_consult,lipid_review', 2],

      ['cdmp', 'Chronic Disease Management Programme (MediSave)', 'Ministry of Health',
       'Lets you pay for outpatient treatment of an approved chronic condition from MediSave. Hyperlipidaemia — the raised cholesterol caused by FH — is on the approved list.',
       'Anyone with an approved chronic condition, using their own or an immediate family member\'s MediSave.',
       'MediSave can be used for the outpatient bill after subsidies, subject to annual withdrawal limits and a co-payment.',
       'Tell the clinic you want to use MediSave under CDMP when you register.\nThe clinic submits the claim for you — there is no form to post.\nIf you are using a family member\'s MediSave, they authorise it once via their Singpass.\nCheck your withdrawal limits and balance in the CPF mobile app.',
       'https://www.moh.gov.sg/managing-expenses/schemes-and-subsidies/', 'lipid_review,gp_consult', 3],

      ['merdeka', 'Merdeka Generation Package', 'Ministry of Health',
       'Additional subsidies on top of standard polyclinic and CHAS rates, plus annual MediSave top-ups.',
       'Singapore Citizens born between 1 January 1950 and 31 December 1959 who became citizens by 31 December 1996, and those born on or before 31 December 1949 who did not qualify for the Pioneer Generation Package.',
       'Published rates: up to $85 subsidy per visit for simple chronic conditions, capped at $340 a year; up to $130 per visit for complex chronic conditions, capped at $520 a year. Screen for Life screenings cost $2.',
       'Nothing to apply for — the card was issued automatically to everyone eligible.\nShow it at the counter and the subsidy is applied to that bill.\nIt stacks on top of the standard polyclinic subsidy, so bring it even if you already pay the subsidised rate.',
       'https://www.moh.gov.sg/managing-expenses/schemes-and-subsidies/', 'cascade_screening,gp_consult,lipid_review', 4],

      ['pioneer', 'Pioneer Generation Package', 'Ministry of Health',
       'The largest outpatient subsidies available, plus MediSave top-ups and Disability Assistance.',
       'Singapore Citizens born on or before 31 December 1949 who became citizens by 31 December 1986.',
       'Published rates: up to $90 subsidy per visit for simple chronic conditions, capped at $360 a year; up to $135 per visit for complex chronic conditions, capped at $540 a year. Screen for Life screenings are free.',
       'Nothing to apply for — the card was issued automatically.\nShow it at the counter at every visit.\nIt applies at polyclinics, CHAS GP clinics and specialist outpatient clinics.',
       'https://www.moh.gov.sg/managing-expenses/schemes-and-subsidies/', 'cascade_screening,gp_consult,lipid_review', 5],

      ['fh_programme', 'National FH Genetic Testing Programme', 'Ministry of Health / SingHealth',
       'Subsidised genetic testing for people with very high cholesterol, and cascade testing for their first-degree relatives.',
       'People meeting the clinical criteria for FH, and the immediate family members of anyone with a confirmed FH variant.',
       'Genetic testing is subsidised for eligible participants when it is arranged through the programme pathway rather than privately.',
       'Your doctor refers you to the SingHealth Genomic Assessment Centre.\nIf a relative already has a confirmed FH variant, say so — cascade testing for a known variant is a simpler and cheaper test.\nA genetic counsellor confirms eligibility before testing.\nResults are explained in a follow-up counselling session.',
       'https://www.singhealth.com.sg/our-specialties/genomic-medicine-centre/genomic-assessment-centre',
       'genetic_counselling', 6],

      ['healthier_sg', 'Healthier SG', 'Ministry of Health',
       'Enrol with a regular family doctor and get a personalised care plan, with nationally recommended screenings and vaccinations fully subsidised.',
       'Singapore Citizens and Permanent Residents. Enrolment opened progressively by age group.',
       'Recommended screenings and vaccinations under your Health Plan are fully subsidised.',
       'Enrol with a clinic through the HealthHub app or healthiersg.gov.sg.\nAttend your first Health Plan consultation, which is free.\nAgree your screening schedule with that doctor — FH screening can be built into it.',
       'https://www.moh.gov.sg/managing-expenses/schemes-and-subsidies/healthier-sg-screening/',
       'cascade_screening,gp_consult', 7],
    ];
    for (const r of subsidyRows) {
      db.run(
        `INSERT OR REPLACE INTO subsidies
           (key,name,administered_by,summary,who_qualifies,what_you_pay,how_to_claim,website,applies_to,sort_order)
         VALUES (?,?,?,?,?,?,?,?,?,?)`, ...r);
    }

    // ----------------------------------------------------- contact directory
    // Published contact points. The assistant offers these whenever a question
    // moves past general education, and they appear under "Contact us".
    const contactRows = [
      ['moh', 'Ministry of Health', 'Policy, the National FH Genetic Testing Programme and general health enquiries',
       '+65 6325 9220', '1800 333 9999', 'MOH_QSM@moh.gov.sg', 'https://www.moh.gov.sg/contact-us/',
       'Mon–Fri 8.30am–6pm', '16 College Road, College of Medicine Building, Singapore 169854', 'programme', 1],
      ['hpb_healthline', 'HPB HealthLine', 'Speak to a nurse adviser about cholesterol, screening and general health',
       '1800 223 1313', null, null, 'https://www.hpb.gov.sg/contact-us/',
       'Mon–Fri 8am–6pm, excluding public holidays', null, 'clinical', 2],
      ['gac', 'SingHealth Genomic Assessment Centre', 'Genetic counselling and FH genetic testing (by referral)',
       null, null, null,
       'https://www.singhealth.com.sg/our-specialties/genomic-medicine-centre/genomic-assessment-centre',
       'By appointment, Mon–Fri', 'Academia, 20 College Road, Singapore 169856', 'clinical', 3],
      ['shp', 'SingHealth Polyclinics', 'Appointments and enquiries across the SingHealth polyclinic network',
       '6643 6969', null, null, 'https://polyclinic.singhealth.com.sg/', 'Mon–Fri 8am–4.30pm, Sat 8am–12.30pm', null, 'clinical', 4],
      ['nhgp', 'NHG Polyclinics', 'Appointments and enquiries across the NHG polyclinic network',
       '6355 3000', null, null, 'https://www.nhgp.com.sg/', 'Mon–Fri 8am–4.30pm, Sat 8am–12.30pm', null, 'clinical', 5],
      ['nup', 'National University Polyclinics', 'Appointments and enquiries across the NUP network',
       '6908 2222', null, null, 'https://www.nup.com.sg/', 'Mon–Fri 8am–4.30pm, Sat 8am–12.30pm', null, 'clinical', 6],
      ['healthhub', 'HealthHub', 'Your national health records, test results and appointments',
       null, null, null, 'https://www.healthhub.sg/', 'Online, 24 hours', null, 'general', 7],
      ['emergency', 'Emergency services', 'Chest pain, collapse, or any medical emergency — call immediately',
       '995', null, null, null, '24 hours', null, 'emergency', 0],
    ];
    for (const c of contactRows) {
      db.run(
        `INSERT OR REPLACE INTO contacts
           (key,organisation,purpose,phone,phone_alt,email,website,hours,address,category,sort_order)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`, ...c);
    }

    // ------------------------------------- simulated MyInfo person registry
    // Stands in for the national registry. The four demo accounts are here so
    // they can log in with Singpass, plus three identities with no account yet
    // so a fresh Singpass registration can be demonstrated.
    const myinfo = [
      ['S8512345A', 'Sarah Tan', '1985-03-11', 'F', '+65 9123 4567', 'sarah.tan@demo.sg',
       'Blk 118 Tampines St 12, #09-221, Singapore 521118', 'Married'],
      ['S8567890B', 'Wei Ming Lim', '1985-07-22', 'M', '+65 9876 5432', 'weiming.lim@demo.sg',
       'Blk 402 Bedok North Ave 3, #12-88, Singapore 460402', 'Married'],
      ['S8033221D', 'Dr Rachel Ng', '1980-01-19', 'F', '+65 6321 4000', 'rachel.ng@demo.sg',
       'SingHealth Genomic Assessment Centre, Outram Road', 'Married'],
      // Not yet registered — use these to demo signing up through Singpass.
      ['S9012345E', 'Nurul Aisyah binte Rahman', '1990-06-15', 'F', '+65 9333 2211',
       'nurul.aisyah@demo.sg', 'Blk 226 Yishun Ring Rd, #05-118, Singapore 760226', 'Married'],
      ['S9587412G', 'Rajendran Karthik', '1995-02-08', 'M', '+65 8455 7788',
       'r.karthik@demo.sg', 'Blk 51 Hougang Ave 8, #11-42, Singapore 530051', 'Single'],
      ['T0212345H', 'Goh Xin Yi', '2002-09-30', 'F', '+65 9011 6655',
       'xinyi.goh@demo.sg', 'Blk 683 Jurong West St 64, #07-210, Singapore 640683', 'Single'],
    ];
    for (const [nric, name, dob, sex, mobile, email, address, marital] of myinfo) {
      db.run(
        `INSERT OR REPLACE INTO myinfo_persons
           (nric,singpass_password,full_name,date_of_birth,sex,nationality,race,mobile,email,reg_address,marital_status)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        nric, 'singpass', name, dob, sex, 'Singapore Citizen',
        nric === 'S9012345E' ? 'Malay' : nric === 'S9587412G' ? 'Indian' : 'Chinese',
        mobile, email, address, marital
      );
    }

    // ------------------------------------------------- multilingual content
    for (const [key, row] of Object.entries(UI_STRINGS)) {
      for (const [lang, text] of Object.entries(row)) {
        db.run('INSERT OR REPLACE INTO ui_strings (key,lang,text) VALUES (?,?,?)', key, lang, text);
      }
    }

    for (const [lang, byRelation] of Object.entries(TEMPLATE_TRANSLATIONS)) {
      for (const [relType, [label, body]] of Object.entries(byRelation)) {
        db.run(
          'INSERT OR REPLACE INTO message_templates (relation_type,language,label,body) VALUES (?,?,?,?)',
          relType, lang, label, body
        );
      }
    }

    const translateContent = (entity, matchColumn, map, fields) => {
      for (const [english, byLang] of Object.entries(map)) {
        const row = db.get(`SELECT id FROM ${entity} WHERE ${matchColumn} = ?`, english);
        if (!row) continue;
        for (const [lang, values] of Object.entries(byLang)) {
          fields.forEach((field, i) => {
            db.run(
              `INSERT OR REPLACE INTO content_translations (entity,entity_id,field,lang,text)
               VALUES (?,?,?,?,?)`,
              entity, row.id, field, lang, values[i]
            );
          });
        }
      }
    };
    translateContent('faqs', 'question', FAQ_FULL, ['question', 'answer']);
    translateContent('education_content', 'title', EDUCATION_FULL, ['title', 'body']);

    // Chatbot answers, keyed by topic rather than by text.
    for (const [topic, byLang] of Object.entries(KB_FULL)) {
      const row = db.get('SELECT id FROM kb_entries WHERE topic = ?', topic);
      if (!row) continue;
      for (const [lang, text] of Object.entries(byLang)) {
        db.run(
          `INSERT OR REPLACE INTO content_translations (entity,entity_id,field,lang,text)
           VALUES ('kb_entries',?,'answer',?,?)`, row.id, lang, text);
      }
    }

    // Tables with text primary keys are translated through ui_strings.
    for (const [key, row] of Object.entries(MILESTONE_STRINGS)) {
      for (const [lang, text] of Object.entries(row)) {
        db.run('INSERT OR REPLACE INTO ui_strings (key,lang,text) VALUES (?,?,?)',
          `milestone.${key}`, lang, text);
      }
    }
    for (const [key, row] of Object.entries(SERVICE_STRINGS)) {
      for (const [lang, text] of Object.entries(row)) {
        db.run('INSERT OR REPLACE INTO ui_strings (key,lang,text) VALUES (?,?,?)',
          `service.${key}`, lang, text);
      }
    }
    for (const [key, row] of Object.entries(CONSENT_STRINGS)) {
      for (const [lang, text] of Object.entries(row)) {
        db.run('INSERT OR REPLACE INTO ui_strings (key,lang,text) VALUES (?,?,?)',
          `consent.${key}`, lang, text);
      }
    }
    // Education stat captions, matched to their row by the English caption.
    const statKeyFor = {
      'People carry the FH gene globally': 'people_carry',
      'Chance close relatives are also at risk': 'close_relatives',
    };
    for (const [english, key] of Object.entries(statKeyFor)) {
      const row = db.get('SELECT id FROM education_content WHERE stat_label = ?', english);
      if (!row) continue;
      for (const [lang, text] of Object.entries(STAT_STRINGS[key])) {
        if (lang === 'en') continue;
        db.run(`INSERT OR REPLACE INTO content_translations (entity,entity_id,field,lang,text)
                VALUES ('education_content',?,'stat_label',?,?)`, row.id, lang, text);
      }
    }

    // --------------------------------------------- synthetic programme data
    // Thirty more index families with a realistic cascade funnel, so the
    // clinician dashboard, charts and worklist have meaningful volume.
    const genStats = generateProgramme(db, {
      passwordHash: pw,
      randomToken,
      clinicIds,
      // Lets the generator keep each service at a clinic that really offers it.
      clinicMeta: Object.fromEntries(CLINICS.map((c) => [c.name, c])),
      clinicianId: rachel,
      templates,
      milestones,
      daysAgo,
      iso,
    });
    db.__generated = genStats;
  });

  // The worklist is derived, so build it from the finished dataset.
  rebuildWorklist(db);
}

// --------------------------------------------------------------------- CLI
const isMain = process.argv[1] && import.meta.url === `file://${path.resolve(process.argv[1])}`;
if (isMain) {
  const force = process.argv.includes('--force');
  const file = process.env.FH_DB || path.join(ROOT, 'data', 'fh.db');
  let wiped = false;
  if (force && fs.existsSync(file)) {
    try {
      for (const f of [file, `${file}-wal`, `${file}-shm`]) if (fs.existsSync(f)) fs.unlinkSync(f);
      wiped = true;
      console.log(`Removed existing database at ${file}`);
    } catch {
      // Some filesystems (network mounts, containers) refuse unlink — drop the
      // objects instead, which has exactly the same effect.
      console.log('Could not delete the file; dropping all tables instead.');
    }
  }
  const db = openDatabase(file);
  if (force && !wiped) {
    db.exec('PRAGMA foreign_keys = OFF');
    for (const o of db.all("SELECT type, name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'")) {
      if (o.type === 'table' || o.type === 'view') db.exec(`DROP ${o.type.toUpperCase()} IF EXISTS "${o.name}"`);
    }
    db.exec('PRAGMA foreign_keys = ON');
  }
  applySchema(db);
  if (db.val('SELECT COUNT(*) AS n FROM users') > 0 && !force) {
    console.log('Database already seeded. Re-run with --force to reset.');
    process.exit(0);
  }
  seed(db);
  console.log(`\nSeeded ${file} using ${db.driver}\n`);
  console.table([
    { metric: 'users',              n: db.val('SELECT COUNT(*) AS n FROM users') },
    { metric: 'index patients',     n: db.val("SELECT COUNT(*) AS n FROM users WHERE role = 'patient'") },
    { metric: 'relatives tracked',  n: db.val('SELECT COUNT(*) AS n FROM relationships') },
    { metric: 'invitations',        n: db.val('SELECT COUNT(*) AS n FROM invitations') },
    { metric: '  … opened',         n: db.val('SELECT COUNT(*) AS n FROM invitations WHERE opened_at IS NOT NULL') },
    { metric: '  … booked',         n: db.val('SELECT COUNT(*) AS n FROM invitations WHERE booked_at IS NOT NULL') },
    { metric: '  … screened',       n: db.val('SELECT COUNT(*) AS n FROM invitations WHERE screened_at IS NOT NULL') },
    { metric: 'cascade positives',  n: db.val("SELECT COUNT(*) AS n FROM diagnoses WHERE source='cascade' AND status='positive'") },
    { metric: 'appointments',       n: db.val('SELECT COUNT(*) AS n FROM appointments') },
    { metric: 'risk assessments',   n: db.val('SELECT COUNT(*) AS n FROM risk_assessments') },
    { metric: 'questionnaires',     n: db.val('SELECT COUNT(*) AS n FROM questionnaire_responses') },
    { metric: 'clinician tasks',    n: db.val('SELECT COUNT(*) AS n FROM clinician_tasks') },
    { metric: 'translated strings', n: db.val('SELECT COUNT(*) AS n FROM ui_strings') + db.val('SELECT COUNT(*) AS n FROM content_translations') },
    { metric: 'total rows',         n: db.all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").reduce((a, t) => a + db.val(`SELECT COUNT(*) AS n FROM "${t.name}"`), 0) },
  ]);
  console.log(`Demo accounts (password: ${DEMO_PASSWORD})`);
  console.table(db.all(`SELECT id, full_name, email, role FROM users
     WHERE email IN ('sarah.tan@demo.sg','weiming.lim@demo.sg','rachel.ng@demo.sg') ORDER BY id`));
  db.close();
}

export { DEMO_PASSWORD };
