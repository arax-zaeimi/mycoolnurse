// Med Buddies: every medication is a character.
// Personality = what it does. Superpower = purpose. Watch out = nursing checks.
// Sidekick = antidote / rescue. Hook = a memory trick for the name.
// Educational content: always follow orders, references and facility protocol.

export type DeptId = 'icu' | 'ccu' | 'hd' | 'er';
export type Shape = 'capsule' | 'vial' | 'bag' | 'puffer';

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
}

export const MEDS: Med[] = [
  // ───────────── ICU ─────────────
  {
    id: 'norepinephrine', name: 'Norepinephrine', brand: 'Levophed', cls: 'Vasopressor',
    depts: ['icu'], shape: 'bag', c1: '#ff6b6b', c2: '#ffd23f', acc: '💪',
    nick: 'The Squeezer',
    says: 'I squeeze the vessels and push that pressure UP!',
    power: 'Raises blood pressure in shock (like septic shock). Common target: MAP ≥ 65.',
    watch: [
      'Central line preferred: a leak (extravasation) can kill tissue',
      'Titrate to MAP; watch for arrhythmias',
      'Check fingers & toes for cold, mottled skin',
    ],
    sidekick: 'Leaked into tissue? Phentolamine is the rescue.',
    hook: 'Levophed → "LEVel up the pressure."',
    quiz: { q: 'The IV site turns cold & pale during the drip. First move?', a: 'Stop the infusion & call: phentolamine rescue', b: 'Speed it up so it finishes faster' },
  },
  {
    id: 'propofol', name: 'Propofol', brand: 'Diprivan', cls: 'Sedative-hypnotic',
    depts: ['icu'], shape: 'bag', c1: '#f6f1e7', c2: '#9ad0ff', acc: '😴',
    nick: 'Milk of Amnesia',
    says: 'Sweet dreams on the vent… but I don\'t do pain!',
    power: 'Fast-on, fast-off sedation for ventilated patients. Wears off quickly for neuro checks.',
    watch: [
      'Low BP & breathing depression',
      'Lipid emulsion: strict aseptic technique, change tubing per policy (often q12h)',
      'Watch triglycerides; it gives NO pain relief',
    ],
    hook: 'White like milk and puts you to sleep: the "milk of amnesia."',
    quiz: { q: 'Does propofol treat pain?', a: 'No: pair it with an analgesic like fentanyl', b: 'Yes: no opioid needed' },
  },
  {
    id: 'fentanyl', name: 'Fentanyl', brand: 'Sublimaze', cls: 'Opioid analgesic',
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
    id: 'insulin', name: 'Insulin Regular', brand: 'Humulin R / Novolin R', cls: 'Short-acting insulin',
    depts: ['icu'], shape: 'vial', c1: '#ffb347', c2: '#ff7b54', acc: '🔑',
    nick: 'The Key Master',
    says: 'I unlock cells so sugar gets in, and I drag potassium in too!',
    power: 'Lowers blood glucose: DKA, severe hyperglycemia. The classic IV insulin drip.',
    watch: [
      'Hypoglycemia: glucose checks often (hourly on a drip)',
      'Potassium drops: in DKA, K⁺ should be ≥ 3.3 before starting',
      'Only regular insulin runs as the standard IV drip',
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
    id: 'heparin', name: 'Heparin', brand: 'Heparin sodium', cls: 'Anticoagulant',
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
    id: 'pantoprazole', name: 'Pantoprazole', brand: 'Protonix', cls: 'Proton pump inhibitor',
    depts: ['icu'], shape: 'vial', c1: '#ffd23f', c2: '#ff9f1c', acc: '🧯',
    nick: 'The Fire Marshal',
    says: 'I shut down the acid pumps. Stomach stays calm.',
    power: 'Stress-ulcer prophylaxis in critically ill patients, GI bleeds, GERD.',
    watch: [
      'Long-term: C. diff, pneumonia risk',
      'Low magnesium & bone loss with long use',
    ],
    hook: '-prazole = "PRAZ the pump OFF" (proton pump inhibitor).',
    quiz: { q: 'A drug ending in -prazole is a:', a: 'Proton pump inhibitor', b: 'Beta blocker' },
  },
  {
    id: 'naloxone', name: 'Naloxone', brand: 'Narcan', cls: 'Opioid antagonist',
    depts: ['icu', 'er'], shape: 'vial', c1: '#4cc9ff', c2: '#1d6fd1', acc: '⏰',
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
    power: 'Relieves angina / ischemic chest pain by dilating vessels (lowers preload).',
    watch: [
      'Hold if SBP < 90: it drops BP fast',
      'NO if sildenafil/tadalafil (PDE-5) taken recently',
      'Headache is common; SL q5 min, max 3 doses',
    ],
    hook: 'Nitro opens the highway: 3 doses, 5 minutes apart, keep SBP ≥ 90.',
    quiz: { q: 'Before giving nitro, always ask about:', a: 'Recent sildenafil (Viagra) use', b: 'Recent coffee' },
  },
  {
    id: 'aspirin', name: 'Aspirin', brand: 'ASA', cls: 'Antiplatelet',
    depts: ['ccu'], shape: 'capsule', c1: '#ffffff', c2: '#dfe6ff', acc: '✋',
    nick: 'The Un-Sticker',
    says: 'Platelets? No clumping together on my watch.',
    power: 'Suspected MI/ACS: chewed early (162–325 mg) to slow clot growth.',
    watch: [
      'Bleeding & GI ulcers',
      'Ask about allergy & active bleeding',
    ],
    hook: '"Chew it, don\'t slow it": chewed works faster in an MI.',
    quiz: { q: 'In a suspected MI, aspirin should be:', a: 'Chewed', b: 'Swallowed whole, slowly' },
  },
  {
    id: 'metoprolol', name: 'Metoprolol', brand: 'Lopressor / Toprol-XL', cls: 'Beta-1 blocker',
    depts: ['ccu'], shape: 'capsule', c1: '#74b9ff', c2: '#0984e3', acc: '🧘',
    nick: 'The Chill Coach',
    says: 'Slow down, heart. Deep breath. You got this.',
    power: 'Lowers heart rate & BP: post-MI, hypertension, AFib rate control, heart failure.',
    watch: [
      'Check HR & BP first: hold parameters are commonly HR < 60 or SBP < 100 (follow orders)',
      'Can mask signs of hypoglycemia',
      'Don\'t stop abruptly: rebound tachycardia',
    ],
    hook: '-olol = "LOL, chill heart." Check the pulse first.',
    quiz: { q: 'Apical HR is 48 before metoprolol. You:', a: 'Hold it & notify the provider', b: 'Give it, it will help' },
  },
  {
    id: 'amiodarone', name: 'Amiodarone', brand: 'Nexterone / Pacerone', cls: 'Antiarrhythmic',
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
    id: 'adenosine', name: 'Adenosine', brand: 'Adenocard', cls: 'Antiarrhythmic (AV nodal)',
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
    id: 'atropine', name: 'Atropine', brand: 'AtroPen', cls: 'Anticholinergic',
    depts: ['ccu'], shape: 'vial', c1: '#ff7675', c2: '#d63031', acc: '🏎️',
    nick: 'The Accelerator',
    says: 'Heart too slow? I hit the gas!',
    power: 'Symptomatic bradycardia: 1 mg IV every 3–5 min (max 3 mg).',
    watch: [
      'Tachycardia',
      'Dry mouth, urinary retention, blurred vision',
      'Confusion in older adults',
    ],
    hook: '"Dry as a bone, red as a beet, hot as a hare": classic anticholinergic effects.',
    quiz: { q: 'Atropine dose for symptomatic bradycardia:', a: '1 mg IV, repeat q3–5 min (max 3 mg)', b: '0.1 mg once' },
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
    id: 'digoxin', name: 'Digoxin', brand: 'Lanoxin', cls: 'Cardiac glycoside',
    depts: ['ccu'], shape: 'capsule', c1: '#a29bfe', c2: '#6c5ce7', acc: '🧤',
    nick: 'The Foxglove Classic',
    says: 'Stronger squeeze, slower beat. Old school, still cool.',
    power: 'Heart failure (stronger contraction) & AFib rate control.',
    watch: [
      'Apical pulse a full minute: hold if < 60',
      'Toxicity: nausea, vomiting, yellow-green halos, arrhythmias',
      'Low K⁺ makes toxicity more likely',
    ],
    sidekick: 'Toxic? Digoxin immune fab (DigiFab).',
    hook: '"DIG for the pulse": 1 full minute apical before every dose.',
    quiz: { q: 'On digoxin: nauseous & seeing yellow halos. Think:', a: 'Digoxin toxicity', b: 'A harmless side effect' },
  },

  // ───────────── HEMODIALYSIS ─────────────
  {
    id: 'epoetin', name: 'Epoetin alfa', brand: 'Epogen / Procrit / Retacrit', cls: 'ESA (red-cell stimulator)',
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
    id: 'sevelamer', name: 'Sevelamer', brand: 'Renvela', cls: 'Phosphate binder',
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
    nick: 'The Heart Shield',
    says: 'Potassium going wild? I guard the heart while others pull it down.',
    power: 'Severe hyperkalemia with ECG changes: stabilizes the heart. Also treats low calcium.',
    watch: [
      'It does NOT lower K⁺: it buys time',
      'Give slowly with ECG monitoring',
      'Caution with digoxin; irritating to veins',
    ],
    hook: 'Calcium = Cardiac armor. Shield first, then remove the K⁺.',
    quiz: { q: 'In hyperkalemia, calcium gluconate:', a: 'Protects the heart, doesn\'t lower K⁺', b: 'Removes potassium from the body' },
  },
  {
    id: 'calcitriol', name: 'Calcitriol', brand: 'Rocaltrol / Calcijex', cls: 'Active vitamin D',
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
    id: 'midodrine', name: 'Midodrine', brand: 'ProAmatine (generic)', cls: 'Alpha-1 agonist (oral)',
    depts: ['hd'], shape: 'capsule', c1: '#c7ecee', c2: '#535c68', acc: '🚀',
    nick: 'The Pre-Game Booster',
    says: 'Take me before the run and your BP won\'t crash!',
    power: 'Prevents BP drops during dialysis & orthostatic hypotension.',
    watch: [
      'Supine hypertension: not right before lying flat / bedtime',
      'Goosebumps, scalp tingling',
      'Urinary retention',
    ],
    hook: 'Mido-DRINE: take it before the DRAIN (dialysis), never at bedtime.',
    quiz: { q: 'Best timing for midodrine on a dialysis day:', a: '~15–30 min before dialysis', b: 'Right at bedtime' },
  },
  {
    id: 'alteplase', name: 'Alteplase', brand: 'Cathflo Activase', cls: 'Thrombolytic (tPA)',
    depts: ['hd'], shape: 'vial', c1: '#e056fd', c2: '#be2edd', acc: '💥',
    nick: 'The Clot Buster',
    says: 'Clogged catheter? I melt that clot.',
    power: 'Restores flow in clotted central / dialysis catheters (a small dose dwells in the lumen).',
    watch: [
      'After the dwell, ASPIRATE it out: don\'t flush it in',
      'Big systemic doses (stroke/PE) = major bleeding risk',
    ],
    hook: '-plase = plasminogen activator → the clot melts.',
    quiz: { q: 'After the Cathflo dwell time, you:', a: 'Aspirate it out & check flow', b: 'Flush it into the patient' },
  },

  // ───────────── ER ─────────────
  {
    id: 'epinephrine', name: 'Epinephrine', brand: 'EpiPen / Adrenalin', cls: 'Adrenergic agonist',
    depts: ['er'], shape: 'vial', c1: '#ffd23f', c2: '#ff4d5e', acc: '🦸',
    nick: 'The Superhero',
    says: 'Anaphylaxis?! Cape on. Airway OPEN!',
    power: 'Anaphylaxis: IM 0.3–0.5 mg (1 mg/mL) in the thigh. Cardiac arrest: 1 mg IV q3–5 min.',
    watch: [
      'Tachycardia, hypertension, anxiety',
      'Double-check concentration: IM vs IV forms differ',
      'Repeat IM every 5–15 min if needed',
    ],
    hook: 'EPI-c hero: thigh, IM, NOW.',
    quiz: { q: 'Best IM site for epinephrine in anaphylaxis:', a: 'Anterolateral thigh', b: 'Buttock' },
  },
  {
    id: 'albuterol', name: 'Albuterol', brand: 'ProAir / Ventolin', cls: 'Short-acting beta-2 agonist',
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
    id: 'ondansetron', name: 'Ondansetron', brand: 'Zofran', cls: 'Antiemetic (5-HT3)',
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
    id: 'lorazepam', name: 'Lorazepam', brand: 'Ativan', cls: 'Benzodiazepine',
    depts: ['er'], shape: 'vial', c1: '#9b8cff', c2: '#5a43e0', acc: '🧠',
    nick: 'The Brain Brake',
    says: 'Seizure storm? I\'m pumping the brakes.',
    power: 'Status epilepticus, severe anxiety/agitation, alcohol withdrawal.',
    watch: [
      'Respiratory depression & sedation',
      'Hypotension; fall risk',
    ],
    sidekick: 'Flumazenil reverses benzos (use cautiously: can trigger seizures).',
    hook: '-azepam / -azolam = benzos. "Pam calms the brain."',
    quiz: { q: 'Benzodiazepine reversal agent:', a: 'Flumazenil', b: 'Naloxone' },
  },
  {
    id: 'dextrose', name: 'Dextrose 50%', brand: 'D50', cls: 'Carbohydrate',
    depts: ['er'], shape: 'vial', c1: '#ff9ff3', c2: '#ffffff', acc: '🍬',
    nick: 'The Sugar Rush',
    says: 'Low sugar? Sweet rescue incoming!',
    power: 'Severe hypoglycemia when the patient can\'t safely take sugar by mouth.',
    watch: [
      'Vesicant: confirm a good IV with blood return',
      'Recheck glucose in ~15 min',
      'No IV access? Glucagon IM',
    ],
    hook: 'D50 = a Dose of 50% sugar, the fastest sweet rescue.',
    quiz: { q: 'Before pushing D50, confirm:', a: 'IV is patent with blood return', b: 'Patient ate recently' },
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
    id: 'ceftriaxone', name: 'Ceftriaxone', brand: 'Rocephin', cls: '3rd-gen cephalosporin',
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
];

export const MED: Record<string, Med> = Object.fromEntries(MEDS.map((m) => [m.id, m]));

export interface Vital { k: string; v: string; bad?: boolean }

export interface Case {
  id: string;
  med: string;
  dept: DeptId;
  icon: string;
  title: string;
  story: string;
  vitals: Vital[];
  notWith?: string[];
}

export const CASES: Case[] = [
  // ICU
  { id: 'icu-sepsis', med: 'norepinephrine', dept: 'icu', icon: '📉', title: 'Septic shock!',
    story: '30 mL/kg of fluids in, but the BP is still tanking. Team wants pressure support NOW.',
    vitals: [{ k: 'BP', v: '78/42', bad: true }, { k: 'MAP', v: '54', bad: true }, { k: 'HR', v: '122', bad: true }],
    notWith: ['vancomycin'] },
  { id: 'icu-sepsis2', med: 'norepinephrine', dept: 'icu', icon: '🩸', title: 'Still crashing',
    story: 'Pneumonia sepsis. 3 L of fluid later, MAP won\'t budge and lactate is climbing.',
    vitals: [{ k: 'MAP', v: '58', bad: true }, { k: 'Lactate', v: '4.1', bad: true }, { k: 'HR', v: '118', bad: true }],
    notWith: ['vancomycin'] },
  { id: 'icu-sed', med: 'propofol', dept: 'icu', icon: '😵', title: 'Fighting the vent',
    story: 'Intubated, pain already controlled with fentanyl, but still bucking the vent. Needs sedation that wears off fast for neuro checks.',
    vitals: [{ k: 'RASS', v: '+2', bad: true }, { k: 'CPOT', v: '1' }, { k: 'BP', v: '128/76' }],
    notWith: ['fentanyl'] },
  { id: 'icu-sed2', med: 'propofol', dept: 'icu', icon: '🌙', title: 'Sedation vacation',
    story: 'Team wants a sedative they can switch off each morning for a quick neuro exam. Pain is controlled.',
    vitals: [{ k: 'RASS', v: '+1', bad: true }, { k: 'TG', v: '140' }, { k: 'BP', v: '132/80' }],
    notWith: ['fentanyl'] },
  { id: 'icu-pain', med: 'fentanyl', dept: 'icu', icon: '😣', title: 'Pain on the vent',
    story: 'Post-op belly, intubated. Grimacing and tensing; HR & BP spike every time you turn them.',
    vitals: [{ k: 'CPOT', v: '6/8', bad: true }, { k: 'HR', v: '112', bad: true }, { k: 'BP', v: '162/94', bad: true }] },
  { id: 'icu-dka', med: 'insulin', dept: 'icu', icon: '🍭', title: 'DKA',
    story: 'Fruity breath, Kussmaul breathing. Fluids are running, K⁺ is OK. Time to start the drip.',
    vitals: [{ k: 'Glucose', v: '540', bad: true }, { k: 'pH', v: '7.12', bad: true }, { k: 'K⁺', v: '4.5' }] },
  { id: 'icu-mrsa', med: 'vancomycin', dept: 'icu', icon: '🦠', title: 'MRSA in the blood',
    story: 'Spiking fevers. Blood cultures just called: MRSA.',
    vitals: [{ k: 'Temp', v: '39.4°C', bad: true }, { k: 'WBC', v: '18.2', bad: true }, { k: 'HR', v: '108', bad: true }] },
  { id: 'icu-pe', med: 'heparin', dept: 'icu', icon: '🫁', title: 'New PE',
    story: 'CT confirms a pulmonary embolism. BP stable, no bleeding. Order: weight-based drip.',
    vitals: [{ k: 'SpO₂', v: '91%', bad: true }, { k: 'HR', v: '104', bad: true }, { k: 'Plt', v: '240' }] },
  { id: 'icu-sup', med: 'pantoprazole', dept: 'icu', icon: '🔥', title: 'Protect that stomach',
    story: 'Day 3 on the ventilator, NPO, on pressors. Needs stress-ulcer prophylaxis.',
    vitals: [{ k: 'Vent', v: 'Day 3' }, { k: 'NPO', v: 'Yes' }, { k: 'Hgb', v: '10.8' }] },
  { id: 'icu-od', med: 'naloxone', dept: 'icu', icon: '😴', title: 'Too much opioid',
    story: 'Post-op on a morphine PCA. Pinpoint pupils, barely rousable.',
    vitals: [{ k: 'RR', v: '6', bad: true }, { k: 'SpO₂', v: '84%', bad: true }, { k: 'Pupils', v: 'Pinpoint', bad: true }] },

  // CCU
  { id: 'ccu-angina', med: 'nitroglycerin', dept: 'ccu', icon: '💢', title: 'Crushing chest pain',
    story: 'Pain 7/10. Aspirin already chewed. No Viagra or similar meds. BP is solid.',
    vitals: [{ k: 'Pain', v: '7/10', bad: true }, { k: 'BP', v: '148/90' }, { k: 'HR', v: '96' }],
    notWith: ['aspirin'] },
  { id: 'ccu-angina2', med: 'nitroglycerin', dept: 'ccu', icon: '🫀', title: 'Angina at rest',
    story: 'Chest tightness while resting in bed. BP 156/94, no PDE-5 meds. Needs an SL tablet now.',
    vitals: [{ k: 'Pain', v: '6/10', bad: true }, { k: 'BP', v: '156/94', bad: true }, { k: 'HR', v: '88' }],
    notWith: ['aspirin'] },
  { id: 'ccu-stemi', med: 'aspirin', dept: 'ccu', icon: '⚡', title: 'STEMI alert',
    story: 'Chest pain for 20 min, ST elevation on ECG. No allergies, no bleeding. First med to CHEW?',
    vitals: [{ k: 'ECG', v: 'STEMI', bad: true }, { k: 'BP', v: '138/84' }, { k: 'Pain', v: '8/10', bad: true }],
    notWith: ['nitroglycerin'] },
  { id: 'ccu-postmi', med: 'metoprolol', dept: 'ccu', icon: '🏃', title: 'Racing after MI',
    story: 'Post-MI day 2, tachy and hypertensive. Order: start a beta-1 blocker.',
    vitals: [{ k: 'HR', v: '104', bad: true }, { k: 'BP', v: '146/92', bad: true }, { k: 'Lungs', v: 'Clear' }],
    notWith: ['amiodarone', 'digoxin'] },
  { id: 'ccu-vt', med: 'amiodarone', dept: 'ccu', icon: '〰️', title: 'VT with a pulse',
    story: 'Wide-complex tachycardia, stable, talking to you. Cardiology wants an antiarrhythmic infusion.',
    vitals: [{ k: 'HR', v: '168', bad: true }, { k: 'BP', v: '112/70' }, { k: 'QRS', v: 'Wide', bad: true }],
    notWith: ['adenosine', 'metoprolol'] },
  { id: 'ccu-svt', med: 'adenosine', dept: 'ccu', icon: '🔁', title: 'SVT!',
    story: 'Narrow, regular, super fast rhythm. Vagal maneuvers failed. BP is OK.',
    vitals: [{ k: 'HR', v: '192', bad: true }, { k: 'BP', v: '118/76' }, { k: 'QRS', v: 'Narrow' }],
    notWith: ['amiodarone', 'metoprolol'] },
  { id: 'ccu-brady', med: 'atropine', dept: 'ccu', icon: '🐢', title: 'Slow & dizzy',
    story: 'Sinus brady. Dizzy, pale, sweaty and hypotensive.',
    vitals: [{ k: 'HR', v: '38', bad: true }, { k: 'BP', v: '84/50', bad: true }, { k: 'Rhythm', v: 'Sinus brady' }] },
  { id: 'ccu-chf', med: 'furosemide', dept: 'ccu', icon: '🌊', title: 'Drowning in fluid',
    story: 'HF flare: crackles in both lungs, +3 kg overnight, can\'t lie flat.',
    vitals: [{ k: 'SpO₂', v: '88%', bad: true }, { k: 'Weight', v: '+3 kg', bad: true }, { k: 'K⁺', v: '4.2' }],
    notWith: ['nitroglycerin'] },
  { id: 'ccu-chf2', med: 'furosemide', dept: 'ccu', icon: '🦶', title: 'Swollen & puffy',
    story: 'Heart failure patient: +2.5 kg since yesterday, pitting edema to the knees, short of breath.',
    vitals: [{ k: 'Edema', v: '3+', bad: true }, { k: 'Weight', v: '+2.5 kg', bad: true }, { k: 'BP', v: '134/82' }],
    notWith: ['nitroglycerin'] },
  { id: 'ccu-afhf', med: 'digoxin', dept: 'ccu', icon: '💓', title: 'Weak squeeze + AFib',
    story: 'Chronic HF with AFib. BP too soft for more beta blocker. Cardiology adds an oral med for squeeze + rate.',
    vitals: [{ k: 'EF', v: '25%', bad: true }, { k: 'HR', v: '112 AFib', bad: true }, { k: 'K⁺', v: '4.4' }],
    notWith: ['metoprolol', 'amiodarone'] },

  // HD
  { id: 'hd-circuit', med: 'heparin', dept: 'hd', icon: '🔄', title: 'Starting the run',
    story: 'Patient is on the machine. The circuit needs anticoagulation so the filter doesn\'t clot.',
    vitals: [{ k: 'Access', v: 'AV fistula' }, { k: 'Plt', v: '210' }, { k: 'Bleeding', v: 'None' }] },
  { id: 'hd-anemia', med: 'epoetin', dept: 'hd', icon: '🥱', title: 'Tired all the time',
    story: 'CKD on dialysis, exhausted. Iron stores are fine; the kidneys just aren\'t making EPO.',
    vitals: [{ k: 'Hgb', v: '8.9', bad: true }, { k: 'Ferritin', v: '420' }, { k: 'BP', v: '138/80' }],
    notWith: ['iron-sucrose'] },
  { id: 'hd-iron', med: 'iron-sucrose', dept: 'hd', icon: '🪫', title: 'Empty iron tank',
    story: 'Already on epoetin but Hgb won\'t rise. Iron studies are low.',
    vitals: [{ k: 'Hgb', v: '9.2', bad: true }, { k: 'Ferritin', v: '80', bad: true }, { k: 'TSAT', v: '14%', bad: true }],
    notWith: ['epoetin'] },
  { id: 'hd-phos', med: 'sevelamer', dept: 'hd', icon: '🍕', title: 'Phosphorus party',
    story: 'Itchy skin, phosphorus sky-high. Lunch tray is arriving.',
    vitals: [{ k: 'Phos', v: '7.8', bad: true }, { k: 'Ca', v: '9.4' }, { k: 'Itch', v: 'Yes', bad: true }] },
  { id: 'hd-hyperk', med: 'calcium-gluconate', dept: 'hd', icon: '⚠️', title: 'Peaked T waves!',
    story: 'Missed two sessions. K⁺ is critical and the T waves look like tents. Protect the heart FIRST.',
    vitals: [{ k: 'K⁺', v: '7.1', bad: true }, { k: 'ECG', v: 'Peaked T', bad: true }, { k: 'HR', v: '58' }] },
  { id: 'hd-pth', med: 'calcitriol', dept: 'hd', icon: '🦴', title: 'PTH through the roof',
    story: 'Secondary hyperparathyroidism. Calcium low-normal, phosphorus controlled.',
    vitals: [{ k: 'PTH', v: '780', bad: true }, { k: 'Ca', v: '8.4' }, { k: 'Phos', v: '4.6' }] },
  { id: 'hd-idh', med: 'midodrine', dept: 'hd', icon: '📉', title: 'Crashes every run',
    story: 'BP crashes mid-dialysis EVERY session. Need an oral med before the next run to prevent it.',
    vitals: [{ k: 'BP mid-run', v: '82/50', bad: true }, { k: 'Pre-BP', v: '112/68' }, { k: 'Cramps', v: 'Yes', bad: true }] },
  { id: 'hd-cath', med: 'alteplase', dept: 'hd', icon: '🚫', title: 'Clogged catheter',
    story: 'Tunneled dialysis catheter won\'t draw back. Sluggish, clotted lumen.',
    vitals: [{ k: 'Flow', v: 'Poor', bad: true }, { k: 'Blood return', v: 'None', bad: true }, { k: 'Line', v: 'Tunneled' }] },

  // ER
  { id: 'er-ana', med: 'epinephrine', dept: 'er', icon: '🐝', title: 'Bee sting gone bad',
    story: 'Lips swelling, hives everywhere, wheezing, BP dropping. Anaphylaxis!',
    vitals: [{ k: 'BP', v: '84/50', bad: true }, { k: 'SpO₂', v: '90%', bad: true }, { k: 'Skin', v: 'Hives', bad: true }],
    notWith: ['albuterol'] },
  { id: 'er-ana2', med: 'epinephrine', dept: 'er', icon: '🥜', title: 'Peanut panic',
    story: 'Ate a cookie with peanuts. Throat tight, stridor, hives. Needs the first-line med NOW.',
    vitals: [{ k: 'Stridor', v: 'Yes', bad: true }, { k: 'HR', v: '128', bad: true }, { k: 'BP', v: '92/58', bad: true }],
    notWith: ['albuterol'] },
  { id: 'er-od', med: 'naloxone', dept: 'er', icon: '💉', title: 'Found down',
    story: 'Brought in by friends. Pinpoint pupils, needle in pocket, barely breathing.',
    vitals: [{ k: 'RR', v: '4', bad: true }, { k: 'SpO₂', v: '78%', bad: true }, { k: 'GCS', v: '6', bad: true }] },
  { id: 'er-asthma', med: 'albuterol', dept: 'er', icon: '😮‍💨', title: 'Asthma flare',
    story: 'Wheezing, speaking in short phrases. No hives, no swelling: just tight airways.',
    vitals: [{ k: 'SpO₂', v: '91%', bad: true }, { k: 'RR', v: '28', bad: true }, { k: 'Peak flow', v: '45%', bad: true }],
    notWith: ['epinephrine'] },
  { id: 'er-vomit', med: 'ondansetron', dept: 'er', icon: '🤮', title: 'Can\'t stop vomiting',
    story: 'Gastroenteritis, vomited 6 times. QTc is normal.',
    vitals: [{ k: 'Vomits', v: '×6', bad: true }, { k: 'QTc', v: '420' }, { k: 'HR', v: '102', bad: true }] },
  { id: 'er-seizure', med: 'lorazepam', dept: 'er', icon: '🌩️', title: 'Seizing!',
    story: 'Seizing for 6 minutes and counting. IV in place. Status epilepticus!',
    vitals: [{ k: 'Seizure', v: '6 min', bad: true }, { k: 'SpO₂', v: '89%', bad: true }, { k: 'Glucose', v: '112' }] },
  { id: 'er-hypo', med: 'dextrose', dept: 'er', icon: '🥴', title: 'Sweaty & confused',
    story: 'Known diabetic, diaphoretic, confused, can\'t swallow safely. IV is in.',
    vitals: [{ k: 'Glucose', v: '38', bad: true }, { k: 'GCS', v: '12', bad: true }, { k: 'HR', v: '110', bad: true }] },
  { id: 'er-stone', med: 'ketorolac', dept: 'er', icon: '🪨', title: 'Kidney stone',
    story: 'Writhing with flank pain 9/10. Normal kidney function, no bleeding history.',
    vitals: [{ k: 'Pain', v: '9/10', bad: true }, { k: 'Cr', v: '0.9' }, { k: 'Urine', v: 'Blood +' }] },
  { id: 'er-pna', med: 'ceftriaxone', dept: 'er', icon: '🤒', title: 'Pneumonia',
    story: 'Fever, productive cough, CXR shows a right lower lobe infiltrate. No allergies. Being admitted.',
    vitals: [{ k: 'Temp', v: '38.9°C', bad: true }, { k: 'SpO₂', v: '92%', bad: true }, { k: 'CXR', v: 'RLL', bad: true }] },
];

export const PATIENTS = [
  { name: 'Gary', age: 67, emoji: '👴' }, { name: 'Maria', age: 54, emoji: '👩' },
  { name: 'Kwame', age: 71, emoji: '👨🏿‍🦳' }, { name: 'Yuki', age: 45, emoji: '👩🏻' },
  { name: 'Fatima', age: 62, emoji: '🧕' }, { name: 'Tom', age: 80, emoji: '👨‍🦳' },
  { name: 'Priya', age: 38, emoji: '👩🏽' }, { name: 'Luis', age: 59, emoji: '👨🏽' },
  { name: 'Olga', age: 73, emoji: '👵' }, { name: 'Ben', age: 29, emoji: '🧑' },
  { name: 'Amara', age: 48, emoji: '👩🏾' }, { name: 'Hiro', age: 66, emoji: '👴🏻' },
  { name: 'Rosa', age: 81, emoji: '👵🏽' }, { name: 'Dev', age: 34, emoji: '🧔🏽' },
];
