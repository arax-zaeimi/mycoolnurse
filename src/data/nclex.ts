// NCLEX-RN: facts from NCSBN's own 2026 NCLEX-RN Test Plan (effective April 2026),
// plus clinical-judgment case studies whose answers are grounded in FDA labels and
// regulator standards (each step names its source).

export const TEST_PLAN = {
  title: '2026 NCLEX-RN Test Plan',
  by: 'NCSBN (National Council of State Boards of Nursing)',
  effective: 'Effective April 2026',
  url: 'https://www.ncsbn.org/files/2026_rn_test-plan.pdf',
  site: 'https://www.nclex.com/',
};

/** Client Needs categories. pct = the test plan's chart; range = its stated percentage range. */
export const CLIENT_NEEDS: { group: string; name: string; short: string; pct: number; range: string; color: string }[] = [
  { group: 'Safe and Effective Care Environment', name: 'Management of Care', short: 'Mgmt of care', pct: 18, range: '15–21%', color: '#8f7bff' },
  { group: 'Safe and Effective Care Environment', name: 'Safety and Infection Prevention and Control', short: 'Safety & IPC', pct: 13, range: '10–16%', color: '#4cc9ff' },
  { group: 'Health Promotion and Maintenance', name: 'Health Promotion and Maintenance', short: 'Health promo', pct: 9, range: '6–12%', color: '#3ddc84' },
  { group: 'Psychosocial Integrity', name: 'Psychosocial Integrity', short: 'Psychosocial', pct: 9, range: '6–12%', color: '#2ec4b6' },
  { group: 'Physiological Integrity', name: 'Basic Care and Comfort', short: 'Basic care', pct: 9, range: '6–12%', color: '#ffd23f' },
  { group: 'Physiological Integrity', name: 'Pharmacological and Parenteral Therapies', short: 'Pharmacology', pct: 16, range: '13–19%', color: '#ff5d8f' },
  { group: 'Physiological Integrity', name: 'Reduction of Risk Potential', short: 'Risk reduction', pct: 12, range: '9–15%', color: '#ff9f43' },
  { group: 'Physiological Integrity', name: 'Physiological Adaptation', short: 'Phys. adaptation', pct: 14, range: '11–17%', color: '#ff4d5e' },
];

export const EXAM_FACTS = [
  'Computerized adaptive testing (CAT): after every answer, the exam re-estimates your ability and picks the next item to match it.',
  'Every RN candidate answers at least 85 items, and at most 150, within five hours.',
  'Clinical judgment is measured by 18 case-study items (three item sets of six) plus about 10% stand-alone items.',
  'Every exam has 15 pretest items that are not scored, and they look just like the scored ones.',
  'Exam length is not a sign of a pass or a fail.',
  'Content percentages on an individual exam can differ by up to ±3% in each category.',
];

/** NCSBN Clinical Judgment Measurement Model: the six steps the case studies test. */
export const NCJMM = [
  { k: 'Recognize cues', t: 'Identify relevant and important information from different sources (e.g., history, vital signs).', icon: '🔎' },
  { k: 'Analyze cues', t: 'Organize and connect the recognized cues to the client\'s clinical presentation.', icon: '🧩' },
  { k: 'Prioritize hypotheses', t: 'Evaluate and rank hypotheses by urgency, likelihood, risk, difficulty and time.', icon: '📊' },
  { k: 'Generate solutions', t: 'Identify expected outcomes and define interventions for them.', icon: '💡' },
  { k: 'Take action', t: 'Implement the solution(s) that address the highest priority.', icon: '⚡' },
  { k: 'Evaluate outcomes', t: 'Compare observed outcomes to expected outcomes.', icon: '✅' },
];

