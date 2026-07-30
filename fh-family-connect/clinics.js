/**
 * Real Singapore public healthcare institutions.
 *
 * Addresses, postal codes and websites are the genuine published details of the
 * three polyclinic clusters (SingHealth Polyclinics, National Healthcare Group
 * Polyclinics, National University Polyclinics) and the specialist centres that
 * actually deliver FH care.
 *
 * Coordinates are approximate block-level positions, which is precise enough to
 * rank clinics by distance from a user but should not be treated as surveyed
 * data. Opening hours follow each cluster's standard published schedule and can
 * change; the app links to the official page as the source of truth.
 *
 * Service allocation mirrors the real pathway: cascade screening and GP
 * consultations are available across the polyclinic network, while genetic
 * counselling is centralised at the SingHealth Genomic Assessment Centre and
 * specialist lipid review sits with the hospitals.
 */

const POLY_HOURS = 'Mon–Fri 8am–1pm, 2pm–4.30pm · Sat 8am–12.30pm · Closed Sun & public holidays';

export const CLINICS = [
  /* ---------------------------- SingHealth Polyclinics ------------------- */
  {
    name: 'SHP-Bedok', short_name: 'Bedok Polyclinic', cluster: 'SingHealth', type: 'polyclinic',
    region: 'East', address: 'Heartbeat@Bedok, 11 Bedok North Street 1, #02-01', postal_code: '469662',
    latitude: 1.3269, longitude: 103.9300, phone: '6643 6969', opening_hours: POLY_HOURS,
    website: 'https://polyclinic.singhealth.com.sg/our-polyclinics/shp-bedok',
  },
  {
    name: 'SHP-Tampines', short_name: 'Tampines Polyclinic', cluster: 'SingHealth', type: 'polyclinic',
    region: 'East', address: '1 Tampines Street 41', postal_code: '529203',
    latitude: 1.3540, longitude: 103.9450, phone: '6643 6969', opening_hours: POLY_HOURS,
    website: 'https://polyclinic.singhealth.com.sg/our-polyclinics/shp-tampines',
  },
  {
    name: 'SHP-Pasir Ris', short_name: 'Pasir Ris Polyclinic', cluster: 'SingHealth', type: 'polyclinic',
    region: 'East', address: '6 Pasir Ris Drive 8, #1M-01', postal_code: '519466',
    latitude: 1.3730, longitude: 103.9500, phone: '6643 6969', opening_hours: POLY_HOURS,
    website: 'https://polyclinic.singhealth.com.sg/our-polyclinics/shp-pasir-ris',
  },
  {
    name: 'SHP-Marine Parade', short_name: 'Marine Parade Polyclinic', cluster: 'SingHealth', type: 'polyclinic',
    region: 'Central', address: 'Blk 80 Marine Parade Central, #01-792', postal_code: '440080',
    latitude: 1.3030, longitude: 103.9060, phone: '6643 6969', opening_hours: POLY_HOURS,
    website: 'https://polyclinic.singhealth.com.sg/our-polyclinics/shp-marine-parade',
  },
  {
    name: 'SHP-Sengkang', short_name: 'Sengkang Polyclinic', cluster: 'SingHealth', type: 'polyclinic',
    region: 'North-East', address: '2 Sengkang Square, #01-06 Sengkang Community Hub', postal_code: '545025',
    latitude: 1.3915, longitude: 103.8955, phone: '6643 6969', opening_hours: POLY_HOURS,
    website: 'https://polyclinic.singhealth.com.sg/our-polyclinics/shp-sengkang',
  },
  {
    name: 'SHP-Punggol', short_name: 'Punggol Polyclinic', cluster: 'SingHealth', type: 'polyclinic',
    region: 'North-East', address: '681 Punggol Drive, Oasis Terraces #02-01', postal_code: '820681',
    latitude: 1.4020, longitude: 103.9120, phone: '6643 6969', opening_hours: POLY_HOURS,
    website: 'https://polyclinic.singhealth.com.sg/our-polyclinics/shp-punggol',
  },

  /* ---------------------- National Healthcare Group Polyclinics ---------- */
  {
    name: 'NHGP-Ang Mo Kio', short_name: 'Ang Mo Kio Polyclinic', cluster: 'NHG', type: 'polyclinic',
    region: 'North-East', address: '21 Ang Mo Kio Central 2', postal_code: '569666',
    latitude: 1.3720, longitude: 103.8470, phone: '6355 3000', opening_hours: POLY_HOURS,
    website: 'https://www.nhgp.com.sg/',
  },
  {
    name: 'NHGP-Toa Payoh', short_name: 'Toa Payoh Polyclinic', cluster: 'NHG', type: 'polyclinic',
    region: 'Central', address: '2003 Toa Payoh Lorong 8', postal_code: '319260',
    latitude: 1.3345, longitude: 103.8600, phone: '6355 3000', opening_hours: POLY_HOURS,
    website: 'https://www.nhgp.com.sg/',
  },
  {
    name: 'NHGP-Hougang', short_name: 'Hougang Polyclinic', cluster: 'NHG', type: 'polyclinic',
    region: 'North-East', address: '89 Hougang Avenue 4', postal_code: '538829',
    latitude: 1.3700, longitude: 103.8890, phone: '6355 3000', opening_hours: POLY_HOURS,
    website: 'https://www.nhgp.com.sg/',
  },
  {
    name: 'NHGP-Yishun', short_name: 'Yishun Polyclinic', cluster: 'NHG', type: 'polyclinic',
    region: 'North', address: '2 Yishun Avenue 9', postal_code: '768898',
    latitude: 1.4300, longitude: 103.8390, phone: '6355 3000', opening_hours: POLY_HOURS,
    website: 'https://www.nhgp.com.sg/',
  },

  /* ---------------------- National University Polyclinics ---------------- */
  {
    name: 'NUP-Bukit Batok', short_name: 'Bukit Batok Polyclinic', cluster: 'NUHS', type: 'polyclinic',
    region: 'West', address: '50 Bukit Batok West Avenue 3', postal_code: '659164',
    latitude: 1.3490, longitude: 103.7480, phone: '6908 2222', opening_hours: POLY_HOURS,
    website: 'https://www.nup.com.sg/our-clinics/our-clinics-bbk',
  },
  {
    name: 'NUP-Clementi', short_name: 'Clementi Polyclinic', cluster: 'NUHS', type: 'polyclinic',
    region: 'West', address: 'Blk 451 Clementi Avenue 3, #02-307', postal_code: '120451',
    latitude: 1.3130, longitude: 103.7650, phone: '6908 2222', opening_hours: POLY_HOURS,
    website: 'https://www.nup.com.sg/our-clinics/our-clinics-cle',
  },
  {
    name: 'NUP-Choa Chu Kang', short_name: 'Choa Chu Kang Polyclinic', cluster: 'NUHS', type: 'polyclinic',
    region: 'West', address: '2 Teck Whye Crescent, Level 2', postal_code: '688846',
    latitude: 1.3800, longitude: 103.7510, phone: '6908 2222', opening_hours: POLY_HOURS,
    website: 'https://www.nup.com.sg/our-clinics/all-nup-polyclinics',
  },
  {
    name: 'NUP-Jurong', short_name: 'Jurong Polyclinic', cluster: 'NUHS', type: 'polyclinic',
    region: 'West', address: '190 Jurong East Avenue 1', postal_code: '609788',
    latitude: 1.3480, longitude: 103.7390, phone: '6908 2222', opening_hours: POLY_HOURS,
    website: 'https://www.nup.com.sg/our-clinics/all-nup-polyclinics',
  },
  {
    name: 'NUP-Pioneer', short_name: 'Pioneer Polyclinic', cluster: 'NUHS', type: 'polyclinic',
    region: 'West', address: '26 Jurong West Street 61', postal_code: '648201',
    latitude: 1.3400, longitude: 103.7000, phone: '6908 2222', opening_hours: POLY_HOURS,
    website: 'https://www.nup.com.sg/our-clinics/our-clinics-pio',
  },
  {
    name: 'NUP-Queenstown', short_name: 'Queenstown Polyclinic', cluster: 'NUHS', type: 'polyclinic',
    region: 'Central', address: '580 Sterling Road', postal_code: '148958',
    latitude: 1.2950, longitude: 103.8060, phone: '6908 2222', opening_hours: POLY_HOURS,
    website: 'https://www.nup.com.sg/our-clinics/all-nup-polyclinics',
  },
  {
    name: 'NUP-Bukit Panjang', short_name: 'Bukit Panjang Polyclinic', cluster: 'NUHS', type: 'polyclinic',
    region: 'West', address: 'Bukit Panjang Polyclinic', postal_code: null,
    latitude: 1.3790, longitude: 103.7630, phone: '6908 2222', opening_hours: POLY_HOURS,
    website: 'https://www.nup.com.sg/our-clinics/our-clinics-bpj',
  },

  /* ------------------------------- Specialist centres ------------------- */
  {
    name: 'SingHealth Genomic Assessment Centre', short_name: 'Genomic Assessment Centre',
    cluster: 'SingHealth', type: 'genetic_centre', region: 'Central',
    address: 'Academia, 20 College Road', postal_code: '169856',
    latitude: 1.2790, longitude: 103.8355, phone: '6321 4377',
    opening_hours: 'By appointment · Mon–Fri office hours',
    website: 'https://www.singhealth.com.sg/our-specialties/genomic-medicine-centre/genomic-assessment-centre',
  },
  {
    name: "KKH Children's Lipid Centre", short_name: "KKH Children's Lipid Centre",
    cluster: 'SingHealth', type: 'specialist', region: 'Central',
    address: "KK Women's and Children's Hospital, 100 Bukit Timah Road", postal_code: '229899',
    latitude: 1.3105, longitude: 103.8465, phone: '6294 4050',
    opening_hours: 'By appointment · Mon–Fri office hours',
    website: 'https://www.kkh.com.sg/news/patient-care/new-kkh-clinic-for-children-suffering-from-genetic-condition-with-high-cholesterol-levels',
  },
  {
    name: 'Singapore General Hospital — Lipid Clinic', short_name: 'SGH Lipid Clinic',
    cluster: 'SingHealth', type: 'specialist', region: 'Central',
    address: 'Outram Road', postal_code: '169608',
    latitude: 1.2790, longitude: 103.8340, phone: '6222 3322',
    opening_hours: 'By appointment · Mon–Fri office hours',
    website: 'https://www.sgh.com.sg/',
  },
  {
    name: 'National University Hospital — Cardiac & Lipid', short_name: 'NUH Lipid Clinic',
    cluster: 'NUHS', type: 'specialist', region: 'West',
    address: '5 Lower Kent Ridge Road', postal_code: '119074',
    latitude: 1.2935, longitude: 103.7830, phone: '6779 5555',
    opening_hours: 'By appointment · Mon–Fri office hours',
    website: 'https://www.nuh.com.sg/',
  },
];

/**
 * Which clinics offer which service. Cascade screening is deliberately spread
 * across the whole polyclinic network — that accessibility is the point of the
 * intervention — while genetic counselling stays centralised.
 */
export const SERVICE_CLINICS = {
  cascade_screening: (c) => c.type === 'polyclinic',
  gp_consult: (c) => c.type === 'polyclinic',
  genetic_counselling: (c) => c.type === 'genetic_centre',
  lipid_review: (c) => c.type === 'specialist',
};

/** Great-circle distance in kilometres. */
export function haversineKm(lat1, lon1, lat2, lon2) {
  if ([lat1, lon1, lat2, lon2].some((v) => typeof v !== 'number' || Number.isNaN(v))) return null;
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.asin(Math.sqrt(a)) * 10) / 10;
}

/** Google Maps directions link, used for the "Directions" button. */
export function directionsUrl(clinic) {
  const q = encodeURIComponent(
    `${clinic.name}, ${clinic.address}${clinic.postal_code ? ' Singapore ' + clinic.postal_code : ''}`);
  return `https://www.google.com/maps/dir/?api=1&destination=${q}`;
}
