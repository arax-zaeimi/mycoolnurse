// The medication side of the handbook: every drug of the Drug Library in one class, and every
// class in one colour-coded category. What a class does and what to check come from the official
// label of a drug in it; each statement carries the exact words that prove it (types.ts).
// test/handbook.test.ts checks every quote against public/library, and that no drug is missing.
import type { MedCategory, MedClass } from './types';

export const MED_CATS: MedCategory[] = [
  { id: 'heart', name: 'Heart & blood pressure', color: '#ff6b7d', icon: 'heart' },
  { id: 'clots', name: 'Clots & bleeding', color: '#ff8f6b', icon: 'drop' },
  { id: 'fluids', name: 'Fluids, salts & kidneys', color: '#ffc145', icon: 'kidney' },
  { id: 'lungs', name: 'Breathing & allergy', color: '#4cc9ff', icon: 'lungs' },
  { id: 'infection', name: 'Infection', color: '#b9e35c', icon: 'shield' },
  { id: 'hormones', name: 'Diabetes & hormones', color: '#ffa04d', icon: 'gland' },
  { id: 'gut', name: 'Stomach & bowel', color: '#5fd38d', icon: 'stomach' },
  { id: 'pain', name: 'Pain & fever', color: '#ff8ab5', icon: 'bolt' },
  { id: 'sedation', name: 'Sedation & anesthesia', color: '#8fa6ff', icon: 'moon' },
  { id: 'brain', name: 'Brain & nerves', color: '#a78bfa', icon: 'brain' },
  { id: 'mind', name: 'Mental health & addiction', color: '#f58fd0', icon: 'mind' },
  { id: 'rescue', name: 'Antidotes & rescue', color: '#2ee6c5', icon: 'plus' },
  { id: 'birth', name: 'Labour & birth', color: '#ffb3c7', icon: 'baby' },
  { id: 'immune', name: 'Immune, cancer & joints', color: '#c3cdf7', icon: 'bone' },
];

