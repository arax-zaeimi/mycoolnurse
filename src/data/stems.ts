// Drug-name families: learn one suffix, recognise dozens of drugs.
export interface Stem {
  id: string;
  stem: string;
  match: string[];
  cls: string;
  tip: string;
  color: string;
  drugs: string[];
}

export const STEMS: Stem[] = [
  { id: 'olol', stem: '-olol', match: ['olol'], cls: 'Beta blocker', tip: 'Slows the heart & lowers BP', color: '#74b9ff',
    drugs: ['metoprolol', 'atenolol', 'propranolol', 'esmolol', 'bisoprolol'] },
  { id: 'pril', stem: '-pril', match: ['pril'], cls: 'ACE inhibitor', tip: 'Lowers BP: watch dry cough & high K⁺', color: '#ff7675',
    drugs: ['lisinopril', 'enalapril', 'captopril', 'ramipril', 'benazepril'] },
  { id: 'sartan', stem: '-sartan', match: ['sartan'], cls: 'ARB', tip: 'Lowers BP like ACE inhibitors, without the cough', color: '#fd79a8',
    drugs: ['losartan', 'valsartan', 'irbesartan', 'candesartan', 'olmesartan'] },
  { id: 'statin', stem: '-statin', match: ['statin'], cls: 'Statin', tip: 'Lowers cholesterol: watch for muscle pain', color: '#fdcb6e',
    drugs: ['atorvastatin', 'simvastatin', 'rosuvastatin', 'pravastatin'] },
  { id: 'prazole', stem: '-prazole', match: ['prazole'], cls: 'Proton pump inhibitor', tip: 'Switches off stomach acid pumps', color: '#ffd23f',
    drugs: ['pantoprazole', 'omeprazole', 'esomeprazole', 'lansoprazole'] },
  { id: 'pam', stem: '-azepam / -azolam', match: ['azepam', 'azolam'], cls: 'Benzodiazepine', tip: 'Calms the brain: watch breathing', color: '#a29bfe',
    drugs: ['lorazepam', 'diazepam', 'midazolam', 'alprazolam', 'clonazepam'] },
  { id: 'dipine', stem: '-dipine', match: ['dipine'], cls: 'Calcium channel blocker', tip: 'Relaxes vessels: watch low BP & ankle swelling', color: '#55efc4',
    drugs: ['amlodipine', 'nifedipine', 'nicardipine', 'clevidipine'] },
  { id: 'floxacin', stem: '-floxacin', match: ['floxacin'], cls: 'Fluoroquinolone', tip: 'Antibiotic: tendon rupture risk', color: '#81ecec',
    drugs: ['ciprofloxacin', 'levofloxacin', 'moxifloxacin'] },
  { id: 'cillin', stem: '-cillin', match: ['cillin'], cls: 'Penicillin antibiotic', tip: 'Antibiotic: always ask about allergy', color: '#7bed9f',
    drugs: ['amoxicillin', 'ampicillin', 'piperacillin', 'nafcillin', 'dicloxacillin'] },
  { id: 'parin', stem: '-parin', match: ['parin'], cls: 'Anticoagulant', tip: 'Stops clots: watch platelets & bleeding', color: '#ff8fab',
    drugs: ['heparin', 'enoxaparin', 'dalteparin'] },
  { id: 'setron', stem: '-setron', match: ['setron'], cls: 'Antiemetic (5-HT3)', tip: 'Stops nausea: watch the QT', color: '#badc58',
    drugs: ['ondansetron', 'granisetron', 'palonosetron'] },
  { id: 'tidine', stem: '-tidine', match: ['tidine'], cls: 'H2 blocker', tip: 'Turns down stomach acid', color: '#ffbe76',
    drugs: ['famotidine', 'cimetidine', 'nizatidine'] },
];
