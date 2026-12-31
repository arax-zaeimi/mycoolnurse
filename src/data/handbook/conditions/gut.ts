import type { Condition } from '../types';

export const GUT: Condition[] = [
  {
    id: 'gerd', name: 'Reflux (GERD)', aka: ['GERD', 'heartburn', 'acid reflux', 'gastroesophageal reflux'], sys: 'gut',
    src: ['gerd'],
    picture: 'digestive-system.1',
    what: [
      ['Stomach contents flow back up into the esophagus', 'occurs when stomach contents flow backwards into the esophagus'],
      ['Over time the acid can damage the lining', 'with repeated exposure to stomach contents (which are highly acidic), the mucosa can become damaged'],
    ],
    flow: [
      ['The valve relaxes', 'The muscle ring above the stomach opens at the wrong time', 'the LES may inappropriately relax, allowing stomach contents to flow backwards into the esophagus'],
      ['Acid comes up', 'It is not cleared fast enough', 'leading to decreased clearance of gastric contents, resulting in reflux symptoms and mucosal damage'],
      ['Burning and damage', 'Ulcers can form', 'formation of ulcers or erosions in the esophagus'],
    ],
    signs: [
      ['heart', 'Burning behind the breastbone, often after meals or lying down', 'a retrosternal burning sensation or discomfort that may radiate into the neck and typically occurs after the ingestion of meals or when in a reclined position'],
      ['neck', 'Food or acid coming back up', 'The most common symptoms of GERD are heartburn and regurgitation of gastric contents'],
      ['lungs', 'Chronic cough, wheezing, hoarse voice', 'wheezing, new onset asthma, chronic cough, and hoarseness'],
    ],
    urgent: [
      ['Chest pain: rule out a heart attack first. The two can feel the same', 'the pain caused by GERD can be similar to symptoms of a myocardial infarction, especially in female clients'],
      ['Blood in vomit or stool', 'Monitor the stool and vomit for the presence of blood because this can indicate erosive GERD'],
      ['Painful or difficult swallowing, or weight loss without trying', 'difficult or painful swallowing, reduced red blood counts, hematemesis, or unintended weight loss'],
    ],
    care: {
      watch: [
        ['What kind of chest pain is it?', 'Perform a comprehensive assessment of chest pain symptoms'],
        ['Signs of aspiration: wheezing, new cough, hoarseness', 'Assess for signs and symptoms of aspiration caused by GERD'],
      ],
      act: [
        ['Raise the head of the bed', 'Elevate the head of bed of clients in inpatient care to prevent GERD symptoms and decrease the risk of aspiration'],
        ['Small meals, more often', 'Small, frequent meals are encouraged instead of large meals'],
      ],
      teach: [
        ['No food for 3 hours before bed', 'Avoid eating three hours before bedtime'],
        ['Sit up during and after meals', 'Sit upright during and after meals'],
        ['Stop smoking and avoid alcohol', 'Encourage smoking cessation and avoidance of alcohol'],
      ],
    },
    tests: [
      ['Trial of a PPI', 'If it helps, GERD is likely', 'trialing a proton pump inhibitor (PPI) medication to determine if symptoms improve with treatment'],
      ['Acid monitoring', 'A thin tube in the nose measures the acid', 'inserting a catheter into the client\'s nose with the distal tip near the LES'],
    ],
    meds: [
      { cls: 'ppi', why: ['Work best for GERD', 'PPIs are considered the gold standard of medical treatment for GERD'] },
      { cls: 'h2', why: ['Also lower acid', 'histamine 2 receptor antagonists (H2RAs)'] },
      { cls: 'antiemetics', drugs: ['metoclopramide'], why: ['Helps food move down, but long use can cause side effects', 'their use is controversial due to the side effects that can occur with long-term use'] },
    ],
    skills: ['positioning-patients-in-bed', 'administering-medications-by-mouth-and-gastric-t'],
    example: {
      who: 'Mrs. Wilson, 61, says: "My heartburn is bad today." She holds her chest and is sweating.',
      q: 'What do you do first?',
      right: 'Treat it as heart pain until it is ruled out: vital signs, ECG, call the provider',
      wrong: ['Give her an antacid and leave', 'Tell her to eat less spicy food'],
      why: ['Heartburn and a heart attack can feel the same, above all in women', 'the pain caused by GERD can be similar to symptoms of a myocardial infarction, especially in female clients'],
    },
  },
  {
    id: 'peptic-ulcer', name: 'Peptic ulcer', aka: ['PUD', 'stomach ulcer', 'duodenal ulcer', 'GI bleed', 'H. pylori'], sys: 'gut',
    src: ['pud'],
    picture: 'digestive-system.4',
    what: [
      ['An open sore in the lining of the stomach or the first part of the bowel', 'most commonly affects the duodenum and stomach'],
      ['The main causes are NSAIDs and the bacteria H. pylori', 'the most common causes are NSAID use and/or infection with Helicobacter pylori'],
    ],
    flow: [
      ['Protection is lost', 'NSAIDs block the enzyme that protects the lining', 'responsible for prostaglandin production that protects gastrointestinal mucosa from acid'],
      ['Or bacteria inflame it', 'H. pylori irritates the lining', 'leads to inflammation in the mucosa of the gastrointestinal tract that ultimately leads to erosions and ulcerations'],
      ['A sore opens', 'It hurts, and can bleed or break through', 'a potential complication such as perforation of the ulcer or hemorrhage'],
    ],
    signs: [
      ['belly', 'Stomach ulcer: pain soon after eating', 'epigastric pain soon after consuming a meal'],
      ['belly', 'Duodenal ulcer: pain 2 to 3 hours after eating, or at night', 'typically have pain two to three hours after eating a meal'],
      ['whole', 'Bleeding: low red cells, blood in stool or vomit', 'decreased red blood cell counts, blood in their stool or emesis, and unintended weight loss'],
    ],
    urgent: [
      ['Blood in vomit or stool', 'Assess emesis/stool for the presence of blood'],
      ['Pain that suddenly changes: the ulcer may have broken through', 'Sudden changes in pain can occur with ulcer perforation'],
    ],
    care: {
      watch: [
        ['Vital signs: a change can mean bleeding', 'Monitor vital signs, as changes could indicate a potential complication such as perforation of the ulcer or hemorrhage'],
        ['Hemoglobin and hematocrit going down', 'hemoglobin and hematocrit for decreases associated with a bleeding/hemorrhaging ulcer'],
        ['Could the pain be the heart?', 'pain caused by PUD can be similar to pain caused by a myocardial infarction'],
      ],
      act: [
        ['Give the ordered medicines', 'Administer medications as prescribed by the provider'],
        ['A nasogastric tube may be ordered', 'During inpatient care, a nasogastric tube may be ordered'],
      ],
      teach: [
        ['Avoid aspirin and other NSAIDs if you can. Ask first', 'Avoid taking aspirin and other NSAIDs or reduce their dosage, if possible'],
        ['No coffee, not even decaf', 'Avoid caffeinated beverages and decaffeinated coffee'],
        ['Stop smoking', 'Smoking cessation'],
      ],
    },
    tests: [
      ['Gastroscopy (EGD)', 'The best test: the ulcer can be seen', 'the gold standard is an esophagogastroduodenoscopy (EGD) because it allows visualization of ulcers'],
      ['H. pylori test', 'Breath, stool, urine or blood', 'Urea breath tests are very specific for the presence of H. pylori'],
      ['Blood count', 'Looks for anemia from bleeding', 'assess for anemia related to bleeding ulcers'],
    ],
    meds: [
      { cls: 'ppi', why: ['Less acid, so the ulcer can heal', 'reduce the production of stomach acid, which not only provides symptomatic relief, but also promotes healing of ulcers'] },
      { cls: 'h2', why: ['Also lower acid', 'proton pump inhibitors (PPIs) and H2 receptor antagonists (H2RAs)'] },
      { cls: 'penicillins', drugs: ['amoxicillin'], why: ['Antibiotics together with a PPI kill H. pylori', 'treatment consists of prescriptions of a PPI with antibiotics to eradicate the bacteria'] },
      { cls: 'nsaids', why: ['A common cause: stop them or lower the dose if possible', 'these medications should be discontinued when possible or taken at a lower dosage'] },
    ],
    skills: ['nasogastric-tubes', 'vital-signs', 'transfusion-of-blood-and-blood-products'],
    example: {
      who: 'Mr. Nguyen, 57, takes ibuprofen every day for his knee. He is pale and dizzy, and his stool is black.',
      q: 'What do you think of?',
      right: 'A bleeding ulcer: check vital signs and tell the provider now',
      wrong: ['He needs more iron in his food', 'Give his ibuprofen with milk'],
      why: ['NSAIDs are a main cause of ulcers, and ulcers can bleed', 'changes could indicate a potential complication such as perforation of the ulcer or hemorrhage'],
    },
  },
  {
    id: 'ibd', name: 'Crohn\'s & ulcerative colitis', aka: ['IBD', 'inflammatory bowel disease', 'Crohn', 'colitis', 'UC'], sys: 'gut',
    src: ['ibd'],
    picture: 'digestive-system.3',
    what: [
      ['Two diseases in which the immune system inflames the bowel', 'two disorders called ulcerative colitis and Crohn\'s disease'],
      ['Colitis stays in the large bowel. Crohn\'s can be anywhere in the gut', 'Ulcerations confined to large intestine. Ulcerations anywhere in the GI tract'],
    ],
    flow: [
      ['Immune reaction', 'The exact cause is unknown', 'linked to an autoimmune response; however, the exact cause is unknown'],
      ['The lining breaks down', 'Inflammation makes sores', 'extreme inflammation leads to breakdown of the mucosal layer of the GI tract'],
      ['Flares and quiet times', 'Symptoms come and go', 'Symptoms can remit and relapse'],
    ],
    signs: [
      ['belly', 'Colitis: bloody diarrhea, pain on the left', 'Diarrhea, may contain blood and mucus'],
      ['belly', 'Crohn\'s: diarrhea without blood, pain low on the right', 'Abdominal pain, right lower quadrant'],
      ['whole', 'Crohn\'s: weight loss is common', 'Weight loss is common'],
      ['heart', 'Fast heart, fever, dehydration', 'Elevated heart rate, fever, and dehydration'],
      ['face', 'Also joints, eyes, skin, and sores in the mouth', 'can occur in joints/bones, bile ducts, mouth (e.g., canker sores), eyes, and skin'],
    ],
    urgent: [
      ['Fever, fast heart and more pain: the bowel may have a hole in it', 'could indicate a complication such as perforation and peritonitis'],
      ['Swollen belly and changed bowel sounds: blockage or perforation', 'altered bowel sounds, increased pain, or distention may mean that a complication such as bowel obstruction or perforation has occurred'],
    ],
    care: {
      watch: [
        ['Stools: how many, what they look like', 'consistency, characteristics, and frequency of stools'],
        ['Weigh every day', 'Assess the client\'s weight daily to monitor for malnutrition, as well as fluid loss due to diarrhea'],
        ['Potassium and magnesium', 'Assess electrolyte levels (particularly potassium and magnesium), as levels can be decreased due to diarrhea'],
      ],
      act: [
        ['IV fluids or TPN as ordered', 'Administer intravenous fluids or total parenteral nutrition (TPN) as ordered'],
        ['Protect the skin after each stool', 'Provide peri-care after bowel movements and apply barrier cream as needed'],
        ['New stoma? Ask for a stoma nurse', 'Ensure referrals to a stoma nurse if the client has a stoma present'],
      ],
      teach: [
        ['Avoid NSAIDs', 'Avoid NSAIDs because they may increase symptoms'],
        ['Drink 2 litres a day', 'drink two liters of fluid per day to prevent dehydration'],
        ['Colonoscopy every 1 to 2 years: cancer risk is higher', 'frequent colonoscopies (every one to two years) due to the high risk of cancer development'],
      ],
    },
    tests: [
      ['Colonoscopy with biopsy', 'Confirms the disease', 'is the gold standard for confirming the presence of IBD by taking a biopsy of the affected tissue'],
      ['CRP and ESR', 'Show inflammation', 'Elevated markers of inflammation such as a C-reactive protein (CRP) and erythrocyte sedimentation rate (ESR)'],
      ['Colectomy', 'Taking out the colon cures the gut symptoms of colitis, not of Crohn\'s', 'this surgery will cure the gastrointestinal symptoms of UC'],
    ],
    meds: [
      { cls: 'steroids', why: ['Calm a flare', 'the second step adds a steroid medication until inflammation is decreased'] },
      { cls: 'antidiarrheal', why: ['Fewer stools, for some people', 'antidiarrheals will help reduce the frequency of stools'] },
    ],
    medsNote: ['The first step is an aminosalicylate, such as mesalamine', 'The first step is the use of aminosalicylates, such as mesalamine'],
    skills: ['ostomy-care', 'total-parenteral-nutrition-tpn', 'intravenous-fluid-therapy'],
    example: {
      who: 'Zoé, 24, has Crohn\'s. Overnight her belly became hard and very painful. She has a fever and a fast pulse.',
      q: 'What do you do?',
      right: 'Call the provider now: this can be a perforation',
      wrong: ['Give loperamide for her cramps', 'It is a normal flare: wait for the morning round'],
      why: ['Fever, fast pulse and more pain together are a warning', 'could indicate a complication such as perforation and peritonitis'],
    },
  },
  {
    id: 'bowel-obstruction', name: 'Bowel obstruction', aka: ['ileus', 'blocked bowel', 'SBO', 'constipation'], sys: 'gut',
    src: ['bo'],
    picture: 'digestive-system.3',
    what: [
      ['Something stops food, fluid and gas from moving through the bowel', 'the intestine cannot move digested food and fluid through the gastrointestinal tract'],
      ['It is blocked by something, or the bowel has stopped moving (ileus)', 'An example of a nonmechanical bowel obstruction is an ileus'],
    ],
    flow: [
      ['Blocked or not moving', 'Scars after surgery, a hernia, a tumour, opioids', 'a blockage of the intestines caused by a mechanical or nonmechanical condition'],
      ['Contents pile up', 'The belly swells', 'accumulation of intestinal contents above the level of the obstruction and visible abdominal distension'],
      ['Fluid is lost', 'It leaks out of the bowel wall', 'increased capillary permeability causes plasma to leak into the peritoneal cavity'],
    ],
    signs: [
      ['belly', 'Pain and a swollen belly', 'Abdominal distention/bloating'],
      ['face', 'Vomiting. It may smell like stool', 'Vomit may contain or smell like stool'],
      ['belly', 'No stool and no gas, or only liquid stool', 'Inability to pass gas'],
      ['belly', 'Bowel sounds: loud early, silent later', 'increased bowel sounds in early stages of obstruction and decreased or absent bowel sounds in later stages'],
    ],
    urgent: [
      ['Vital signs change: think of perforation', 'complications such as perforation/peritonitis'],
      ['High lactate or white cells: sepsis or dying bowel', 'Lactic acid can be elevated in cases of sepsis or bowel perforation'],
    ],
    care: {
      watch: [
        ['Belly shape, bowel sounds, gas: their return is good news', 'The return of bowel sounds and flatus could indicate an improvement in the obstruction'],
        ['Intake, output, and what comes out of the NG tube', 'The amount/color/consistency of NG tube drainage should also be monitored'],
        ['Sodium, potassium, magnesium', 'electrolyte levels, particularly sodium, potassium, and magnesium, as these may be altered due to vomiting and NG suctioning'],
      ],
      act: [
        ['Nothing by mouth, IV fluids as ordered', 'nothing by mouth (NPO) diet order, administration of intravenous fluids, electrolyte replacement'],
        ['Put in the NG tube if ordered, and check it every shift', 'Insert a nasogastric tube per provider order and assess the tube every shift and as needed'],
        ['Mouth care often', 'Provide frequent oral care'],
        ['Help the person walk', 'Encourage ambulation, as this can help increase peristalsis'],
      ],
      teach: [
        ['What the tube is for', 'Teach the purpose of the nasogastric tube'],
        ['Opioids slow the bowel', 'Teach about the effects of opioid use on the bowel'],
      ],
    },
    tests: [
      ['CT with contrast', 'Shows where the block is', 'can be confirmed by an abdominal CT scan with the use of contrast'],
      ['NG tube', 'Takes the pressure off and stops the vomiting', 'allows for decompression of the bowel to prevent vomiting'],
      ['Surgery', 'Some people need part of the bowel taken out, and a stoma', 'removing the affected portion of the bowel and creating a stoma'],
    ],
    meds: [
      { cls: 'electrolytes', drugs: ['potassium-chloride'], why: ['Replaces what is lost by vomiting', 'Electrolytes (particularly potassium) may be decreased due to vomiting'] },
      { cls: 'opioids', why: ['A risk: they slow the bowel', 'Opioid medications Severe constipation/impacted stool'] },
    ],
    skills: ['nasogastric-tubes', 'intravenous-fluid-therapy', 'ostomy-care', 'assisting-a-patient-to-a-sitting-position-and-am'],
    example: {
      who: 'Mr. Evans, 66, is on day 3 after bowel surgery. His belly is big and tight, he passes no gas, and he vomits. His lunch tray arrives.',
      q: 'What do you do?',
      right: 'Hold the tray, listen to his belly and call the provider',
      wrong: ['Help him eat to get the bowel going', 'Give an extra dose of morphine'],
      why: ['The bowel may be blocked or asleep, so nothing goes in by mouth', 'nothing by mouth (NPO) diet order'],
    },
  },
  {
    id: 'hepatitis', name: 'Hepatitis', aka: ['liver inflammation', 'hepatitis A', 'hepatitis B', 'hepatitis C', 'jaundice', 'liver failure'], sys: 'gut',
    src: ['hep'],
    picture: 'digestive-system.1',
    what: [
      ['Inflammation of the liver, often from a virus', 'The term hepatitis means inflammation of the liver'],
      ['Longer than 6 months is chronic', 'when it lasts over six months, it is considered chronic'],
    ],
    flow: [
      ['A virus, alcohol, drugs or the immune system', 'Hepatitis A spreads by the fecal-oral route. B and C spread by blood and body fluids', 'transmitted via contact with infected body fluids'],
      ['The liver swells', 'Cells are damaged', 'can lead to death of liver cells'],
      ['It works less well', 'Less clotting, more toxins', 'resulting in increased risk for bleeding'],
    ],
    signs: [
      ['whole', 'Tired, no appetite', 'loss of appetite, nausea, vomiting, and fatigue'],
      ['face', 'Yellow skin and eyes', 'As the disorder progresses, jaundice'],
      ['belly', 'Pain on the upper right, large liver', 'pain in the right upper quadrant, an enlarged liver'],
      ['bladder', 'Dark urine and light stools', 'light-colored stools, and dark-colored urine may occur'],
    ],
    urgent: [
      ['Confused or sleepy: toxins may be reaching the brain', 'mental status changes related to the buildup of toxins, such as ammonia, referred to as hepatic encephalopathy'],
      ['Bleeding: dark stool, blood in urine, bruises', 'signs of bleeding such as hematuria, melena, ecchymosis'],
    ],
    care: {
      watch: [
        ['Measure the belly for fluid', 'They monitor for ascites by measuring abdominal girth'],
        ['Weight, fluids in and out, edema', '24-hour input and output, daily weight trends, and for signs of edema'],
        ['Skin and itching', 'Skin is routinely assessed for areas of redness and breakdown'],
      ],
      act: [
        ['Rest, and few visitors', 'Bed rest is typically prescribed during acute illness'],
        ['Prevent bleeding: soft toothbrush, electric shaver', 'use an electric shaver and a soft-bristled toothbrush'],
        ['Cool showers for itching', 'To manage the common symptom of itching, clients are encouraged to take cool showers'],
        ['No judgement about how it happened', 'avoid making judgmental statements about lifestyle choices'],
      ],
      teach: [
        ['No alcohol for at least 6 to 12 months', 'abstaining from alcohol and other drugs affecting the liver for a minimum of 6 to 12 months or longer'],
        ['Ask before taking acetaminophen: it can harm the liver', 'medications that affect the liver, such as acetaminophen, aspirin'],
        ['Wash hands well. Do not share personal items', 'personal items should not be shared'],
        ['There are vaccines for A and B', 'Vaccines are available to prevent the transmission of viral hepatitis A and B'],
      ],
    },
    tests: [
      ['Liver enzymes, bilirubin, ammonia', 'Can be changed', 'liver enzymes, bilirubin, coagulation labs, and ammonia levels'],
      ['PT and INR', 'Longer: the liver makes clotting factors', 'may be increased due to the liver\'s role in blood clotting'],
      ['Liver biopsy', 'Shows how much damage there is', 'to establish a diagnosis of hepatitis and assess the extent of the disease'],
    ],
    meds: [
      { cls: 'steroids', why: ['For autoimmune hepatitis, and for a short time in alcoholic hepatitis', 'Autoimmune hepatitis is typically managed with steroids'] },
      { cls: 'acetaminophen', why: ['A risk: it can damage the liver', 'medications that affect the liver, such as acetaminophen, aspirin'] },
    ],
    skills: ['hand-hygiene-and-non-sterile-gloves', 'additional-precautions-and-personal-protective-e'],
    example: {
      who: 'Mr. Beaulieu, 52, has severe hepatitis. This morning he is sleepy, calls you by the wrong name and mixes up day and night.',
      q: 'What do you think of?',
      right: 'Toxins such as ammonia may be reaching his brain: tell the provider now',
      wrong: ['He slept badly: dim the lights', 'Give him something to help him sleep'],
      why: ['A change in mental status can come from the liver', 'mental status changes related to the buildup of toxins, such as ammonia'],
    },
  },
];
