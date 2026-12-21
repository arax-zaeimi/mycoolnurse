// Med Buddies: every medication is a character.
// Personality = what it does. Superpower = purpose. Watch out = nursing checks.
// Sidekick = antidote / rescue. Hook = a memory trick for the name.
// Educational content: always follow orders, references and facility protocol.

export type DeptId = 'icu' | 'ccu' | 'hd' | 'er' | 'mh' | 'ms' | 'ob' | 'peds' | 'periop' | 'onc';
export type Shape = 'capsule' | 'vial' | 'bag' | 'puffer';

/** An official page a card's facts come from. */
export interface MedSource { name: string; url: string }
/** A picture from the drug's own FDA label (DailyMed), with its credit. */
export interface MedPicture { url: string; caption: string; credit: string; page: string }
/** Another drug that conflicts with this one, with the label's own words as proof. */
export interface MedConflict { with: string; level: 'avoid' | 'caution' | 'monitor'; why: string; quote: string; url: string }
/** A cause-and-effect chain (how it works, how to give it), drawn as numbered boxes. */
export interface MedDiagram { title: string; steps: { label: string; text: string }[] }

export interface Med {
  id: string;
  name: string;
  brand: string;
  cls: string;
  depts: DeptId[];
  shape: Shape;
  c1: string;
  c2: string;
  acc: string;
  nick: string;
  says: string;
  power: string;
  watch: string[];
  sidekick?: string;
  hook: string;
  quiz: { q: string; a: string; b: string };
  /** Drug Library id (official label, Canadian products, interactions). Defaults to id. */
  lib?: string;
  // Added by the admin or by the AI (Admin → Med Squad). The built-in cards have none of these.
  sources?: MedSource[];
  pictures?: MedPicture[];
  conflicts?: MedConflict[];
  diagram?: MedDiagram;
}