export const MED_CLASSES: MedClass[] = [
  // ───────────── Heart & blood pressure ─────────────
  {
    id: 'acei', cat: 'heart', name: 'ACE inhibitors', hint: 'names end in -pril', drugs: ['ramipril', 'perindopril', 'enalapril', 'lisinopril'],
    what: ['Block the enzyme (ACE) that makes angiotensin II, which narrows blood vessels', 'catalyzes the conversion of angiotensin I to the vasoconstrictor substance, angiotensin II'],
    check: [
      ['Swelling of the face, lips or tongue, or trouble breathing: stop and get help', 'swelling of face, eyes, lips, or tongue, or difficulty in breathing'],
      ['Potassium can rise, more so with other drugs that raise it: monitor it', 'other drugs that raise serum potassium levels may result in hyperkalemia'],
      ['Pregnancy: stop as soon as it is detected', 'When pregnancy is detected, discontinue ramipril as soon as possible'],
    ],
  },
  {
    id: 'arb', cat: 'heart', name: 'ARBs', hint: 'names end in -sartan', drugs: ['losartan', 'valsartan'],
    what: ['Block angiotensin II, a hormone that narrows blood vessels', 'block the vasoconstrictor and aldosterone-secreting effects of angiotensin II'],
    check: [
      ['Monitor serum potassium', 'Monitor serum potassium periodically and treat appropriately'],
      ['Kidney function can change, including acute renal failure', 'Changes in renal function including acute renal failure can be caused by drugs that inhibit the renin angiotensin system'],
      ['Pregnancy: stop as soon as it is detected', 'When pregnancy is detected, discontinue losartan potassium as soon as possible'],
    ],
  },
  {
    id: 'arni', cat: 'heart', name: 'ARNI', hint: 'ARB + neprilysin inhibitor', drugs: ['sacubitril-valsartan'],
    what: ['An angiotensin blocker (valsartan) with a neprilysin inhibitor (sacubitril)', 'contains a neprilysin inhibitor, sacubitril, and an angiotensin receptor blocker, valsartan'],
    check: [
      ['Lowers blood pressure and can cause symptomatic hypotension', 'lowers blood pressure and may cause symptomatic hypotension'],
      ['Never with an ACE inhibitor: when switching, leave 36 hours between them', 'Do not administer within 36 hours of switching from or to an ACE inhibitor'],
      ['Angioedema: stop at once and watch the airway', 'If angioedema occurs, discontinue ENTRESTO immediately, provide appropriate therapy, and monitor for airway compromise'],
    ],
  },
  {
    id: 'bb', cat: 'heart', name: 'Beta blockers', hint: 'names end in -olol or -alol', drugs: ['metoprolol', 'bisoprolol', 'carvedilol', 'atenolol', 'propranolol', 'labetalol', 'esmolol'],
    what: ['Block beta receptors, mainly in the heart', 'is a beta 1 -selective (cardioselective) adrenergic receptor blocking agent'],
    check: [
      ['Never stop suddenly: angina can flare and heart attacks have happened', 'Following abrupt cessation of therapy with certain beta-blocking agents, exacerbations of angina pectoris and, in some cases, myocardial infarction have occurred'],
      ['Not for severe bradycardia, heart block or decompensated heart failure', 'is contraindicated in severe bradycardia, second- or third-degree heart block, cardiogenic shock, systolic blood pressure <100, decompensated heart failure'],
      ['Asthma or other bronchospastic disease: in general, should not get one', 'Patients with bronchospastic disease, should in general, not receive beta-blockers'],
    ],
  },
  {
    id: 'ccb', cat: 'heart', name: 'Calcium channel blockers', drugs: ['amlodipine', 'diltiazem', 'verapamil'],
    what: ['Keep calcium out of vessel and heart muscle cells', 'inhibits the transmembrane influx of calcium ions into vascular smooth muscle and cardiac muscle'],
    check: [
      ['Symptomatic low blood pressure is possible', 'Symptomatic hypotension is possible, particularly in patients with severe aortic stenosis'],
      ['Angina can get worse after starting or raising the dose', 'Worsening angina and acute myocardial infarction can develop after starting or increasing the dose'],
    ],
  },
  {
    id: 'nitrates', cat: 'heart', name: 'Nitrates', drugs: ['nitroglycerin', 'isosorbide-mononitrate'],
    what: ['Release nitric oxide, which relaxes smooth muscle', 'forms free radical nitric oxide (NO) which activates guanylate cyclase'],
    check: [
      ['Blood pressure can drop hard, especially when upright', 'Severe hypotension, particularly with upright posture, may occur with small doses of nitroglycerin'],
      ['Headache is common at the start and usually settles', 'produces dose-related headaches, especially at the start of nitroglycerin therapy'],
      ['Too much leads to tolerance: use the smallest dose that works', 'Only the smallest dose required for effective relief of the acute angina attack should be used'],
    ],
  },
  {
    id: 'vasodilators', cat: 'heart', name: 'Vasodilators', drugs: ['nitroprusside', 'hydralazine'],
    what: ['Lower blood pressure. Nitroprusside can drop it suddenly', 'can cause precipitous decreases in blood pressure'],
    check: [
      ['Nitroprusside: only with continuous blood pressure monitoring', 'Use only with continuous blood pressure monitoring'],
      ['Nitroprusside: above 2 mcg/kg/min, cyanide builds up faster than the body clears it', 'infusions above 2 mcg/kg/min generate cyanide ion (CN¯) faster than the body can normally dispose of it'],
      ['Hydralazine injection: check blood pressure often', 'Blood pressure should be checked frequently', 'fda:hydralazine'],
    ],
  },
  {
    id: 'clonidine', cat: 'heart', name: 'Central alpha-2 agonist', drugs: ['clonidine'],
    what: ['Acts on alpha-2 receptors in the brain', 'stimulates alpha 2 -adrenergic receptors in the brain'],
    check: [
      ['Lowers blood pressure and heart rate', 'can cause dose-related decreases in blood pressure and heart rate'],
      ['Taper it: stopping fast causes rebound hypertension', 'to avoid rebound hypertension'],
    ],
  },
  {
    id: 'antiarrhythmics', cat: 'heart', name: 'Antiarrhythmics', drugs: ['amiodarone', 'adenosine', 'procainamide', 'lidocaine'],
    what: ['Treat abnormal heart rhythms. Amiodarone is class III, with effects of all four classes', 'is considered a class III antiarrhythmic drug, but it possesses electrophysiologic characteristics of all four Vaughan Williams classes'],
    check: [
      ['IV amiodarone: hypotension is the most common reaction, mostly in the first hours', 'Hypotension, the most common adverse reaction seen with intravenous amiodarone seen most often in the first several hours of treatment'],
      ['Adenosine can cause AV block or sinus bradycardia', 'may cause first-, second- or third-degree AV block, or sinus bradycardia', 'fda:adenosine'],
      ['Lidocaine infusion: constant ECG monitoring', 'must be administered under constant ECG monitoring to avoid potential overdosage and toxicity', 'fda:lidocaine'],
    ],
  },
  {
    id: 'digoxin', cat: 'heart', name: 'Cardiac glycoside', drugs: ['digoxin'],
    what: ['Acts on the heart cells\' sodium pump (NaK-ATPase)', 'All of digoxin’s actions are mediated through its effects on NaK–ATPase'],
    check: [
      ['Toxicity: nausea, vomiting, loss of appetite, fatigue', 'The most common signs and symptoms of digoxin toxicity are nausea, vomiting, anorexia, and fatigue'],
      ['Low potassium, low magnesium or high calcium make toxicity worse', 'Toxicity is increased by hypokalemia, hypomagnesemia, and hypercalcemia'],
      ['Slows conduction: watch for severe bradycardia', 'may cause severe sinus bradycardia'],
    ],
  },
  {
    id: 'atropine', cat: 'heart', name: 'Atropine (anticholinergic)', drugs: ['atropine'],
    what: ['Blocks the muscarinic effects of acetylcholine', 'antagonizes the muscarine-like actions of acetylcholine'],
    check: [
      ['Ischemic heart disease: total dose limited to 2 to 3 mg', 'In patients with ischemic heart disease, the total dose should be restricted to 2 to 3 mg'],
      ['Can stop urine flow in men with an enlarged prostate', 'may lead to complete urinary retention in patients with prostatic hypertrophy'],
      ['Can set off acute glaucoma', 'may precipitate acute glaucoma'],
    ],
  },
  {
    id: 'statins', cat: 'heart', name: 'Statins', hint: 'names end in -statin', drugs: ['atorvastatin', 'rosuvastatin'],
    what: ['Block the enzyme (HMG-CoA reductase) that starts cholesterol production', 'selective, competitive inhibitor of HMG-CoA reductase'],
    check: [
      ['Unexplained muscle pain, tenderness or weakness: report it promptly', 'promptly report any unexplained muscle pain, tenderness or weakness'],
    ],
  },
  {
    id: 'pressors', cat: 'heart', name: 'Vasopressors', drugs: ['norepinephrine', 'epinephrine', 'vasopressin', 'phenylephrine', 'dopamine', 'midodrine'],
    what: ['Narrow blood vessels to raise blood pressure', 'is a peripheral vasoconstrictor (alpha-adrenergic action)'],
    check: [
      ['Never stop the infusion suddenly: reduce it gradually', 'Sudden cessation of the infusion rate may result in marked hypotension'],
      ['Tissue ischemia: worse when the patient is short of volume', 'who are hypotensive from hypovolemia can result in severe peripheral and visceral vasoconstriction'],
      ['Midodrine: can push blood pressure very high when lying down', 'marked elevation of supine arterial blood pressure (supine hypertension)', 'fda:midodrine'],
    ],
  },
  {
    id: 'inotropes', cat: 'heart', name: 'Inotropes', drugs: ['dobutamine', 'milrinone'],
    what: ['Make the heart squeeze harder', 'is a direct-acting inotropic agent whose primary activity results from stimulation of the β receptors of the heart'],
    check: [
      ['Heart rate and blood pressure can jump, especially systolic', 'may cause a marked increase in heart rate or blood pressure, especially systolic pressure'],
      ['Atrial fibrillation: risk of a rapid ventricular response', 'patients with atrial fibrillation are at risk of developing rapid ventricular response'],
    ],
  },

  // ───────────── Clots & bleeding ─────────────
  {
    id: 'heparins', cat: 'clots', name: 'Heparins', hint: 'injection', drugs: ['heparin', 'enoxaparin', 'dalteparin'],
    what: ['Stop the reactions that form a clot', 'inhibits reactions that lead to the clotting of blood and the formation of fibrin clots'],
    check: [
      ['Bleeding, sometimes fatal', 'Hemorrhage, including fatal events, has occurred in patients receiving heparin sodium'],
      ['Check the vial strength: mix-ups have killed patients', 'Fatal hemorrhages have occurred due to medication errors'],
      ['Falling platelets: think HIT, a serious immune reaction', 'HIT is a serious immune-mediated reaction resulting from irreversible aggregation of platelets'],
    ],
  },
  {
    id: 'warfarin', cat: 'clots', name: 'Vitamin K antagonist', hint: 'by mouth, needs INR', drugs: ['warfarin'],
    what: ['Stops the liver making clotting factors that need vitamin K', 'acts by inhibiting the synthesis of vitamin K-dependent clotting factors'],
    check: [
      ['Regular INR for every patient', 'Perform regular monitoring of INR in all treated patients'],
      ['Major bleeding, more likely in the first month', 'Bleeding is more likely to occur within the first month'],
    ],
  },
  {
    id: 'doacs', cat: 'clots', name: 'Direct oral anticoagulants', hint: 'DOACs', label: 'apixaban', drugs: ['apixaban', 'rivaroxaban', 'dabigatran'],
    what: ['Block one clotting factor directly. For apixaban it is factor Xa', 'is a selective inhibitor of FXa'],
    check: [
      ['Serious bleeding', 'increases the risk of bleeding and can cause serious, potentially fatal, bleeding'],
      ['Stopping early raises the risk of a clot', 'in the absence of adequate alternative anticoagulation, increases the risk of thrombotic events'],
      ['Spinal or epidural: risk of a hematoma', 'are at risk of developing an epidural or spinal hematoma'],
      ['Artificial heart valve: not recommended', 'Prosthetic heart valves: ELIQUIS use not recommended'],
    ],
  },
  {
    id: 'dti', cat: 'clots', name: 'Direct thrombin inhibitor (IV)', drugs: ['bivalirudin'],
    what: ['Blocks thrombin directly', 'directly inhibits thrombin'],
    check: [['An unexplained fall in blood pressure or hematocrit: think bleeding', 'An unexplained fall in blood pressure or hematocrit should lead to serious consideration of a hemorrhagic event']],
  },
  {
    id: 'antiplatelets', cat: 'clots', name: 'Antiplatelets', label: 'clopidogrel', drugs: ['aspirin', 'clopidogrel', 'ticagrelor'],
    what: ['Keep platelets from sticking together', 'is an inhibitor of platelet activation and aggregation'],
    check: [
      ['Bleeding risk goes up', 'increase the risk of bleeding'],
      ['Do not stop without the prescriber: cardiac events go up', 'Discontinuation of clopidogrel increases the risk of cardiovascular events'],
      ['ASA: vomiting blood or black stools are signs of stomach bleeding', 'have bloody or black stools', 'fda:aspirin'],
    ],
  },
  {
    id: 'lytics', cat: 'clots', name: 'Clot busters (thrombolytics)', hint: 'names end in -teplase', drugs: ['alteplase', 'tenecteplase', 'alteplase-cathflo'],
    what: ['Turn plasminogen into plasmin, which breaks up the clot', 'fibrin-enhanced conversion of plasminogen to plasmin'],
    check: [
      ['Bleeding, especially at puncture sites', 'can cause significant, sometimes fatal, internal or external bleeding, especially at arterial and venous puncture sites'],
      ['No IM injections', 'Avoid intramuscular injections'],
    ],
  },
  {
    id: 'txa', cat: 'clots', name: 'Antifibrinolytic', hint: 'slows bleeding', drugs: ['tranexamic-acid'],
    what: ['Slows the breakdown of clots', 'diminishes the dissolution of hemostatic fibrin by plasmin'],
    check: [
      ['IV only: wrong-route errors have been fatal', 'is for intravenous use only'],
      ['Not for patients with active clotting', 'is contraindicated in patients with active intravascular clotting'],
      ['May cause seizures', 'may cause seizures, including focal and generalized seizures'],
    ],
  },

  // ───────────── Fluids, salts & kidneys ─────────────
  {
    id: 'loop', cat: 'fluids', name: 'Loop diuretics', hint: 'the strong water pills', drugs: ['furosemide', 'bumetanide'],
    what: ['Make the kidney pass more salt and water, acting mainly in the loop of Henle', 'inhibits primarily the reabsorption of sodium and chloride not only in the proximal and distal tubules but also in the loop of Henle'],
    check: [
      ['Fluid and electrolytes: low volume, low potassium, low sodium', 'may cause fluid, electrolyte, and metabolic abnormalities such as hypovolemia, hypokalemia, azotemia, hyponatremia'],
      ['Ringing ears or hearing loss, linked to rapid injection', 'ototoxicity is associated with rapid injection'],
      ['Kidneys: can cause dehydration', 'can cause dehydration and azotemia'],
    ],
  },
  {
    id: 'thiazide', cat: 'fluids', name: 'Thiazide diuretics', drugs: ['hydrochlorothiazide'],
    what: ['Block the kidney from taking back sodium and chloride, so more water leaves', 'blocks the reabsorption of sodium and chloride ions'],
    check: [
      ['Electrolytes: check them periodically', 'periodic determination of serum electrolytes should be performed'],
      ['Thirst, weakness, cramps, drowsiness: signs of an imbalance', 'Warning signs or symptoms of fluid and electrolyte imbalance include dryness of mouth, thirst, weakness, lethargy, drowsiness, restlessness, muscle pains or cramps'],
      ['Sudden eye pain or blurred vision: report at once', 'Symptoms include acute onset of decreased visual acuity or ocular pain'],
    ],
  },
  {
    id: 'mra', cat: 'fluids', name: 'Aldosterone antagonist', hint: 'keeps potassium', drugs: ['spironolactone'],
    what: ['Blocks aldosterone in the kidney', 'are specific pharmacologic antagonists of aldosterone'],
    check: [
      ['High potassium, more so with poor kidneys or potassium supplements', 'This risk is increased by impaired renal function or concomitant potassium supplementation'],
      ['Breast enlargement in men', 'can cause gynecomastia'],
    ],
  },
  {
    id: 'mannitol', cat: 'fluids', name: 'Osmotic diuretic', drugs: ['mannitol'],
    what: ['Pulls water into the urine by osmosis', 'exerts its osmotic diuretic effect'],
    check: [['Kidney failure, including irreversible', 'Renal complications, including irreversible renal failure, have been reported']],
  },
  {
    id: 'electrolytes', cat: 'fluids', name: 'Electrolytes & bicarbonate', label: 'potassium-chloride', drugs: ['potassium-chloride', 'magnesium-sulfate', 'calcium-gluconate', 'calcium-chloride', 'sodium-bicarbonate'],
    what: ['Replace or balance the salts the body runs on', 'is concerned with the maintenance of body fluid composition and electrolyte balance'],
    check: [
      ['Potassium: never infuse rapidly', 'TO AVOID POTASSIUM INTOXICATION, DO NOT INFUSE THESE SOLUTIONS RAPIDLY'],
      ['Concentrated potassium: continuous cardiac monitoring', 'SHOULD BE KEPT ON CONTINUOUS CARDIAC MONITORING'],
      ['Magnesium toxicity: respiratory depression', 'are at risk for magnesium toxicity including respiratory depression', 'fda:magnesium-sulfate'],
      ['Calcium with digoxin can cause arrhythmias', 'Cardiac arrhythmias may occur if calcium and cardiac glycosides are administered together', 'fda:calcium-gluconate'],
    ],
  },
  {
    id: 'kbinders', cat: 'fluids', name: 'Potassium binders', label: 'patiromer', drugs: ['patiromer', 'sodium-zirconium', 'sodium-polystyrene'],
    what: ['Hold potassium in the gut so it leaves in the stool', 'increases fecal potassium excretion through binding of potassium in the lumen of the gastrointestinal tract'],
    check: [
      ['Not with severe constipation or a blocked bowel', 'in patients with severe constipation, bowel obstruction or impaction'],
      ['Polystyrene: bowel damage, some cases fatal', 'Cases of intestinal necrosis, some fatal', 'fda:sodium-polystyrene'],
      ['Polystyrene: binds other oral medications', 'may bind orally administered medications', 'fda:sodium-polystyrene'],
    ],
  },
  {
    id: 'pbinders', cat: 'fluids', name: 'Phosphate binders', drugs: ['sevelamer', 'calcium-acetate', 'lanthanum'],
    what: ['Bind phosphate from food in the gut', 'is a non-absorbed phosphate-binding cross-linked polymer'],
    check: [['Ask about trouble swallowing and severe constipation', 'Patients with dysphagia, swallowing disorders, severe gastrointestinal (GI) motility disorders, including severe constipation']],
  },
  {
    id: 'ckdbone', cat: 'fluids', name: 'Vitamin D & calcimimetic', hint: 'kidney bone disease', label: 'cinacalcet', drugs: ['calcitriol', 'paricalcitol', 'cinacalcet'],
    what: ['Control parathyroid hormone and calcium in kidney disease', 'The calcium-sensing receptor on the surface of the chief cell of the parathyroid gland is the principal regulator of PTH synthesis and secretion'],
    check: [
      ['Cinacalcet lowers calcium: monitor it carefully', 'Monitor serum calcium carefully for the occurrence of hypocalcemia during treatment'],
      ['Calcitriol does the opposite: stop if calcium goes high', 'calcitriol should be immediately discontinued until normocalcemia ensues', 'fda:calcitriol'],
    ],
  },
  {
    id: 'esa', cat: 'fluids', name: 'Red cell boosters (ESAs)', hint: 'anemia of kidney disease', drugs: ['epoetin-alfa', 'darbepoetin'],
    what: ['Work like the body\'s own erythropoietin to make red blood cells', 'stimulates erythropoiesis by the same mechanism as endogenous erythropoietin'],
    check: [['Higher risk of heart attack, stroke and clots, including in the dialysis access', 'INCREASE THE RISK OF DEATH, MYOCARDIAL INFARCTION, STROKE, VENOUS THROMBOEMBOLISM, THROMBOSIS OF VASCULAR ACCESS']],
  },
  {
    id: 'iron', cat: 'fluids', name: 'IV iron', drugs: ['iron-sucrose', 'ferric-gluconate'],
    what: ['Gives iron straight into the blood', 'Following intravenous administration, Venofer is dissociated into iron and sucrose'],
    check: [
      ['Watch for a reaction during and for at least 30 minutes after', 'Monitor patients for signs and symptoms of hypersensitivity during and after Venofer administration for at least 30 minutes'],
      ['Blood pressure can fall', 'may cause clinically significant hypotension'],
    ],
  },

  // ───────────── Breathing & allergy ─────────────
  {
    id: 'saba', cat: 'lungs', name: 'Rescue inhaler (short-acting beta-2 agonist)', hint: 'the blue one, for right now', drugs: ['salbutamol'],
    what: ['Opens the airways by relaxing airway muscle', 'activation of beta 2 -adrenergic receptors on airway smooth muscle'],
    check: [
      ['Needing more doses than usual means the asthma is getting worse', 'this may be a marker of destabilization of asthma'],
      ['Tremor, palpitations and headache are the usual side effects', 'tremor, palpitations, and headache were the most frequently occurring'],
      ['Breathing worse right after a puff: paradoxical bronchospasm', 'can produce paradoxical bronchospasm that may be life threatening'],
    ],
  },
  {
    id: 'inhaledac', cat: 'lungs', name: 'Anticholinergic inhalers', hint: 'names end in -tropium', label: 'tiotropium', drugs: ['ipratropium', 'tiotropium'],
    what: ['Open the airways by blocking acetylcholine', 'is a long-acting, antimuscarinic agent, which is often referred to as an anticholinergic'],
    check: [
      ['Tiotropium is once a day, not for rescue', 'should not be used for relief of acute symptoms'],
      ['Caution with narrow-angle glaucoma', 'should be used with caution in patients with narrow-angle glaucoma'],
      ['Caution with urinary retention', 'should be used with caution in patients with urinary retention'],
    ],
  },
  {
    id: 'ics', cat: 'lungs', name: 'Inhaled steroids', hint: 'the everyday controller', label: 'fluticasone', drugs: ['fluticasone', 'budesonide'],
    what: ['Calm inflammation in the airways', 'corticosteroid with anti-inflammatory activity'],
    check: [
      ['Not for an acute attack', 'is not to be regarded as a bronchodilator and is not indicated for rapid relief of bronchospasm'],
      ['Thrush in the mouth and throat', 'localized infections of the mouth and pharynx with Candida albicans'],
    ],
  },
  {
    id: 'ltra', cat: 'lungs', name: 'Leukotriene blocker', drugs: ['montelukast'],
    what: ['Blocks leukotrienes, which are released by mast cells and eosinophils', 'are released from various cells, including mast cells and eosinophils'],
    check: [['Mood or behaviour changes: serious events are reported', 'Serious neuropsychiatric (NP) events have been reported']],
  },
  {
    id: 'antihistamine', cat: 'lungs', name: 'Antihistamine', drugs: ['diphenhydramine'],
    what: ['Competes with histamine at its receptors', 'appear to compete with histamine for cell receptor sites'],
    check: [
      ['Drying and drowsiness', 'is an antihistamine with anticholinergic (drying) and sedative side effects'],
      ['Caution with narrow-angle glaucoma or an enlarged prostate', 'should be used with considerable caution in patients with narrow-angle glaucoma'],
    ],
  },

  // ───────────── Infection ─────────────
  {
    id: 'penicillins', cat: 'infection', name: 'Penicillins', hint: 'names end in -cillin', drugs: ['amoxicillin', 'amoxicillin-clavulanate', 'piperacillin-tazobactam'],
    what: ['Antibacterial drugs', 'is an antibacterial drug'],
    check: [
      ['Ask about allergy first: anaphylaxis can be fatal', 'Serious and occasionally fatal hypersensitivity (anaphylactic) reactions have been reported in patients on penicillin therapy'],
      ['Diarrhea: think C. difficile', 'has been reported with use of nearly all antibacterial agents'],
    ],
  },
  {
    id: 'cephalosporins', cat: 'infection', name: 'Cephalosporins', hint: 'names start with cef- or ceph-', label: 'cefazolin', drugs: ['cefazolin', 'cephalexin', 'ceftriaxone'],
    check: [
      ['Penicillin allergy matters here too: up to 10% cross-react', 'Cross-hypersensitivity may occur in up to 10% of patients with a history of penicillin allergy'],
      ['Ceftriaxone: never mix with calcium-containing solutions', 'Precipitation of ceftriaxone-calcium can occur when Ceftriaxone for Injection, USP is mixed with calcium-containing solutions', 'fda:ceftriaxone'],
    ],
  },
  {
    id: 'carbapenem', cat: 'infection', name: 'Carbapenem', hint: 'names end in -penem', drugs: ['meropenem'],
    check: [
      ['Severe allergic reactions, as with other beta-lactams', 'have been reported in patients receiving therapy with β-lactams'],
      ['Seizures', 'Seizures and other adverse CNS experiences have been reported'],
    ],
  },
  {
    id: 'mrsa', cat: 'infection', name: 'Vancomycin & linezolid', hint: 'gram-positive', label: 'vancomycin', drugs: ['vancomycin', 'linezolid'],
    check: [
      ['Vancomycin: infuse slowly. Too fast causes hypotension, wheezing, hives', 'Hypotension including shock and cardiac arrest, wheezing, dyspnea, urticaria or pruritus, muscular and chest pain may occur with rapid'],
      ['Vancomycin: kidney injury', 'can result in acute kidney injury (AKI)'],
      ['Linezolid: blood counts can fall', 'Myelosuppression (including anemia, leukopenia, pancytopenia, and thrombocytopenia) has been reported', 'fda:linezolid'],
    ],
  },
  {
    id: 'macrolide', cat: 'infection', name: 'Macrolide', hint: 'names end in -thromycin', drugs: ['azithromycin'],
    check: [['Liver injury', 'Abnormal liver function, hepatitis, cholestatic jaundice, hepatic necrosis, and hepatic failure have been reported']],
  },
  {
    id: 'tetracycline', cat: 'infection', name: 'Tetracycline', hint: 'names end in -cycline', drugs: ['doxycycline'],
    check: [
      ['Sunburns easily: teach sun protection', 'Photosensitivity manifested by an exaggerated sunburn reaction'],
      ['Not in the last half of pregnancy or up to age 8: tooth development', 'last half of pregnancy, infancy and childhood to the age of 8 years'],
    ],
  },
  {
    id: 'fluoroquinolones', cat: 'infection', name: 'Fluoroquinolones', hint: 'names end in -floxacin', drugs: ['ciprofloxacin', 'levofloxacin'],
    check: [['Tendon pain: stop, tendons can rupture', 'have been associated with an increased risk of tendinitis and tendon rupture in all ages']],
  },
  {
    id: 'uti', cat: 'infection', name: 'Sulfa & nitrofurantoin', hint: 'often for urine infections', label: 'nitrofurantoin', drugs: ['smx-tmp', 'nitrofurantoin'],
    check: [
      ['Nitrofurantoin: lung reactions. Stop if they occur', 'Acute, subacute, or chronic pulmonary reactions have been reported'],
      ['Sulfa: severe skin reactions', 'Fatalities and serious adverse reactions including severe cutaneous adverse reactions', 'fda:smx-tmp'],
    ],
  },
  {
    id: 'anaerobes', cat: 'infection', name: 'Metronidazole & clindamycin', label: 'metronidazole', drugs: ['metronidazole', 'clindamycin'],
    check: [
      ['Metronidazole: nerve symptoms and seizures', 'is associated with convulsive seizures, encephalopathy'],
      ['Clindamycin: C. difficile, from mild diarrhea to fatal colitis', 'may range in severity from mild diarrhea to fatal colitis', 'fda:clindamycin'],
    ],
  },
  {
    id: 'aminoglycoside', cat: 'infection', name: 'Aminoglycoside', drugs: ['gentamicin'],
    what: ['Binds to the ribosome and stops the bacteria making protein', 'binds to the prokaryotic ribosome, inhibiting protein synthesis'],
    check: [
      ['Kidneys: potentially toxic', 'is potentially nephrotoxic'],
      ['Hearing and balance: the damage is usually permanent', 'Aminoglycoside-induced ototoxicity is usually irreversible'],
    ],
  },
  {
    id: 'antifungal', cat: 'infection', name: 'Antifungal', hint: 'names end in -azole', drugs: ['fluconazole'],
    what: ['Stops the fungus making ergosterol', 'functions to convert lanosterol to ergosterol'],
    check: [['Liver: caution with liver dysfunction', 'should be administered with caution to patients with liver dysfunction']],
  },
  {
    id: 'antivirals', cat: 'infection', name: 'Antivirals', hint: 'names end in -vir', label: 'oseltamivir', drugs: ['acyclovir', 'oseltamivir'],
    what: ['Oseltamivir acts against influenza', 'is an antiviral drug with activity against influenza virus'],
    check: [['Oseltamivir: watch for delirium or odd behaviour', 'delirium and abnormal behavior leading to injury']],
  },

  // ───────────── Diabetes & hormones ─────────────
  {
    id: 'insulin', cat: 'hormones', name: 'Insulins', label: 'insulin-lispro', drugs: ['insulin-lispro', 'insulin-aspart', 'insulin-regular', 'insulin-glargine'],
    what: ['Move glucose out of the blood into muscle and fat', 'lower blood glucose by stimulating peripheral glucose uptake by skeletal muscle and fat'],
    check: [
      ['Hypoglycemia is the most common harm', 'Hypoglycemia is the most common adverse reaction associated with all insulins'],
      ['Never share a pen, even with a new needle', 'must never be shared between patients, even if the needle is changed'],
    ],
  },
  {
    id: 'metformin', cat: 'hormones', name: 'Biguanide', drugs: ['metformin'],
    what: ['Lowers blood glucose in type 2 diabetes, with and between meals', 'improves glucose tolerance in patients with type 2 diabetes mellitus, lowering both basal and postprandial plasma glucose'],
    check: [['Lactic acidosis: rare, starts subtly, can be fatal', 'These cases had a subtle onset']],
  },
  {
    id: 'sglt2', cat: 'hormones', name: 'SGLT2 inhibitors', hint: 'names end in -gliflozin', drugs: ['empagliflozin', 'dapagliflozin'],
    what: ['Stop the kidney taking glucose back, so it leaves in the urine', 'reduces renal reabsorption of filtered glucose'],
    check: [['Ketoacidosis can happen even when glucose is not high', 'Assess for ketoacidosis regardless of presenting blood glucose levels']],
  },
  {
    id: 'incretins', cat: 'hormones', name: 'Incretin drugs', hint: 'GLP-1 agonist and DPP-4 inhibitor', label: 'semaglutide', drugs: ['semaglutide', 'sitagliptin'],
    what: ['Semaglutide acts like the gut hormone GLP-1', 'acts as a GLP-1 receptor agonist that selectively binds to and activates the GLP-1 receptor'],
    check: [['Severe belly pain: stop if pancreatitis is suspected', 'Discontinue if pancreatitis is suspected']],
  },
  { id: 'sulfonylurea', cat: 'hormones', name: 'Sulfonylurea', drugs: ['gliclazide'], check: [], note: 'Gliclazide is not sold in the US, so there is no US label to quote. Open its page for the Canadian products and monograph.' },
  {
    id: 'thyroid', cat: 'hormones', name: 'Thyroid hormone', drugs: ['levothyroxine'],
    what: ['Replaces the thyroid hormone T4', 'levothyroxine (T4) diffuse into the cell nucleus'],
    check: [['Too much strains the heart: fast or irregular rhythm, ischemia', 'may cause arrhythmias, tachycardia, myocardial ischemia and infarction, or worsening of congestive heart failure']],
  },
  {
    id: 'steroids', cat: 'hormones', name: 'Corticosteroids', hint: 'names end in -sone or -solone', label: 'prednisone', drugs: ['prednisone', 'hydrocortisone', 'methylprednisolone', 'dexamethasone'],
    what: ['Replace adrenal hormones when the body makes too little', 'are used as replacement therapy in adrenocortical deficiency states'],
    check: [
      ['Infection: they suppress the immune system', 'suppress the immune system and increase the risk of infection'],
      ['They can hide the signs of infection', 'Corticosteroids may mask some signs of infection', 'fda:dexamethasone'],
      ['High glucose and Cushing\'s syndrome', 'axis suppression, Cushing\'s syndrome, and hyperglycemia'],
    ],
  },
  {
    id: 'octreotide', cat: 'hormones', name: 'Somatostatin analogue', drugs: ['octreotide'],
    what: ['Acts like the hormone somatostatin', 'exerts pharmacologic actions similar to the natural hormone, somatostatin'],
    check: [['IV: risk of heart block', 'may be at increased risk for higher degree atrioventricular blocks'], ['Gallstones', 'may inhibit gallbladder contractility and decrease bile secretion']],
  },

  // ───────────── Stomach & bowel ─────────────
  {
    id: 'ppi', cat: 'gut', name: 'Proton pump inhibitors', hint: 'names end in -prazole', drugs: ['pantoprazole', 'omeprazole'],
    what: ['Block the last step of acid production in the stomach', 'suppresses the final step in gastric acid production'],
    check: [['Diarrhea that does not get better: possible C. difficile', 'This diagnosis should be considered for diarrhea that does not improve'], ['Kidney inflammation can occur at any time', 'may occur at any point during PPI therapy']],
  },
  {
    id: 'h2', cat: 'gut', name: 'H2 blocker', hint: 'names end in -tidine', drugs: ['famotidine'],
    what: ['Blocks histamine in the stomach, so less acid is made', 'is a competitive inhibitor of H 2 -receptors'],
    check: [['New confusion or agitation', 'adverse reactions, including confusion, delirium, hallucinations, disorientation, agitation']],
  },
  {
    id: 'antiemetics', cat: 'gut', name: 'Nausea medications', label: 'ondansetron', drugs: ['ondansetron', 'metoclopramide', 'prochlorperazine'],
    what: ['Ondansetron blocks serotonin at 5-HT3 receptors', 'is a selective 5-HT 3 receptor antagonist'],
    check: [
      ['Ondansetron prolongs the QT interval', 'prolongs the QT interval in a dose-dependent manner'],
      ['Metoclopramide: involuntary movements that can be permanent', 'a serious movement disorder that is often irreversible', 'fda:metoclopramide'],
    ],
  },
  {
    id: 'laxative', cat: 'gut', name: 'Osmotic laxative', drugs: ['lactulose'],
    what: ['Draws water into the stool and softens it', 'causes an increase in stool water content and softens the stool'],
    check: [['Tell the team before a scope with cautery', 'required to undergo electrocautery procedures during proctoscopy or colonoscopy']],
  },
  {
    id: 'antidiarrheal', cat: 'gut', name: 'Antidiarrheal', drugs: ['loperamide'],
    what: ['Slows the bowel', 'act by slowing intestinal motility'],
    check: [['More than the recommended dose can cause fatal heart rhythms', 'have been reported with the use of a higher than recommended dosage']],
  },

  // ───────────── Pain & fever ─────────────
  {
    id: 'opioids', cat: 'pain', name: 'Opioids', drugs: ['morphine', 'hydromorphone', 'fentanyl', 'oxycodone', 'tramadol'],
    what: ['Act on the mu-opioid receptor to relieve pain', 'is a full opioid agonist and is relatively selective for the mu-opioid receptor'],
    check: [
      ['Slow or shallow breathing can be fatal', 'Serious, life-threatening, or fatal respiratory depression'],
      ['Risk of addiction, abuse and misuse', 'exposes patients and other users to the risks of opioid addiction, abuse, and misuse'],
    ],
  },
  {
    id: 'nsaids', cat: 'pain', name: 'NSAIDs', label: 'ibuprofen', drugs: ['ibuprofen', 'naproxen', 'ketorolac', 'celecoxib'],
    what: ['Relieve pain and fever', 'possesses analgesic and antipyretic activities'],
    check: [
      ['Higher risk of heart attack and stroke', 'increased risk of serious cardiovascular (CV) thrombotic events, including myocardial infarction (MI) and stroke, which can be fatal'],
      ['Bleeding, ulcers and perforation in the gut', 'bleeding, ulceration, and perforation'],
    ],
  },
  {
    id: 'acetaminophen', cat: 'pain', name: 'Acetaminophen', drugs: ['acetaminophen'],
    what: ['Relieves pain and fever', 'analgesic and antipyretic properties of acetaminophen'],
    check: [
      ['Adults 50 kg and over: at most 4,000 mg a day (US IV label)', 'Weighing 50 kg and Over: 1,000 mg every 6 hours or 650 mg every 4 hours to a maximum of 4,000 mg per day'],
      ['Count every product that contains it: too much destroys the liver', 'often involve more than one acetaminophen-containing product'],
    ],
  },
  {
    id: 'gabapentinoids', cat: 'pain', name: 'Gabapentinoids', hint: 'nerve pain, seizures', drugs: ['gabapentin', 'pregabalin'],
    what: ['Related to the brain\'s calming messenger, GABA', 'is structurally related to the neurotransmitter gamma-aminobutyric acid (GABA)'],
    check: [['No driving until they know how it affects them', 'should not drive until they have gained sufficient experience']],
  },

  // ───────────── Sedation & anesthesia ─────────────
  {
    id: 'sedatives', cat: 'sedation', name: 'IV sedatives & anesthetics', label: 'propofol', drugs: ['propofol', 'dexmedetomidine', 'ketamine'],
    what: ['Bring on sedation or anesthesia', 'thought to produce its sedative/anesthetic effects'],
    check: [
      ['Propofol: strict aseptic technique', 'Strict aseptic technique must always be maintained during handling'],
      ['Dexmedetomidine: bradycardia, even sinus arrest', 'Clinically significant episodes of bradycardia and sinus arrest have been reported', 'fda:dexmedetomidine'],
      ['Ketamine: delirium on waking in about 12% of patients', 'has occurred in approximately 12% of patients during the recovery period', 'fda:ketamine'],
    ],
  },
  {
    id: 'benzos', cat: 'sedation', name: 'Benzodiazepines', hint: 'names end in -azepam or -azolam', label: 'midazolam', drugs: ['lorazepam', 'midazolam', 'diazepam', 'clonazepam'],
    what: ['Boost GABA, which slows the brain down', 'thought to involve potentiation of GABAergic neurotransmission'],
    check: [
      ['With opioids: profound sedation and respiratory depression', 'Concomitant use of benzodiazepines and opioids may result in profound sedation, respiratory depression'],
      ['Risk of dependence and withdrawal', 'DEPENDENCE AND WITHDRAWAL REACTIONS'],
    ],
  },
  {
    id: 'paralytics', cat: 'sedation', name: 'Paralytics', hint: 'neuromuscular blockers', label: 'rocuronium', drugs: ['rocuronium', 'cisatracurium', 'succinylcholine'],
    what: ['Stop the nerve signal at the muscle, so the patient cannot move or breathe', 'is a nondepolarizing neuromuscular blocking agent'],
    check: [
      ['They do not sedate or relieve pain: make sure the patient is asleep', 'has no known effect on consciousness, pain threshold, or cerebration'],
      ['Paralysis means respiratory arrest without a ventilator', 'results in paralysis, which may lead to respiratory arrest and death'],
    ],
  },
  {
    id: 'reversal', cat: 'sedation', name: 'Paralytic reversal', label: 'sugammadex', drugs: ['sugammadex', 'neostigmine'],
    what: ['Sugammadex wraps around rocuronium and takes it out of action', 'forms a complex with the neuromuscular blocking agents rocuronium and vecuronium'],
    check: [
      ['Marked bradycardia within minutes', 'Cases of marked bradycardia, some of which have resulted in cardiac arrest, have been observed within minutes'],
      ['Neostigmine: an anticholinergic goes in first', '(e.g., atropine sulfate or glycopyrrolate) should be administered prior to', 'fda:neostigmine'],
    ],
  },
  { id: 'sleep', cat: 'sedation', name: 'Sleep medication', drugs: ['zopiclone'], check: [], note: 'Zopiclone is not sold in the US, so there is no US label to quote. Open its page for the Canadian products and monograph.' },

  // ───────────── Brain & nerves ─────────────
  {
    id: 'antiseizure', cat: 'brain', name: 'Seizure medications', label: 'phenytoin', drugs: ['levetiracetam', 'phenytoin', 'fosphenytoin', 'valproate', 'lamotrigine', 'carbamazepine'],
    what: ['Calm overactive nerve cells. Phenytoin acts on sodium channels', 'voltage-dependent blockade of membrane sodium channels'],
    check: [
      ['Never stop suddenly: seizures can come back harder', 'should not be abruptly discontinued because of the possibility of increased seizure frequency'],
      ['IV phenytoin in adults: no faster than 50 mg a minute', 'administration should not exceed 50 mg per minute in adults'],
      ['Levetiracetam: watch for behaviour changes', 'may cause behavioral abnormalities and psychotic symptoms', 'fda:levetiracetam'],
      ['Valproate: liver tests before and often after', 'Serum liver tests should be performed prior to therapy and at frequent intervals thereafter', 'fda:valproate'],
      ['Lamotrigine: any rash can be serious', 'can cause serious rashes requiring hospitalization', 'fda:lamotrigine'],
    ],
  },
  {
    id: 'parkinson', cat: 'brain', name: 'Parkinson\'s medications', drugs: ['carbidopa-levodopa', 'benztropine'],
    what: ['Levodopa becomes dopamine. Carbidopa lets more of it reach the brain', 'making more levodopa available'],
    check: [
      ['High-protein meals can delay how it is absorbed', 'foods that are high in protein may delay the absorption of levodopa'],
      ['Sudden sleep during daily activities', 'have reported falling asleep while engaged in activities of daily living'],
    ],
  },
  {
    id: 'dementia', cat: 'brain', name: 'Dementia medication', drugs: ['donepezil'],
    what: ['Raises acetylcholine, which is low in Alzheimer\'s disease', 'attribute some of them to a deficiency of cholinergic neurotransmission'],
    check: [
      ['Slow heart rate or heart block', 'This effect may manifest as bradycardia or heart block'],
      ['Diarrhea, nausea and vomiting', 'has been shown to produce diarrhea, nausea, and vomiting'],
    ],
  },

  // ───────────── Mental health & addiction ─────────────
  {
    id: 'ssri', cat: 'mind', name: 'SSRIs', hint: 'antidepressants', drugs: ['sertraline', 'escitalopram', 'citalopram', 'fluoxetine', 'paroxetine'],
    what: ['Leave more serotonin between nerve cells', 'inhibition of neuronal reuptake of serotonin (5-HT)'],
    check: [
      ['Suicidal thoughts, mostly in children and young adults: watch closely', 'increased the risk of suicidal thoughts and behavior in pediatric and young adult patients'],
      ['Serotonin syndrome, more so with other serotonergic drugs', 'Increased risk when co-administered with other serotonergic agents'],
    ],
  },
  {
    id: 'snri', cat: 'mind', name: 'SNRIs', hint: 'antidepressants', drugs: ['venlafaxine', 'duloxetine'],
    what: ['Raise serotonin and norepinephrine', 'potentiation of serotonin and norepinephrine in the central nervous system'],
    check: [['Suicidal thoughts, mostly in children and young adults: watch closely', 'increased the risk of suicidal thoughts and behavior in pediatric and young adult patients']],
  },
  {
    id: 'otherad', cat: 'mind', name: 'Other antidepressants', label: 'bupropion', drugs: ['bupropion', 'mirtazapine', 'trazodone', 'amitriptyline', 'phenelzine'],
    what: ['Bupropion is thought to work through norepinephrine and dopamine', 'mediated by noradrenergic and/or dopaminergic mechanisms'],
    check: [
      ['Suicidal thoughts: watch closely, as with every antidepressant', 'increased the risk of suicidal thoughts and behavior'],
      ['Phenelzine (an MAOI): foods high in tyramine can cause a hypertensive crisis', 'the ingestion of foods with a high concentration of tyramine', 'fda:phenelzine'],
    ],
  },
  {
    id: 'antipsychotics', cat: 'mind', name: 'Antipsychotics', label: 'olanzapine', drugs: ['olanzapine', 'quetiapine', 'risperidone', 'aripiprazole', 'paliperidone', 'clozapine', 'haloperidol', 'haloperidol-decanoate', 'loxapine', 'chlorpromazine'],
    what: ['Thought to work by blocking dopamine and serotonin', 'mediated through a combination of dopamine and serotonin'],
    check: [
      ['Older adults with dementia: higher risk of death', 'Elderly patients with dementia-related psychosis treated with antipsychotic drugs are at an increased risk of death'],
      ['Clozapine: severe neutropenia, so blood counts are checked', 'has caused severe neutropenia', 'fda:clozapine'],
      ['Haloperidol: QT prolongation and torsades de pointes', 'Cases of sudden death, QT-prolongation, and Torsades de pointes have been reported', 'fda:haloperidol'],
    ],
  },
  {
    id: 'lithium', cat: 'mind', name: 'Lithium', hint: 'mood stabilizer', drugs: ['lithium'],
    check: [
      ['The toxic level is close to the treatment level: check blood levels', 'can occur at doses close to therapeutic concentrations'],
      ['Avoid dehydration: sweating, diarrhea and fever raise the risk', 'Dehydration from protracted sweating, diarrhea, or elevated temperatures from infection increases risk of hyponatremia and lithium toxicity'],
    ],
  },
  {
    id: 'stimulant', cat: 'mind', name: 'Stimulant', hint: 'ADHD', drugs: ['methylphenidate'],
    what: ['A central nervous system stimulant', 'is a central nervous system (CNS) stimulant'],
    check: [['High potential for abuse and misuse', 'has a high potential for abuse and misuse']],
  },
  {
    id: 'oud', cat: 'mind', name: 'Opioid use disorder', label: 'methadone', drugs: ['methadone', 'buprenorphine-naloxone', 'naltrexone'],
    what: ['Methadone acts on the same receptor as morphine', 'is a mu-agonist; a synthetic opioid with multiple actions qualitatively similar to those of morphine'],
    check: [
      ['Methadone: respiratory depression and QT prolongation', 'QT interval prolongation and serious arrhythmia'],
      ['Buprenorphine activates the opioid receptor only partly', 'Buprenorphine is a partial agonist at the mu-opioid receptor', 'fda:buprenorphine-naloxone'],
      ['Naltrexone blocks opioids', 'is a pure opioid antagonist', 'fda:naltrexone'],
      ['Naltrexone: 7 to 10 days without short-acting opioids first', 'An opioid-free interval of a minimum of 7 to 10 days is recommended', 'fda:naltrexone'],
    ],
  },
  {
    id: 'aud', cat: 'mind', name: 'Alcohol & smoking', label: 'disulfiram', drugs: ['acamprosate', 'disulfiram', 'varenicline'],
    what: ['Disulfiram helps people who want to stay sober', 'an aid in the management of selected chronic alcohol patients who want to remain in a state of enforced sobriety'],
    check: [
      ['Disulfiram: never to someone who has been drinking, or without their knowledge', 'should never be administered to a patient when he is in a state of alcohol intoxication, or without his full knowledge'],
      ['Varenicline: mood changes, including suicidal thoughts', 'Serious neuropsychiatric adverse events have been reported', 'fda:varenicline'],
    ],
  },

  // ───────────── Antidotes & rescue ─────────────
  {
    id: 'opioidantidote', cat: 'rescue', name: 'For opioids', drugs: ['naloxone'],
    what: ['Reverses opioid effects, including slow breathing', 'prevents or reverses the effects of opioids including respiratory depression, sedation and hypotension'],
    check: [['Can bring on sudden withdrawal', 'may precipitate an acute withdrawal syndrome']],
  },
  {
    id: 'benzoantidote', cat: 'rescue', name: 'For benzodiazepines', drugs: ['flumazenil'],
    what: ['Reverses benzodiazepines', 'antagonizes the actions of benzodiazepines on the central nervous system'],
    check: [['Seizures, mostly after long-term benzodiazepine use', 'HAS BEEN ASSOCIATED WITH THE OCCURRENCE OF SEIZURES']],
  },
  {
    id: 'bleedantidote', cat: 'rescue', name: 'For anticoagulants', label: 'protamine', hint: 'protamine for heparin, vitamin K for warfarin', drugs: ['protamine', 'phytonadione', 'idarucizumab'],
    what: ['Protamine binds heparin into a stable salt', 'when it is given in the presence of heparin (which is strongly acidic), a stable salt is formed'],
    check: [
      ['Protamine: severe hypotension and collapse', 'can cause severe hypotension, cardiovascular collapse'],
      ['Vitamin K by injection: fatal reactions have occurred', 'Fatal hypersensitivity reactions, including anaphylaxis, have occurred during and immediately after intravenous and intramuscular injection', 'fda:phytonadione'],
    ],
  },
  {
    id: 'poison', cat: 'rescue', name: 'For overdose & poisoning', label: 'acetylcysteine', hint: 'acetylcysteine for acetaminophen', drugs: ['acetylcysteine', 'activated-charcoal'],
    what: ['Acetylcysteine limits liver injury after an acetaminophen overdose', 'reduce the extent of liver injury following acetaminophen overdose'],
    check: [['Rash, wheeze or low pressure during the infusion', 'rash, hypotension, wheezing, and/or shortness of breath']],
  },
  {
    id: 'lowsugar', cat: 'rescue', name: 'For low blood sugar', label: 'dextrose-50', drugs: ['dextrose-50', 'glucagon'],
    what: ['Dextrose restores blood glucose', 'restores blood glucose levels'],
    check: [
      ['Dextrose 50% is hypertonic: it can inflame and clot the vein', 'Dextrose Injection (50%) is hypertonic (has an osmolarity greater than 900 mOsm/L) and may cause phlebitis and thrombosis at the site of injection'],
      ['Giving it too fast can cause severe hyperglycemia', 'may result from too rapid administration'],
    ],
  },
  {
    id: 'mh', cat: 'rescue', name: 'For malignant hyperthermia', drugs: ['dantrolene'],
    what: ['Relaxes skeletal muscle by acting inside the muscle itself', 'affecting the contractile response of the muscle at a site beyond the myoneural junction'],
    check: [
      ['Muscle weakness', 'is associated with skeletal muscle weakness'],
      ['Protect the vein: extravasation can kill tissue', 'Care must be taken to prevent extravasation'],
    ],
  },
  { id: 'thiamine', cat: 'rescue', name: 'Vitamin B1', drugs: ['thiamine'], check: [['Contains aluminum: caution with impaired kidneys', 'Aluminum may reach toxic levels with prolonged parenteral administration if kidney function is impaired']] },

  // ───────────── Labour & birth ─────────────
  {
    id: 'uterotonics', cat: 'birth', name: 'Uterotonics', drugs: ['oxytocin', 'carbetocin'],
    what: ['Make the uterus contract', 'to produce uterine contractions during the third stage of labor and to control postpartum bleeding or hemorrhage'],
    check: [
      ['Labour: only IV, supervised, in hospital', 'should be administered only by the intravenous route and with adequate medical supervision in a hospital'],
      ['Start very low and follow the uterine response', 'must therefore be individualized and initiated at a very low level'],
    ],
  },

  // ───────────── Immune, cancer & joints ─────────────
  {
    id: 'cytotoxics', cat: 'immune', name: 'Cytotoxics', label: 'methotrexate', drugs: ['methotrexate', 'cyclophosphamide'],
    what: ['Methotrexate stops cells copying their DNA', 'interferes with DNA synthesis, repair, and cellular replication'],
    check: [
      ['Blood counts can fall to life-threatening levels', 'suppresses hematopoiesis and can cause severe and life-threatening pancytopenia'],
      ['Harms an unborn baby', 'can cause fetal harm, including fetal death'],
      ['Cyclophosphamide: blood in the urine', 'Hemorrhagic cystitis, pyelitis, ureteritis, and hematuria have been reported', 'fda:cyclophosphamide'],
    ],
  },
  {
    id: 'gcsf', cat: 'immune', name: 'White cell booster', drugs: ['filgrastim'],
    what: ['Makes blood-forming cells multiply', 'act on hematopoietic cells by binding to specific cell surface receptors and stimulating proliferation'],
    check: [['Pain in the upper left belly: the spleen can rupture', 'Splenic rupture, including fatal cases, has been reported']],
  },
  {
    id: 'transplant', cat: 'immune', name: 'Transplant immunosuppressant', drugs: ['tacrolimus'],
    what: ['Quiets the immune system', 'binds to an intracellular protein, FKBP-12'],
    check: [
      ['Serious infections and cancers', 'Increased risk for developing serious infections and malignancies'],
      ['Products are not interchangeable: check the exact one', 'Not Interchangeable with Other Tacrolimus Products'],
    ],
  },
  {
    id: 'gout', cat: 'immune', name: 'Gout medications', label: 'allopurinol', drugs: ['allopurinol', 'colchicine'],
    what: ['Allopurinol lowers how much uric acid the body makes', 'It reduces the production of uric acid'],
    check: [
      ['Allopurinol: any rash can be serious', 'Serious and sometimes fatal dermatologic reactions'],
      ['Colchicine: overdoses are fatal', 'Fatal overdoses, both accidental and intentional, have been reported', 'fda:colchicine'],
    ],
  },
  {
    id: 'bone', cat: 'immune', name: 'Bone protector', drugs: ['denosumab'],
    what: ['Blocks the cells that break down bone', 'the cells responsible for bone resorption'],
    check: [['Low calcium can be fatal, above all in advanced kidney disease', 'can cause severe hypocalcemia and fatal cases have been reported']],
  },
];

export const CLASS_OF: Record<string, MedClass> = Object.fromEntries(MED_CLASSES.flatMap((c) => c.drugs.map((d) => [d, c])));
export const CLASS: Record<string, MedClass> = Object.fromEntries(MED_CLASSES.map((c) => [c.id, c]));
export const MED_CAT: Record<string, MedCategory> = Object.fromEntries(MED_CATS.map((c) => [c.id, c]));

/** Where a class statement's proof is: the label it names, or the class's own (its first drug unless `label` says otherwise). */
export const labelOf = (c: MedClass, f: readonly [string, string, string?]) => (f[2] || 'fda:' + (c.label || c.drugs[0])).slice(4);
