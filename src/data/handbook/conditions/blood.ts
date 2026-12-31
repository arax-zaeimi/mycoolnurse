import type { Condition } from '../types';

export const BLOOD: Condition[] = [
  {
    id: 'sepsis', name: 'Sepsis', aka: ['septic shock', 'SIRS', 'septicemia', 'blood infection'], sys: 'blood',
    src: ['sepsis', 'septic'],
    picture: 'innate-immunity.2',
    what: [
      ['The body\'s own severe reaction to an infection', 'an illness in which the body has a severe, inflammatory response to bacteria or other germs'],
      ['It can start from an infection anywhere: lungs, urine, skin, a line or a wound', 'A bacterial infection anywhere in the body may set off the response that leads to sepsis'],
    ],
    flow: [
      ['Infection', 'Anywhere in the body', 'A bacterial infection anywhere in the body may set off the response'],
      ['The body overreacts', 'It releases chemicals', 'chemicals the body releases cause the response'],
      ['Blood pressure drops', 'Organs get too little blood', 'the blood pressure drops, resulting in shock'],
      ['Organs fail', 'Kidneys, liver, lungs and brain', 'including the kidneys, liver, lungs, and central nervous system may stop working properly because of poor blood flow'],
    ],
    signs: [
      ['head', 'New confusion: often an early sign', 'A change in mental status and very fast breathing may be the earliest signs of sepsis'],
      ['lungs', 'Very fast breathing: also an early sign', 'A change in mental status and very fast breathing may be the earliest signs of sepsis'],
      ['whole', 'Fever, or a low temperature', 'Fever or low body temperature'],
      ['heart', 'Light-headed from low blood pressure', 'Lightheadedness due to low blood pressure'],
      ['bladder', 'Little or no urine', 'Little or no urine', 'septic'],
      ['arm', 'Rash or mottled skin', 'Skin rash or mottled skin'],
    ],
    urgent: [
      ['Infection with new confusion or very fast breathing: call for help now', 'A change in mental status and very fast breathing may be the earliest signs of sepsis'],
      ['Septic shock is a medical emergency', 'Septic shock is a medical emergency', 'septic'],
    ],
    care: {
      watch: [
        ['Confused, restless or hard to wake', 'Decreased mental status and confusion', 'septic'],
        ['Blood pressure, above all on standing', 'Low blood pressure, especially when standing', 'septic'],
        ['Urine output', 'Little or no urine', 'septic'],
        ['IV lines, drains, wounds and pressure injuries', 'common sites of infection include intravenous lines, surgical wounds, surgical drains, and sites of skin breakdown'],
      ],
      act: [
        ['Antibiotics as fast as possible', 'need to be given as quickly as possible'],
        ['IV fluids as ordered', 'High volume of fluids given directly into a vein', 'septic'],
        ['Oxygen as ordered', 'Oxygen to help with breathing'],
        ['Take out urinary catheters and IV lines that are no longer needed', 'Prompt removal of urinary catheters and IV lines when they are no longer needed'],
      ],
      teach: [
        ['Careful hand washing prevents infections', 'careful hand washing can help prevent hospital-acquired infections that lead to sepsis'],
        ['Keep vaccines up to date', 'The risk of sepsis can be reduced by getting all recommended vaccines'],
      ],
    },
    tests: [
      ['Blood tests for infection', 'Recent antibiotics can hide the germ', 'a blood test may not reveal infection in people who have been receiving antibiotics'],
      ['Blood cultures', 'May take days to turn positive', 'may not become positive for several days after the blood has been taken', 'septic'],
      ['Kidney tests and blood gases', 'Show how the organs are doing', 'Kidney function tests'],
      ['X-ray, urine, scan', 'Look for the source', 'where a source of infection might be suspected', 'septic'],
    ],
    meds: [
      { cls: 'penicillins', drugs: ['piperacillin-tazobactam'], why: ['An antibiotic given by IV', 'Antibiotics are usually given through a vein (intravenously)'] },
      { cls: 'cephalosporins', drugs: ['ceftriaxone'], why: ['The label lists infection in the blood', 'BACTERIAL SEPTICEMIA', 'fda:ceftriaxone'] },
      { cls: 'mrsa', drugs: ['vancomycin'], why: ['An antibiotic given by IV', 'Antibiotics are usually given through a vein (intravenously)'] },
      { cls: 'pressors', drugs: ['norepinephrine', 'vasopressin'], why: ['Raise blood pressure', 'Medicines that increase blood pressure'] },
    ],
    skills: ['vital-signs', 'initial-and-emergency-assessment', 'intravenous-fluid-therapy', 'urinary-catheters', 'hand-hygiene-and-non-sterile-gloves'],
    example: {
      who: 'Mrs. Campbell, 82, has a urine infection. This evening she does not know where she is, and she breathes 28 times a minute.',
      q: 'What do you do?',
      right: 'Take all vital signs and call the provider now: this can be sepsis',
      wrong: ['Write "confused, likely tired" and check in the morning', 'Offer a sleeping pill'],
      why: ['New confusion and fast breathing can come before anything else', 'A change in mental status and very fast breathing may be the earliest signs of sepsis'],
    },
  },
  {
    id: 'iron-deficiency-anemia', name: 'Iron-deficiency anemia', aka: ['anemia', 'low iron', 'low hemoglobin', 'IDA'], sys: 'blood',
    src: ['ida'],
    picture: 'components-of-the-blood.1',
    what: [
      ['Too little iron, so too little hemoglobin to carry oxygen', 'a lack of sufficient iron in the body, leading to decreased production of hemoglobin and red blood cells'],
    ],
    flow: [
      ['Iron runs low', 'Often from bleeding', 'Chronic or acute blood loss from medical conditions such as gastrointestinal or genitourinary bleeding'],
      ['Less hemoglobin', 'Fewer red blood cells are made', 'decreased production of hemoglobin and red blood cells'],
      ['Less oxygen', 'This causes the symptoms', 'related to the decreased oxygenation of tissues due to decreased levels of hemoglobin'],
    ],
    signs: [
      ['whole', 'Tired and weak', 'Generalized fatigue and weakness'],
      ['face', 'Sore, smooth tongue', 'causing a smooth or sore tongue'],
      ['heart', 'Fast heart, palpitations', 'or rapid heart rate, palpitations, and angina'],
      ['lungs', 'Fast breathing when active', 'or rapid respiratory rate, especially during physical activity'],
      ['head', 'Headache, dizziness', 'Headaches and dizziness'],
      ['hand', 'Cold hands, thin or spoon-shaped nails', 'cold extremities; thin, brittle, or spoon-shaped'],
      ['belly', 'Craving ice, clay or dirt', 'the craving and consumption of non-food items, such as ice, clay, or dirt'],
    ],
    urgent: [
      ['Chest pain or trouble breathing', 'Clients with symptomatic, severe anemia (i.e., dyspnea and/or chest pain) are prescribed blood transfusion(s)'],
      ['Fainting', 'In severe anemia, fainting may occur'],
      ['Black stool: from the iron, or from bleeding? Report it', 'Report changes in stool color to the provider'],
    ],
    care: {
      watch: [
        ['Oxygen level and heart rate', 'Nurses monitor pulse oximetry (SpO2) readings and heart rate'],
        ['In severe anemia the pulse oximeter only gives an estimate', 'it is an estimate and not always accurate'],
        ['Reactions during a transfusion', 'assess the client for transfusion reactions and potential complications'],
        ['Fall risk', 'Fatigue and muscle weakness can also increase the risk for falls, especially in older adults'],
      ],
      act: [
        ['Mix activity with rest', 'Encourage rest periods alternated with activity periods'],
        ['Group care together to save energy', 'clients may also need to have their care clustered to use their available energy'],
        ['Iron into the muscle: use Z-track', 'the Z-track method is preferred due to iron\'s irritating and discoloring nature'],
      ],
      teach: [
        ['Take iron on an empty stomach. If it upsets you, take it with food', 'Oral iron is absorbed best on an empty stomach, but if difficult to tolerate may be taken with food'],
        ['Take it with vitamin C, such as citrus fruit', 'by accompanying their intake with vitamin C food sources or supplements'],
        ['No milk, antacids or calcium at the same time', 'Iron products should not be taken at the same time as dairy products, antacids, or calcium supplements'],
        ['Drink and eat fibre against constipation', 'Fiber and fluids should be encouraged to prevent constipation'],
        ['Liquid iron stains teeth: use a straw', 'Drinking the dose with a straw can also help prevent staining'],
      ],
    },
    tests: [
      ['CBC, ferritin, iron', 'Show how much iron and hemoglobin there is', 'These tests may include a CBC, serum ferritin, serum iron level, and total iron-binding capacity'],
      ['Find the cause', 'Such as bleeding in the stomach or bowel', 'treating the primary condition is essential to correct the anemia'],
      ['Transfusion', 'For severe anemia with symptoms', 'transfusions of red blood cells are typically prescribed to rapidly increase hemoglobin levels'],
    ],
    meds: [
      { cls: 'iron', why: ['IV iron, when tablets do not work or are not tolerated', 'when oral iron is not well-tolerated or not effective, intravenous iron therapy may be administered'] },
      { cls: 'esa', why: ['Help the body make red cells, in kidney disease or cancer', 'Clients who have a low hemoglobin related to chronic kidney disease or cancer may be prescribed recombinant human erythropoietin'] },
    ],
    medsNote: ['Iron tablets (ferrous sulfate, gluconate, fumarate) are common too. They are not in this library', 'come in various forms, such as ferrous sulfate, ferrous gluconate, and ferrous fumarate'],
    skills: ['transfusion-of-blood-and-blood-products', 'pulse-oximetry', 'fall-prevention', 'intramuscular-injections'],
    example: {
      who: 'Ms. Patel, 29, takes iron tablets with her morning milk. Her iron is still low.',
      q: 'What do you teach her?',
      right: 'Take the iron with orange juice, not with milk',
      wrong: ['Take two tablets with the milk', 'Stop the iron and rest more'],
      why: ['Dairy blocks the iron', 'Iron products should not be taken at the same time as dairy products, antacids, or calcium supplements'],
    },
  },
  {
    id: 'sickle-cell', name: 'Sickle cell disease', aka: ['SCD', 'sickle cell crisis', 'vaso-occlusive crisis', 'sickle cell anemia'], sys: 'blood',
    src: ['scd'],
    picture: 'transport-of-gases-in-human-bodily-fluids.3',
    what: [
      ['An inherited disease that bends red blood cells into a sickle shape', 'It is a genetic hemoglobin disorder, resulting in chronic anemia, chronic pain, organ damage, and early death'],
      ['The stiff cells block small vessels. That hurts and can harm organs', 'vaso-occlusive events cause severe pain and can result in organ damage'],
    ],
    flow: [
      ['Trigger', 'Too little water or oxygen, infection, cold or stress', 'including dehydration, low oxygen levels, infection or inflammation, pregnancy, acidosis, temperature changes, stress, and high altitudes'],
      ['Cells sickle', 'They get stiff and curved', 'the red blood cells become rigid and sickled'],
      ['Vessels block', 'Tissue gets less blood', 'block small blood vessels, causing reduced perfusion of tissues'],
      ['Crisis', 'Severe pain and organ damage', 'vaso-occlusive events cause severe pain and can result in organ damage'],
    ],
    signs: [
      ['whole', 'Severe pain, anywhere in the body', 'Pain can occur in any part of the body, including bones, joints, chest, and abdomen'],
      ['face', 'Pale or bluish skin', 'Skin may appear pale or cyanotic due to decreased perfusion'],
      ['heart', 'Fast heart, tired and weak', 'Cardiovascular symptoms include tachycardia, general fatigue, and weakness'],
      ['lungs', 'Short of breath', 'Respiratory symptoms include shortness of breath'],
      ['leg', 'Sores on the lower legs', 'Clients may develop ulcers on the lower legs due to decreased perfusion'],
    ],
    urgent: [
      ['New breathing trouble: acute chest syndrome is a common cause of death', 'acute chest syndrome, a common cause of hospital admission and death associated with a respiratory infection'],
      ['Any sign of infection: the spleen protects less', 'causing clients to have an increased susceptibility to infections'],
      ['Chest pain, less alert, or less urine: an organ gets too little blood', 'including assessing level of consciousness, chest pain/angina, palpitations, dysrhythmias, and decreased urine output'],
    ],
    care: {
      watch: [
        ['Pain, right away and with a scale', 'Promptly assess pain using a pain rating scale'],
        ['Breathing. The pulse oximeter can be wrong when hemoglobin is low', 'the readings may be inaccurate due to the effects of decreased levels of hemoglobin'],
        ['Pulses, skin colour and capillary refill', 'Monitor peripheral perfusion, including peripheral pulses, skin color, capillary refill'],
      ],
      act: [
        ['Treat the pain fast. A crisis usually needs opioids', 'opioids are typically required during vaso-occlusive crises'],
        ['Fluids, by mouth and IV', 'administer IV fluids as prescribed during vaso-occlusive crises'],
        ['Warm, moist compresses. No ice', 'Apply warm, moist compresses to affected joints and avoid use of ice or cold compresses'],
        ['Oxygen as ordered', 'Administer oxygen therapy as indicated'],
      ],
      teach: [
        ['Drink enough every day', 'encourage adequate daily oral fluid intake to prevent dehydration'],
        ['Avoid extreme heat and cold', 'Avoid extreme temperatures and overheating because this can lead to dehydration'],
        ['Get vaccines, wash hands, avoid sick people', 'routine vaccinations, hand hygiene, and avoiding exposure to sick individuals'],
      ],
    },
    tests: [
      ['Hemoglobin electrophoresis', 'Finds the abnormal hemoglobin', 'a blood test that allows for the detection of abnormal types of hemoglobin'],
      ['Transfusion', 'Adds healthy red cells. Many transfusions can overload iron', 'repeated transfusions put clients at risk for iron overload'],
    ],
    meds: [
      { cls: 'opioids', drugs: ['morphine', 'hydromorphone'], why: ['For the severe pain of a crisis, on a schedule or by PCA', 'typically administered on a routine schedule or using patient-controlled analgesia (PCA) pumps'] },
      { cls: 'nsaids', why: ['For mild pain', 'may be effective for mild pain'] },
      { cls: 'acetaminophen', why: ['For mild pain', 'may be effective for mild pain'] },
    ],
    medsNote: ['Hydroxyurea reduces sickling but lowers blood counts. It is not in this library', 'hydroxyurea causes bone marrow suppression, so clients are at risk for abnormally low RBC, WBC, and platelets'],
    skills: ['pain-assessment', 'transfusion-of-blood-and-blood-products', 'intravenous-fluid-therapy', 'oxygen-therapy-systems'],
    example: {
      who: 'Mr. Okafor, 23, has sickle cell disease. He rates his leg pain 9 out of 10. His family brought an ice pack.',
      q: 'What do you do with the ice?',
      right: 'Put it away and use warmth. Give his pain medication now',
      wrong: ['Put it on the leg for 20 minutes', 'Alternate ice and heat'],
      why: ['Cold narrows the vessels. Warmth opens them', 'Warmth causes vasodilation and increases circulation to hypoxic areas, but cold causes vasoconstriction'],
    },
  },
  {
    id: 'lupus', name: 'Lupus (SLE)', aka: ['SLE', 'systemic lupus erythematosus', 'butterfly rash', 'autoimmune'], sys: 'blood',
    src: ['sle'],
    picture: 'disruptions-in-the-immune-system.4',
    what: [
      ['The immune system attacks the body\'s own healthy tissue', 'the immune system mistakenly attacking healthy cells and tissues, leading to inflammation and damage'],
      ['It can touch many organs', 'can affect various different organs and tissues in the body'],
    ],
    flow: [
      ['Mistaken identity', 'The immune system cannot tell germs from healthy tissue', 'the immune system loses its ability to differentiate between foreign substances (like viruses or bacteria) and the body\'s healthy tissues'],
      ['Attack', 'It makes antibodies against the body', 'the production of autoantibodies that attack the body\'s own cells and tissues'],
      ['Flares', 'Times with more disease come and go', 'SLE often follows a pattern of flare-ups'],
    ],
    signs: [
      ['face', 'Butterfly rash over nose and cheeks', 'a classic rash that appears on the face across the nose and cheeks called a butterfly rash'],
      ['hand', 'Several stiff, painful joints, worst in the morning', 'often affecting multiple joints; morning stiffness; and joint deformities'],
      ['whole', 'Rash after sun', 'Rash or reaction to sunlight exposure'],
      ['bladder', 'Blood or protein in the urine', 'or blood in urine, suggesting kidney inflammation'],
      ['lungs', 'Fluid around the lungs', 'or accumulation of fluid in the space around the lungs'],
      ['head', 'Headache, memory loss', 'Headaches, cognitive dysfunction, memory loss'],
    ],
    urgent: [
      ['Blood in the urine: the kidneys may be inflamed', 'or blood in urine, suggesting kidney inflammation'],
      ['Change in vision or eye pain', 'Vision changes, dry eyes, eye pain'],
    ],
    care: {
      watch: [
        ['Every body system: signs come and go', 'may be found across various body systems and can fluctuate'],
        ['Mood', 'Anxiety, depression, or mood swings'],
      ],
      act: [
        ['Listen: living with this is hard', 'encourage a client\'s open communication about the emotional impact of living with a chronic illness'],
        ['Help to find a support group', 'Nurses facilitate access to support groups or counseling services'],
      ],
      teach: [
        ['Protect the skin from the sun', 'including sun protection, balanced nutrition, and exercise'],
        ['Wash hands and avoid people with infections', 'the importance of good hand hygiene and avoiding individuals with infections'],
      ],
    },
    tests: [
      ['No single test', 'Providers look at the whole picture', 'There are no specific tests to diagnose lupus'],
      ['ANA', 'Antibodies against the body\'s own cells', 'Detects the presence of antibodies that attack the body\'s own cells'],
      ['ESR and CRP', 'Signs of inflammation', 'These tests identify signs of inflammatory processes within the body'],
    ],
    meds: [
      { cls: 'nsaids', drugs: ['ibuprofen', 'naproxen'], why: ['Ease mild joint pain', 'reduce inflammation, alleviate mild joint pain, and manage musculoskeletal symptoms'] },
      { cls: 'steroids', drugs: ['prednisone'], why: ['For severe disease', 'Corticosteroids like prednisone reduce inflammation in severe or organ-threatening manifestations of SLE'] },
      { cls: 'cytotoxics', drugs: ['methotrexate'], why: ['Calms the immune system when other medicines do not work', 'may be prescribed to suppress the immune system and control disease activity'] },
      { cls: 'transplant', why: ['Used in some cases to calm the immune system', 'Calcineurin inhibitors like tacrolimus or cyclosporine may be prescribed in certain cases to suppress the immune response'] },
    ],
    medsNote: ['Hydroxychloroquine eases joint pain and rashes and prevents flares. It is not in this library', 'to manage joint pain, skin rashes, and fatigue and to prevent flare-ups'],
    skills: ['focused-assessments', 'pain-assessment', 'hand-hygiene-and-non-sterile-gloves'],
    example: {
      who: 'Ms. Garcia, 31, has lupus and takes methotrexate. Her nephew has the flu and she wants to visit him.',
      q: 'What do you advise?',
      right: 'Wait until he is well, and keep washing your hands',
      wrong: ['Go, lupus is not an infection', 'Skip one dose of methotrexate and go'],
      why: ['Her medicine lowers her defences', 'the importance of good hand hygiene and avoiding individuals with infections'],
    },
  },
];
