// NCLEX-RN: facts from NCSBN's own 2026 NCLEX-RN Test Plan (effective April 2026).
// Case studies are written live by the AI (server/src/sim), one step per NCJMM step.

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