/** Pharmacological and Parenteral Therapies: the activity statements listed in the test plan. */
export const PHARM_ACTIVITIES = [
  'Evaluate appropriateness and accuracy of medication order for client',
  'Prepare and administer medications using rights of medication administration',
  'Perform calculations needed for medication administration',
  'Monitor intravenous infusion and maintain site',
  'Handle and administer controlled substances within regulatory guidelines',
  'Review pertinent data prior to medication administration (e.g., contraindications, lab results, allergies, potential interactions)',
  'Titrate dosage of medication based on assessment and ordered parameters',
  'Administer blood products and evaluate client response',
  'Access and/or maintain central venous access devices',
  'Educate client about medications',
  'Evaluate client response to medication',
  'Administer parenteral nutrition and evaluate client response',
  'Administer medications for pain management',
  'Participate in medication reconciliation process',
  'Handle and maintain medication in a safe and controlled environment',
  'Handle and administer high-risk medications safely',
  'Dispose of medications safely',
];

export interface CjStep { step: number; q: string; a: string; wrong: string[]; why: string; src: string }
export interface CjCase { id: string; title: string; icon: string; drug: string; story: string; data: { k: string; v: string; bad?: boolean }[]; steps: CjStep[] }

export const CJ_CASES: CjCase[] = [
  {
    id: 'cj-lithium', title: 'Lithium on a hot, sick week', icon: '🌡️', drug: 'lithium',
    story: 'A 58-year-old client with bipolar I disorder has taken lithium for years. For 3 days they have had a fever and diarrhea and are drinking little. Last week a diuretic was started for blood pressure. Today they feel shaky, unsteady and drowsy, and their speech is slurred.',
    data: [{ k: 'Temp', v: '38.4°C', bad: true }, { k: 'Stools', v: '6/day', bad: true }, { k: 'Gait', v: 'Ataxic', bad: true }, { k: 'Speech', v: 'Slurred', bad: true }],
    steps: [
      { step: 0, q: 'Which findings matter most for this client\'s lithium therapy?',
        a: 'Fever, diarrhea with low intake, and a newly started diuretic',
        wrong: ['Long-standing bipolar I diagnosis', 'Age over 55'],
        why: 'The lithium label lists febrile illness, dehydration or volume depletion, and drugs that raise lithium levels as factors that increase the risk of toxicity.',
        src: 'Lithium label, Warnings 5.1' },
      { step: 1, q: 'How do these cues connect?',
        a: 'Sodium and fluid loss can reduce lithium clearance and raise the serum level',
        wrong: ['Diarrhea speeds up lithium clearance', 'The diuretic lowers lithium levels'],
        why: 'The label states that diuretic-induced sodium loss may reduce lithium clearance and increase serum lithium concentrations.',
        src: 'Lithium label, Drug interactions' },
      { step: 2, q: 'Which hypothesis is the most urgent?',
        a: 'Lithium toxicity',
        wrong: ['Hypothyroidism from long-term lithium', 'Normal adjustment to the new diuretic'],
        why: 'Ataxia, drowsiness and slurred speech are listed neurological signs of toxicity. The label warns that toxic concentrations (≥1.5 mEq/L) are close to the therapeutic range.',
        src: 'Lithium label, Boxed warning & 5.1' },
      { step: 3, q: 'What outcome and intervention should the plan aim for?',
        a: 'Get a serum lithium level and electrolytes, and review the dose with the prescriber',
        wrong: ['Encourage a low-salt diet', 'Double the fluid intake and recheck next week'],
        why: 'The label calls for prompt serum lithium measurement and monitoring of sodium. If toxicity symptoms occur, the dose is reduced or lithium is stopped. Low-salt intake raises the risk.',
        src: 'Lithium label, Boxed warning, 5.1 & 5.3' },
      { step: 4, q: 'The next lithium dose is due now. What do you do?',
        a: 'Hold the dose and report the findings to the prescriber right away',
        wrong: ['Give it: stopping lithium can trigger mania', 'Give half the dose and chart it'],
        why: 'Medication standards (e.g., CNO) say not to carry out an order that may be inappropriate for the client\'s current condition, and to follow up with the prescriber promptly. Changing a dose yourself is outside the order.',
        src: 'CNO Practice Standard: Medication; Lithium label 5.1' },
      { step: 5, q: 'Which finding shows the plan is working?',
        a: 'Serum lithium back within the prescribed range, with a steady gait and clear speech',
        wrong: ['Ongoing coarse tremor but less diarrhea', 'Higher urine output with new confusion'],
        why: 'Toxicity signs resolving and the serum level returning to target are the expected outcomes. New confusion is a severe sign on the label.',
        src: 'Lithium label 5.1' },
    ],
  },
  {
    id: 'cj-digoxin', title: 'Digoxin, diuretics and a sick stomach', icon: '💛', drug: 'digoxin',
    story: 'A 79-year-old client with heart failure and atrial fibrillation takes digoxin and furosemide. They report two days of nausea and vomiting, and say the lights look yellow-green and blurry. The family thinks "the heart failure is getting worse."',
    data: [{ k: 'Apical HR', v: '52 irregular', bad: true }, { k: 'K⁺', v: '3.0 mmol/L', bad: true }, { k: 'Vision', v: 'Yellow halos', bad: true }, { k: 'Creatinine', v: '↑ from baseline', bad: true }],
    steps: [
      { step: 0, q: 'Which cues are most important?',
        a: 'Nausea and vomiting, visual changes, slow irregular pulse and low potassium',
        wrong: ['Age and a history of atrial fibrillation alone', 'The family\'s opinion that it is heart failure'],
        why: 'The digoxin label says toxicity is indicated by nausea, vomiting, visual disturbances and cardiac arrhythmias.',
        src: 'Digoxin label, Dosage & administration' },
      { step: 1, q: 'Why does the low potassium matter here?',
        a: 'Hypokalemia increases the risk of digoxin toxicity',
        wrong: ['Low potassium protects against toxicity', 'Potassium has no effect on digoxin'],
        why: 'The digoxin label says hypokalemia, hypercalcemia and hypomagnesemia may predispose to toxicity. The furosemide label lists hypokalemia as an effect.',
        src: 'Digoxin label, Warnings; Furosemide label' },
      { step: 2, q: 'Which hypothesis comes first?',
        a: 'Digoxin toxicity, which can be mistaken for worsening heart failure',
        wrong: ['Gastroenteritis only', 'Cataracts'],
        why: 'The label specifically warns that signs of digoxin toxicity may be mistaken for worsening heart failure. Renal impairment also increases digoxin exposure.',
        src: 'Digoxin label, Warnings 5.3 & 5.5' },
      { step: 3, q: 'What should the plan include?',
        a: 'A digoxin level, electrolytes and an ECG, and a review of the digoxin dose',
        wrong: ['Increase the furosemide dose for the "heart failure"', 'Give digoxin with food to settle the stomach'],
        why: 'The label says to adjust the dose based on toxicity, efficacy and blood levels, and to correct predisposing electrolyte disorders.',
        src: 'Digoxin label, Dosage & administration' },
      { step: 4, q: 'Digoxin is due now. What is your action?',
        a: 'Hold it and notify the prescriber with the findings',
        wrong: ['Give it, since the heart rate is above 50', 'Give it and recheck the pulse in 4 hours'],
        why: 'The client shows signs of toxicity. Medication standards say not to carry out an order that may be inappropriate right now, and to follow up with the prescriber promptly. For life-threatening toxicity, the antidote is Digoxin Immune Fab.',
        src: 'CNO Practice Standard: Medication; Digoxin & DigiFab labels' },
      { step: 5, q: 'Which result means the problem is resolving?',
        a: 'Nausea and visual changes gone, potassium normal, and the rhythm back to baseline',
        wrong: ['Heart rate 44 with new heart block', 'Vomiting has stopped but the halos are worse'],
        why: 'The expected outcome is that the toxicity signs resolve and the electrolytes are corrected. New heart block is a listed toxic effect.',
        src: 'Digoxin label' },
    ],
  },
];
