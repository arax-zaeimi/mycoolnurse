// Unit Academy: short, interactive lessons for nurses moving into a new unit.
// Every lesson step names the official page it was written from (see ACAD_SOURCES).
// The wording is a paraphrase for nurses; tap a source in the app to read the original.
// Drug facts are not written here: the "Drip room" games are generated from the Drug
// Library, which comes from FDA labels and Health Canada's Drug Product Database.

export interface ASrc { org: string; title: string; url: string }

export const ACAD_SOURCES: Record<string, ASrc> = {
  'cath-prep': { org: 'NHLBI (NIH)', title: 'Preparing for a cardiac catheterization', url: 'https://www.nhlbi.nih.gov/health/cardiac-catheterization/preparing' },
  'cath-during': { org: 'NHLBI (NIH)', title: 'During cardiac catheterization', url: 'https://www.nhlbi.nih.gov/health/cardiac-catheterization/during' },
  'cath-recovery': { org: 'NHLBI (NIH)', title: 'Recovering from a cardiac catheterization', url: 'https://www.nhlbi.nih.gov/health/cardiac-catheterization/recovery' },
  'arr-types': { org: 'NHLBI (NIH)', title: 'Arrhythmias: types', url: 'https://www.nhlbi.nih.gov/health/arrhythmias/types' },
  'af-tx': { org: 'NHLBI (NIH)', title: 'Atrial fibrillation: treatment', url: 'https://www.nhlbi.nih.gov/health/atrial-fibrillation/treatment' },
  'mi-sx': { org: 'NHLBI (NIH)', title: 'Heart attack: symptoms', url: 'https://www.nhlbi.nih.gov/health/heart-attack/symptoms' },
  'mi-dx': { org: 'NHLBI (NIH)', title: 'Heart attack: diagnosis', url: 'https://www.nhlbi.nih.gov/health/heart-attack/diagnosis' },
  'mi-tx': { org: 'NHLBI (NIH)', title: 'Heart attack: treatment', url: 'https://www.nhlbi.nih.gov/health/heart-attack/treatment' },
  'cs-sx': { org: 'NHLBI (NIH)', title: 'Cardiogenic shock: symptoms', url: 'https://www.nhlbi.nih.gov/health/cardiogenic-shock/symptoms' },
  'cs-tx': { org: 'NHLBI (NIH)', title: 'Cardiogenic shock: treatment', url: 'https://www.nhlbi.nih.gov/health/cardiogenic-shock/treatment' },
  'hf-sx': { org: 'NHLBI (NIH)', title: 'Heart failure: symptoms', url: 'https://www.nhlbi.nih.gov/health/heart-failure/symptoms' },
  'hf-tx': { org: 'NHLBI (NIH)', title: 'Heart failure: treatment', url: 'https://www.nhlbi.nih.gov/health/heart-failure/treatment' },
  'pm-after': { org: 'NHLBI (NIH)', title: 'After getting a pacemaker', url: 'https://www.nhlbi.nih.gov/health/pacemakers/after' },
  'icd': { org: 'NHLBI (NIH)', title: 'How do defibrillators work?', url: 'https://www.nhlbi.nih.gov/health/defibrillators/how-do-defibrillators-work' },
  'arrest': { org: 'NHLBI (NIH)', title: 'What is cardiac arrest?', url: 'https://www.nhlbi.nih.gov/health/cardiac-arrest' },
  'surg-rec': { org: 'NHLBI (NIH)', title: 'Heart surgery: recovery', url: 'https://www.nhlbi.nih.gov/health/heart-surgery/recovery' },
  'tests': { org: 'NHLBI (NIH)', title: 'Heart tests', url: 'https://www.nhlbi.nih.gov/health/heart-tests' },
  'vent-expect': { org: 'NHLBI (NIH)', title: 'Ventilator support: what to expect', url: 'https://www.nhlbi.nih.gov/health/ventilator/what-to-expect' },
  'vent-risks': { org: 'NHLBI (NIH)', title: 'Risks of being on a ventilator', url: 'https://www.nhlbi.nih.gov/health/ventilator/risks' },
  'ards-sx': { org: 'NHLBI (NIH)', title: 'ARDS: symptoms', url: 'https://www.nhlbi.nih.gov/health/ards/symptoms' },
  'ards-tx': { org: 'NHLBI (NIH)', title: 'ARDS: treatment', url: 'https://www.nhlbi.nih.gov/health/ards/treatment' },
  'sepsis': { org: 'CDC', title: 'About sepsis', url: 'https://www.cdc.gov/sepsis/about/index.html' },
  'caccn': { org: 'CACCN', title: 'Standards for Critical Care Nursing Practice, 6th ed. (2024)', url: 'https://www.caccn.ca/standards-for-critical-care-nursing-practice' },
  'ncsbn': { org: 'NCSBN', title: '2026 NCLEX-RN Test Plan', url: 'https://www.ncsbn.org/files/2026_rn_test-plan.pdf' },
};

