// What a case can be about: the units, the kinds of case, and the open-textbook procedure
// pages the AI may ground a procedure question in.

export interface Unit { id: string; name: string; scene: string }

export const UNITS: Unit[] = [
  { id: 'icu', name: 'Intensive Care Unit', scene: 'A Canadian adult ICU: ventilated and sedated patients, vasoactive and sedation infusions, arterial and central lines, CRRT, 1:1 or 1:2 nursing.' },
  { id: 'ccu', name: 'Cardiac Care Unit', scene: 'A coronary/cardiac care unit: ACS, post-PCI, heart failure, arrhythmias, temporary pacing, antiarrhythmic and anticoagulant infusions, telemetry.' },
  { id: 'er', name: 'Emergency Department', scene: 'A busy Canadian emergency department using CTAS triage: undifferentiated presentations, resuscitation bay, trauma, overdoses, several patients competing for the nurse.' },
  { id: 'hd', name: 'Hemodialysis Unit', scene: 'An in-centre hemodialysis unit: fistulas, grafts and tunneled catheters, fluid and electrolyte shifts, intradialytic hypotension, anemia and mineral-bone disease management.' },
  { id: 'mh', name: 'Inpatient Mental Health', scene: 'An acute inpatient mental health unit: psychosis, mania, depression with suicide risk, withdrawal, agitation, antipsychotic adverse effects, Mental Health Act and capacity issues.' },
  { id: 'ms', name: 'Medical-Surgical Unit', scene: 'A busy medical-surgical ward with a 1:5 or 1:6 assignment: post-op patients, PCA and epidurals, anticoagulation, sepsis on the ward, delirium, falls.' },
  { id: 'ob', name: 'Labour & Delivery / Postpartum', scene: 'A labour and delivery and postpartum unit: fetal heart rate tracings, oxytocin, hypertensive disorders of pregnancy and magnesium sulfate, postpartum hemorrhage.' },
  { id: 'peds', name: 'Pediatrics', scene: 'A pediatric inpatient unit: weight-based dosing in mg/kg, dehydration, respiratory illness, seizures, DKA, family-centred care and consent of minors.' },
  { id: 'periop', name: 'Perioperative / PACU', scene: 'The operating room and post-anesthesia care unit: emergence, airway complications, neuromuscular blockade reversal, malignant hyperthermia, post-op bleeding, pain and nausea.' },
  { id: 'onc', name: 'Oncology', scene: 'An inpatient oncology and hematology unit: chemotherapy safety, febrile neutropenia, tumour lysis syndrome, transfusion reactions, central venous access devices, symptom management and goals of care.' },
];
export const unitById = (id: string) => UNITS.find((u) => u.id === id);

/**
 * Who the patient must be, when the app shows them as a 3D character: the case has to match
 * the model in the bed. The app sends a key, never free text, so it can't steer the prompt.
 */
export const CASTS: Record<string, string> = {
  'older-man': 'a man aged 60 to 85',
  // The toy figures. Who they are colours how they talk, never what is wrong with them.
  explorer: 'a man aged 65 to 85, a retired explorer full of travel stories (this shapes how he talks, not his diagnosis)',
  astronaut: 'a woman aged 55 to 80, a retired astronaut, calm and precise (this shapes how she talks, not her diagnosis)',
  rockstar: 'a man aged 30 to 55, an ageing rock musician, dramatic and funny (this shapes how he talks, not his diagnosis)',
  skater: 'a woman aged 18 to 40, a roller-derby skater, tough and impatient (this shapes how she talks, not her diagnosis)',
};

/** How the unit feels in a part of the shift. The AI's shift plan sets it; the app paces the ward by it. */
export const MOODS = ['quiet', 'steady', 'busy', 'chaotic'] as const;
export type Mood = (typeof MOODS)[number];

/**
 * The unexpected things that happen on a real shift. The AI's shift plan picks them by key,
 * and the app sends the key (never free text) when it asks for a patient's next stage.
 */
export const TWISTS: Record<string, string> = {
  deterioration: 'The patient deteriorates suddenly and unexpectedly, and the monitor alarms.',
  new_symptom: 'The patient reports a new symptom that was not there before.',
  device_alarm: 'A device at the bedside alarms or fails (for example an IV pump occlusion, a dislodged line or lead, a probe that came off), and the nurse must tell a real problem from an artefact.',
  fall: 'The patient tries to get out of bed alone, or is found about to fall or on the floor.',
  family: 'A family member arrives worried or upset, or with new information that changes the picture.',
  critical_result: 'The lab or diagnostic imaging calls the nurse with a critical result for this patient.',
  med_reaction: 'An adverse reaction to a medication or a blood product begins.',
  confusion: 'The patient becomes newly confused, agitated or drowsy.',
  new_order: 'The prescriber gives a new urgent order that may be incomplete, unclear or unsafe; the nurse must carry it out or question it.',
};

