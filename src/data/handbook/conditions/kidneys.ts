import type { Condition } from '../types';

export const KIDNEYS: Condition[] = [
  {
    id: 'acute-kidney-injury', name: 'Acute kidney injury', aka: ['AKI', 'acute renal failure', 'ARF', 'low urine output', 'oliguria'], sys: 'kidneys',
    src: ['aki'],
    picture: 'the-kidneys-and-osmoregulatory-organs.2',
    what: [
      ['The kidneys suddenly stop working well, over a few hours to a few days', 'is the sudden loss of kidney function'],
      ['It can be reversed if it is found early and treated quickly', 'can be reversible if it is detected early, and intervention is promptly initiated'],
    ],
    flow: [
      ['Before the kidney', 'Too little blood arrives: low volume or a weak heart', 'hypovolemia, decreased cardiac output, and vascular obstruction that decrease the amount of circulating volume of blood to the kidneys'],
      ['In the kidney', 'Kidney tissue is harmed, also by some antibiotics and contrast dye', 'nephrotoxins (such as aminoglycoside antibiotics and contrast media)'],
      ['After the kidney', 'Urine cannot get out: large prostate or a stone', 'mechanical obstruction of urinary outflow, resulting in the reflux of urine into the renal pelvis'],
      ['Waste builds up', 'Waste and toxins stay in the blood', 'resulting in a buildup of waste products and toxins in the blood'],
    ],
    signs: [
      ['bladder', 'Very little urine, or none', 'Oliguria, anuria, and uremia'],
      ['leg', 'Swelling and fluid overload', 'Hypertension, fluid overload, pitting edema'],
      ['lungs', 'Short of breath from fluid in the lungs', 'shortness of breath from pulmonary edema'],
      ['head', 'Confusion, and later seizures or coma', 'peripheral neuropathy, seizures, and coma'],
      ['belly', 'Nausea, vomiting, no appetite', 'Nausea, vomiting, anorexia, gastrointestinal bleeding'],
      ['whole', 'Weak muscles and cramps', 'Muscle weakness and muscle cramps'],
    ],
    urgent: [
      ['High potassium: it can cause dangerous heart rhythms', 'High potassium levels are common during acute renal failure and can result in serious complications like cardiac dysrhythmias'],
      ['Trouble breathing, or deep and fast (Kussmaul) breathing', 'shortness of breath from pulmonary edema, and Kussmaul breathing in severe metabolic acidosis'],
    ],
    care: {
      watch: [
        ['Measure fluids in and urine out, and look at the trend over 24 hours', 'analyze intake/output data per shift, as well as trended data over 24 hours'],
        ['Weigh the person: weight shows fluid', 'Weight is also closely monitored as an indicator of fluid balance'],
        ['Follow potassium and the other electrolytes, and report abnormal results promptly', 'Electrolyte levels are closely monitored (i.e., potassium, sodium, calcium, phosphorus, and magnesium), and abnormal levels are promptly communicated'],
      ],
      act: [
        ['Look for medicines that harm the kidneys', 'Potentially nephrotoxic drugs are identified'],
        ['Check that doses fit the kidney function', 'considering safe dosage ranges based on kidney function tests like serum creatinine'],
        ['Fluids: give them carefully if ordered, and watch for overload', 'administered cautiously to restore adequate circulating blood volume while also closely monitoring for fluid overload'],
      ],
      teach: [
        ['Limits on fluids, protein, salt, potassium and phosphorus', 'potential restrictions in protein, sodium, potassium, and phosphorus'],
        ['Which signs need help at once', 'Signs and symptoms requiring immediate medical attention are reinforced'],
      ],
    },
    tests: [
      ['Creatinine, BUN, GFR', 'Creatinine and BUN go up, GFR goes down', 'elevated creatinine and BUN with decreased GFR'],
      ['Electrolytes', 'High potassium, low sodium, acid blood', 'elevated potassium levels, low sodium levels, and metabolic acidosis'],
      ['Kidney ultrasound', 'Looks for a blockage', 'structural abnormalities, obstruction, or infection'],
      ['Dialysis', 'Takes over the filtering when the kidneys cannot', 'artificially perform the functions of the kidneys when they are unable to effectively filter waste products and excess fluids'],
    ],
    meds: [
      { cls: 'loop', why: ['Used carefully for fluid overload', 'Diuretics may be used cautiously to manage fluid overload in some cases'] },
      { cls: 'kbinders', why: ['Lower potassium', 'Insulin with glucose and/or potassium binders may be prescribed to quickly lower potassium levels in the blood'] },
      { cls: 'insulin', drugs: ['insulin-regular'], why: ['With glucose, it lowers potassium quickly', 'Insulin with glucose and/or potassium binders may be prescribed to quickly lower potassium levels in the blood'] },
    ],
    skills: ['urinary-catheters', 'intravenous-fluid-therapy', 'vital-signs'],
    example: {
      who: 'Mr. Wong, 77, takes gentamicin. His urine was 40 mL an hour. For the last 4 hours it has been almost nothing.',
      q: 'What do you do?',
      right: 'Tell the provider now, and ask about the gentamicin and kidney tests',
      wrong: ['Write it down for the next shift', 'Give extra fluids without an order'],
      why: ['Some antibiotics can harm the kidneys, and early action can reverse it', 'nephrotoxins (such as aminoglycoside antibiotics and contrast media)'],
    },
  },
  {
    id: 'chronic-kidney-disease', name: 'Chronic kidney disease', aka: ['CKD', 'kidney failure', 'renal failure', 'dialysis', 'ESRD'], sys: 'kidneys',
    src: ['ckd'],
    picture: 'the-kidneys-and-osmoregulatory-organs.3',
    what: [
      ['The kidneys slowly lose function over months or years', 'typically progresses slowly over months or years and is asymptomatic in the early stages'],
      ['Fluid and waste stay in the blood', 'the ability to remove excess fluids and filter wastes from the blood becomes impaired'],
    ],
    flow: [
      ['Long damage', 'Mostly diabetes, high blood pressure and narrow arteries', 'such as atherosclerosis, diabetes, and high blood pressure, can damage the kidneys'],
      ['Filters are lost', 'GFR goes down, creatinine goes up', 'the creatinine and BUN results are increased and the GFR is decreased'],
      ['Fluid and salts build up', 'Swelling, high pressure, high potassium', 'the potassium and phosphorous are typically elevated and the calcium level is decreased'],
      ['Hormones fall', 'Less erythropoietin, so fewer red cells', 'due to decreased production of erythropoietin by the kidneys'],
    ],
    signs: [
      ['whole', 'Early: no symptoms. Later: very tired', 'symptoms like fatigue, swelling in the legs and ankles, difficulty concentrating, decreased appetite'],
      ['leg', 'Swollen legs and ankles', 'swelling in the legs and ankles'],
      ['heart', 'High blood pressure, and irregular rhythm if potassium is high', 'hypertension and heart murmurs due to fluid overload, dysrhythmias due to hyperkalemia'],
      ['face', 'Metal taste, nausea, no appetite', 'Anorexia, nausea, metallic taste in mouth'],
      ['arm', 'Itchy, pale skin', 'Pallor, pruritus, and uremic frost'],
      ['hip', 'Weak bones, pain or fractures', 'Bone pain or fractures due to weakened bones'],
    ],
    urgent: [
      ['Irregular heartbeat: potassium may be too high', 'dysrhythmias due to hyperkalemia'],
      ['Trouble breathing from too much fluid', 'difficulty breathing, due to fluid overload'],
      ['New confusion', 'Confusion or cognitive changes due to uremic toxins affecting the brain'],
    ],
    care: {
      watch: [
        ['Fistula: feel the thrill, hear the bruit. Both mean it works', 'The presence of thrill and bruit indicates the fistula has adequate blood'],
        ['Blood pressure against the person\'s baseline, fluids, signs of overload', 'blood pressure (compared to their baseline), fluid intake/output, and signs of fluid overload or dehydration'],
        ['Creatinine, GFR, potassium, hemoglobin', 'kidney function tests (serum creatinine, BUN, GFR), electrolyte levels, and red blood cells/hemoglobin'],
      ],
      act: [
        ['Fistula arm: no blood pressure, no blood draws, nothing tight', 'avoidance of blood pressure measurements, blood draws, or other procedures that constrict blood flow in the AV extremity'],
        ['The fistula is for dialysis only: do not flush it', 'they are not used for blood draws, and they are not flushed between dialysis treatments'],
        ['Keep to the fluid limit', 'Prescribed fluid restrictions are implemented to prevent fluid overload'],
      ],
      teach: [
        ['Do not miss dialysis', 'the importance of self-management and not missing their dialysis appointments'],
        ['High potassium? Limit bananas, oranges, potatoes, tomatoes and dried fruit', 'limiting intake of potassium-rich foods like bananas, oranges, potatoes, tomatoes, and dried fruits is advised'],
        ['Limit salt, canned and processed food', 'avoid processed foods, canned goods, and use of salt when preparing meals'],
        ['Weigh every day, and avoid medicines that harm the kidneys', 'monitor their daily weights or their weight before/after dialysis and to avoid medications that are nephrotoxic'],
      ],
    },
    tests: [
      ['Creatinine, BUN, GFR', 'Show how much kidney function is left', 'the creatinine and BUN results are increased and the GFR is decreased'],
      ['Blood count', 'Looks for anemia', 'signs of anemia (decreased red blood cells) due to decreased erythropoietin production'],
      ['Hemodialysis', 'A machine cleans the blood, usually 3 times a week', 'Usually three times per week, 3-5 hours per session'],
      ['Peritoneal dialysis', 'Fluid in the belly cleans the blood, at home. Watch for peritonitis', 'Risk of peritonitis, or infection of the abdominal cavity'],
    ],
    meds: [
      { cls: 'acei', why: ['Lower blood pressure and protect the kidneys', 'can help to control elevated blood pressure and protect the kidneys from additional damage'] },
      { cls: 'arb', why: ['Lower blood pressure and protect the kidneys', 'can help to control elevated blood pressure and protect the kidneys from additional damage'] },
      { cls: 'esa', why: ['Help the body make red blood cells', 'Erythropoietin-stimulating agents may be prescribed to stimulate red blood cell production'] },
      { cls: 'iron', why: ['Iron for people with CKD who lack it', 'is indicated for the treatment of iron deficiency anemia', 'fda:iron-sucrose'] },
      { cls: 'pbinders', why: ['Keep phosphate from food out of the blood', 'phosphate binders may be prescribed to limit the absorption of phosphate in the digestive tract'] },
      { cls: 'kbinders', why: ['Lower potassium', 'sodium polystyrene to lower potassium levels'] },
      { cls: 'ckdbone', why: ['For the bone and parathyroid problems of CKD', 'secondary hyperparathyroidism', 'fda:paricalcitol'] },
    ],
    skills: ['how-is-blood-pressure-measured', 'focused-assessments', 'vital-signs'],
    example: {
      who: 'Ms. Diallo, 58, has a fistula in her left arm. A new colleague is putting a blood pressure cuff on that arm.',
      q: 'What do you do?',
      right: 'Stop them and use the other arm',
      wrong: ['It is fine if the cuff is loose', 'Only blood draws are a problem'],
      why: ['Pressure on that arm can harm the fistula', 'avoidance of blood pressure measurements, blood draws, or other procedures that constrict blood flow in the AV extremity'],
    },
  },
  {
    id: 'urinary-tract-infection', name: 'Urinary tract infection', aka: ['UTI', 'cystitis', 'bladder infection', 'pyelonephritis', 'kidney infection'], sys: 'kidneys',
    src: ['cyst', 'pyel'],
    picture: 'the-kidneys-and-osmoregulatory-organs.1',
    what: [
      ['An infection of the bladder (cystitis)', 'inflammation of the bladder that can result from various causes such as infectious cystitis'],
      ['If it moves up to the kidneys, it is pyelonephritis', 'progresses up the ureters to the kidneys', 'pyel'],
    ],
    flow: [
      ['Bacteria enter', 'They get into the urethra', 'the introduction of bacteria into the urethra'],
      ['Bladder is inflamed', 'Burning, frequent, urgent urination', 'frequency, urgency, pain during urination, and changes in urine characteristics'],
      ['It can move up', 'Through the ureters to the kidneys', 'progresses up the ureters to the kidneys', 'pyel'],
      ['The whole body reacts', 'Fever, fast pulse, and in severe cases sepsis', 'Blood pressure fluctuations and tachycardia due to systemic infection', 'pyel'],
    ],
    signs: [
      ['bladder', 'Burning, going often, cannot wait', 'Urinary frequency, urgency, dysuria, hematuria, foul-smelling or cloudy urine'],
      ['bladder', 'Cloudy, smelly or bloody urine', 'dysuria, hematuria, foul-smelling or cloudy urine'],
      ['head', 'Older adults: a change in mental status may be the only sign', 'for older adults, change in mental status may be the only symptom of a urinary tract infection'],
      ['flank', 'In the kidney: pain in the side or low back', 'Flank/low back pain, dysuria, frequency', 'pyel'],
      ['whole', 'In the kidney: high fever and chills', 'High-grade fever, chills, general malaise, and fatigue', 'pyel'],
    ],
    urgent: [
      ['Fever, side or back pain, nausea or vomiting: it may have reached the kidneys', 'symptoms of developing pyelonephritis, such as fever, flank/low back pain, and nausea/vomiting'],
      ['Confusion and fast breathing: think of sepsis', 'Elevated respiratory rate in severe cases with sepsis', 'pyel'],
    ],
    care: {
      watch: [
        ['Fever, flank pain, vomiting', 'fever, flank/low back pain, and nausea/vomiting'],
        ['Culture results: does the antibiotic fit the germ?', 'monitor urine culture results for potential antibiotic resistance', 'pyel'],
      ],
      act: [
        ['Offer a warm pack on the lower belly', 'using a heating pad or warm compress over the lower abdomen'],
        ['Give IV fluids if ordered, above all when the person drinks little', 'IV fluids may be administered, especially if there is poor oral intake', 'pyel'],
      ],
      teach: [
        ['Take all the antibiotics', 'Take the full course of antibiotics, as prescribed, to prevent antibiotic resistance'],
        ['Drink 6 to 8 glasses of water a day', 'typically six to eight glasses of water per day, to help flush bacteria from the urinary tract'],
        ['Wipe front to back, pass urine after sex, do not hold urine', 'wiping from front to back after a bowel movement and voiding after intercourse'],
      ],
    },
    tests: [
      ['Urinalysis', 'Looks for white cells, red cells and bacteria', 'increased levels of white blood cells, red blood cells, leukocyte esterase, or bacteria'],
      ['Urine culture', 'Shows which antibiotic will work', 'help the provider identify the most effective antibiotic to treat the infection'],
    ],
    meds: [
      { cls: 'uti', why: ['Stop the bacteria. Nitrofurantoin collects in the urine', 'It\'s specifically concentrated in the urine, making it effective for treating lower urinary tract infections'] },
      { cls: 'fluoroquinolones', why: ['Work on many bacteria that cause UTIs', 'They\'re effective against a wide range of bacteria causing UTIs'] },
      { cls: 'cephalosporins', why: ['Also used when the infection is in the kidney', 'Commonly prescribed antibiotics include fluoroquinolones, cephalosporins, or trimethoprim-sulfamethoxazole', 'pyel'] },
      { cls: 'acetaminophen', why: ['For pain in the side', 'to alleviate flank pain, such as NSAIDs, acetaminophen, or other analgesics', 'pyel'] },
    ],
    skills: ['urinary-catheters', 'vital-signs', 'hand-hygiene-and-non-sterile-gloves'],
    example: {
      who: 'Mrs. Fournier, 86, lives in long-term care. She is confused since this morning. She has no fever and no pain.',
      q: 'What should you think of?',
      right: 'A urinary infection could be the cause: assess her and tell the provider',
      wrong: ['She is 86, so this is normal', 'Without burning it cannot be a UTI'],
      why: ['In older adults, confusion can be the only sign', 'for older adults, change in mental status may be the only symptom of a urinary tract infection'],
    },
  },
  {
    id: 'kidney-stones', name: 'Kidney stones', aka: ['urolithiasis', 'renal calculi', 'renal colic', 'nephrolithiasis'], sys: 'kidneys',
    src: ['uro'],
    picture: 'the-kidneys-and-osmoregulatory-organs.1',
    what: [
      ['Hard stones that form in the urinary tract', 'refers to stones that develop within the urinary tract'],
      ['A small stone may pass on its own', 'if the stone is small, the client may be advised to let it pass on its own'],
    ],
    flow: [
      ['Urine is too strong', 'Minerals collect and form a stone', 'the concentration of minerals that can form stones'],
      ['The stone moves', 'From the kidney into the ureter', 'Nephrolithiasis refers to stones in the kidney, and ureterolithiasis refers to stones in the ureter(s)'],
      ['Severe pain', 'It comes and goes, and spreads to the groin', 'severe and intermittent that may radiate to the groin or lower abdomen'],
    ],
    signs: [
      ['flank', 'Severe pain in the side that comes in waves and spreads to the groin', 'Flank or abdominal pain, often described as severe and intermittent that may radiate to the groin'],
      ['bladder', 'Blood in the urine, burning', 'hematuria, dysuria, urgency, and presence of crystals in urine'],
      ['whole', 'Cannot find a comfortable position', 'restlessness, or inability to find a comfortable position'],
      ['belly', 'Nausea and vomiting from the pain', 'Nausea and vomiting due to severe pain'],
      ['face', 'Pale and sweaty', 'Pallor or diaphoresis due to severe pain'],
    ],
    urgent: [
      ['A stone that blocks the flow needs quick help: stenting can relieve it', 'Ureteral stenting may be performed to relieve obstruction caused by kidney stones'],
    ],
    care: {
      watch: [
        ['Pain, and what helps', 'Nurses teach about prescribed analgesics and nonpharmacological interventions to manage severe pain'],
        ['Signs of infection in the urine', 'detect the presence of blood, crystals, or signs of infection in the urine'],
      ],
      act: [
        ['Strain the urine and send the stone to the lab', 'urine is often strained, and the stone(s) is collected and sent to the lab for analysis'],
        ['Heat, a new position and walking can ease pain and move the stone', 'application of heat, repositioning, and ambulation to help facilitate the passage of the stone'],
      ],
      teach: [
        ['Drink enough: it keeps the urine thin', 'drinking adequate amounts of fluids to help dilute urine'],
        ['Diet depends on the kind of stone. For calcium oxalate: less spinach, nuts, tea, chocolate and salt', 'reduce intake of high-oxalate foods like spinach, nuts, tea, and chocolate. Limit salt intake'],
      ],
    },
    tests: [
      ['Urinalysis', 'Looks for blood, crystals and infection', 'performed to detect the presence of blood, crystals, or signs of infection in the urine'],
      ['Shock wave lithotripsy', 'Shock waves break the stone into small pieces', 'utilizes shock waves to break larger stones into smaller fragments'],
      ['Ureteroscopy', 'A thin scope removes the stone', 'into the ureter to remove stones or break them up with laser therapy'],
    ],
    meds: [
      { cls: 'nsaids', why: ['For severe stone pain', 'Analgesics like nonsteroidal anti-inflammatory drugs (NSAIDs) or opioids may be prescribed to manage severe pain'] },
      { cls: 'opioids', why: ['For severe stone pain', 'Analgesics like nonsteroidal anti-inflammatory drugs (NSAIDs) or opioids may be prescribed to manage severe pain'] },
    ],
    medsNote: ['Tamsulosin relaxes the ureter so the stone can pass', 'Alpha-blockers like tamsulosin help relax the muscles in the ureter, facilitating the passage of stones and reducing pain'],
    skills: ['pain-assessment', 'intravenous-fluid-therapy'],
    example: {
      who: 'Mr. Leblanc, 40, paces the room with waves of pain in his side. He just passed urine and wants to flush.',
      q: 'What do you tell him?',
      right: 'Please don\'t flush: we strain the urine to catch the stone',
      wrong: ['Go ahead, the urine is not needed', 'Lie flat and do not move'],
      why: ['The lab can tell what the stone is made of, and that helps prevent the next one', 'This information can help guide interventions to prevent future stones'],
    },
  },
];
