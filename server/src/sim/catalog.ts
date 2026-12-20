// What a case can be about: the units, the kinds of case, the patients and the surprises.
// The procedure pages a case may use are in the picture atlas (learn/atlas.ts).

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
