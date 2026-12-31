import type { Condition } from '../types';

export const BONES: Condition[] = [
  {
    id: 'fracture', name: 'Fracture', aka: ['broken bone', 'hip fracture', 'broken hip', 'cast care', 'compartment syndrome', 'traction', 'ORIF'], sys: 'bones',
    src: ['fx'],
    picture: 'musculoskeletal-system.2',
    what: [
      ['A break in a bone', 'when there is a break or disruption in the integrity of a bone'],
      ['A broken hip in an older adult is usually from a fall', 'Hip fractures are typically caused by a fall, especially in older adults with preexisting osteoporosis'],
    ],
    flow: [
      ['The bone breaks', 'Vessels tear and a clot forms', 'blood vessels at the injury site rupture, leading to the formation of a blood clot or hematoma'],
      ['Soft callus', 'In the first weeks it holds the ends together', 'the granulation tissue develops into a soft callus made of collagen and cartilage, stabilizing the fractured bone ends'],
      ['New bone', 'Healing takes about 6 weeks, sometimes 6 months', 'bone healing is completed within about six weeks; however, in older individuals or cases with complications, it may take up to six months'],
    ],
    signs: [
      ['arm', 'Pain, swelling, a bent shape', 'Pain at the site of injury, swelling of soft tissue, deformity or misalignment'],
      ['hand', 'Numb or tingling below the break', 'Numbness or tingling distal to the injury'],
      ['hip', 'Broken hip: cannot stand on the leg', 'An inability to stand or put weight on the affected leg'],
      ['leg', 'Broken hip: the leg is shorter', 'The injured leg appears shorter than the other leg'],
      ['foot', 'Broken hip: the leg turns outward', 'The injured leg is rotated outwards'],
    ],
    urgent: [
      ['Severe pain that opioids do not help: compartment syndrome. Get help now', 'severe, unrelenting pain that is disproportionate to the injury and is unresponsive to opioid administration'],
      ['The other warning signs: numb, cool, pale, no pulse, cannot move', 'Decreased or absent pulses distal to the injury'],
      ['Trouble breathing, confusion, tiny red spots and fever: fat embolism', 'Symptoms include respiratory distress, altered mental status, petechial rash, and fever'],
      ['Fast heart, low blood pressure, less alert: heavy bleeding', 'characterized by a rapid heart rate, low blood pressure, and altered consciousness'],
    ],
    care: {
      watch: [
        ['Colour, circulation, movement and feeling below the break', 'assess neurovascular status (color, circulation, movement, and sensation) of the affected limb'],
        ['Cast: bad smell or discharge can mean infection', 'Assess for any foul smell or discharge around the cast, indicating possible infection'],
        ['One leg swollen, warm and painful: a clot', 'Symptoms of DVT include unilateral swelling, pain, warmth'],
        ['Skin around the cast or traction', 'Regularly inspect the skin around the edges of the cast for redness, irritation, or breakdown'],
      ],
      act: [
        ['Raise the limb on a pillow, if the provider allows it', 'the injured area should be placed on a pillow and elevated'],
        ['Ice for 10 to 20 minutes, with a thin cloth on the skin', 'ice or a cold pack is on the affected area for 10 to 20 minutes at a time'],
        ['Traction weights hang free, never on the floor or bed', 'Ensure that weights are properly suspended and freely hanging, avoiding contact with the floor or the bed'],
        ['Get moving early', 'Early ambulation and/or range-of-motion exercises can prevent muscle atrophy, joint stiffness, and the development of deep vein thrombosis'],
      ],
      teach: [
        ['Keep the cast dry', 'the importance of keeping the cast dry to prevent skin irritation'],
        ['Put nothing inside the cast', 'Advise against placing objects down into the cast'],
        ['Report numbness, tingling or a change of colour', 'including signs of complications such as numbness, tingling, or color changes'],
      ],
    },
    tests: [
      ['X-ray', 'The most common test', 'This is the most common test used to diagnose a fracture'],
      ['Closed reduction', 'The bone is set without a cut', 'manipulates the fractured bones back into their proper position without making an incision'],
      ['Surgery (ORIF)', 'Pins, plates or screws hold the bone', 'held together) with hardware like metal pins, plates, rods, or screws'],
      ['Hip repair', 'Usually within 48 hours', 'Hip fractures typically require surgical repair within 48 hours of the injury'],
    ],
    meds: [
      { cls: 'opioids', drugs: ['morphine', 'hydromorphone', 'oxycodone'], why: ['For strong pain at the start', 'Pain medications, such as opioids or local anesthetics, may be prescribed to alleviate discomfort during the acute phase of a fracture'] },
      { cls: 'heparins', drugs: ['enoxaparin', 'dalteparin'], why: ['Prevent clots after surgery', 'hospitalized clients are often prescribed anticoagulants to prevent deep vein'] },
      { cls: 'cephalosporins', drugs: ['cefazolin'], why: ['An antibiotic for open fractures or surgery', 'Antibiotics may be prescribed for open fractures or for those repaired with surgery'] },
    ],
    skills: ['focused-assessments', 'pain-assessment', 'patient-transfers', 'fall-prevention'],
    example: {
      who: 'Mr. Dubois, 34, has a new cast on his lower leg. Morphine does not touch the pain, and his toes tingle.',
      q: 'What do you do?',
      right: 'Check pulse, colour and movement, and call the provider now',
      wrong: ['Give the next morphine dose early', 'Tell him the first night is always bad'],
      why: ['Pain that opioids do not help is typically the first sign of compartment syndrome', 'Pain is typically the first sign of ACS. It is described as severe, unrelenting pain that is disproportionate to the injury and is unresponsive to opioid administration'],
    },
  },
  {
    id: 'osteoarthritis', name: 'Osteoarthritis and joint replacement', aka: ['OA', 'arthritis', 'hip replacement', 'knee replacement', 'arthroplasty', 'hip precautions'], sys: 'bones',
    src: ['oa'],
    picture: 'musculoskeletal-system.3',
    what: [
      ['The cushion in a joint wears away', 'the breakdown of joint cartilage and changes in the underlying bone'],
      ['Often knees, hips, spine and hands', 'typically affects weight-bearing joints such as the knees, hips, spine, and hands'],
    ],
    flow: [
      ['Wear', 'Years of use, or an old injury', 'cartilage wears away due to repetitive overuse of a joint'],
      ['No repair', 'Cartilage cannot fix itself', 'the inability of the cartilage to repair itself'],
      ['Pain and stiffness', 'The joint moves less', 'stiffness and reduced range of motion in affected joints'],
    ],
    signs: [
      ['hip', 'Pain after activity or a long rest', 'with pain, especially after activity or prolonged rest'],
      ['leg', 'Stiff knee that grates or crackles', 'or grating or crackling sensation, with joint movement'],
      ['hand', 'Swollen or bent joints', 'visible joint deformities or swelling'],
      ['whole', 'Often not the same on both sides', 'Asymmetrical joint involvement'],
    ],
    urgent: [
      ['After hip replacement: sudden pain, a "snap", or cannot stand on the leg: the hip may be out', 'sudden onset of pain, a "snapping" feeling, or the sudden inability to walk or bear weight on the affected leg'],
      ['After surgery: chest pain or short of breath', 'Sudden symptoms of chest pain and/or shortness of breath should be immediately reported'],
    ],
    care: {
      watch: [
        ['Pain, and how well the medication works', 'assess the client\'s pain level and evaluate their response to prescribed medications'],
        ['After surgery: calf pain, swelling, warmth', 'including unilateral calf pain, swelling, redness, and warmth'],
        ['After surgery: bleeding through the dressing', 'Monitor the surgical site dressing for excessive bleeding'],
        ['After surgery: temperature and wound', 'Monitor the client\'s temperature, surgical limb, and white blood cell count for signs of infection'],
      ],
      act: [
        ['Pain medication about one hour before physiotherapy', 'with planned doses about one hour before physical therapy'],
        ['Heat, cold, a cane or a brace', 'assistive devices like canes, braces, or splints can help reduce stress on affected joints'],
        ['Give time between lying, sitting and standing', 'Allow time between position changes and before standing to prevent postural hypotension'],
      ],
      teach: [
        ['New hip: do not cross the legs', 'Avoid crossing the legs or feet'],
        ['New hip: do not bend past 90 degrees', 'Do not flex the hip more than 90 degrees'],
        ['New hip: sleep with a pillow between the legs', 'Sleep with a pillow between your legs'],
        ['A healthy weight takes stress off the joints', 'Maintaining a healthy weight or losing excess weight reduces stress on weight-bearing joints'],
        ['Take away loose rugs', 'recommendations for preventing falls, like removing throw rugs'],
      ],
    },
    tests: [
      ['X-ray', 'Shows the damage in the joint', 'X-rays may be ordered by the health care provider to visualize joint damage'],
      ['Joint replacement', 'When other treatment is not enough', 'In severe cases where conservative treatments fail, surgical options'],
    ],
    meds: [
      { cls: 'acetaminophen', why: ['For pain', 'Acetaminophen is an analgesic that reduces pain'] },
      { cls: 'nsaids', drugs: ['ibuprofen', 'naproxen', 'celecoxib'], why: ['For pain and swelling', 'reduce pain, as well as inflammation'] },
      { cls: 'heparins', drugs: ['enoxaparin', 'dalteparin'], why: ['After joint surgery, to prevent clots', 'Anticoagulant therapy is administered for up to several weeks'] },
    ],
    skills: ['assisting-a-patient-to-a-sitting-position-and-am', 'patient-transfers', 'body-mechanics', 'fall-prevention'],
    example: {
      who: 'Mrs. Nguyen, 70, had her hip replaced two days ago. She leans far forward to pick up her slippers.',
      q: 'What do you do?',
      right: 'Stop her kindly and hand her the slippers',
      wrong: ['Praise her for moving so well', 'Ask her to cross her legs and try again'],
      why: ['Bending past 90 degrees can push the new hip out', 'Do not flex the hip more than 90 degrees'],
    },
  },
  {
    id: 'osteoporosis', name: 'Osteoporosis', aka: ['thin bones', 'weak bones', 'bone density', 'osteopenia'], sys: 'bones',
    src: ['op'],
    picture: 'musculoskeletal-system.2',
    what: [
      ['Bones get thin and break easily, above all hips, spine and wrists', 'leading to bone fragility and increased risk of fractures in the hips, spine, and wrist'],
      ['It is silent until something breaks', 'Osteoporosis is often considered a silent disease'],
    ],
    flow: [
      ['Out of balance', 'Bone is taken away faster than it is built', 'Bone resorption outpaces bone formation'],
      ['Less bone', 'The structure gets weak', 'leading to a reduction in bone mass and structural deterioration'],
      ['A break', 'From a simple fall, or just daily life', 'often resulting from a simple fall or even during routine daily activities'],
    ],
    signs: [
      ['whole', 'Gets shorter', 'decreased height; vertebral compression fractures'],
      ['lungs', 'A bent back, less room for the lungs', 'Reduced lung capacity or respiratory complications due to spinal deformities'],
      ['hip', 'Breaks after a small fall', 'hip, wrist, or other fractures from minor trauma or falls'],
    ],
    urgent: [
      ['New pain after even a small fall: think of a fracture', 'hip, wrist, or other fractures from minor trauma or falls'],
    ],
    care: {
      watch: [
        ['Who is at risk: age, women after menopause, steroids, smoking, alcohol', 'certain medications like corticosteroids, and lifestyle factors like smoking, excessive alcohol consumption, and lack of exercise'],
        ['Falls at home', 'identify potential fall hazards in the home'],
      ],
      act: [
        ['Make the home safe: no loose rugs, good light, handrails', 'removing rugs, improving lighting, and installing handrails'],
        ['Check the cane or walker is used well', 'Techniques for using assistive devices like canes and walkers are reinforced to prevent falls'],
      ],
      teach: [
        ['Walk, dance, lift light weights', 'Weight-bearing exercises and resistance training help maintain bone density and strength'],
        ['Calcium and vitamin D: dairy, leafy greens, fortified juice', 'Calcium and vitamin D dietary sources include dairy products, leafy greens, and calcium-fortified foods like orange juice'],
        ['Stop smoking, and drink little alcohol', 'Clients who smoke are advised to stop smoking, and excessive alcohol consumption should be avoided because it can weaken bones'],
      ],
    },
    tests: [
      ['DEXA scan', 'The best test. A T-score below -2.5 means osteoporosis', 'a T-score of lower than -2.5 is diagnostic for osteoporosis'],
      ['FRAX', 'Works out the risk of a break over 10 years', 'estimates a client\'s ten-year probability of a hip fracture or other major fracture'],
    ],
    meds: [
      { cls: 'bone', why: ['An injection twice a year', 'Denosumab is a monoclonal antibody injection given twice yearly'] },
    ],
    medsNote: ['Alendronate and risedronate slow bone loss. They are not in this library', 'slow bone loss and reduce fracture risk by inhibiting bone breakdown'],
    skills: ['fall-prevention', 'assisting-a-patient-to-a-sitting-position-and-am', 'intradermal-and-subcutaneous-injections'],
    example: {
      who: 'Mrs. Brown, 76, takes prednisone every day. She slipped on a rug and now her wrist hurts.',
      q: 'What do you think of?',
      right: 'A fracture. Prednisone and age both weaken bones',
      wrong: ['A bruise, because the fall was small', 'Arthritis, because of her age'],
      why: ['With weak bones a small fall is enough', 'often resulting from a simple fall or even during routine daily activities'],
    },
  },
  {
    id: 'rheumatoid-arthritis', name: 'Rheumatoid arthritis', aka: ['RA', 'arthritis', 'autoimmune'], sys: 'bones',
    src: ['ra'],
    picture: 'musculoskeletal-system.3',
    what: [
      ['The immune system attacks the lining of the joints', 'a chronic, systemic autoimmune disorder primarily affecting the synovial tissue (i.e., the lining of joints)'],
      ['It hits the same joints on both sides', 'bilateral, meaning it affects both sides of the body, and often involves multiple joints simultaneously'],
    ],
    flow: [
      ['Attack', 'The immune system attacks the joint lining', 'The immune system\'s attack on the synovial tissue'],
      ['Flare and calm', 'It gets worse and better by turns', 'its pattern of remission and exacerbations'],
      ['Lasting damage', 'Joints bend and stiffen', 'Severe joint deformities, such as swan-neck or boutonniere deformities, limited range of motion'],
    ],
    signs: [
      ['hand', 'Swollen, warm, painful joints in both hands and wrists', 'symmetrical involvement of multiple joints, such as hands and wrists'],
      ['whole', 'Stiff for more than 30 minutes in the morning', 'morning stiffness lasting greater than 30 minutes'],
      ['lungs', 'Mild chest pain when breathing, dry cough', 'Mild pleuritic chest pain or dry cough'],
      ['face', 'Dry, irritated eyes', 'Mild eye dryness or irritation'],
    ],
    urgent: [
      ['Any sign of infection on immune-suppressing medicine', 'Monitor for signs of infection and seek prompt medical attention if symptoms arise'],
    ],
    care: {
      watch: [
        ['Pain, with a scale', 'assess client\'s pain levels using pain scales'],
        ['Skin under splints and braces', 'perform skin assessments on areas at risk for skin breakdown'],
      ],
      act: [
        ['Heat, cold, massage, rest for the mind', 'such as heat or cold therapy, massage, or relaxation techniques'],
        ['Help to use splints and braces well', 'assist in joint protection by reinforcing the effective use of splints or braces'],
        ['Work with physio and occupational therapy', 'integral for maintaining joint flexibility, strength, and function'],
      ],
      teach: [
        ['Wash hands often', 'Regular and thorough handwashing with soap and water or using alcohol-based hand sanitizers helps prevent the spread of infections'],
        ['Stay away from people who are ill', 'Clients should avoid close contact with individuals who are sick'],
        ['Keep vaccines up to date', 'Staying up-to-date on vaccinations, including flu shots'],
      ],
    },
    tests: [
      ['Rheumatoid factor (RF)', 'Finds unusual antibodies', 'Detects atypical IgG and IgM antibodies'],
      ['ESR and CRP', 'Show how much inflammation there is', 'Assists in gauging the level of inflammation present'],
    ],
    meds: [
      { cls: 'cytotoxics', drugs: ['methotrexate', 'cyclophosphamide'], why: ['Methotrexate slows the joint damage', 'Methotrexate is one of the most commonly used DMARDs due to its effectiveness in reducing inflammation and slowing joint damage'] },
      { cls: 'steroids', drugs: ['prednisone'], why: ['Fast relief in a flare', 'It is often prescribed for acute flare-ups of RA or as a short-term bridge therapy'] },
      { cls: 'nsaids', drugs: ['ibuprofen', 'naproxen'], why: ['For pain', 'Acetaminophen, ibuprofen, naproxen, or opioids may be prescribed to manage chronic pain'] },
      { cls: 'acetaminophen', why: ['For pain', 'Acetaminophen, ibuprofen, naproxen, or opioids may be prescribed to manage chronic pain'] },
    ],
    medsNote: ['Infliximab and adalimumab (biologics) block TNF and raise the risk of infection. They are not in this library', 'these medications can suppress the immune system, increasing'],
    skills: ['pain-assessment', 'hand-hygiene-and-non-sterile-gloves', 'assisting-a-patient-to-a-sitting-position-and-am'],
    example: {
      who: 'Ms. Kim, 44, takes methotrexate for rheumatoid arthritis. Today she has a fever and a cough.',
      q: 'What do you do?',
      right: 'Report it now. On this medicine an infection can turn serious',
      wrong: ['Tell her a fever is part of a flare', 'Offer a warm pack and check tomorrow'],
      why: ['Her medicine holds back her defences', 'Monitor for signs of infection and seek prompt medical attention if symptoms arise'],
    },
  },
];
