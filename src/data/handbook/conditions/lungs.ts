import type { Condition } from '../types';

export const LUNGS: Condition[] = [
  {
    id: 'asthma', name: 'Asthma', aka: ['wheezing', 'asthma attack', 'status asthmaticus', 'bronchospasm'], sys: 'lungs',
    src: ['asthma'],
    picture: 'circulatory-and-respiratory-systems.9',
    what: [
      ['Inflamed airways that become narrow, so it is hard to breathe', 'chronic inflammation in the airways, resulting in narrowed air passages'],
      ['Attacks come and go, and many people have no symptoms in between', 'Between these episodes, many individuals with asthma are asymptomatic'],
    ],
    flow: [
      ['Trigger', 'Allergens, exercise, smoke, cold air, strong emotion', 'allergens, exercise, tobacco smoke, air pollutants, gastroesophageal reflux disease, cold air, and extreme emotion'],
      ['Inflammation', 'The airways swell and narrow', 'chronic inflammation in the airways, resulting in narrowed air passages'],
      ['Muscles tighten', 'The muscle around the airways squeezes', 'bronchoconstriction that tightens the smooth muscle surrounding the airways, further limiting airflow'],
      ['Hard to breathe', 'Wheezing, tight chest, cough', 'repeated episodes of wheezing, dyspnea, chest tightness, and nighttime or early morning coughing'],
    ],
    signs: [
      ['lungs', 'Wheezing and shortness of breath', 'repeated episodes of wheezing, dyspnea, chest tightness'],
      ['lungs', 'Tight chest', 'chest tightness, and nighttime or early morning coughing'],
      ['neck', 'Cough at night or early in the morning', 'Nighttime or early morning coughing'],
      ['head', 'Waking up at night', 'Awakening at night with asthma symptoms'],
    ],
    urgent: [
      ['Trouble walking or talking, or blue lips or nails: take the rescue inhaler and call 911', 'trouble walking and talking due to shortness of breath or their lips or fingernails become cyanotic, they should take another dose of quick-relief medication and immediately call 911'],
      ['Silent chest: almost no breath sounds', 'Silent chest - minimal or no breath sounds heard on auscultation'],
      ['The rescue inhaler does not help', 'Symptoms are not relieved by quick-relief medicines'],
      ['Sleepy, exhausted, less alert', 'Decreased mental alertness'],
    ],
    care: {
      watch: [
        ['Listen: wheezing that stops without relief can be a silent chest', 'Silent chest - minimal or no breath sounds heard on auscultation'],
        ['Peak flow of 50 to 79% of personal best: yellow zone, the asthma is getting worse', 'peak flow readings of 50 to 79% of their personal best indicate they are in the Yellow Zone'],
        ['In a severe attack: continuous vital signs, SpO₂ and ECG', 'Continuous monitoring of vital signs and oxygen saturation levels and an electrocardiogram (ECG)'],
      ],
      act: [
        ['Sit the person upright or in the tripod position', 'sitting upright or using tripod positioning can help with lung expansion'],
        ['Breathe with them: pursed lips let trapped air out', 'pursed-lip breathing reduces air trapping that can occur during an asthma attack'],
        ['Stay with them and keep the room calm: fear makes breathing worse', 'maintains a calm environment, stays with the client, and encourages relaxation techniques to decrease anxiety'],
      ],
      teach: [
        ['Have a written asthma action plan: green, yellow and red zones', 'should have a written "Asthma Action Plan" from their health care provider'],
        ['Rescue inhaler for an attack, controller inhaler to prevent one. A controller does not stop an attack', 'Long-term control medicines help prevent asthma attacks, but they do not resolve symptoms that occur during an asthma attack'],
        ['Know your triggers and avoid them', 'recognize their triggers and avoid them to prevent asthma attacks'],
      ],
    },
    tests: [
      ['Peak flow', 'How fast the person can blow air out', 'measures the rate of air that can be forcefully breathed out of the lungs'],
      ['Spirometry', 'Air flow that improves clearly after a bronchodilator points to asthma', 'a significant increase in FEV1 after bronchodilator administration, indicates asthma'],
      ['Allergy tests', 'Look for the triggers', 'identify specific allergens that can trigger an individual\'s asthma symptoms'],
    ],
    meds: [
      { cls: 'saba', why: ['Rescue: opens the airways fast. In the US, salbutamol is called albuterol', 'albuterol or ipratropium relax airway smooth muscles and rapidly relieve bronchoconstriction'] },
      { cls: 'ics', why: ['Controller: calms the inflammation over time', 'anti-inflammatory medications that reduce airway inflammation. They are used for long-term prevention'] },
      { cls: 'ltra', why: ['A tablet for prevention', 'is indicated for the prophylaxis and chronic treatment of asthma', 'fda:montelukast'] },
      { cls: 'steroids', why: ['Given by IV in a severe attack to bring swelling down', 'administered intravenously to quickly reduce airway inflammation and swelling'] },
      { cls: 'electrolytes', drugs: ['magnesium-sulfate'], why: ['IV magnesium can relax the airways in a severe attack', 'Intravenous magnesium sulfate may be administered to relax bronchial smooth muscles'] },
    ],
    skills: ['administering-inhaled-medications', 'pulse-oximetry', 'focused-assessments', 'positioning-patients-in-bed'],
    example: {
      who: 'Leo, 19, was wheezing loudly. Now the wheezing has stopped, but he is exhausted and can hardly answer you.',
      q: 'What does the quiet chest tell you?',
      right: 'Almost no air is moving: this is an emergency',
      wrong: ['The attack is over: he can rest', 'The inhaler worked: check him in an hour'],
      why: ['A silent chest, exhaustion and less alertness are signs of a life-threatening attack', 'Silent chest - minimal or no breath sounds heard on auscultation Exhaustion'],
    },
  },
  {
    id: 'copd', name: 'COPD', aka: ['chronic obstructive pulmonary disease', 'emphysema', 'chronic bronchitis'], sys: 'lungs',
    src: ['copd'],
    picture: 'circulatory-and-respiratory-systems.10',
    what: [
      ['A long-term lung disease that makes it hard to move air in and out', 'characterized by the obstruction of airflow in and out of the lungs'],
      ['It gets worse over time. Smoking is the main cause', 'The primary cause of COPD is cigarette smoking'],
    ],
    flow: [
      ['Lungs are irritated', 'Mostly by cigarette smoke, also by polluted air, dust or chemicals', 'prolonged exposure to irritants that damage the lungs, such as environmental exposures, including air pollution, dust, chemicals, or secondhand smoke'],
      ['Airways swell and clog', 'Thick walls and more mucus', 'The airways make more mucus than usual and can become clogged'],
      ['Air sacs break down', 'The walls between them are destroyed', 'The walls between many of the air sacs are destroyed'],
      ['Air is trapped', 'It is harder to take in oxygen and breathe out CO₂', 'the ability to inhale oxygen and exhale carbon dioxide is affected'],
    ],
    signs: [
      ['lungs', 'Short of breath, more with activity', 'Dyspnea, especially with physical activity'],
      ['neck', 'A cough that stays, with mucus. Often the first symptom', 'sometimes called a smoker\'s cough. This is often the first symptom of COPD'],
      ['lungs', 'Wheezing and a barrel-shaped chest', 'Barrel chest due to hyperinflated alveoli'],
      ['hand', 'Clubbed fingertips from low oxygen over a long time', 'Nail clubbing from chronic hypoxia'],
      ['whole', 'Tired, eats less, loses muscle', 'Reduced muscle strength or muscle wasting'],
    ],
    urgent: [
      ['More short of breath than usual, and oxygen lower than their baseline', 'worsening dyspnea and oxygen saturation levels lower than their baseline'],
      ['New confusion or less alert: oxygen may be too low or CO₂ too high', 'New onset confusion or change in level of consciousness if hypoxia or hypercapnia is present'],
      ['Fever, worse cough, thick yellow or green sputum', 'may also have a fever, increased chest tightness, worsening cough, and purulent sputum'],
    ],
    care: {
      watch: [
        ['SpO₂ target is usually 88 to 92%, lower than for most people', 'Aim for their prescribed target oxygen saturation level (usually between 88-92%)'],
        ['Watch SpO₂, breathing rate and how the person looks, all the time on oxygen', 'Continuously monitor the client\'s pulse oximetry level, respiratory rate, and clinical condition'],
        ['Know the baseline, so you see a change early', 'aware of a client\'s baseline status to recognize signs of clinical deterioration'],
      ],
      act: [
        ['Low-flow oxygen, usually no more than 2 to 3 litres unless ordered otherwise', 'Provide oxygen at a low-flow rate, typically no more than 2-3 liters unless otherwise prescribed'],
        ['Help with positioning, coughing and pursed-lip breathing', 'coughing and breathing techniques, positioning, and pursed-lip breathing are helpful techniques'],
        ['Spread activity out to save energy', 'energy conservation techniques to clients with COPD to help them manage fatigue and activity intolerance'],
      ],
      teach: [
        ['Stopping smoking is the most important step', 'The primary intervention for clients with COPD who smoke is smoking cessation'],
        ['Keep vaccines up to date', 'the importance of maintaining current vaccinations to prevent illness, such as influenza, COVID-19, and pneumococcal'],
        ['Know the signs of a flare-up and call early', 'recognize symptoms of acute exacerbations that require prompt notification of the health care provider'],
        ['Drink enough to keep mucus thin', 'maintain proper hydration to keep secretions thin and easily removed by coughing'],
      ],
    },
    tests: [
      ['Spirometry', 'The main test. It can find COPD before symptoms show', 'Spirometry can detect COPD even before symptoms are recognized'],
      ['ABG', 'In a flare-up: low oxygen and rising CO₂', 'ABG results indicating hypoxemia (low PaO2) and worsening hypercapnia (high PaCO2)'],
      ['Chest X-ray', 'Checks for pneumonia', 'A chest X-ray may be obtained to assess for pneumonia'],
      ['CPAP or BiPAP', 'Breathing support through a mask in a bad flare-up', 'noninvasive positive pressure ventilation, commonly referred to as CPAP or BiPAP'],
    ],
    meds: [
      { cls: 'saba', why: ['Quick relief of shortness of breath', 'SABAs relieve symptomatic bronchoconstriction and improve airflow. They provide quick relief of symptoms'] },
      { cls: 'inhaledac', why: ['Open the airways and reduce mucus', 'Anticholinergic bronchodilators reduce bronchoconstriction and mucus production'] },
      { cls: 'ics', why: ['Calm inflammation in the airways', 'reduce and control inflammation in the airways and lung tissues'] },
      { cls: 'steroids', why: ['By mouth or IV in a flare-up', 'require oral corticosteroids, like prednisone, to systemically reduce airway inflammation'] },
      { cls: 'macrolide', why: ['Antibiotics only when a bacterial infection is suspected or confirmed', 'Antibiotics may be prescribed when a respiratory bacterial infection is suspected or confirmed'] },
    ],
    skills: ['cautions-with-oxygen-therapy', 'oxygen-therapy-systems', 'administering-inhaled-medications', 'pulse-oximetry'],
    example: {
      who: 'Mr. Gagnon, 71, has COPD. His SpO₂ is 90% on 2 litres. A visitor asks you to turn the oxygen up "so it reaches 100".',
      q: 'What do you do?',
      right: 'Leave it: 90% is inside his target range. Explain why, and keep watching',
      wrong: ['Turn it up to 10 litres', 'Take the oxygen off'],
      why: ['Too much oxygen can slow the breathing of a person with COPD', 'could potentially suppress their drive to breathe and cause a decreased respiratory rate'],
    },
  },
  {
    id: 'pneumonia', name: 'Pneumonia', aka: ['chest infection', 'lung infection', 'CAP', 'HAP', 'aspiration'], sys: 'lungs',
    src: ['pna'],
    picture: 'circulatory-and-respiratory-systems.10',
    what: [
      ['An infection that fills the air sacs of the lungs with fluid or pus', 'inflammation and infection within the alveoli, causing them to fill with fluid or purulent material'],
      ['Bacteria, viruses or fungi can cause it', 'caused by a variety of microorganisms, including bacteria, viruses, and fungi'],
    ],
    flow: [
      ['Germs reach the lungs', 'Also when food, drink or vomit goes the wrong way', 'inhales food, drink, vomit, saliva, or medication into the lungs instead of swallowing it'],
      ['Air sacs fill', 'Fluid or pus takes the place of air', 'causing them to fill with fluid or purulent material'],
      ['Less oxygen', 'Oxygen readings go down', 'decreased pulse oximetry readings'],
      ['The person is ill', 'Cough, fever, chills, hard to breathe', 'productive cough, fever, chills, and difficulty breathing'],
    ],
    signs: [
      ['lungs', 'Cough, dry or with thick coloured sputum', 'Cough, nonproductive or productive of purulent sputum'],
      ['lungs', 'Chest pain, worse with a deep breath or cough', 'pleuritic chest pain, worse with deep breathing or coughing'],
      ['lungs', 'Fast, hard breathing and fine crackles', 'labored breathing; tachypnea; fine crackles on auscultation'],
      ['whole', 'High fever and shaking chills', 'Fever, shaking chills, most often with high temperature'],
      ['heart', 'Fast heart rate', 'Cardiovascular Tachycardia'],
    ],
    urgent: [
      ['New confusion', 'New onset confusion or altered mental status'],
      ['Blue or grey skin, from a lack of oxygen', 'cyanosis, or bluish or grayish skin due to lack of oxygen'],
    ],
    care: {
      watch: [
        ['Breathing rate, SpO₂ and lung sounds', 'labored breathing; tachypnea; fine crackles on auscultation; and decreased pulse oximetry readings'],
        ['Fluids in and out: fever and fast breathing dry people out', 'monitor fluid intake and output and for signs of fluid volume deficit'],
        ['Notice it early and tell the provider', 'recognize these symptoms early and notify the health care provider of suspected pneumonia'],
      ],
      act: [
        ['Help with coughing, deep breathing and the incentive spirometer', 'postural drainage, coughing and deep breathing, incentive spirometry'],
        ['Give oxygen to keep SpO₂ where it should be', 'Supplemental oxygen is prescribed to maintain adequate oxygen saturation levels'],
        ['Hand hygiene and the right precautions', 'including hand hygiene, personal protective equipment, and transmission-based precautions'],
      ],
      teach: [
        ['Drink at least 2 litres of water a day, unless fluids are limited', 'drink at least two liters of water daily to loosen secretions, unless they are on a fluid restriction'],
        ['Get the flu, COVID and pneumococcal vaccines', 'encouraged to receive influenza, COVID, and pneumococcal vaccines'],
      ],
    },
    tests: [
      ['Chest X-ray', 'Shows where the lung is inflamed or full of fluid', 'identifies areas of the lung that are inflamed or filled with fluid'],
      ['Sputum culture', 'Finds the germ, to choose the antibiotic', 'This is especially important for selecting appropriate antibiotic treatment'],
      ['Blood cultures', 'Shows if the infection has reached the blood', 'determine if bacterial pneumonia has spread to the blood'],
      ['ABG', 'How low the oxygen is, and how high the CO₂', 'determines the severity of hypoxemia and hypercapnia'],
    ],
    meds: [
      { cls: 'penicillins', why: ['For bacteria. The provider chooses by type of pneumonia and culture results', 'The antibiotic may be adjusted based on sputum or blood culture and sensitivity results'] },
      { cls: 'cephalosporins', why: ['For bacteria. The provider chooses by type of pneumonia and culture results', 'The antibiotic may be adjusted based on sputum or blood culture and sensitivity results'] },
      { cls: 'macrolide', why: ['For bacteria. The provider chooses by type of pneumonia and culture results', 'The antibiotic may be adjusted based on sputum or blood culture and sensitivity results'] },
      { cls: 'antivirals', drugs: ['oseltamivir'], why: ['When a virus is the cause', 'If pneumonia is caused by a viral infection, antiviral medications may be prescribed'] },
      { cls: 'acetaminophen', why: ['For fever and discomfort', 'may be prescribed to reduce fever and discomfort'] },
      { cls: 'saba', why: ['Open tight airways, mostly in people with asthma or COPD', 'alleviate bronchoconstriction and improve airflow, especially in clients with concurrent obstructive lung diseases like asthma or COPD'] },
    ],
    skills: ['focused-assessments', 'oxygen-therapy-systems', 'additional-precautions-and-personal-protective-e', 'pulse-oximetry'],
    example: {
      who: 'Mrs. Dubois, 84, has pneumonia. At breakfast she knew you. At lunch she does not know where she is.',
      q: 'What do you do?',
      right: 'Check her breathing and SpO₂ now, and tell the provider',
      wrong: ['Put it down to her age', 'Let her nap and look again tonight'],
      why: ['New confusion is a known sign of pneumonia, so do not put it down to age', 'New onset confusion or altered mental status'],
    },
  },
  {
    id: 'tuberculosis', name: 'Tuberculosis', aka: ['TB'], sys: 'lungs',
    src: ['tb'],
    picture: 'circulatory-and-respiratory-systems.9',
    what: [
      ['A contagious infection, mostly of the lungs', 'It primarily affects the lungs but can also target other parts of the body'],
      ['It spreads through the air when a person coughs or sneezes', 'spreads through the air when an infected person coughs or sneezes'],
    ],
    flow: [
      ['Breathed in', 'The germ enters the lung', 'an organism called a bacillus that enters the lung'],
      ['Walled off', 'The immune system builds a wall around it', 'walling off the bacillus, forming a tubercle'],
      ['Asleep (latent)', 'A healthy body can hold it back, with no symptoms', 'may heal this initial lesion and develop latent TB before any signs or symptoms of the illness occur'],
      ['Awake (active)', 'Later, or with weak immunity, it can spread', 'over time, or in immunocompromised states, spread to other areas of the lung or to other organs'],
    ],
    signs: [
      ['lungs', 'Cough for more than 2 weeks', 'Persistent cough for more than two weeks'],
      ['lungs', 'Coughing blood or thick sputum, chest pain', 'hemoptysis, purulent sputum, pleuritic chest pain'],
      ['whole', 'Night sweats, fever, weight loss without a reason', 'Fever, chills, night sweats, fatigue, malaise, or general discomfort, weakness, unexplained weight loss'],
      ['neck', 'Swollen lymph nodes', 'swelling of lymph nodes, especially in the neck'],
    ],
    urgent: [
      ['Suspected active TB: airborne precautions right away', 'airborne transmission precautions in place, including placement in private rooms with special air venting'],
      ['Bad headache, confusion and a stiff neck: TB can reach the brain', 'Tuberculous meningitis can lead to symptoms such as severe headache, confusion, stiffness of the neck'],
    ],
    care: {
      watch: [
        ['Side effects of the medicines, and when to call', 'potential side effects of their medications, including when to notify their health care provider'],
        ['Weight and appetite: malnutrition is common', 'Malnutrition is common in clients with TB'],
      ],
      act: [
        ['Wear an N95 with a person who has active TB', 'Health care workers wear N95 masks when caring for clients with active TB'],
        ['Watch each dose being taken, if ordered (directly observed therapy)', 'directly observed therapy (DOT) to ensure clients take their medications as directed for the full course of treatment'],
        ['It must be reported to public health', 'TB is a reportable disease to the public health department'],
      ],
      teach: [
        ['Take every dose to the end, or the germ can become resistant', 'for the full course of treatment to help prevent the development of drug resistance'],
        ['Cover coughs and throw tissues away safely', 'cough etiquette, respiratory hygiene, and proper disposal of tissues to prevent the spread of infection'],
        ['Not infectious any more only after 3 negative sputum samples', 'considered infectious until three negative sputum samples have been obtained'],
      ],
    },
    tests: [
      ['Skin test', 'Read it after 48 to 72 hours. Positive means exposure or a BCG vaccine, not active disease', 'The test is read 48 to 72 hours later to check for induration at the injection site. A positive reaction indicates exposure to TB or the BCG vaccine, but it does not confirm active disease'],
      ['Sputum culture', 'Confirms active TB', 'A sputum culture confirms the diagnosis of active TB'],
      ['Chest X-ray', 'Shows how much of the lung is affected', 'used to detect pulmonary TB and assess the extent of lung involvement'],
      ['Blood test (IGRA)', 'Shows the immune response to TB', 'measure the body\'s immune response to TB by detecting the release of interferon-gamma'],
    ],
    meds: [],
    medsNote: ['The four first-line drugs are isoniazid, rifampin, ethambutol and pyrazinamide, taken together for 4 to 9 months', 'The standard treatment includes four first-line drugs: isoniazid, rifampin, ethambutol, and pyrazinamide. Drug-sensitive TB is treated with a combination of these antibiotics over a period of four to nine months'],
    skills: ['additional-precautions-and-personal-protective-e', 'hand-hygiene-and-non-sterile-gloves', 'intradermal-and-subcutaneous-injections'],
    example: {
      who: 'Mr. Tran, 47, has coughed for a month, sweats at night and has lost weight. He is waiting in a full waiting room.',
      q: 'What do you do first?',
      right: 'Move him to a private room with airborne precautions',
      wrong: ['Give him a cough drop and let him wait his turn', 'Wait for the culture result before any precaution'],
      why: ['These are signs of active TB, and it spreads through the air', 'spreads through the air when an infected person coughs or sneezes'],
    },
  },
  {
    id: 'flu-covid-rsv', name: 'Flu, COVID-19 & RSV', aka: ['influenza', 'COVID', 'coronavirus', 'respiratory virus', 'RSV', 'cold'], sys: 'lungs',
    src: ['resp'],
    picture: 'circulatory-and-respiratory-systems.9',
    what: [
      ['Three contagious viruses that infect the airways and can make people very ill', 'represent three significant respiratory illnesses that have garnered global attention due to their contagious nature and potential for severe health complications'],
    ],
    flow: [
      ['Breathed in or touched', 'Droplets, or a surface with the virus on it', 'inhalation of respiratory droplets or contact with contaminated surfaces'],
      ['The virus multiplies', 'It enters the cells of the airway', 'facilitating viral entry and replication'],
      ['Inflammation', 'The body\'s reaction harms the airway and lungs', 'often leading to inflammation, tissue damage, and compromised lung function'],
    ],
    signs: [
      ['whole', 'Flu: fever, body aches, cough, sore throat', 'leading to symptoms such as fever, cough, sore throat, body aches'],
      ['head', 'COVID: headache, loss of taste or smell, brain fog', 'Headache, loss of taste or smell, and brain fog'],
      ['lungs', 'COVID: cough and shortness of breath', 'Cough, shortness of breath, and sore throat'],
      ['lungs', 'RSV: cough, wheezing, stuffy nose', 'Cough, wheezing, and nasal congestion'],
    ],
    urgent: [
      ['Severe trouble breathing: the person may need breathing support', 'Clients with severe respiratory distress may require more significant respiratory support'],
      ['Chest pain or palpitations with COVID: more common when it is severe', 'Chest pain and palpitations, more common in severe cases'],
    ],
    care: {
      watch: [
        ['Breathing and SpO₂: oxygen may be needed', 'Supplemental oxygen may be provided to maintain adequate oxygenation'],
        ['Signs of dehydration, above all with fever', 'Fluid intake helps prevent dehydration, especially in cases of fever and increased respiratory secretions'],
      ],
      act: [
        ['Droplet precautions: a surgical mask for staff and visitors', 'Surgical mask for health care workers and visitors'],
        ['A private room if there is one', 'Private room, if available'],
        ['Help with coughing and deep breathing', 'Effective coughing and deep breathing exercise are encouraged to help clear respiratory secretions'],
      ],
      teach: [
        ['Clean hands, cover coughs, use a mask', 'proper hand hygiene, respiratory hygiene and cough etiquette, and the use of personal protective equipment (PPE)'],
        ['Know when to get medical help', 'the signs and symptoms of respiratory viral infections, including when to seek medical attention'],
      ],
    },
    tests: [
      ['RT-PCR', 'The most reliable test for flu', 'detect viral RNA and are considered the gold standard for diagnosing influenza'],
      ['Rapid antigen test', 'Fast, but misses more cases than PCR', 'While generally less sensitive than RT-PCR, antigen tests provide quicker results'],
    ],
    meds: [
      { cls: 'antivirals', drugs: ['oseltamivir'], why: ['Makes flu shorter and milder', 'may be prescribed to reduce the severity and duration of influenza symptoms'] },
      { cls: 'acetaminophen', why: ['For fever and body aches', 'may be ordered to help minimize symptoms of fever and alleviate body aches'] },
      { cls: 'steroids', why: ['Lower inflammation in severe cases', 'With more severe cases of respiratory viral infections, corticosteroids may be prescribed to reduce inflammation'] },
      { cls: 'saba', why: ['Relieve wheezing', 'may be administered to relieve bronchospasm and improve airflow in clients with wheezing'] },
    ],
    skills: ['additional-precautions-and-personal-protective-e', 'hand-hygiene-and-non-sterile-gloves', 'pulse-oximetry'],
    example: {
      who: 'Ms. Patel, 81, has a fever, cough and body aches in long-term care. Her roommate is well.',
      q: 'What do you do first?',
      right: 'Start droplet precautions and tell the provider, so she can be tested',
      wrong: ['Wait for the test before wearing a mask', 'Give her an antibiotic from another resident'],
      why: ['The virus spreads by droplets, so precautions protect the roommate and you', 'Infections with pathogens transmitted by respiratory droplets, such as influenza or COVID-19'],
    },
  },
];