export type Focus = 'clinical' | 'pharm' | 'ngn' | 'standards';
export const FOCUS: Record<Focus, string> = {
  clinical: 'A full clinical-judgment case: assessment, interpretation of data, prioritisation, interventions, escalation and evaluation, with medication questions where they arise naturally.',
  pharm: 'A pharmacology-heavy case: every question turns on medications: titrating to parameters, hold parameters, infusion and weight-based calculations, high-alert drugs, interactions, adverse effects, antidotes and reversal, compatibility and the rights of administration.',
  ngn: 'An NCLEX-style clinical judgment case study in exactly six stages. The question at stage k tests step k of the NCSBN Clinical Judgment Measurement Model, in order: Recognize cues, Analyze cues, Prioritize hypotheses, Generate solutions, Take action, Evaluate outcomes. Use a mix of item types (select all that apply, ordering, single best answer).',
  standards: 'A case about professional medication practice: unclear, verbal or unsafe orders, scope of practice, delegation, documentation, controlled substances, consent and capacity, disclosure and reporting of errors and near misses. Every answer must rest on the regulator documents provided, with quotes.',
};

/** Clinical Procedures for Safer Patient Care (BCcampus, CC BY 4.0): pages the AI may use for procedure questions. */
const BOOK = 'https://opentextbc.ca/clinicalskills/chapter/';
export const PROCEDURES: Record<string, { title: string; url: string }> = {
  'hand-hygiene': { title: 'Hand hygiene', url: BOOK + '1-6-hand-hygiene/' },
  'vital-signs': { title: 'Vital signs', url: BOOK + 'vital-signs/' },
  'pain-assessment': { title: 'Focused pain assessment', url: BOOK + '2-1-1-focused-pain-assessment/' },
  'emergency-assessment': { title: 'Emergency assessment checklist', url: BOOK + '2-2-emergency-assessment-checklist/' },
  'respiratory-assessment': { title: 'Focused respiratory assessment', url: BOOK + '2-5-focussed-respiratory-assessment/' },
  'fall-prevention': { title: 'Fall prevention', url: BOOK + '3-7-fall-prevention/' },
  'wound-assessment': { title: 'Wound assessment', url: BOOK + 'wound-assessment/' },
  'complex-dressing': { title: 'Complex dressing change', url: BOOK + '4-5-complex-dressing-change/' },
  'drains': { title: 'Drain management and removal', url: BOOK + '4-8-drain-management-and-removal/' },
  'pulse-oximetry': { title: 'Pulse oximetry', url: BOOK + '5-2-pulse-oximetry-2/' },
  'hypoxemia': { title: 'Causes of hypoxemia', url: BOOK + '5-3-causes-of-hypoxemia-2/' },
  'oxygen-systems': { title: 'Oxygen therapy systems', url: BOOK + '5-5-oxygen-therapy-systems/' },
  'oxygen-complications': { title: 'Complications of oxygen therapy', url: BOOK + '5-6-complications-of-oxygen-therapy/' },
  'safe-medication': { title: 'Safe medication administration', url: BOOK + '6-1-safe-medication-adminstration/' },
  'injections': { title: 'Intradermal, subcutaneous and intramuscular injections', url: BOOK + '6-7-intradermal-subcutaneous-and-intramuscular-injections/' },
  'ampules-vials': { title: 'Preparing medication from ampules and vials', url: BOOK + 'safe-injection-administration-and-preparing-medication-from-ampules-and-vials/' },
  'iv-push': { title: 'IV push medications and saline lock flush', url: BOOK + '6-8-iv-push-medications-and-saline-lock-flush/' },
  'iv-bags': { title: 'IV main and mini-bag medications', url: BOOK + '6-9-iv-main-and-mini-bag-medications/' },
  'iv-med-complications': { title: 'Complications of IV medications', url: BOOK + '6-11-complications-of-intravenous-medications-and-management-of-complications/' },
  'iv-therapy-types': { title: 'Types of IV therapy', url: BOOK + '8-2-types-of-iv-therapy/' },
  'vascular-access': { title: 'Peripheral and central venous catheters', url: BOOK + 'intravenous-therapy-peripheral-and-central-venous-catheters/' },
  'iv-troubleshooting': { title: 'IV assessment, troubleshooting and discontinuation', url: BOOK + '8-4-iv-assessment-maintenance-troubleshooting-and-discontinuation/' },
  'iv-complications': { title: 'IV complications', url: BOOK + '8-6-iv-complications/' },
  'blood-products': { title: 'Blood and blood product administration', url: BOOK + 'blood-and-blood-product-administration/' },
  'glucometer': { title: 'Glucometer use', url: BOOK + '8-2-glucometer-use/' },
  'hypoglycemia': { title: 'Hypoglycemia protocol', url: BOOK + 'hypoglycemia-protocol/' },
  'ng-tubes': { title: 'Nasogastric tubes', url: BOOK + '10-2-nasogastric-tubes/' },
  'urinary-catheters': { title: 'Urinary catheters', url: BOOK + '10-3-urinary-catheters/' },
  'tracheostomy': { title: 'Tracheostomies', url: BOOK + '10-6-tracheostomies/' },
  'chest-drainage': { title: 'Chest drainage systems', url: BOOK + '10-7-chest-drainage-systems/' },
  'surgical-asepsis': { title: 'Surgical asepsis', url: BOOK + 'surgical-asepsis/' },
};
export const PROCEDURE_LIST = Object.entries(PROCEDURES).map(([id, p]) => `${id}: ${p.title}`).join('\n');