export const MEDS: Med[] = [
  // ───────────── ICU ─────────────
  {
    id: 'norepinephrine', name: 'Norepinephrine', brand: 'Generic in Canada (US: Levophed)', cls: 'Vasopressor',
    depts: ['icu'], shape: 'bag', c1: '#ff6b6b', c2: '#ffd23f', acc: '💪',
    nick: 'The Squeezer',
    says: 'I squeeze the vessels and push that pressure UP!',
    power: 'Raises blood pressure in adults with severe, acute hypotension. The label says to titrate to a low-normal BP (usually 80 to 100 mm Hg systolic). Follow the ordered target.',
    watch: [
      'Infuse into a large vein: extravasation can cause tissue ischemia and necrosis',
      'Monitor BP closely and titrate as ordered',
      'Watch the site and the limb for blanching, coldness or mottling',
    ],
    sidekick: 'Extravasation: the label says to infiltrate the area with phentolamine (5 to 10 mg in 10 to 15 mL of saline) as soon as possible.',
    hook: 'Levophed → "LEVel up the pressure."',
    quiz: { q: 'The IV site turns cold and pale during the drip. What does the label call for?', a: 'Treat as extravasation: phentolamine infiltration, call the prescriber', b: 'Speed it up so it finishes faster' },
  },
  {
    id: 'propofol', name: 'Propofol', brand: 'Diprivan', cls: 'Sedative-hypnotic',
    depts: ['icu'], shape: 'bag', c1: '#f6f1e7', c2: '#9ad0ff', acc: '😴',
    nick: 'Milk of Amnesia',
    says: 'Sweet dreams on the vent… lights out fast, lights on fast.',
    power: 'IV sedation for intubated, ventilated adults in the ICU, and anesthesia. Its effect wears off quickly.',
    watch: [
      'Monitor continuously for hypotension, apnea, airway obstruction and oxygen desaturation',
      'Lipid emulsion: strict aseptic technique. Discard the tubing and any unused drug after 12 hours',
      'Raises serum triglycerides: monitor in at-risk patients',
    ],
    hook: 'White like milk and puts you to sleep: the "milk of amnesia."',
    quiz: { q: 'The propofol infusion and its tubing have been hanging for 12 hours. What does the label say?', a: 'Discard and replace them', b: 'Keep using them until the bottle is empty' },
  },
  {
    id: 'fentanyl', name: 'Fentanyl', brand: 'Fentanyl citrate injection', cls: 'Opioid analgesic',
    depts: ['icu'], shape: 'vial', c1: '#7c6cff', c2: '#2b2466', acc: '🥷',
    nick: 'The Ninja',
    says: 'Fast. Strong. Silent. Pain? Gone.',
    power: 'Potent, fast pain relief, the go-to for pain control on the ventilator.',
    watch: [
      'Respiratory depression: watch RR & sedation level',
      'Hypotension, constipation',
      'Rapid high doses can cause chest-wall rigidity',
    ],
    sidekick: 'Naloxone reverses it.',
    hook: 'Fent-NINJA: tiny dose, huge power (~50–100× morphine).',
    quiz: { q: 'RR drops to 6 after a fentanyl bolus. Reach for:', a: 'Naloxone', b: 'Flumazenil' },
  },
  {
    id: 'insulin', name: 'Insulin Regular', brand: 'Novolin ge Toronto · Humulin R', cls: 'Short-acting insulin', lib: 'insulin-regular',
    depts: ['icu'], shape: 'vial', c1: '#ffb347', c2: '#ff7b54', acc: '🔑',
    nick: 'The Key Master',
    says: 'I unlock cells so sugar gets in, and I drag potassium in too!',
    power: 'Improves glycemic control in diabetes. Regular human insulin (Novolin ge Toronto in Canada) can be given IV, under medical supervision only.',
    watch: [
      'Hypoglycemia is the most common adverse reaction: check glucose often',
      'Hypokalemia can be life-threatening: monitor potassium, especially during IV use',
      'IV infusion only under medical supervision, at the labelled concentrations',
    ],
    sidekick: 'Low sugar? Dextrose to the rescue.',
    hook: 'Insulin = "IN-to the cells": sugar AND potassium go in.',
    quiz: { q: 'Which insulin can run as an IV drip?', a: 'Regular insulin', b: 'Glargine' },
  },
  {
    id: 'vancomycin', name: 'Vancomycin', brand: 'Vancocin', cls: 'Glycopeptide antibiotic',
    depts: ['icu'], shape: 'bag', c1: '#4cd964', c2: '#1e8f5a', acc: '🎯',
    nick: 'The MRSA Hunter',
    says: 'MRSA? I\'ve been looking for you.',
    power: 'Serious gram-positive infections, including MRSA.',
    watch: [
      'Infuse slowly (≥ 60 min) to prevent flushing & itching (infusion reaction)',
      'Kidneys: monitor creatinine & drug levels (trough/AUC)',
      'Hearing changes (ototoxicity)',
    ],
    hook: 'VANC = "Vanquish ANy Cocci": but go slow or they turn red.',
    quiz: { q: 'Mid-infusion: face & neck flushed and itchy. Most likely fix?', a: 'Slow the infusion rate', b: 'Push it faster to finish' },
  },
  {
    id: 'heparin', name: 'Heparin', brand: 'Heparin Leo · generics', cls: 'Anticoagulant',
    depts: ['icu', 'hd'], shape: 'bag', c1: '#ff8fab', c2: '#c9306a', acc: '🚧',
    nick: 'The Bouncer',
    says: 'No clots getting in tonight. Not on my watch.',
    power: 'Prevents & treats clots (DVT, PE, ACS) and keeps the dialysis circuit from clotting.',
    watch: [
      'Bleeding: gums, urine, stool, IV sites',
      'Monitor aPTT or anti-Xa per protocol',
      'Falling platelets? Think HIT',
    ],
    sidekick: 'Protamine sulfate reverses it.',
    hook: '"HEP needs a PRO": HEParin ↔ PROtamine.',
    quiz: { q: 'Heparin\'s reversal agent is:', a: 'Protamine sulfate', b: 'Vitamin K' },
  },
  {
    id: 'pantoprazole', name: 'Pantoprazole', brand: 'Pantoloc · Tecta', cls: 'Proton pump inhibitor',
    depts: ['icu'], shape: 'vial', c1: '#ffd23f', c2: '#ff9f1c', acc: '🧯',
    nick: 'The Fire Marshal',
    says: 'I shut down the acid pumps. Stomach stays calm.',
    power: 'IV: short-term (7 to 10 days) treatment of GERD with a history of erosive esophagitis, and Zollinger-Ellison syndrome. ICU stress-ulcer prophylaxis is not a labelled use: follow your orders.',
    watch: [
      'C. difficile-associated diarrhea risk',
      'Low magnesium with prolonged use',
      'Long-term, high-dose use: higher risk of osteoporosis-related fractures',
    ],
    hook: '-prazole = "PRAZ the pump OFF" (proton pump inhibitor).',
    quiz: { q: 'A drug ending in -prazole is a:', a: 'Proton pump inhibitor', b: 'Beta blocker' },
  },
  {
    id: 'naloxone', name: 'Naloxone', brand: 'Narcan Nasal Spray · injection', cls: 'Opioid antagonist',
    depts: ['icu', 'er', 'mh'], shape: 'vial', c1: '#4cc9ff', c2: '#1d6fd1', acc: '⏰',
    nick: 'The Wake-Up Call',
    says: 'Opioids, OUT! Breathe, buddy, breathe!',
    power: 'Reverses opioid overdose & opioid-induced respiratory depression.',
    watch: [
      'Short-acting: the opioid can outlast it, so watch for re-sedation',
      'Can trigger sudden withdrawal & severe pain',
      'Post-op patients: small titrated doses',
    ],
    hook: 'NaLOXone "LOcKs Out" opioids, but only for a short while.',
    quiz: { q: '30 min after naloxone the patient is drowsy again. Why?', a: 'Naloxone wore off before the opioid did', b: 'Naloxone makes people sleepy' },
  },

  // ───────────── CCU ─────────────
  {
    id: 'nitroglycerin', name: 'Nitroglycerin', brand: 'Nitrostat', cls: 'Nitrate vasodilator',
    depts: ['ccu'], shape: 'capsule', c1: '#ff9ff3', c2: '#f368e0', acc: '🛣️',
    nick: 'The Highway Widener',
    says: 'I open the roads so the heart gets its oxygen!',
    power: 'Acute relief of an angina attack, or acute prevention of angina from coronary artery disease.',
    watch: [
      'Contraindicated with PDE-5 inhibitors (e.g., sildenafil, tadalafil): severe hypotension',
      'Can cause hypotension: check BP and follow your hold parameters',
      'Headache is common. Label: one tablet every 5 minutes, no more than 3 in 15 minutes',
    ],
    hook: 'Nitro opens the highway: 1 tab every 5 minutes, 3 max in 15 minutes.',
    quiz: { q: 'Before giving nitro, always ask about:', a: 'Recent sildenafil (Viagra) use', b: 'Recent coffee' },
  },
  {
    id: 'aspirin', name: 'Aspirin', brand: 'ASA · Asaphen · Entrophen', cls: 'Antiplatelet',
    depts: ['ccu'], shape: 'capsule', c1: '#ffffff', c2: '#dfe6ff', acc: '✋',
    nick: 'The Un-Sticker',
    says: 'Platelets? No clumping together on my watch.',
    power: 'Antiplatelet. For heart attack signs, Heart & Stroke Canada says to chew and swallow ASA (one 325 mg or two 81 mg tablets) if not allergic or intolerant.',
    watch: [
      'Ask about ASA allergy or intolerance first',
      'Stomach bleeding warning on the label: higher risk with anticoagulants and other NSAIDs',
      'Don\'t substitute acetaminophen or ibuprofen for ASA in a heart attack (Heart & Stroke)',
    ],
    hook: '"Chew and swallow": that\'s Heart & Stroke\'s exact wording.',
    quiz: { q: 'Heart & Stroke Canada: for heart attack signs, ASA should be…', a: 'Chewed and swallowed (325 mg or 2 × 81 mg)', b: 'Replaced by acetaminophen' },
  },
  {
    id: 'metoprolol', name: 'Metoprolol', brand: 'Generic (e.g., APO-Metoprolol)', cls: 'Beta-1 blocker',
    depts: ['ccu'], shape: 'capsule', c1: '#74b9ff', c2: '#0984e3', acc: '🧘',
    nick: 'The Chill Coach',
    says: 'Slow down, heart. Deep breath. You got this.',
    power: 'Hypertension, angina, and acute myocardial infarction (tartrate). The extended-release form is also used in heart failure.',
    watch: [
      'Label contraindications include severe bradycardia, 2nd/3rd-degree heart block, cardiogenic shock and SBP < 100 in MI. Follow your hold parameters',
      'May mask symptoms of hypoglycemia',
      'Abrupt cessation can worsen myocardial ischemia: taper as ordered',
    ],
    hook: '-olol = "LOL, chill heart." Check the pulse first.',
    quiz: { q: 'Apical HR is 48, and the client is dizzy, before metoprolol. You:', a: 'Hold it and notify the prescriber', b: 'Give it: it will help' },
  },
  {
    id: 'amiodarone', name: 'Amiodarone', brand: 'Generic (US: Nexterone)', cls: 'Antiarrhythmic',
    depts: ['ccu'], shape: 'bag', c1: '#fdcb6e', c2: '#e17055', acc: '👑',
    nick: 'The Rhythm Boss',
    says: 'Chaotic rhythm? I bring order to the dance floor.',
    power: 'AFib/flutter, VT, and VF / pulseless VT in cardiac arrest.',
    watch: [
      'Hypotension, bradycardia, QT prolongation',
      'Long-term: lungs, thyroid, liver, eyes',
      'Blue-gray skin & sun sensitivity',
    ],
    hook: 'Ami-DARE-one dares to fix any rhythm, but hits lungs, thyroid & liver.',
    quiz: { q: 'Long-term amiodarone: which organs do you watch?', a: 'Lungs, thyroid & liver', b: 'Only the skin' },
  },
  {
    id: 'adenosine', name: 'Adenosine', brand: 'Adenosine Injection', cls: 'Antiarrhythmic (AV nodal)',
    depts: ['ccu'], shape: 'vial', c1: '#55efc4', c2: '#00b894', acc: '🔄',
    nick: 'The Reset Button',
    says: 'Ctrl + Alt + Delete… for your heart.',
    power: 'Converts stable SVT back to sinus rhythm. 6 mg, then 12 mg if needed.',
    watch: [
      'Rapid IV push + immediate fast flush: it lasts ~10 seconds',
      'A brief pause / asystole is expected: warn the patient',
      'Caution in asthma (bronchospasm)',
    ],
    hook: 'Ctrl+Alt+Del: push FAST, flush FASTER.',
    quiz: { q: 'How do you give adenosine?', a: 'Rapid push + rapid flush, close to the heart', b: 'Slow push over 10 minutes' },
  },
  {
    id: 'atropine', name: 'Atropine', brand: 'Atropine sulfate injection', cls: 'Anticholinergic',
    depts: ['ccu'], shape: 'vial', c1: '#ff7675', c2: '#d63031', acc: '🏎️',
    nick: 'The Accelerator',
    says: 'Heart too slow? I hit the gas!',
    power: 'Label dosing table: symptomatic bradycardia 0.5 mg IV/IM; bradyasystolic arrest 1 mg every 3 to 5 minutes. Follow your current ACLS protocol.',
    watch: [
      'Tachycardia',
      'Dry mouth, urinary retention, blurred vision',
      'Confusion in older adults',
    ],
    hook: '"Dry as a bone, red as a beet, hot as a hare": classic anticholinergic effects.',
    quiz: { q: 'The atropine label\'s dose for symptomatic bradycardia:', a: '0.5 mg IV/IM', b: '10 mg IV' },
  },
  {
    id: 'furosemide', name: 'Furosemide', brand: 'Lasix', cls: 'Loop diuretic',
    depts: ['ccu'], shape: 'vial', c1: '#81ecec', c2: '#00cec9', acc: '🚰',
    nick: 'The Drainer',
    says: 'Extra fluid? I\'m pulling the plug!',
    power: 'Removes excess fluid: heart failure, pulmonary edema, edema.',
    watch: [
      'Potassium drops: check K⁺!',
      'Low BP & dehydration; daily weights + I&O',
      'Fast IV push can harm hearing (ototoxicity)',
    ],
    hook: 'LASIX = "LAsts SIX hours" and makes you lose potassium.',
    quiz: { q: 'Key lab to watch with furosemide:', a: 'Potassium', b: 'Platelets' },
  },
  {
    id: 'digoxin', name: 'Digoxin', brand: 'Generic (e.g., PMS-Digoxin)', cls: 'Cardiac glycoside',
    depts: ['ccu'], shape: 'capsule', c1: '#a29bfe', c2: '#6c5ce7', acc: '🧤',
    nick: 'The Foxglove Classic',
    says: 'Stronger squeeze, slower beat. Old school, still cool.',
    power: 'Heart failure (stronger contraction) & AFib rate control.',
    watch: [
      'Toxicity: nausea, vomiting, visual changes (yellow vision), arrhythmias, heart block',
      'Low K⁺ or Mg²⁺, high Ca²⁺, renal impairment and older age raise toxicity risk',
      'Check the pulse and follow your hold parameters',
    ],
    sidekick: 'Life-threatening toxicity: Digoxin Immune Fab (DigiFab).',
    hook: '"DIG for clues": nausea + yellow vision = check the level.',
    quiz: { q: 'On digoxin: nauseous & seeing yellow halos. Think:', a: 'Digoxin toxicity', b: 'A harmless side effect' },
  },

  // ───────────── HEMODIALYSIS ─────────────
  {
    id: 'epoetin', name: 'Epoetin alfa', brand: 'Eprex', cls: 'ESA (red-cell stimulator)', lib: 'epoetin-alfa',
    depts: ['hd'], shape: 'vial', c1: '#ff6b81', c2: '#c44569', acc: '🏭',
    nick: 'The Factory Boss',
    says: 'Bone marrow! More red cells. Chop chop!',
    power: 'Anemia of CKD: replaces the erythropoietin sick kidneys stop making.',
    watch: [
      'Raises BP: check it',
      'Avoid Hgb > 11 g/dL: clot & stroke risk',
      'Needs enough iron to work',
    ],
    hook: 'E-POET-in writes the order: "Marrow, make red cells!"',
    quiz: { q: 'Epoetin works best when the patient also has enough:', a: 'Iron', b: 'Calcium' },
  },
  {
    id: 'iron-sucrose', name: 'Iron sucrose', brand: 'Venofer', cls: 'IV iron',
    depts: ['hd'], shape: 'vial', c1: '#c0704f', c2: '#6d3524', acc: '📦',
    nick: 'The Iron Courier',
    says: 'Special delivery! Iron for your red-cell factory.',
    power: 'Iron-deficiency anemia in CKD, often given alongside an ESA.',
    watch: [
      'Hypotension during infusion',
      'Rare hypersensitivity: watch the first doses',
      'Labs: ferritin & TSAT',
    ],
    hook: 'Sucrose = sugar-coated iron: sweet fuel for the factory.',
    quiz: { q: 'Which labs show if iron is needed?', a: 'Ferritin & TSAT', b: 'Troponin' },
  },
  {
    id: 'sevelamer', name: 'Sevelamer', brand: 'Renvela · Renagel', cls: 'Phosphate binder',
    depts: ['hd'], shape: 'capsule', c1: '#f8efba', c2: '#f19066', acc: '🧽',
    nick: 'The Phosphate Sponge',
    says: 'Phosphorus in your lunch? I\'ll soak it up!',
    power: 'Lowers high phosphorus in CKD by binding it in food.',
    watch: [
      'Give WITH meals: no meal, no job to do',
      'Constipation & GI upset',
      'Separate from other oral meds (it binds them too)',
    ],
    hook: 'The Sponge sits at the dinner table: always with meals.',
    quiz: { q: 'When should sevelamer be taken?', a: 'With meals', b: 'At bedtime on an empty stomach' },
  },
  {
    id: 'calcium-gluconate', name: 'Calcium gluconate', brand: 'Calcium gluconate 10%', cls: 'Electrolyte',
    depts: ['hd'], shape: 'vial', c1: '#dff9fb', c2: '#7ed6df', acc: '🛡️',
    nick: 'The Calcium Comeback',
    says: 'Tingling lips? Twitchy muscles? Let\'s bring your calcium back!',
    power: 'Acute symptomatic hypocalcemia in adults and children.',
    watch: [
      'Give through a secure IV line: extravasation can cause calcinosis cutis and tissue necrosis',
      'With digoxin: give slowly with ECG monitoring',
      'Monitor vitals, calcium and the ECG',
    ],
    hook: 'Calcium = muscle calm: twitchy and tingly means low Ca²⁺.',
    quiz: { q: 'Why does the label require a secure IV line for calcium gluconate?', a: 'To avoid calcinosis cutis and tissue necrosis', b: 'So it can be pushed as fast as possible' },
  },
  {
    id: 'sodium-zirconium', name: 'Sodium zirconium cyclosilicate', brand: 'Lokelma', cls: 'Potassium binder',
    depts: ['hd'], shape: 'capsule', c1: '#e8eaf6', c2: '#9fa8da', acc: '🧲',
    nick: 'The K⁺ Magnet',
    says: 'Potassium creeping up? I trap it in your gut, slow and steady.',
    power: 'Treats hyperkalemia in adults. Not for life-threatening emergencies: the label says its onset is delayed.',
    watch: [
      'Chronic hemodialysis: label starting dose is 5 g once daily on non-dialysis days',
      'Hypokalemia risk in hemodialysis patients: monitor K⁺',
      'About 400 mg sodium per 5 g: watch for edema. Separate other oral meds by at least 2 hours',
    ],
    hook: 'LoKelma Locks K⁺ in the gut: slow lock, not a rescue.',
    quiz: { q: 'Life-threatening K⁺ with ECG changes. Is Lokelma the emergency fix?', a: 'No: its label says onset is delayed, not for emergencies', b: 'Yes: it works within seconds' },
  },
  {
    id: 'calcitriol', name: 'Calcitriol', brand: 'Rocaltrol', cls: 'Active vitamin D',
    depts: ['hd'], shape: 'capsule', c1: '#ffe66d', c2: '#ffb400', acc: '☀️',
    nick: 'The Sunshine Activator',
    says: 'Kidneys can\'t activate vitamin D? I come pre-activated!',
    power: 'Secondary hyperparathyroidism & low calcium in CKD.',
    watch: [
      'High calcium',
      'Monitor Ca, phosphorus & PTH',
    ],
    hook: 'Calci-TRI-ol: fully activated vitamin D, the form sick kidneys can\'t make.',
    quiz: { q: 'Main lab risk with calcitriol:', a: 'High calcium', b: 'Low sodium' },
  },
  {
    id: 'midodrine', name: 'Midodrine', brand: 'Generic (e.g., APO-Midodrine)', cls: 'Alpha-1 agonist (oral)',
    depts: ['hd'], shape: 'capsule', c1: '#c7ecee', c2: '#535c68', acc: '🚀',
    nick: 'The Stand-Up Booster',
    says: 'Dizzy when you stand? I\'ve got your back, during the day!',
    power: 'Symptomatic orthostatic hypotension. Using it for low BP during dialysis isn\'t a labelled use: follow your orders.',
    watch: [
      'Supine hypertension: dose in the daytime when upright, the last dose 3 to 4 hours before bedtime',
      'Scalp tingling or itch, goosebumps, chills',
      'Urinary urge, retention and frequency',
    ],
    hook: 'Mido-DAY-drine: daytime only, never right before bed.',
    quiz: { q: 'When should the last daily midodrine dose be taken?', a: '3 to 4 hours before bedtime', b: 'Right at bedtime' },
  },
  {
    id: 'alteplase', name: 'Alteplase', brand: 'Cathflo', cls: 'Thrombolytic (tPA)', lib: 'alteplase-cathflo',
    depts: ['hd'], shape: 'vial', c1: '#e056fd', c2: '#be2edd', acc: '💥',
    nick: 'The Clot Buster',
    says: 'Clogged catheter? I melt that clot.',
    power: 'Cathflo: restores function to central venous access devices blocked by a clot. Activase (the systemic product) treats stroke, MI and PE.',
    watch: [
      'After the dwell, try to aspirate. If the catheter works, aspirate 4 to 5 mL of blood to remove the Cathflo',
      'Systemic alteplase (Activase) carries a major bleeding risk',
    ],
    hook: '-plase = plasminogen activator → the clot melts.',
    quiz: { q: 'After the Cathflo dwell time, you:', a: 'Aspirate it out & check flow', b: 'Flush it into the patient' },
  },

  // ───────────── ER ─────────────
  {
    id: 'epinephrine', name: 'Epinephrine', brand: 'Adrenalin · EpiPen', cls: 'Adrenergic agonist',
    depts: ['er'], shape: 'vial', c1: '#ffd23f', c2: '#ff4d5e', acc: '🦸',
    nick: 'The Superhero',
    says: 'Anaphylaxis?! Cape on. Airway OPEN!',
    power: 'Anaphylaxis: 0.3 to 0.5 mg (1 mg/mL) IM or SC into the anterolateral thigh, repeated every 5 to 10 minutes as needed. IV infusion for hypotension in septic shock.',
    watch: [
      'Tachycardia, hypertension, anxiety, tremor',
      'IM and IV preparations and doses differ: double-check',
      'ISMP Canada: high-alert as IM/SC epinephrine and as an IV adrenergic agonist',
    ],
    hook: 'EPI-c hero: thigh, IM, NOW.',
    quiz: { q: 'Best IM site for epinephrine in anaphylaxis:', a: 'Anterolateral thigh', b: 'Buttock' },
  },
  {
    id: 'albuterol', name: 'Salbutamol (albuterol)', brand: 'Ventolin', cls: 'Short-acting beta-2 agonist', lib: 'salbutamol',
    depts: ['er'], shape: 'puffer', c1: '#4cc9ff', c2: '#1b9cfc', acc: '🌬️',
    nick: 'The Breeze',
    says: 'Tight airways? Let me open the windows!',
    power: 'Rescue bronchodilator for acute bronchospasm: asthma & COPD flares.',
    watch: [
      'Shaky hands & fast heart rate',
      'Can lower potassium',
    ],
    hook: 'AL-BREEZE-terol: the rescue inhaler that opens the windows.',
    quiz: { q: 'Common side effect of albuterol:', a: 'Tremor & fast heart rate', b: 'Slow heart rate' },
  },
  {
    id: 'ondansetron', name: 'Ondansetron', brand: 'Generic · Ondissolve ODF', cls: 'Antiemetic (5-HT3)',
    depts: ['er'], shape: 'vial', c1: '#badc58', c2: '#6ab04c', acc: '🛟',
    nick: 'The Tummy Tamer',
    says: 'Barf alert? Not today.',
    power: 'Prevents & treats nausea and vomiting.',
    watch: [
      'QT prolongation',
      'Headache, constipation',
    ],
    hook: '-setron "SETs the stomach RIGHT ON." Check the QT.',
    quiz: { q: 'ECG finding to watch with ondansetron:', a: 'QT prolongation', b: 'ST elevation' },
  },
  {
    id: 'lorazepam', name: 'Lorazepam', brand: 'Generic · sublingual and injection', cls: 'Benzodiazepine',
    depts: ['er', 'mh'], shape: 'vial', c1: '#9b8cff', c2: '#5a43e0', acc: '🧠',
    nick: 'The Brain Brake',
    says: 'Seizure storm? I\'m pumping the brakes.',
    power: 'IV: status epilepticus. By mouth: anxiety disorders and short-term relief of anxiety symptoms.',
    watch: [
      'Boxed warning: with opioids, profound sedation, respiratory depression, coma and death',
      'Abuse, misuse, dependence and withdrawal reactions (boxed warning)',
      'Avoid alcohol and other CNS depressants',
    ],
    sidekick: 'Flumazenil reverses benzos (use cautiously: can trigger seizures).',
    hook: '-azepam / -azolam = benzos. "Pam calms the brain."',
    quiz: { q: 'Benzodiazepine reversal agent:', a: 'Flumazenil', b: 'Naloxone' },
  },
  {
    id: 'dextrose', name: 'Dextrose 50%', brand: 'Dextrose 50% injection', cls: 'Carbohydrate', lib: 'dextrose-50',
    depts: ['er'], shape: 'vial', c1: '#ff9ff3', c2: '#ffffff', acc: '🍬',
    nick: 'The Sugar Rush',
    says: 'Low sugar? Sweet rescue incoming!',
    power: 'Insulin-induced hypoglycemia (50% dextrose, IV).',
    watch: [
      'Hypertonic: make sure extravasation does not occur',
      'Monitor blood glucose after the dose',
      'Glucagon is also labelled for severe hypoglycemia',
    ],
    hook: 'D50 = a Dose of 50% sugar, the fastest sweet rescue.',
    quiz: { q: 'D50 is hypertonic. What does its label say about the IV site?', a: 'Make sure extravasation does not occur', b: 'Any site works: it\'s just sugar' },
  },
  {
    id: 'ketorolac', name: 'Ketorolac', brand: 'Toradol', cls: 'NSAID',
    depts: ['er'], shape: 'vial', c1: '#ffbe76', c2: '#f0932b', acc: '🩹',
    nick: 'The Ache Eraser',
    says: 'Kidney stone? I\'ll take the ouch out. No opioid needed.',
    power: 'Short-term moderate–severe pain (renal colic, injuries).',
    watch: [
      'Max 5 days total',
      'Kidney injury & GI bleeding risk',
      'Avoid with bleeding risk or kidney disease',
    ],
    hook: 'Keto-ROLL-ac rolls for 5 days max, then the kidneys pay.',
    quiz: { q: 'Maximum duration of ketorolac therapy:', a: '5 days', b: '30 days' },
  },
  {
    id: 'ceftriaxone', name: 'Ceftriaxone', brand: 'Generic injection', cls: '3rd-gen cephalosporin',
    depts: ['er'], shape: 'bag', c1: '#7bed9f', c2: '#2ed573', acc: '⚔️',
    nick: 'The Bug Blaster',
    says: 'Bacteria! Once a day, I come for you.',
    power: 'Pneumonia, meningitis, pyelonephritis, gonorrhea & more.',
    watch: [
      'Ask about allergies (small penicillin cross-reactivity)',
      'C. diff with any antibiotic',
      'Never with IV calcium in newborns',
    ],
    hook: 'CEF-TRI-axone: once a day it TRIes every bug.',
    quiz: { q: 'Before the first antibiotic dose, always check:', a: 'Allergies', b: 'Blood sugar' },
  },

  // ───────────── MENTAL HEALTH ─────────────
  // Every fact below comes from the FDA label in the Drug Library (open the buddy's "Official label").
  {
    id: 'lithium', name: 'Lithium', brand: 'Carbolith · Lithane · Lithmax', cls: 'Mood stabilizer',
    depts: ['mh'], shape: 'capsule', c1: '#b8f2e6', c2: '#2ec4b6', acc: '⚖️',
    nick: 'The Tightrope Walker',
    says: 'I keep the mood steady… but my safe zone is TINY.',
    power: 'Bipolar I disorder: acute manic or mixed episodes, and maintenance.',
    watch: [
      'Boxed warning: toxicity can happen at doses close to therapeutic levels, so monitor serum lithium',
      'Acute-phase target on the label: 0.8 to 1.2 mEq/L',
      'Avoid dehydration and sodium restriction: normal diet with salt, stay hydrated',
      'Diuretics, NSAIDs and ACE inhibitors are in the label\'s interaction section',
    ],
    sidekick: 'Severe toxicity: the label calls hemodialysis the treatment of choice.',
    hook: 'LITHium = a LITtle too much is toxic. Salt and water keep it in balance.',
    quiz: { q: 'Your client on lithium has had vomiting and diarrhea all day. What does the label tell you to watch for?', a: 'Lithium toxicity: dehydration raises the risk', b: 'Nothing: lithium isn\'t affected by fluids' },
  },
  {
    id: 'clozapine', name: 'Clozapine', brand: 'Clozaril', cls: 'Atypical antipsychotic',
    depts: ['mh'], shape: 'capsule', c1: '#ffd6a5', c2: '#ff9f1c', acc: '🩸',
    nick: 'The Last Resort',
    says: 'When nothing else works, call me… but check my blood first!',
    power: 'Treatment-resistant schizophrenia; also lowers the risk of recurrent suicidal behaviour in schizophrenia or schizoaffective disorder.',
    watch: [
      'Boxed warning: severe neutropenia. Get a baseline ANC before starting',
      'Not recommended to start if baseline ANC is below 1500/µL',
      'Orthostatic hypotension, bradycardia, syncope; seizures; myocarditis and cardiomyopathy',
      'Fever: evaluate for infection, neutropenia and NMS. Severe GI hypomotility can occur',
    ],
    hook: 'CLOZapine: CLOSE watch on the blood counts (ANC).',
    quiz: { q: 'Before the first clozapine dose, which lab does the label require?', a: 'Baseline absolute neutrophil count (ANC)', b: 'Serum lithium level' },
  },
  {
    id: 'haloperidol', name: 'Haloperidol', brand: 'Generic tablets and injection', cls: 'Typical antipsychotic',
    depts: ['mh'], shape: 'vial', c1: '#cdb4db', c2: '#7b2cbf', acc: '🎧',
    nick: 'The Static Cutter',
    says: 'Voices too loud? I turn down the static.',
    power: 'Manifestations of psychotic disorders; tics of Tourette\'s disorder.',
    watch: [
      'Sudden death, QT prolongation and torsades de pointes have been reported',
      'Neuroleptic malignant syndrome (NMS) is potentially fatal',
      'Tardive dyskinesia: involuntary movements that may be irreversible',
      'Boxed warning: increased mortality in elderly patients with dementia-related psychosis',
    ],
    sidekick: 'Drug-induced EPS (not tardive dyskinesia): benztropine\'s label covers this.',
    hook: 'HALo-peridol puts a HALO of quiet on psychosis. Watch the QT.',
    quiz: { q: 'Which ECG finding does the haloperidol label warn about?', a: 'QT prolongation and torsades de pointes', b: 'ST elevation' },
  },
  {
    id: 'olanzapine', name: 'Olanzapine', brand: 'Zyprexa', cls: 'Atypical antipsychotic',
    depts: ['mh'], shape: 'capsule', c1: '#ffe5ec', c2: '#ff8fab', acc: '🍩',
    nick: 'The Sweet Tooth',
    says: 'I calm the storm… but I might raise the sugar!',
    power: 'Schizophrenia and bipolar I disorder (oral).',
    watch: [
      'Metabolic changes: hyperglycemia, dyslipidemia and weight gain',
      'Hyperglycemia can be extreme, with ketoacidosis or hyperosmolar coma',
      'Boxed warning: increased mortality in elderly patients with dementia-related psychosis',
      'Long-acting injection (Relprevv): observe at least 3 hours after each injection for sedation or delirium',
    ],
    hook: 'OLANZApine: OH LA LA, watch the sugar and the scale.',
    quiz: { q: 'Your client on olanzapine is drinking and urinating more than usual. What should you think of?', a: 'Hyperglycemia: a labelled metabolic effect', b: 'Expected: nothing to report' },
  },
  {
    id: 'sertraline', name: 'Sertraline', brand: 'Zoloft', cls: 'SSRI antidepressant',
    depts: ['mh'], shape: 'capsule', c1: '#a0e7e5', c2: '#3a86ff', acc: '🌤️',
    nick: 'The Sunrise',
    says: 'Give me a few weeks and I\'ll help the clouds lift.',
    power: 'Major depressive disorder, OCD, panic disorder, PTSD, social anxiety disorder, PMDD.',
    watch: [
      'Boxed warning: suicidal thoughts and behaviours in children and young adults. Monitor for worsening',
      'Contraindicated with MAOIs, or within 14 days of stopping one (including linezolid and IV methylene blue)',
      'Serotonin syndrome: agitation, tachycardia, hyperthermia, tremor, rigidity',
      'Bleeding risk is higher with ASA, NSAIDs, warfarin and other anticoagulants',
    ],
    hook: '-pram, -tine, -line: SSRI family. "Sertra-LINE lifts the low LINE."',
    quiz: { q: 'A client on sertraline gets a new order for linezolid. What does the label say?', a: 'Contraindicated: serotonin syndrome risk. Clarify the order', b: 'No problem: they\'re different classes' },
  },
  {
    id: 'benztropine', name: 'Benztropine', brand: 'Generic (e.g., PDP-Benztropine)', cls: 'Anticholinergic',
    depts: ['mh'], shape: 'capsule', c1: '#caffbf', c2: '#38b000', acc: '🕺',
    nick: 'The Un-Stiffener',
    says: 'Stiff, shaky, twisty? Let\'s loosen you up.',
    power: 'Drug-induced extrapyramidal disorders, except tardive dyskinesia; add-on for parkinsonism.',
    watch: [
      'Not for tardive dyskinesia',
      'Heat intolerance: hyperthermia and heat stroke (sometimes fatal) with phenothiazines or TCAs',
      'Paralytic ileus: have clients report GI complaints and fever promptly',
    ],
    hook: 'BENZ-tropine: a smooth BENZ ride for stiff muscles (EPS).',
    quiz: { q: 'A client on haloperidol and benztropine feels very hot on a summer outing. Why does it matter?', a: 'Benztropine impairs sweating: risk of heat stroke', b: 'It doesn\'t: benztropine lowers temperature' },
  },
  {
    id: 'buprenorphine-naloxone', name: 'Buprenorphine / naloxone', brand: 'Suboxone', cls: 'Partial opioid agonist + antagonist',
    depts: ['mh'], shape: 'capsule', c1: '#ffb4a2', c2: '#e5989b', acc: '🌱',
    nick: 'The Fresh Start',
    says: 'Under the tongue, once a day: let\'s get your life back.',
    power: 'Maintenance treatment of opioid dependence, alongside counselling and psychosocial support.',
    watch: [
      'Start induction only with objective, clear signs of withdrawal, or it can precipitate withdrawal',
      'Life-threatening respiratory depression, especially with benzodiazepines or other CNS depressants',
      'The label advises offering an overdose reversal agent such as naloxone',
      'Store out of children\'s sight and reach',
    ],
    hook: 'Bup sits on the receptor like a placeholder, and naloxone guards the door.',
    quiz: { q: 'When should the first buprenorphine/naloxone dose be given?', a: 'When there are objective, clear signs of withdrawal', b: 'Right after the last opioid dose' },
    lib: 'buprenorphine-naloxone',
  },
  {
    id: 'thiamine', name: 'Thiamine', brand: 'Vitamin B1', cls: 'Vitamin',
    depts: ['mh', 'er'], shape: 'vial', c1: '#fff3b0', c2: '#e09f3e', acc: '🧠',
    nick: 'The Brain Fuel',
    says: 'Before the sugar, give the brain its B1!',
    power: 'Thiamine deficiency and beriberi; used IV in Wernicke-Korsakoff syndrome.',
    watch: [
      'If thiamine status is marginal and dextrose is running, the label advises thiamine to avoid precipitating heart failure',
      'Serious hypersensitivity or anaphylaxis can occur, especially after repeated injections',
      'Be ready to treat anaphylaxis',
    ],
    hook: 'THIamine before THE sugar.',
    quiz: { q: 'A malnourished client is starting IV dextrose. What does the thiamine label advise?', a: 'Give thiamine with the dextrose fluids', b: 'Hold thiamine until they\'re eating' },
  },
];

export const MED: Record<string, Med> = Object.fromEntries(MEDS.map((m) => [m.id, m]));