export type Step =
  | { k: 'card'; icon: string; title: string; body: string; points?: string[]; src: string }
  | { k: 'mcq'; q: string; opts: string[]; a: number; why: string; src: string }
  | { k: 'order'; q: string; items: string[]; why: string; src: string } // items in the correct order
  | { k: 'sort'; q: string; bins: [string, string]; items: [string, 0 | 1][]; why: string; src: string };

export interface Lesson { id: string; title: string; icon: string; blurb: string; steps: Step[] }
export interface MedGroup { name: string; icon: string; ids: string[] }
export interface Track {
  id: 'icu' | 'ccu'; name: string; full: string; color: string; icon: string; tagline: string;
  bridge: { title: string; points: string[] };
  lessons: Lesson[];
  meds: MedGroup[];
}

// ───────────────────────────── ICU ─────────────────────────────
const ICU: Track = {
  id: 'icu', name: 'ICU', full: 'Intensive Care Unit', color: '#5b8cff', icon: '🫁',
  tagline: 'Breathing machines, shock, and the sickest patients in the building.',
  bridge: {
    title: 'Coming from another unit?',
    points: [
      'Critical care is its own specialty in Canada. CACCN sets national practice standards for it, and your provincial regulator still sets your scope.',
      'If you have run dialysis, you already know machines with alarms, large-vessel access and fluid balance. The ICU adds breathing machines, sedation and drips that keep blood pressure up.',
      'Start with the ventilator lesson. It is the piece of equipment you will meet first and most often.',
    ],
  },
  lessons: [
    {
      id: 'icu-standards', title: 'Critical care in Canada', icon: '🍁', blurb: 'Who sets the standards for ICU nurses',
      steps: [
        { k: 'card', icon: '🍁', title: 'National standards', src: 'caccn',
          body: 'The Canadian Association of Critical Care Nurses (CACCN) publishes the Standards for Critical Care Nursing Practice. The 6th edition was completed in November 2024. They set national expectations for critical care nurses.' },
        { k: 'card', icon: '⚖️', title: 'Standards vs. your licence', src: 'caccn',
          body: 'CACCN says its standards assume the registered nurse is the minimum licence for critical care. Nurses stay accountable to their provincial regulator and its scope of practice.',
          points: ['CACCN: what good critical care practice looks like', 'Your regulator (for example, CNO in Ontario): what you are licensed and accountable for'] },
        { k: 'mcq', q: 'An ICU nurse in Ontario finds that a national critical care standard and her College\'s scope of practice seem to differ. Who is the nurse accountable to?', src: 'caccn',
          opts: ['The provincial regulator (CNO) and its scope of practice', 'CACCN, because it is the specialty body', 'The unit\'s most senior nurse', 'Whichever standard is stricter is optional'],
          a: 0, why: 'CACCN states that registered nurses in Canada are accountable to their provincial regulatory body and its scope of practice. Its standards describe expectations for the specialty.' },
      ],
    },
    {
      id: 'icu-vent', title: 'The ventilator', icon: '🌬️', blurb: 'Masks, tubes, trachs and what to watch',
      steps: [
        { k: 'card', icon: '🌬️', title: 'What a ventilator does', src: 'vent-expect',
          body: 'A ventilator blows air into the airways and lungs. It can be set to give a set number of breaths a minute, or only to help when the patient needs it.' },
        { k: 'card', icon: '😷', title: 'Mask or tube?', src: 'vent-expect',
          body: 'Noninvasive ventilation uses a tight face mask. It can be more comfortable, may need less sedation and pain medicine, and lowers some risks such as pneumonia. When it is not enough, a breathing tube (endotracheal tube) goes into the windpipe: intubation.',
          points: ['Long-term ventilation: a tracheostomy ("trach") tube through the front of the neck', 'An endotracheal tube means the patient cannot talk or eat', 'A trach may allow speech with a special speaking valve'] },
        { k: 'sort', q: 'Sort each fact into the right airway.', bins: ['Face mask (noninvasive)', 'Breathing tube (invasive)'], src: 'vent-expect',
          items: [['Often needs less sedation', 0], ['Patient cannot talk', 1], ['Lowers the risk of pneumonia', 0], ['Placed through the vocal cords into the windpipe', 1], ['Used when a mask is not enough', 1], ['Can help a patient get used to breathing after extubation', 0]],
          why: 'NHLBI: masks are more comfortable, need less sedation and lower pneumonia risk. Breathing tubes are for more serious cases, and pass through the vocal cords, so the patient cannot talk.' },
        { k: 'card', icon: '🧹', title: 'Ongoing care', src: 'vent-expect',
          body: 'A respiratory therapist or nurse suctions the breathing tube from time to time to clear mucus. Suctioning makes the patient cough and can cause a few seconds of shortness of breath; extra oxygen may be given during it.',
          points: ['Regular chest imaging and blood gases check how the ventilator is working and that the tube is in a safe position', 'Lying face down (prone) may be used to help oxygen get into the lungs'] },
        { k: 'mcq', q: 'Why might the team lie a ventilated patient on their stomach?', src: 'vent-expect',
          opts: ['To spread air and blood flow more evenly so the lungs get more oxygen', 'To make suctioning easier', 'To lower the sedation dose', 'To prevent constipation'],
          a: 0, why: 'NHLBI: lying on the stomach can help air and blood flow in the lungs more evenly and help the lungs get more oxygen.' },
        { k: 'card', icon: '⚠️', title: 'Risks of the ventilator', src: 'vent-risks',
          body: 'Pneumonia is one of the most serious and common risks: the tube makes coughing hard and can let germs into the lungs. Other risks include sinus infection, atelectasis, blood clots and pressure injuries, pulmonary edema, lung damage from too much pressure or oxygen, pneumothorax, vocal cord damage and a weak diaphragm.' },
        { k: 'mcq', q: 'Your ventilated patient suddenly has chest pain and worse shortness of breath. Air leaking into the chest can press on the heart. What is this complication?', src: 'vent-risks',
          opts: ['Pneumothorax', 'Atelectasis', 'Sinus infection', 'Vocal cord damage'],
          a: 0, why: 'NHLBI: in pneumothorax, air leaks out of the lung into the space around it. It can collapse the lung and press on the heart, needing an urgent chest tube.' },
        { k: 'sort', q: 'Ventilator risk or not?', bins: ['A listed ventilator risk', 'Not on the list'], src: 'vent-risks',
          items: [['Pneumonia', 0], ['Pressure injuries (bedsores)', 0], ['Weak diaphragm', 0], ['Hearing loss', 1], ['Atelectasis', 0], ['Hair loss', 1]],
          why: 'NHLBI lists infection (pneumonia, sinus), atelectasis, clots and bedsores, pulmonary edema, lung damage, pneumothorax, vocal cord damage and weak breathing muscles.' },
      ],
    },
    {
      id: 'icu-ards', title: 'ARDS', icon: '🫁', blurb: 'When the lungs flood and fail',
      steps: [
        { k: 'card', icon: '🫁', title: 'First sign', src: 'ards-sx',
          body: 'Difficulty breathing is usually the first symptom of acute respiratory distress syndrome. It can develop over days or get worse quickly.',
          points: ['Shortness of breath', 'Fast, shallow breathing', 'Fast heart rate', 'Blue fingernails, skin or lips', 'Chest pain on deep breaths'] },
        { k: 'card', icon: '🎯', title: 'Treatment goals', src: 'ards-tx',
          body: 'Improve oxygen levels and treat the underlying cause. Oxygen therapy is the main treatment. Breathing support goes from BiPAP or CPAP masks up to a ventilator, and ECMO when ventilation alone cannot deliver enough oxygen.' },
        { k: 'sort', q: 'Match each ARDS medicine to its job.', bins: ['Protects against a hospital complication', 'Makes ventilation easier'], src: 'ards-tx',
          items: [['Acid reducer: prevents stress ulcers', 0], ['Heparin: stops clots forming', 0], ['Muscle relaxant: prevents coughing or gagging on the vent', 1], ['Sedative: eases anxiety on the vent', 1]],
          why: 'NHLBI: acid reducers prevent stress ulcers and blood thinners prevent clots; muscle relaxants and sedatives make it easier to breathe on a ventilator.' },
        { k: 'mcq', q: 'Which is a listed complication of sedatives used in ARDS?', src: 'ards-tx',
          opts: ['A delay in removing the ventilator', 'High potassium', 'Hearing loss', 'Low platelets'],
          a: 0, why: 'NHLBI: depending on the sedative, dose and duration, complications can include depression, PTSD, thinking or memory problems, or a delay in coming off the ventilator.' },
        { k: 'card', icon: '🏃', title: 'Movement matters', src: 'ards-tx',
          body: 'Physical therapy keeps muscles strong and helps prevent sores. Movement may shorten time on the ventilator and improve recovery. A feeding tube may be used for nutrition while ventilated.' },
      ],
    },
    {
      id: 'icu-sepsis', title: 'Sepsis', icon: '🦠', blurb: 'Spot it early, treat it fast',
      steps: [
        { k: 'card', icon: '🦠', title: 'What sepsis is', src: 'sepsis',
          body: 'Sepsis is the body\'s extreme response to an infection, and a life-threatening emergency. Without fast treatment it leads to tissue damage, organ failure and death. Bacterial infections cause most cases; viral and fungal infections can too.' },
        { k: 'card', icon: '📍', title: 'Where it starts', src: 'sepsis',
          body: 'The infections that lead to sepsis most often start in the lungs, urinary tract, skin or gut.' },
        { k: 'sort', q: 'Sign of possible sepsis, or not?', bins: ['CDC lists it', 'Not a listed sign'], src: 'sepsis',
          items: [['Confusion or disorientation', 0], ['High heart rate or weak pulse', 0], ['Clammy or sweaty skin', 0], ['Slow heart rate under 50', 1], ['Shortness of breath', 0], ['Fever, shivering or feeling very cold', 0]],
          why: 'CDC\'s signs: clammy or sweaty skin, confusion, extreme pain, fever or feeling very cold, high heart rate or weak pulse, shortness of breath.' },
        { k: 'mcq', q: 'According to CDC, what does rapid, effective sepsis treatment include?', src: 'sepsis',
          opts: ['Appropriate treatment, including antibiotics, as soon as possible, and keeping blood flowing to organs', 'Waiting for culture results before any antibiotic', 'Fluid restriction for everyone', 'Starting with oral antibiotics'],
          a: 0, why: 'CDC: give appropriate treatment, including antibiotics, as soon as possible, and maintain blood flow to organs. Sometimes surgery removes infected tissue.' },
        { k: 'order', q: 'Put the first-hour priorities for a patient who may have sepsis in a sensible order.', src: 'sepsis',
          items: ['Recognize the signs and alert the provider right away', 'Collect tests ordered to find the germ (such as blood cultures)', 'Give ordered antibiotics as soon as possible', 'Support blood flow to organs and keep reassessing'],
          why: 'CDC: providers should immediately evaluate and treat possible sepsis. Testing such as blood cultures looks for the cause, and antibiotics should be given as soon as possible. Follow your hospital\'s sepsis protocol for exact timing.' },
      ],
    },
    {
      id: 'icu-shock', title: 'Shock & pressors', icon: '📉', blurb: 'When the pressure drops',
      steps: [
        { k: 'card', icon: '📉', title: 'Cardiogenic shock', src: 'cs-sx',
          body: 'In cardiogenic shock the heart cannot pump enough blood to the organs. The most common signs are low blood pressure (dizzy, confused, nauseous) and a weak or irregular pulse, with fast breathing and severe shortness of breath.' },
        { k: 'sort', q: 'Which organ is telling you about low blood flow?', bins: ['Brain', 'Kidneys / skin / lungs'], src: 'cs-sx',
          items: [['New confusion', 0], ['Loss of consciousness', 0], ['Less urine', 1], ['Cool hands and feet', 1], ['Fluid in the lungs, hard to breathe', 1]],
          why: 'NHLBI: less blood to the brain causes confusion or fainting; the kidneys make less urine; the body limits flow to hands and feet so they cool; fluid can build up in the lungs.' },
        { k: 'card', icon: '💉', title: 'Pressors and inotropes', src: 'cs-tx',
          body: 'Medicines that raise blood pressure and the heart\'s output are called vasopressors and inotropes; NHLBI names norepinephrine and dobutamine. Devices such as ECMO or an intra-aortic balloon pump (IABP) can support the patient when medicines are not enough.' },
        { k: 'mcq', q: 'ECMO is connected through tubes in large vessels. What does it do?', src: 'cs-tx',
          opts: ['Temporarily takes over the work of the heart and lungs by oxygenating and pumping the blood', 'Removes extra fluid like dialysis', 'Paces the heart', 'Shocks the heart out of VF'],
          a: 0, why: 'NHLBI: ECMO draws blood from the right side, adds oxygen through an artificial lung, and returns it to the left side to be pumped around the body.' },
      ],
    },
  ],
  meds: [
    { name: 'Pressors & inotropes', icon: '📈', ids: ['norepinephrine', 'epinephrine', 'vasopressin', 'phenylephrine', 'dopamine', 'dobutamine', 'milrinone'] },
    { name: 'Sedation & pain', icon: '🌙', ids: ['propofol', 'dexmedetomidine', 'midazolam', 'lorazepam', 'fentanyl', 'ketamine'] },
    { name: 'Paralytics & reversal', icon: '🧊', ids: ['rocuronium', 'succinylcholine', 'cisatracurium', 'sugammadex', 'neostigmine', 'naloxone', 'flumazenil'] },
    { name: 'Clots & bleeding', icon: '🩸', ids: ['heparin', 'protamine', 'alteplase', 'phytonadione'] },
    { name: 'Electrolytes & sugar', icon: '⚗️', ids: ['potassium-chloride', 'magnesium-sulfate', 'calcium-gluconate', 'calcium-chloride', 'sodium-bicarbonate', 'insulin-regular', 'dextrose-50'] },
    { name: 'Infection', icon: '🦠', ids: ['vancomycin', 'piperacillin-tazobactam', 'meropenem', 'ceftriaxone', 'metronidazole', 'fluconazole'] },
  ],
};

