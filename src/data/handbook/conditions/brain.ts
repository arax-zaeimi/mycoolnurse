import type { Condition } from '../types';

export const BRAIN: Condition[] = [
  {
    id: 'stroke', name: 'Stroke', aka: ['CVA', 'cerebrovascular accident', 'TIA', 'brain attack', 'hemorrhage', 'FAST'], sys: 'brain',
    src: ['cva'],
    picture: 'nervous-system.6',
    what: [
      ['Blood flow to part of the brain suddenly stops', 'a sudden interruption of blood flow to the brain that requires immediate emergency care'],
      ['"Time is brain": fast treatment saves brain cells', 'With timely treatment, it is possible to save brain cells and greatly reduce the damage or death'],
    ],
    flow: [
      ['Ischemic: a clot', 'An artery to the brain is blocked', 'caused by a blockage or occlusion of a cerebral or carotid artery'],
      ['Or hemorrhagic: a bleed', 'A weak vessel breaks', 'the stability of a blood vessel in the brain is compromised, leading to rupture and bleeding'],
      ['No oxygen', 'Brain cells die', 'Brain cells die because they stop getting the oxygen and nutrients needed to function'],
      ['Function is lost', 'Often on one side of the body', 'Sudden numbness or weakness of an arm or leg, especially on one side of the body'],
    ],
    signs: [
      ['face', 'Face droops on one side', 'Does the person\'s face look uneven'],
      ['arm', 'One arm is weak or numb', 'Is one arm weak or numb'],
      ['head', 'Speech is slurred or confused', 'Is the person\'s speech slurred? Are they having trouble speaking or seem confused'],
      ['face', 'Sudden loss of vision', 'Has the person lost vision in one or both eyes'],
      ['leg', 'Sudden loss of balance, trouble walking', 'Sudden trouble walking, dizziness, or loss of balance or coordination'],
      ['head', 'Bleed: the worst headache of their life', 'often report "having the worst headache of my life"'],
    ],
    urgent: [
      ['Any one of these signs: call for help now, and note the time it started', 'Treatment is dependent on the timing of symptom onset and treatment initiation'],
      ['Less alert: the earliest sign that pressure in the brain is rising', 'Earliest sign of increased ICP is decreased level of consciousness'],
      ['A TIA goes away, but it is a warning of a stroke', 'TIAs are considered warning signs of an impending stroke'],
    ],
    care: {
      watch: [
        ['Neuro checks: Glasgow Coma Scale, pupils, speech, strength on both sides', 'including the Glasgow Coma Scale and pupil evaluation'],
        ['Airway, breathing, vital signs and heart rhythm', 'Monitor airway patency, breathing pattern and respiratory status'],
        ['After a clot buster or on a blood thinner: watch for bleeding', 'If client received TPA or is on anticoagulants to prevent additional CVA, implement bleeding precautions'],
      ],
      act: [
        ['Check swallowing, and take aspiration precautions', 'Assess and monitor the ability to swallow'],
        ['Head of the bed at 30 degrees, in a quiet room', 'Provide a quiet environment with the head of the bed elevated 30 degrees'],
        ['Never lift the person by the weak arm', 'Prevent injury by not lifting the client using a flaccid or affected arm'],
        ['Turn often, and prevent falls and clots', 'Reposition frequently to maintain circulation and prevent skin breakdown'],
      ],
      teach: [
        ['Learn the signs, so help comes fast next time', 'understand the signs and symptoms of stroke to ensure timely evaluation'],
        ['Control blood pressure and sugar, move more, stop smoking', 'quitting smoking, controlling blood pressure, managing glucose levels within the healthy range'],
        ['Look toward the side you cannot see', 'Teach client to turn and look in the direction of the defective visual'],
      ],
    },
    tests: [
      ['CT without contrast', 'First test: is it a bleed?', 'typically the first diagnostic test performed for clients with a suspected CVA to determine if a hemorrhagic stroke is occurring'],
      ['NIH Stroke Scale', 'A score for how severe it is. Higher is worse', 'with higher numbers indicating more dysfunction'],
      ['PT, INR, aPTT', 'Before clot busters or blood thinners', 'to provide baseline information if fibrinolytic or anticoagulation therapy for an ischemic stroke is initiated'],
      ['Clot removal', 'The clot is taken out of the artery', 'surgically removing the thrombus from the affected artery'],
    ],
    meds: [
      { cls: 'lytics', drugs: ['alteplase', 'tenecteplase'], why: ['Alteplase dissolves the clot: within 3 hours, and up to 4.5 in some cases. Never for a bleed', 'within three hours of stroke onset and up to 4.5 hours in some cases'] },
      { cls: 'antiplatelets', drugs: ['aspirin', 'clopidogrel'], why: ['Aspirin helps prevent the next clot. Not within 24 hours after alteplase', 'should not be administered within 24 hours after alteplase'] },
      { cls: 'doacs', why: ['Prevent more clots, when the provider orders them', 'to prevent further thrombotic or embolic episodes by prescribing antithrombotics and anticoagulants'] },
      { cls: 'bb', drugs: ['labetalol'], why: ['Bleed: lower the blood pressure gradually', 'using a beta-blocker, ACE inhibitor, calcium channel blocker, or hydralazine'] },
    ],
    skills: ['head-to-toe-assessment', 'focused-assessments', 'fall-prevention', 'positioning-patients-in-bed'],
    example: {
      who: 'Mr. Martin, 70, was fine at 9:00. At 9:20 his smile is crooked, and his right arm drops when he lifts it.',
      q: 'What do you do?',
      right: 'Call the stroke team now and tell them he was last well at 9:00',
      wrong: ['Give him aspirin and let him rest', 'Offer a drink and check again in 30 minutes'],
      why: ['Treatment depends on when it began, so the last time he was well is what the team needs first', 'Treatment is dependent on the timing of symptom onset and treatment initiation'],
    },
  },
  {
    id: 'seizures', name: 'Seizures & epilepsy', aka: ['epilepsy', 'convulsion', 'status epilepticus', 'fit', 'tonic-clonic'], sys: 'brain',
    src: ['sz'],
    picture: 'how-neurons-communicate.9',
    what: [
      ['A sudden burst of electrical activity in the brain', 'abnormal transient discharges of neurons within the brain that are sudden, excessive, and uncontrolled'],
      ['Epilepsy means at least 2 seizures without a trigger, at least 24 hours apart', 'at least two unprovoked seizures occurring at least 24 hours apart'],
    ],
    flow: [
      ['Out of balance', 'The brain has too little "stop" and too much "go"', 'an imbalance between inhibition and excitatory conditions within the CNS'],
      ['Neurons fire together', 'Many at the same time, much faster than normal', 'many neurons send signals at the same time, much faster than normal'],
      ['The body reacts', 'Movements, feelings or behaviour the person cannot control', 'may cause involuntary movements, sensations, emotions, and/or behaviors'],
      ['Afterwards', 'A recovery phase: confused and tired', 'The recovery period after the seizure'],
    ],
    signs: [
      ['head', 'An aura first: a strange smell or feeling', 'often described as a "deja vu" feeling, a perceived offensive smell'],
      ['whole', 'Stiff muscles, then rhythmic jerking', 'stiffening and rigidity of the muscles (typically of arms and legs) and then followed by immediate loss of consciousness and rhythmic jerking'],
      ['face', 'Biting the tongue', 'may bite their tongue and become incontinent of urine and feces'],
      ['head', 'Confused afterwards', 'there is often a period of confusion after a tonic-clonic seizure'],
    ],
    urgent: [
      ['Longer than 5 minutes, or a second one before waking up: status epilepticus. Call for emergency help', 'a seizure lasting more than five minutes or two more sequential seizures without full recovery of consciousness'],
      ['Not breathing, or turning blue', 'Presence of apnea, cyanosis, and drooling'],
    ],
    care: {
      watch: [
        ['Write down when it starts and stops', 'Record the start and end times of the seizure'],
        ['Look at eyes, breathing, skin colour and movements', 'Changes in pupil size and any eye deviation'],
        ['Afterwards: airway, vital signs, neuro checks', 'Ensure the airway is open and patent. Assess vital signs. Perform neurological checks'],
      ],
      act: [
        ['Ease the person to the floor, protect the head, move furniture', 'protect the client\'s head with a pad and prevent it from hitting the floor'],
        ['Put nothing in the mouth', 'Do not insert anything into the mouth because this may cause broken teeth'],
        ['Do not hold the person down', 'Do not restrain the client during the seizure'],
        ['Afterwards: turn on the side', 'Keep the client on their side to prevent aspiration'],
      ],
      teach: [
        ['Never stop the medicine on your own', 'the importance of not stopping medication without talking to the health care provider'],
        ['Avoid alcohol and too little sleep', 'Avoiding alcohol and excessive fatigue because these factors can trigger seizures'],
        ['Wear a medical alert bracelet and keep a seizure diary', 'Keeping a seizure diary and bringing it to follow-up medical appointments'],
      ],
    },
    tests: [
      ['EEG', 'Records the brain\'s electrical activity', 'EEG monitoring can help determine the intrinsic cause of the seizure'],
      ['Blood tests', 'Electrolytes, glucose, drug screen and seizure drug levels', 'serum electrolyte levels, blood cell count, glucose, toxicology/drug screen'],
      ['Seizure precautions', 'Oxygen and suction at the bedside, bed low', 'Oxygen and suction equipment should be readily accessible at the bedside'],
    ],
    meds: [
      { cls: 'benzos', why: ['Stop a seizure that needs treatment', 'medications such as IV lorazepam, diazepam, or midazolam may be administered as prescribed'] },
      { cls: 'antiseizure', why: ['Prevent the next one, usually with one medicine first', 'A single medication is typically prescribed to prevent seizure activity'] },
    ],
    skills: ['oral-suctioning', 'positioning-patients-in-bed', 'oxygen-therapy-systems', 'initial-and-emergency-assessment'],
    example: {
      who: 'Ms. Garcia, 28, has a tonic-clonic seizure in the hallway. A visitor wants to put a spoon between her teeth.',
      q: 'What do you do?',
      right: 'Stop the visitor, protect her head and look at the time',
      wrong: ['Hold her arms and legs still', 'Give her water when the jerking slows down'],
      why: ['Things in the mouth break teeth and hurt the mouth', 'Do not insert anything into the mouth because this may cause broken teeth and/or injury to mouth/tongue'],
    },
  },
  {
    id: 'parkinsons', name: 'Parkinson\'s disease', aka: ['Parkinson', 'PD', 'tremor'], sys: 'brain',
    src: ['pd'],
    picture: 'nervous-system-disorders.3',
    what: [
      ['A movement disorder of older adults that slowly gets worse', 'a common, progressive neurological movement disorder of older adults that eventually leads to disability'],
      ['The brain has too little dopamine', 'is associated with decreased levels of dopamine'],
    ],
    flow: [
      ['Dopamine falls', 'The brain needs it to control movement', 'is associated with decreased levels of dopamine'],
      ['Messages are out of balance', 'Dopamine and acetylcholine no longer match', 'the excitatory neurotransmitter acetylcholine and the inhibitory neurotransmitter dopamine relay messages to the motor centers'],
      ['Movement changes', 'Tremor, stiffness, slowness, poor balance', 'Resting tremor Muscle rigidity Bradykinesia or akinesia Postural instability'],
    ],
    signs: [
      ['hand', 'Shaking at rest that stops with movement', 'Resting tremors disappear with purposeful, voluntary movement'],
      ['arm', 'Stiff muscles', 'The muscles remain constantly tense and contracted so that the person may feel achy and stiff'],
      ['leg', 'Slow to start moving, such as getting out of a chair', 'may have difficulty initiating movements, such as rising from a chair to stand'],
      ['neck', 'Head bent forward, unsteady walk', 'typically stands with their head bent forward and walks with a propulsive gait'],
      ['belly', 'Constipation, dizzy when standing up', 'excessive sweating, orthostatic hypotension, urinary retention, constipation'],
    ],
    urgent: [
      ['Sudden confusion or hallucinations: it can be the medicine. Report it', 'promptly report any adverse effects of medication, such as acute confusion and hallucinations'],
    ],
    care: {
      watch: [
        ['Dizzy on standing, confusion, hallucinations', 'especially orthostatic hypotension, acute confusion, and hallucinations'],
        ['Chewing and swallowing', 'Monitor the client\'s ability to chew and swallow'],
        ['Low mood, anxiety, poor sleep', 'Monitor for new signs of depression, anxiety, impaired cognition, insomnia'],
      ],
      act: [
        ['Give the medicine exactly on time', 'Administer prescribed medications on schedule to maintain consistent therapeutic levels'],
        ['Take fall precautions', 'Initiate fall precautions according to agency policy'],
        ['Give extra time to answer and to do things alone', 'Allow the client extra time to respond to questions'],
      ],
      teach: [
        ['At home: no loose rugs or clutter', 'Teach how to prevent falls (remove rugs and clutter, use assistive devices)'],
        ['More fluids and fibre for constipation', 'increasing fluids and fiber for issues with constipation'],
      ],
    },
    tests: [
      ['Physical exam', 'No single test. At least 2 of the 4 main signs', 'diagnose PD if the client has at least two of the four cardinal symptoms'],
      ['Deep brain stimulation', 'For when medicines stop working', 'involves implanting electrodes in the brain that are attached to a pulse generator'],
    ],
    meds: [
      { cls: 'parkinson', why: ['Levodopa becomes dopamine in the brain. It works best of all', 'Levodopa is the most effective medication used to treat PD. Levodopa is converted to dopamine in the brain'] },
      { cls: 'otherad', drugs: ['amitriptyline'], why: ['Sometimes used, at a lower dose', 'Used for the anticholinergic and antidepressant effects'] },
    ],
    skills: ['fall-prevention', 'assisting-a-patient-to-a-sitting-position-and-am', 'administering-medications-by-mouth-and-gastric-t'],
    example: {
      who: 'Mr. Fraser, 74, takes carbidopa-levodopa at 8, 12 and 4. It is 12:50, you are very busy, and he can hardly get up from his chair.',
      q: 'What should come first?',
      right: 'His medicine: it needs to be on time',
      wrong: ['Give it together with the 4 o\'clock dose', 'Ask him to exercise first to loosen up'],
      why: ['A late dose lets the symptoms come back', 'Administer prescribed medications on schedule to maintain consistent therapeutic levels'],
    },
  },
  {
    id: 'dementia', name: 'Alzheimer\'s & dementia', aka: ['Alzheimer', 'AD', 'memory loss', 'cognitive decline'], sys: 'brain',
    src: ['alz'],
    picture: 'nervous-system-disorders.2',
    what: [
      ['Dementia is a loss of thinking skills that makes daily life hard', 'a decline in cognitive ability severe enough to interfere with a person\'s ability to complete their activities of daily living'],
      ['Alzheimer\'s disease is the most common type', 'Alzheimer\'s disease (AD) is the most common type of dementia'],
    ],
    flow: [
      ['Proteins build up', 'Plaques and tangles in the brain', 'consist of neurofibrillary tangles and neuritic plaques'],
      ['Signals are blocked', 'Messages between neurons do not get through', 'impair the transmission of impulses from neuron to neuron'],
      ['Memory goes first', 'Then language and thinking', 'initial symptoms of Alzheimer\'s disease are short-term memory loss and language and thinking problems'],
      ['More help is needed', 'It gets worse over time', 'The symptoms of Alzheimer\'s disease worsen over time'],
    ],
    signs: [
      ['head', 'Mild: forgets recent things, trouble with money', 'Handling finances and paying bills may be especially challenging'],
      ['head', 'Moderate: more confused, may wander, sleeps badly', 'They may wander, become incontinent, and have difficulty sleeping'],
      ['whole', 'Severe: speaks little, stays in bed, needs care day and night', 'likely to require around-the-clock care'],
    ],
    urgent: [
      ['A sudden change is not dementia. Think of delirium, and look for the cause', 'to distinguish AD from other forms of dementia and acute confusion, referred to as delirium'],
    ],
    care: {
      watch: [
        ['Pain: use a scale made for dementia (PAINAD)', 'Assess and treat for pain; use the PAINAD scale as appropriate'],
        ['Who is likely to wander?', 'Identify clients who are most at risk for wandering upon admission'],
        ['Skin, eating and drinking', 'reposition the client as needed and at least every one to two hours to prevent skin breakdown'],
      ],
      act: [
        ['Calm voice, one short step at a time', 'Use simple one-step directions; demonstrate the task if necessary'],
        ['Upset? Do not argue. Distract with music, a walk or family photos', 'Use redirection or distraction to calm an agitated client'],
        ['Keep the same routine and the same room', 'Maintain daily structure and routine'],
        ['Glasses and hearing aids on, noise down', 'Minimize environmental distractions and noise. Ensure prescribed glasses and hearing aids are worn'],
        ['Offer the toilet every 1 to 2 hours', 'Offer toileting every one to two hours to prevent incontinence'],
      ],
      teach: [
        ['Family: rest every day, and ask for respite care', 'Set aside time each day for rest away from the person with AD'],
        ['Make advance directives early', 'Early in the disease process, establish advance directives for the client'],
        ['An ID bracelet for a person who wanders', 'obtain an identification bracelet labeled with primary contact information'],
      ],
    },
    tests: [
      ['Mini Mental State Exam', 'Checks orientation, attention, recall and language', 'assesses five major cognitive areas, including orientation, registration, attention and calculation, recall'],
      ['Clock drawing test', 'Works without reading', 'does not require the ability to read is the clock drawing test'],
      ['Vitamin B12 and thyroid', 'Look for other causes', 'often performed to rule out other causes of cognitive impairment'],
    ],
    meds: [
      { cls: 'dementia', why: ['Slows the breakdown of acetylcholine. It helps symptoms, it is not a cure', 'They prevent the breakdown of acetylcholine and support communication between nerve cells'] },
    ],
    skills: ['fall-prevention', 'pain-assessment', 'patient-risk-assessment'],
    example: {
      who: 'Mrs. Petrov, 88, has severe dementia. She is upset and looks for her father, who died long ago.',
      q: 'What helps most?',
      right: '"You miss your father. What does he look like?" Then a walk together',
      wrong: ['"Your father is dead. You are 88."', '"He is coming at five o\'clock."'],
      why: ['Accept the feeling. Do not correct her, and do not support the false belief', 'acknowledge the client\'s feelings and concerns rather than reality orientation, which does not work and can increase agitation'],
    },
  },
  {
    id: 'meningitis', name: 'Meningitis', aka: ['meningococcal', 'stiff neck', 'brain infection'], sys: 'brain',
    src: ['men'],
    picture: 'nervous-system.4',
    what: [
      ['Infection and swelling of the thin layers around the brain and spinal cord', 'the protective membranes covering the brain and spinal cord'],
      ['Meningococcal meningitis can kill within 24 hours', 'a medical emergency due to a high mortality rate that can occur within 24 hours'],
    ],
    flow: [
      ['Germs arrive', 'Through the blood, or directly from an injury or a nearby infection', 'through the bloodstream or by direct transmission'],
      ['Meninges swell', 'Mostly from bacteria or viruses', 'commonly caused by a bacterial or viral infection'],
      ['Pressure rises', 'Swelling presses on the brain', 'nerve damage, swelling within the brain, and increased intracranial pressure (ICP)'],
    ],
    signs: [
      ['head', 'Severe headache; light and sound hurt', 'a severe headache, rigidity of the neck, high fever, acute onset confusion, phonophobia, photophobia'],
      ['neck', 'Stiff neck', 'a severe headache, rigidity of the neck'],
      ['whole', 'High fever, sudden confusion', 'high fever, acute onset confusion'],
      ['leg', 'Small red or purple spots on the body, arms and legs', 'petechiae on the trunk and extremities'],
    ],
    urgent: [
      ['Fever, stiff neck and confusion: get help at once. Antibiotics must start fast', 'prompt administration of broad-spectrum antibiotics until results from culture and Gram\'s stain testing are available'],
      ['Rising blood pressure with a slower heart: pressure in the brain', 'Increased ICP can cause increased blood pressure and decreased heart rate'],
    ],
    care: {
      watch: [
        ['Neuro checks, written down each time', 'monitoring and documenting the client\'s neurologic status'],
        ['Seizures', 'If inflammation spreads to the cerebral cortex, seizure activity may occur'],
        ['Low sodium', 'resulting in hyponatremia due to increased water retention'],
      ],
      act: [
        ['Droplet precautions for bacterial meningitis', 'clients with bacterial meningitis should be placed on droplet transmission precautions'],
        ['Dark, quiet room, head of the bed at 30 degrees or more', 'decreasing environmental stimuli, and raising the head of the bed to 30 degrees or more to decrease ICP'],
      ],
      teach: [
        ['Close contacts may need preventive antibiotics', 'individuals who have been in close contact with a person infected with N. meningitidis should receive prophylactic antibiotic treatment'],
        ['Vaccines protect against several kinds', 'vaccines are the most effective way to protect against certain types of bacterial meningitis'],
      ],
    },
    tests: [
      ['Lumbar puncture', 'Fluid from the spine shows the infection', 'Analysis of cerebrospinal fluid (CSF) is the classic diagnostic test for meningitis'],
      ['Blood cultures', 'Often taken', 'Blood cultures are often collected'],
      ['Kernig and Brudzinski', 'Pain or bending when the neck or knees are moved', 'when neck flexion causes the individual to automatically flex their hips and knees'],
    ],
    meds: [
      { cls: 'cephalosporins', drugs: ['ceftriaxone'], why: ['Antibiotics right away, before the culture result', 'prompt administration of broad-spectrum antibiotics until results from culture'] },
      { cls: 'mrsa', drugs: ['vancomycin'], why: ['Antibiotics right away, before the culture result', 'prompt administration of broad-spectrum antibiotics until results from culture'] },
      { cls: 'steroids', drugs: ['dexamethasone'], why: ['Helps prevent hearing loss', 'to prevent hearing loss and other neurological complications'] },
      { cls: 'mannitol', why: ['Lowers the pressure in the brain', 'mannitol to treat increased ICP'] },
      { cls: 'antiseizure', why: ['For seizures', 'anticonvulsant medications to treat seizures'] },
    ],
    skills: ['additional-precautions-and-personal-protective-e', 'head-to-toe-assessment', 'administering-intermittent-intravenous-medicatio'],
    example: {
      who: 'Sam, 20, lives in a student residence. He has a fever, a bad headache and small purple spots on his legs. He cannot bend his neck.',
      q: 'What do you do first?',
      right: 'Mask and droplet precautions, and get the provider now',
      wrong: ['Give acetaminophen and let him sleep', 'Wait for the lab before starting precautions'],
      why: ['It spreads easily and can kill within a day', 'It is a highly contagious disease that can occur in densely populated communities, such as college campuses'],
    },
  },
  {
    id: 'multiple-sclerosis', name: 'Multiple sclerosis', aka: ['MS', 'demyelination'], sys: 'brain',
    src: ['ms'],
    picture: 'how-neurons-communicate.7',
    what: [
      ['The immune system attacks the coating (myelin) around the nerves', 'the body\'s immune system mistakenly attacks the myelin in the brain and optic nerves'],
      ['The most common type comes in attacks, with recovery in between', 'followed by periods of partial or complete recovery (remission)'],
    ],
    flow: [
      ['Immune attack', 'The body attacks its own myelin', 'the body\'s immune system mistakenly attacks the myelin'],
      ['Scars form', 'The coating is lost', 'scar tissue forms and creates lesions'],
      ['Signals slow or stop', 'Messages to the body are late or lost', 'causes a delay or blockage of impulse transmission, resulting in impaired mobility and sensory functions'],
    ],
    signs: [
      ['face', 'Blurred or double vision', 'Visual and eye disturbances'],
      ['whole', 'Very tired, worse in the afternoon', 'Fatigue, often worse in afternoon hours'],
      ['leg', 'Weak, stiff, unsteady legs', 'Muscle spasticity in the extremities. Ataxia (lack of coordination)'],
      ['hand', 'Numb, tingling or burning skin', 'Paresthesias (tingling, numbness, itching, or burning)'],
      ['bladder', 'Bladder and bowel problems', 'Bowel and bladder dysfunction'],
    ],
    urgent: [
      ['New or suddenly worse symptoms can be a relapse: tell the provider', 'attacks that cause new or worsening neurological symptoms'],
    ],
    care: {
      watch: [
        ['Skin, for people who move little or are incontinent', 'Assess skin breakdown that may occur due to immobility and incontinence'],
        ['Heat, fever or hard exercise can make symptoms worse for a while', 'may experience a temporary increase in symptoms when their body temperature rises, often due to fever, a warm environment'],
      ],
      act: [
        ['Group tasks and plan rest', 'cluster their activities and provide frequent rest periods to conserve their energy'],
        ['Eye patch for double vision: change sides every few hours', 'Use eye patches for diplopia and alternate every few hours'],
        ['Toilet times on a schedule', 'Include scheduled toileting to minimize and avoid incontinence'],
      ],
      teach: [
        ['Check bath water and heating pads: numb skin burns easily', 'Check the temperature of bath water and heating pads'],
        ['Stay active, stretch and strengthen', 'Encourage daily exercises, including stretching and strengthening'],
        ['Clear rugs and clutter', 'Implement fall precautions in the home (remove rugs and clutter)'],
      ],
    },
    tests: [
      ['MRI', 'Lesions in at least 2 areas', 'Lesion formation in at least two areas is diagnostic for MS'],
      ['Spinal fluid', 'More proteins and immunoglobulins', 'Abnormally elevated proteins, increased white blood cells'],
    ],
    meds: [
      { cls: 'steroids', drugs: ['methylprednisolone', 'prednisone'], why: ['Make a relapse shorter', 'Treat acute relapses. Shorten duration by exerting anti-inflammatory effects'] },
      { cls: 'antiseizure', drugs: ['carbamazepine'], why: ['Eases tingling and nerve pain', 'Anticonvulsant, or carbamazepine, or tricyclic antidepressant, or amitriptyline Reduce paresthesia'] },
      { cls: 'otherad', drugs: ['amitriptyline'], why: ['Eases tingling and nerve pain', 'Anticonvulsant, or carbamazepine, or tricyclic antidepressant, or amitriptyline Reduce paresthesia'] },
    ],
    medsNote: ['Baclofen or tizanidine relax stiff muscles', 'Baclofen or tizanidine Muscle relaxant used to reduce muscle spasticity'],
    skills: ['fall-prevention', 'assisting-a-patient-to-a-sitting-position-and-am', 'urinary-catheters'],
    example: {
      who: 'Ms. Lee, 33, has MS. After a hot bath her legs are weaker and her vision is blurry. An hour later she is better.',
      q: 'What do you explain?',
      right: 'Heat can make symptoms worse for a while. Use cooler water',
      wrong: ['The MS is now permanent', 'Hot baths are good for stiff legs, so keep going'],
      why: ['Symptoms from heat go away when the body cools', 'may experience a temporary increase in symptoms when their body temperature rises'],
    },
  },
];
