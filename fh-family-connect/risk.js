/**
 * Dutch Lipid Clinic Network (DLCN) criteria.
 *
 * This is the scoring instrument used internationally — and referenced by
 * Singapore's national programme — to decide who should be offered genetic
 * testing for Familial Hypercholesterolaemia. Scoring it in the app means the
 * eligibility decision is explainable rather than a black box.
 *
 * Points are awarded per category; within the family-history and
 * physical-examination groups only the single highest-scoring item counts.
 */

export const DLCN_ITEMS = {
  family_history: [
    { key: 'fh_relative_premature_cad', points: 1,
      label: 'First-degree relative with premature coronary/vascular disease (men <55, women <60)' },
    { key: 'fh_relative_high_ldl', points: 1,
      label: 'First-degree relative with LDL above the 95th percentile' },
    { key: 'fh_relative_xanthomata', points: 2,
      label: 'First-degree relative with tendon xanthomata or corneal arcus' },
    { key: 'fh_child_high_ldl', points: 2,
      label: 'Child under 18 with LDL above the 95th percentile' },
  ],
  clinical_history: [
    { key: 'ch_premature_cad', points: 2, label: 'You have premature coronary artery disease' },
    { key: 'ch_premature_cvd', points: 1, label: 'You have premature cerebral or peripheral vascular disease' },
  ],
  physical_exam: [
    { key: 'pe_tendon_xanthomata', points: 6, label: 'Tendon xanthomata (thickening over knuckles or Achilles tendon)' },
    { key: 'pe_corneal_arcus', points: 4, label: 'Corneal arcus before age 45' },
  ],
};

/** LDL bands in mmol/L, highest first. */
export const LDL_BANDS = [
  { min: 8.5, points: 8, label: '≥ 8.5 mmol/L' },
  { min: 6.5, points: 5, label: '6.5 – 8.4 mmol/L' },
  { min: 5.0, points: 3, label: '5.0 – 6.4 mmol/L' },
  { min: 4.0, points: 1, label: '4.0 – 4.9 mmol/L' },
  { min: 0,   points: 0, label: '< 4.0 mmol/L' },
];

export function ldlPoints(ldl) {
  const band = LDL_BANDS.find((b) => ldl >= b.min);
  return band ? band.points : 0;
}

export function categorise(total) {
  if (total > 8) return 'definite';
  if (total >= 6) return 'probable';
  if (total >= 3) return 'possible';
  return 'unlikely';
}

/**
 * @param {number} ldl        LDL cholesterol in mmol/L
 * @param {string[]} selected keys from DLCN_ITEMS the person answered yes to
 * @param {boolean} dnaConfirmed  a causative variant has been identified
 */
export function scoreDLCN(ldl, selected = [], dnaConfirmed = false) {
  const chosen = new Set(selected);

  // Within family history and physical exam, only the highest item counts.
  const highest = (group) =>
    DLCN_ITEMS[group]
      .filter((i) => chosen.has(i.key))
      .reduce((max, i) => Math.max(max, i.points), 0);

  // Clinical history items are additive in practice but capped at 2.
  const clinical = Math.min(
    2,
    DLCN_ITEMS.clinical_history
      .filter((i) => chosen.has(i.key))
      .reduce((sum, i) => sum + i.points, 0)
  );

  const family = highest('family_history');
  const physical = highest('physical_exam');
  const ldlPts = ldlPoints(ldl);
  const dnaPts = dnaConfirmed ? 8 : 0;

  const total = family + clinical + physical + ldlPts + dnaPts;
  const category = categorise(total);

  return {
    ldl_mmol_l: ldl,
    family_history_pts: family,
    clinical_history_pts: clinical,
    physical_exam_pts: physical,
    ldl_pts: ldlPts,
    dna_pts: dnaPts,
    total_score: total,
    category,
    // The national programme offers subsidised genetic testing from
    // "possible" upwards; below that, lipid management alone is indicated.
    eligible_for_testing: total >= 6 ? 1 : 0,
    explanation: buildExplanation({ family, clinical, physical, ldlPts, dnaPts, total, category }),
  };
}

function buildExplanation({ family, clinical, physical, ldlPts, dnaPts, total, category }) {
  const parts = [];
  if (ldlPts) parts.push(`LDL level contributed ${ldlPts} point${ldlPts > 1 ? 's' : ''}`);
  if (family) parts.push(`family history ${family}`);
  if (clinical) parts.push(`personal cardiovascular history ${clinical}`);
  if (physical) parts.push(`physical signs ${physical}`);
  if (dnaPts) parts.push(`a confirmed causative variant ${dnaPts}`);
  const detail = parts.length ? parts.join(', ') + '.' : 'No scoring criteria were met.';
  const verdict = {
    definite: 'This is a definite clinical diagnosis of FH.',
    probable: 'FH is probable — genetic testing is indicated.',
    possible: 'FH is possible — lipid review and family history clarification are recommended.',
    unlikely: 'FH is unlikely on these criteria, though lipid management may still be appropriate.',
  }[category];
  return `Total ${total} points. ${detail} ${verdict}`;
}