// ───────────────────────────── CARDIOLOGY ─────────────────────────────
const CCU: Track = {
  id: 'ccu', name: 'Cardiology', full: 'Cardiology & CCU', color: '#ff5b7f', icon: '🫀',
  tagline: 'Chest pain, rhythms, cath lab patients and failing hearts.',
  bridge: {
    title: 'Coming from another unit?',
    points: [
      'Cardiology runs on three skills: reading the rhythm, spotting a heart attack early, and caring for patients before and after procedures.',
      'If you have done dialysis, fluid status, potassium and blood pressure are already your daily work. Heart failure care uses the same skills.',
      'Start with Rhythms, then Heart attack. Those two come up on every shift.',
    ],
  },
  lessons: [
    {
      id: 'ccu-rhythm', title: 'Rhythms', icon: '〰️', blurb: 'Slow, fast, irregular and deadly',
      steps: [
        { k: 'card', icon: '〰️', title: 'Rate rules', src: 'arr-types',
          body: 'Most adults have a resting heart rate of 60 to 100. Bradycardia is a resting rate under 60 (it can be normal in fit people). Tachycardia is a resting rate over 100.' },
        { k: 'card', icon: '🔼', title: 'Top chambers (supraventricular)', src: 'arr-types',
          points: ['Atrial fibrillation: the most common arrhythmia; the atria fire very fast and the chambers stop working together, so the ventricles do not fill completely', 'Atrial flutter: atria beat 250 to 350 times a minute', 'PSVT: starts and stops suddenly; usually not dangerous'],
          body: 'These start in the atria or the gateway to the ventricles.' },
        { k: 'card', icon: '🔽', title: 'Bottom chambers (ventricular)', src: 'arr-types',
          body: 'Ventricular arrhythmias can be very dangerous and usually need care right away.',
          points: ['Ventricular tachycardia: fast, regular ventricular beating; more than a few seconds can lead to VF', 'Ventricular fibrillation: the ventricles quiver instead of pumping; cardiac arrest and death can follow within minutes'] },
        { k: 'sort', q: 'Where does it start?', bins: ['Atria (top)', 'Ventricles (bottom)'], src: 'arr-types',
          items: [['Atrial fibrillation', 0], ['Ventricular fibrillation', 1], ['Atrial flutter', 0], ['Ventricular tachycardia', 1], ['PSVT', 0]],
          why: 'NHLBI groups AF, flutter and PSVT as supraventricular; VT and VF start in the ventricles.' },
        { k: 'mcq', q: 'Which rhythm makes the ventricles quiver instead of pump, so cardiac arrest can follow within minutes?', src: 'arr-types',
          opts: ['Ventricular fibrillation', 'Atrial flutter', 'PSVT', 'Sinus bradycardia'], a: 0,
          why: 'NHLBI: in VF, electrical signals make the ventricles quiver; without pumping, cardiac arrest and death can happen within minutes.' },
        { k: 'card', icon: '💊', title: 'Treating AF', src: 'af-tx',
          body: 'AF treatment aims to prevent clots and stroke, slow the heart rate, or restore normal rhythm.',
          points: ['Rate control: beta blockers or calcium channel blockers', 'Clot prevention: warfarin or DOACs (apixaban, dabigatran, rivaroxaban, edoxaban); these carry a bleeding risk', 'Rhythm control: rhythm medicines, sometimes with electrical cardioversion'] },
        { k: 'mcq', q: 'NHLBI says some patients should not take beta blockers for AF. Which patient is one of them?', src: 'af-tx',
          opts: ['A patient with low blood pressure', 'A patient with a fast heart rate', 'A young athlete', 'A patient with high cholesterol'], a: 0,
          why: 'NHLBI: people with COPD, a slow heart rate or other arrhythmias, or low blood pressure should not take beta blockers, because they can make those conditions worse.' },
      ],
    },
    {
      id: 'ccu-mi', title: 'Heart attack', icon: '⚡', blurb: 'Every minute matters',
      steps: [
        { k: 'card', icon: '💢', title: 'It isn\'t always crushing pain', src: 'mi-sx',
          body: 'Symptoms can start slowly, be mild, or come and go over hours. They can differ between men and women. Silent heart attacks are more common in older adults and people with diabetes.',
          points: ['Chest pain, heaviness or discomfort (most common)', 'Pain in arms, back, shoulders, neck, jaw or upper belly', 'Shortness of breath (more common in older adults)', 'Unusual tiredness, sometimes for days (more common in women)', 'Nausea and vomiting'] },
        { k: 'mcq', q: 'How does heart attack pain differ from stable angina?', src: 'mi-sx',
          opts: ['Heart attack pain does not go away with rest or medicine', 'Heart attack pain only happens during exercise', 'Angina pain lasts for hours', 'There is no difference'], a: 0,
          why: 'NHLBI: angina usually follows activity and goes away in a few minutes with rest or medicine. Heart attack pain does not.' },
        { k: 'card', icon: '🧪', title: 'First tests', src: 'mi-dx',
          body: 'An ECG is the most common first test and may be done within minutes of arrival. Troponin, a protein that leaks from dying heart muscle cells, is measured in the blood, and blood tests are often repeated to see changes over time.' },
        { k: 'order', q: 'A patient arrives with chest pain. Put the first steps in order.', src: 'mi-dx',
          items: ['ECG within minutes of arrival', 'Blood test for troponin', 'Repeat troponin to look for change over time', 'More tests and treatment based on the results'],
          why: 'NHLBI: the ECG is usually the first test, within minutes; troponin is measured and often repeated to check for changes.' },
        { k: 'card', icon: '💊', title: 'Emergency medicines', src: 'mi-tx',
          points: ['Aspirin: prevents more clots; can cause stomach bleeding', 'Nitroglycerin: improves blood flow and treats chest pain; side effects include low blood pressure and a slow heartbeat', 'Thrombolytics ("clot busters"): used if PCI cannot be reached quickly enough; can cause bleeding'],
          body: 'Treatment may start before a heart attack is even confirmed.' },
        { k: 'mcq', q: 'Which side effect of nitroglycerin does NHLBI list?', src: 'mi-tx',
          opts: ['Low blood pressure', 'High potassium', 'Hearing loss', 'Fever'], a: 0,
          why: 'NHLBI lists nausea, vomiting, weakness, a slow heartbeat and low blood pressure.' },
      ],
    },
    {
      id: 'ccu-cath', title: 'Cath lab & PCI', icon: '🩻', blurb: 'Before, during and after',
      steps: [
        { k: 'card', icon: '📋', title: 'Before', src: 'cath-prep',
          body: 'The patient meets the cardiologist, who reviews medicines, allergies and history. Tests may include an ECG, chest X-ray, echo, stress test, and blood work: a CBC for hemoglobin and platelets, kidney and liver function, and clotting.',
          points: ['Tell the team about diabetes or kidney disease', 'Know if and when to stop or start medicines'] },
        { k: 'card', icon: '🩻', title: 'During', src: 'cath-during',
          body: 'An IV is started for sedation. The site (upper thigh, arm, neck or under the collarbone) is numbed; a needle, guidewire and sheath go into the vessel, and the catheter is guided by X-ray. Contrast dye shows the coronary arteries. In PCI, a balloon opens the blockage and a stent may hold it open.' },
        { k: 'order', q: 'Put the access steps in order.', src: 'cath-during',
          items: ['Numb the insertion site', 'Needle into the blood vessel', 'Guidewire through the needle, needle out', 'Sheath placed over the guidewire', 'Catheter in through the sheath, guided by X-ray'],
          why: 'NHLBI: needle, then guidewire, then the needle comes out; the sheath goes in around the wire, the wire is removed, and the catheter passes through the sheath.' },
        { k: 'card', icon: '🩹', title: 'After', src: 'cath-during',
          body: 'The catheters, sheath and guidewire are removed and a dressing with pressure (by hand, sandbag or device) stops the bleeding. In recovery the team monitors heart rhythm and blood pressure.' },
        { k: 'sort', q: 'Normal after a cath, or call right away?', bins: ['Expected', 'Call right away'], src: 'cath-recovery',
          items: [['Small bruise and tenderness at the site', 0], ['Bleeding that firm pressure cannot stop', 1], ['Limb used for access turns cold or blue', 1], ['Yellow or green discharge from the site', 1], ['Increasing pain, redness or bruising', 1]],
          why: 'NHLBI: a small bruise and tenderness are normal. Uncontrolled bleeding, rising pain or redness, discharge, or a numb, weak, cold or blue limb are warning signs.' },
        { k: 'card', icon: '🧷', title: 'After a stent', src: 'mi-tx',
          body: 'The most common complication after stenting is a clot or blockage in the stent. Patients take antiplatelet medicines such as aspirin exactly as prescribed, often for a year or longer.',
          points: ['Rare PCI complications: bleeding, vessel damage, contrast reaction, arrhythmias, emergency CABG', 'Restenosis can narrow the artery again in the months after'] },
        { k: 'mcq', q: 'Two hours after a femoral cath, your patient\'s foot on that side is cool and pale. What is the priority?', src: 'cath-recovery',
          opts: ['Treat it as a warning sign and notify the provider right away', 'Warm the foot and recheck in 4 hours', 'Encourage walking', 'It is expected after a cath'], a: 0,
          why: 'NHLBI lists a limb that turns numb, weak, cold or blue as a sign of a serious problem needing immediate attention.' },
      ],
    },
    {
      id: 'ccu-hf', title: 'Heart failure', icon: '🌊', blurb: 'Fluid, breath and the right meds',
      steps: [
        { k: 'card', icon: '🌊', title: 'Left vs. right', src: 'hf-sx',
          body: 'Shortness of breath with routine activity is often an early symptom, and some people are breathless lying flat. Older adults may instead feel tired and confused.',
          points: ['Left-sided: trouble breathing, cough, fatigue, weakness', 'Right-sided: swelling in ankles, legs, abdomen and neck veins; nausea, poor appetite, abdominal pain'] },
        { k: 'sort', q: 'Left- or right-sided?', bins: ['Left-sided', 'Right-sided'], src: 'hf-sx',
          items: [['Cough', 0], ['Swollen ankles', 1], ['Trouble breathing', 0], ['Swollen neck veins', 1], ['Loss of appetite and nausea', 1]],
          why: 'NHLBI: left-sided failure causes breathing trouble, cough and fatigue; right-sided failure causes swelling (ankles, legs, abdomen, neck veins) and GI symptoms.' },
        { k: 'card', icon: '💊', title: 'Medicines for reduced ejection fraction', src: 'hf-tx',
          points: ['Diuretics and aldosterone antagonists (spironolactone): remove sodium and fluid; watch low BP, kidney function and high potassium', 'ACE inhibitors and ARBs: relax vessels; cough, low BP, short-term kidney changes', 'Beta blockers and ivabradine: slow the heart', 'SGLT-2 inhibitors: may reduce heart failure hospital stays'],
          body: 'Each class has a job, and each has its own side effects to watch.' },
        { k: 'mcq', q: 'Your patient on spironolactone has a new lab result. Which one does NHLBI warn about for aldosterone antagonists?', src: 'hf-tx',
          opts: ['High potassium', 'Low potassium', 'High calcium', 'Low sodium only'], a: 0,
          why: 'NHLBI: side effects of aldosterone antagonists can include kidney disease and high potassium levels.' },
        { k: 'card', icon: '🧂', title: 'Teaching', src: 'hf-tx',
          body: 'Lifestyle teaching includes lowering sodium (salt worsens fluid buildup), staying active as advised, quitting smoking, limiting alcohol, managing stress and treating sleep problems such as sleep apnea.' },
      ],
    },
    {
      id: 'ccu-devices', title: 'Pacemakers & ICDs', icon: '🔋', blurb: 'Devices that pace and shock',
      steps: [
        { k: 'card', icon: '🔋', title: 'ICDs', src: 'icd',
          body: 'An implantable cardioverter defibrillator watches the heartbeat all the time. If it detects a dangerous arrhythmia or cardiac arrest, it shocks the heart. Many ICDs can also pace. Devices are "interrogated" (checked) at visits or remotely.' },
        { k: 'card', icon: '🛏️', title: 'After a pacemaker', src: 'pm-after',
          body: 'Patients may stay overnight on a monitor. A chest X-ray may check that the device and wires are in place, and an ECG checks the rhythm. The patient gets a device card to carry at all times.',
          points: ['Avoid heavy lifting, intense activity and raising the arm over the head at first: the wires can move', 'First check-up about a month after, then every 6 to 12 months', 'Fever in the following weeks can mean infection'] },
        { k: 'sort', q: 'Listed pacemaker complication or not?', bins: ['Listed complication', 'Not listed'], src: 'pm-after',
          items: [['Infection around the device or wires', 0], ['Wires moving out of place', 0], ['Pneumothorax', 0], ['Pacemaker syndrome: fatigue, breathlessness, low BP', 0], ['High blood sugar', 1]],
          why: 'NHLBI lists allergic reaction, clots, device and wire problems, heart problems, infection, pacemaker syndrome, scarring, and fluid or air around the lungs or heart.' },
        { k: 'mcq', q: 'The day after a new pacemaker, your patient wants to reach for a shelf above their head with the device-side arm. What do you teach?', src: 'pm-after',
          opts: ['Avoid lifting that arm above the head for now: it can shift a wire', 'It is fine, the device is fixed in place', 'Only the other arm needs care', 'Move the arm as much as possible to prevent stiffness'], a: 0,
          why: 'NHLBI: the doctor may ask the patient to avoid heavy lifting, intense activity or lifting the arms above the head, which could shift the device or a wire.' },
      ],
    },
    {
      id: 'ccu-arrest', title: 'Cardiac arrest', icon: '🚨', blurb: 'Recognize and act',
      steps: [
        { k: 'card', icon: '🚨', title: 'Recognize it', src: 'arrest',
          body: 'Cardiac arrest is when the heart suddenly stops pumping. The main causes are ventricular fibrillation and ventricular tachycardia.',
          points: ['Sudden collapse and loss of consciousness', 'Not breathing, ineffective breathing, or gasping', 'No response to shouting or shaking'] },
        { k: 'order', q: 'Someone collapses and is not breathing normally. Put the actions in order.', src: 'arrest',
          items: ['Call for help (9-1-1 or your hospital\'s code team)', 'Start CPR', 'Use a defibrillator (AED) as soon as it arrives'],
          why: 'NHLBI: calling 9-1-1 and treating right away with CPR and defibrillation can save a life; calling first matters because survival depends on how fast responders arrive.' },
        { k: 'card', icon: '⚡', title: 'AEDs', src: 'icd',
          body: 'An AED analyzes the rhythm through sticky chest pads and tells the user what to do. If a shock is needed, it delivers it. Anyone can use one, though training helps.' },
        { k: 'mcq', q: 'What does NHLBI say is the main cause of cardiac arrest?', src: 'arrest',
          opts: ['Ventricular fibrillation or ventricular tachycardia', 'Atrial flutter', 'Sinus bradycardia', 'High blood pressure'], a: 0,
          why: 'NHLBI: the main cause of cardiac arrest is VF or VT.' },
      ],
    },
  ],
  meds: [
    { name: 'Rhythm', icon: '〰️', ids: ['amiodarone', 'adenosine', 'atropine', 'digoxin', 'diltiazem', 'procainamide', 'lidocaine'] },
    { name: 'Beta blockers', icon: '🐢', ids: ['metoprolol', 'carvedilol', 'bisoprolol', 'esmolol', 'atenolol'] },
    { name: 'Clots', icon: '🩸', ids: ['aspirin', 'clopidogrel', 'ticagrelor', 'heparin', 'enoxaparin', 'apixaban', 'rivaroxaban', 'warfarin', 'tenecteplase'] },
    { name: 'Heart failure', icon: '🌊', ids: ['furosemide', 'spironolactone', 'sacubitril-valsartan', 'ramipril', 'empagliflozin', 'dapagliflozin'] },
    { name: 'Chest pain & BP', icon: '💢', ids: ['nitroglycerin', 'isosorbide-mononitrate', 'morphine', 'hydralazine', 'nitroprusside', 'amlodipine'] },
    { name: 'Drips', icon: '📈', ids: ['dobutamine', 'milrinone', 'dopamine', 'epinephrine'] },
  ],
};

export const TRACKS: Track[] = [ICU, CCU];
export const trackById = (id: string) => TRACKS.find((t) => t.id === id);
