import type { Condition } from '../types';

export const MIND: Condition[] = [
  {
    id: 'depression', name: 'Depression', aka: ['major depression', 'MDD', 'low mood', 'suicide risk', 'postpartum depression'], sys: 'mind',
    src: ['dep', 'mdd', 'mddtx', 'mddc'],
    picture: 'nervous-system.1',
    what: [
      ['Low mood or loss of interest, most of the time, for at least 2 weeks', 'symptoms of depressed mood or loss of interest, most of the time for at least 2 weeks, that interfere with daily activities'],
      ['It changes how a person feels, thinks, sleeps, eats and works', 'affect how a person feels, thinks, and handles daily activities, such as sleeping, eating, or working'],
    ],
    flow: [
      ['Many causes meet', 'Genes, stressful events, medications and other illness', 'including faulty mood regulation by the brain, genetic vulnerability, stressful life events, medications, and medical problems', 'mddc'],
      ['Brain messengers change', 'Serotonin helps regulate sleep, appetite and mood', 'Serotonin helps regulate sleep, appetite, and mood and inhibits pain', 'mddc'],
      ['Mood and energy fall', 'Thinking and moving can slow down', 'Psychomotor retardation (slowed thinking or movement) is common in depression', 'mdd'],
    ],
    signs: [
      ['head', 'Sad, anxious or empty mood that stays', 'Persistent sad, anxious, or “empty” mood'],
      ['head', 'Hopeless, guilty or worthless', 'Feelings of guilt, worthlessness, or helplessness'],
      ['head', 'Hard to concentrate or decide', 'Difficulty concentrating, remembering, or making decisions'],
      ['whole', 'Tired, slowed down', 'Fatigue, lack of energy, or feeling slowed down'],
      ['whole', 'Sleeps too little or too much', 'Difficulty sleeping, waking too early in the morning, or oversleeping'],
      ['belly', 'Change in appetite or weight', 'Changes in appetite or unplanned weight changes'],
    ],
    urgent: [
      ['Any thought of death or suicide, or an attempt', 'Thoughts of death or suicide or suicide attempts'],
      ['Agitation, fast heart, high temperature, tremor on an antidepressant: think of serotonin syndrome', 'can cause a medical emergency called serotonin syndrome', 'mddtx'],
      ['New or worse thoughts of suicide after a dose is started or changed', 'especially in the first few weeks after starting or when the dose is changed'],
    ],
    care: {
      watch: [
        ['Ask directly about suicide. Asking does not raise the risk', 'Asking does not increase risk for suicide and opens a vital safety dialogue', 'mdd'],
        ['Eating, weight and bowels', 'Weight the client weekly and monitor trends', 'mdd'],
        ['Side effects of the medication', 'Administer prescribed antidepressants and monitor for side effects', 'mdd'],
      ],
      act: [
        ['Do safety rounds at times that change', 'Perform and document intentional rounding every 15 to 60 minutes on a varied schedule', 'mdd'],
        ['Tell the whole team about any suicide risk', 'All team members providing care must be aware of the client’s suicide risk to maintain a safe environment', 'mdd'],
        ['Speak calmly and give time to answer', 'Allow extra time for responses', 'mdd'],
        ['Offer small, high-calorie snacks and drinks often', 'Offer small, high-calorie, and high-protein snacks and fluids frequently', 'mdd'],
        ['Skip "just think positive"', 'Platitudes invalidate the individual’s feelings and can increase feelings of guilt or worthlessness', 'mdd'],
      ],
      teach: [
        ['Antidepressants need time: often 4 to 6 weeks', 'it may take four to six weeks for antidepressants to achieve their full effectiveness', 'mddtx'],
        ['Do not stop them suddenly', 'They should not suddenly stop taking antidepressants or they may experience withdrawal symptoms', 'mddtx'],
        ['Sleep, movement and food help', 'Promote lifestyle modifications such as regular sleep, exercise, and healthy nutrition', 'mdd'],
      ],
    },
    tests: [
      ['Suicide risk screen', 'A short set of questions, asked kindly', 'an example of a brief screening tool to detect suicide risk in all clients presenting to acute care settings', 'mdd'],
      ['Brain stimulation, such as ECT', 'For depression that other treatments did not help', 'it can play an important role in treating depression in people who have not responded to other treatments'],
    ],
    meds: [
      { cls: 'ssri', why: ['Watch mood closely at the start and after each dose change', 'All clients receiving antidepressants should be monitored for signs of worsening depression or changing behavior', 'mddtx'] },
      { cls: 'snri', why: ['The full benefit can take 2 to 3 months', 'full benefits may not be seen for two to three months', 'mddtx'] },
      { cls: 'otherad', why: ['The provider can switch if the first one does not help', 'add another medication, or substitute another antidepressant', 'mddtx'] },
    ],
    skills: ['patient-risk-assessment', 'administering-medications-by-mouth-and-gastric-t'],
    example: {
      who: 'Ms. Tremblay, 24, started an antidepressant 8 days ago. She looks down and says: "What is the point of anything."',
      q: 'What do you say?',
      right: '"Have you had thoughts of ending your life?"',
      wrong: ['"Think of all the good things you have."', 'Nothing. Asking could give her the idea'],
      why: ['Asking directly does not raise the risk, and it opens the talk that keeps her safe', 'Asking does not increase risk for suicide and opens a vital safety dialogue', 'mdd'],
    },
  },
  {
    id: 'bipolar', name: 'Bipolar disorder', aka: ['mania', 'manic', 'manic-depressive', 'mood swings'], sys: 'mind',
    src: ['bip', 'biptx', 'bipn2'],
    what: [
      ['Mood swings between very high (mania) and very low (depression)', 'include shifts in mood from abnormal highs (called manic episodes) to abnormal lows'],
      ['It is often lifelong, and treatment prevents relapse', 'Long-term, continuous treatment can help people manage symptoms and prevent relapse', 'biptx'],
    ],
    flow: [
      ['Mania', 'High or irritable mood with a lot of energy, for at least a week', 'a persistently elevated or irritable mood with abnormally increased energy lasting at least one week'],
      ['No rest', 'The body can wear out', 'People experiencing a manic episode may become physically exhausted'],
      ['Depression', 'A low mood for at least 2 weeks', 'These symptoms must last for at least two weeks'],
    ],
    signs: [
      ['head', 'Racing thoughts', 'Flight of ideas or subjective experience that thoughts are racing'],
      ['head', 'Feels very important or powerful', 'Inflated self-esteem or grandiosity'],
      ['face', 'Talks fast and cannot stop', 'More talkative than usual or pressure to keep talking'],
      ['whole', 'Hardly sleeps, and still feels rested', 'Decreased need for sleep'],
      ['hand', 'Risky spending, sex or business', 'engaging in unrestrained buying sprees, sexual indiscretions, or foolish business investments'],
    ],
    urgent: [
      ['Thoughts of suicide, or of hurting someone', 'Have you had any thoughts of hurting yourself or others?', 'bipn2'],
      ['Lithium toxicity: vomiting, diarrhea, drowsiness, weak muscles, poor coordination', 'Signs of early lithium toxicity include diarrhea, vomiting, drowsiness, muscular weakness, and lack of coordination', 'biptx'],
      ['A lithium level above 2.5 mmol/L (mEq/L) is an emergency, even without symptoms', '2.5 mEq/L constitute a medical emergency, even if the client is asymptomatic', 'biptx'],
    ],
    care: {
      watch: [
        ['Food, fluids and weight: people in mania forget to eat', 'Encourage regular meals/snacks, especially in clients with mania who may forget to eat', 'bipn2'],
        ['Hours of sleep: aim for at least 4 to 6', 'reinforcing a minimum of four to six hours of sleep per night', 'bipn2'],
        ['Lithium level and liver tests', 'reviewing lab results (e.g., lithium levels and liver function tests)', 'bipn2'],
      ],
      act: [
        ['Make the room calm: little noise, few people', 'Maintain a structured, low-stimulation, and safe environment', 'bipn2'],
        ['Give finger foods and high-calorie drinks', 'Offer frequent, high-calorie, high-protein snacks, drinks, and finger foods', 'bipn2'],
        ['Use short, clear sentences', 'Use short, clear, and concrete statements', 'bipn2'],
        ['Do not argue with big ideas', 'Avoid arguing or challenging grandiose ideas', 'bipn2'],
        ['Set firm, kind limits', 'Set firm but respectful personal boundaries and limits on behaviors', 'bipn2'],
      ],
      teach: [
        ['Know your early signs, such as needing less sleep', 'warning signs for manic episodes such as decreased need for sleep', 'bipn2'],
        ['Keep a routine for food, sleep and exercise', 'keep a routine for eating, getting enough sleep, and exercising', 'bipn2'],
        ['On lithium: avoid NSAIDs, they raise the level', 'NSAIDs are not recommended because they increase lithium levels', 'biptx'],
      ],
    },
    tests: [
      ['Lithium level', 'Drawn 10 to 12 hours after the last dose', 'Blood levels are drawn 10-12 hours after the last dose taken', 'biptx'],
      ['Kidney and thyroid tests', 'Lithium can harm both', 'Thyroid and parathyroid functioning can also be adversely affected by lithium', 'biptx'],
    ],
    meds: [
      { cls: 'lithium', why: ['First choice to calm mania and keep mood steady', 'Used as a first-line mood-stabilizing agent to treat mania when symptoms are acute or as maintenance therapy', 'biptx'] },
      { cls: 'antiseizure', drugs: ['valproate', 'carbamazepine', 'lamotrigine'], why: ['Also treat mania', 'Used to treat mania and other symptoms', 'biptx'] },
      { cls: 'antipsychotics', drugs: ['olanzapine', 'risperidone', 'quetiapine', 'aripiprazole', 'clozapine'], why: ['Steady the mood and slow the body down', 'Help stabilize mood and slow down hyperactive motor activity', 'biptx'] },
      { cls: 'benzos', drugs: ['lorazepam'], why: ['Extra calm in acute mania', 'Help reduce the level of hyperactivity during an acute manic phase as a supplement with mood-stabilizing drugs', 'biptx'] },
    ],
    skills: ['patient-risk-assessment', 'administering-medications-by-mouth-and-gastric-t'],
    example: {
      who: 'Mr. Roy, 32, is in mania. He has walked the hall all day and left his lunch tray untouched.',
      q: 'How do you help him eat?',
      right: 'Hand him a sandwich and a drink he can take while walking',
      wrong: ['Tell him to sit until the tray is empty', 'Wait. He will eat when he is hungry'],
      why: ['Finger foods work when someone cannot sit still', 'Offer frequent, high-calorie, high-protein snacks, drinks, and finger foods', 'bipn2'],
    },
  },
  {
    id: 'schizophrenia', name: 'Schizophrenia', aka: ['psychosis', 'hallucinations', 'delusions', 'hearing voices'], sys: 'mind',
    src: ['sch', 'schn2'],
    what: [
      ['A serious illness that changes how a person thinks, feels and behaves', 'a serious mental illness that affects how a person thinks, feels, and behaves'],
      ['The person may not see that they are ill', 'ability to recognize their symptoms as problematic, referred to as a lack of insight'],
    ],
    flow: [
      ['Risk builds', 'Genes, environment and the brain all play a part', 'including genetics, environment, and brain structure and function'],
      ['Psychosis starts', 'Often between the late teens and early thirties', 'typically diagnosed in the late teen years to the early thirties'],
      ['Daily life gets hard', 'Work, friends and self-care suffer', 'such as work, interpersonal relations, or self-care, is significantly below their prior level of functioning'],
      ['Early treatment helps', 'It raises the chance of recovery', 'Early treatment of psychosis increases the chance of a successful remission'],
    ],
    signs: [
      ['head', 'Added: hallucinations, delusions, mixed-up speech', 'Positive symptoms include hallucinations, delusions, thought disorders, disorganized speech'],
      ['face', 'Missing: flat face, few words', 'reduced expression of emotions via facial expression or voice tone'],
      ['whole', 'Missing: little drive or pleasure, pulls away from people', 'a loss of motivation, disinterest or lack of enjoyment in daily activities, social withdrawal'],
      ['head', 'Thinking: hard to focus or remember', 'problems in attention, concentration, and memory'],
    ],
    urgent: [
      ['Voices that give orders: close watch for suicide and violence', 'Clients with command hallucinations require close monitoring for suicide, homicide, and other violence risk', 'schn2'],
      ['On an antipsychotic with fever, stiff muscles and confusion: think of NMS', 'Signs include increased temperature, severe muscular rigidity, confusion, agitation'],
      ['With signs of NMS the antipsychotic is stopped at once', 'The antipsychotic should be immediately discontinued when signs occur'],
      ['Throat spasm after an antipsychotic', 'Acute dystonic reactions affecting the larynx can be a medical emergency'],
    ],
    care: {
      watch: [
        ['Clues of voices: eyes that follow someone unseen, talking to oneself', 'eyes tracking an unheard speaker, muttering or talking to oneself, appearing distracted', 'schn2'],
        ['Movement side effects: restless, stiff, slow, tremor', 'refer to akathisia (psychomotor restlessness), rigidity, bradykinesia (slowed movement), tremor, and dystonia'],
        ['Blood pressure on standing, and gait', 'Assess the client’s gait and for orthostatic hypotension', 'schn2'],
      ],
      act: [
        ['Ask: "What do you hear?"', 'You look as though you are hearing something. What do you hear?', 'schn2'],
        ['Do not argue with a delusion. Answer the fear', 'focus on the fear and what would help the client feel safer', 'schn2'],
        ['Ask before you touch', 'Staff should ask permission before touching the client, such as before taking their blood pressure', 'schn2'],
        ['Short, simple sentences', 'Use short, simple, and clear sentences', 'schn2'],
      ],
      teach: [
        ['Never stop the medication suddenly', 'medication should never be stopped suddenly'],
        ['Music, talking or humming can compete with voices', 'Use other sounds to compete with the hallucinations', 'schn2'],
        ['Avoid alcohol', 'Clients should be warned to not consume alcohol or other CNS depressants'],
      ],
    },
    tests: [
      ['Movement scale (AIMS)', 'Checks for side effects you can see', 'Clients are routinely assessed for these adverse effects using scales like the Abnormal Involuntary Movement Scale', 'schn2'],
      ['Weight, glucose and lipids', 'Newer antipsychotics can cause weight gain', 'Weight, glucose levels, and lipid levels should be monitored before treatment is initiated then annually'],
      ['Blood count on clozapine', 'White cells can fall very low', 'must undergo routine blood testing to detect a potentially dangerous side effect called agranulocytosis'],
    ],
    meds: [
      { cls: 'antipsychotics', why: ['Reduce hallucinations and delusions by blocking dopamine', 'reduce the intensity and frequency of psychotic symptoms by inhibiting dopamine receptors'] },
      { cls: 'antihistamine', why: ['Given by injection, eases sudden muscle spasm from an antipsychotic', 'administration of parenteral anticholinergics such as diphenhydramine and benztropine'] },
    ],
    skills: ['intramuscular-injections', 'patient-risk-assessment', 'fall-prevention'],
    example: {
      who: 'Mr. Gagnon, 27, stares at an empty corner and whispers. He looks scared.',
      q: 'What do you say first?',
      right: '"You look as though you are hearing something. What do you hear?"',
      wrong: ['"There is nothing there. Look, the corner is empty."', '"What are the voices saying to you now?"'],
      why: ['You ask about what he feels without saying the voices are real', 'Avoid referring to the hallucinations as if they were real to promote reality testing', 'schn2'],
    },
  },
  {
    id: 'anxiety', name: 'Anxiety and panic', aka: ['GAD', 'panic attack', 'panic disorder', 'generalized anxiety'], sys: 'mind',
    src: ['anx', 'anxtx', 'anxn'],
    what: [
      ['Worry or fear that is much bigger than the real threat, and does not go away', 'persistent and excessive anxiety that is disproportionate to the actual threat'],
      ['A panic attack is sudden, strong fear that peaks within minutes', 'sudden periods of intense fear that come on quickly and reach their peak within minutes'],
    ],
    flow: [
      ['Risk', 'Such as trauma, now or in childhood', 'Exposure to traumatic life or environmental events in early childhood or adulthood'],
      ['The body reacts', 'Fast heart, shaking, flushing', 'the physical symptoms of anxiety, such as rapid heartbeat, shaking, trembling, and flushing', 'anxtx'],
      ['The person avoids', 'Life gets smaller', 'try to prevent future attacks by avoiding places, situations, or behaviors they associate with panic attacks'],
    ],
    signs: [
      ['head', 'Restless, on edge', 'Restless or feeling keyed up or on edge'],
      ['whole', 'Poor sleep', 'difficulty falling or staying asleep or restless, unsatisfying sleep'],
      ['heart', 'Panic: pounding heart', 'Palpitations, a pounding heartbeat, or an accelerated heart rate'],
      ['lungs', 'Panic: short of breath', 'Sensations of shortness of breath or smothering'],
      ['hand', 'Panic: numb or tingling hands', 'Paresthesia (numbness or tingling sensations)'],
    ],
    urgent: [
      ['First look for a physical cause: heart, lung and thyroid problems can feel like anxiety', 'such as thyroid problems, chronic obstructive pulmonary disease, and angina'],
      ['Benzodiazepine with an opioid: breathing can stop', 'concurrent use of benzodiazepines and opioids may result in profound sedation, respiratory depression, coma, and death', 'anxtx'],
      ['A patient who gets more and more agitated: keep everyone safe', 'measures must be taken to keep them and others safe', 'anxn'],
    ],
    care: {
      watch: [
        ['How strong is it? In panic a person cannot solve problems', 'often unable to solve problems or grasp what is going on in the environment', 'anxn'],
        ['Risk of suicide', 'Review interventions for clients with a risk for suicide', 'anxn'],
        ['Misuse of benzodiazepines', 'Monitor for misuse of benzodiazepines', 'anxn'],
      ],
      act: [
        ['Stay with the person in panic', 'The nurse should also remain with a client experiencing acute, severe, or panic levels of anxiety', 'anxn'],
        ['Short words, slow and low voice', 'Firm, short, simple statements using a slow, low-pitched voice are helpful', 'anxn'],
        ['Bring them back to the room: "Tell me three things you see"', 'Can you tell me three things you see in the room?', 'anxn'],
        ['Say what you do before you do it', 'Explain what you’re doing step by step', 'anxn'],
      ],
      teach: [
        ['Skip caffeine', 'Certain substances such as caffeine, some over-the-counter cold medicines, illicit drugs, and herbal supplements may aggravate the symptoms', 'anxtx'],
        ['Slow breathing, grounding, yoga, journaling', 'deep-breathing exercises, grounding, yoga, journaling, mindfulness activities', 'anxn'],
        ['Do not stop benzodiazepines suddenly after long use', 'If people suddenly stop taking benzodiazepines after taking them for a long period of time, they may have withdrawal symptoms', 'anxtx'],
      ],
    },
    tests: [
      ['Physical exam first', 'Rules out other causes', 'a physical health examination is performed to rule out other potential causes'],
      ['Talk therapy (CBT)', 'Teaches new ways to think and react', 'CBT teaches people different ways of thinking', 'anxtx'],
    ],
    meds: [
      { cls: 'ssri', why: ['A first choice', 'Selective serotonin reuptake inhibitors (SSRIs) and serotonin-norepinephrine reuptake inhibitors (SNRIs) are commonly used as first-line treatments for anxiety', 'anxtx'] },
      { cls: 'snri', why: ['Also a first choice', 'serotonin-norepinephrine reuptake inhibitors (SNRIs) are commonly used as first-line treatments for anxiety', 'anxtx'] },
      { cls: 'benzos', why: ['Work fast, for flare-ups. Risk of addiction', 'Benzodiazepines are prescribed for their immediate effect in relieving anxiety', 'anxtx'] },
      { cls: 'bb', drugs: ['propranolol'], why: ['Ease the fast heart and shaking. Usually avoided in asthma', 'Beta-blockers are typically avoided in clients with asthma or diabetes', 'anxtx'] },
    ],
    skills: ['vital-signs', 'focused-assessments', 'administering-medications-by-mouth-and-gastric-t'],
    example: {
      who: 'Mrs. Lee, 38, shakes and breathes fast. Her ECG is normal and she has had panic attacks before. She says: "I am dying."',
      q: 'What helps most now?',
      right: 'Stay with her and speak slowly, in short sentences',
      wrong: ['Tell her to calm down and give her space alone', 'Explain panic disorder to her in detail'],
      why: ['In panic a person cannot take in much. Your calm presence comes first', 'Therapeutic communication should focus on helping the client feel safe', 'anxn'],
    },
  },
  {
    id: 'alcohol-withdrawal', name: 'Alcohol withdrawal', aka: ['CIWA', 'CIWA-Ar', 'DTs', 'delirium tremens', 'detox', 'alcohol use disorder'], sys: 'mind',
    src: ['wd'],
    what: [
      ['The body reacts when someone who drinks a lot stops or cuts down', 'experience alcohol withdrawal when they reduce or stop drinking'],
      ['People often drink more than they tell you', 'clients frequently underreport alcohol and substance use'],
    ],
    flow: [
      ['Last drink', 'The clock starts', 'after a person suddenly stops using a psychoactive substance'],
      ['Seizure risk', '6 to 48 hours after the last drink', 'seizures can occur within 6 to 48 hours after the last drink'],
      ['Hallucinations', '12 to 24 hours', 'Hallucinations typically occur within 12 to 24 hours after the last drink'],
      ['Delirium tremens', '72 to 96 hours', 'DTs typically begin between 72 and 96 hours after the client’s last drink'],
    ],
    signs: [
      ['head', 'Anxious, restless, headache, cannot sleep', 'anxiety, minor agitation, restlessness, insomnia, tremor, diaphoresis, palpitations, headache, and alcohol craving'],
      ['hand', 'Shaking hands, sweating', 'insomnia, tremor, diaphoresis'],
      ['heart', 'Fast heart', 'Physical signs include sinus tachycardia'],
      ['belly', 'Nausea, vomiting, diarrhea', 'loss of appetite, nausea, vomiting, and diarrhea'],
      ['face', 'Seeing insects or animals that are not there', 'typically visual and commonly involve seeing insects or animals in the room'],
    ],
    urgent: [
      ['Severe withdrawal is a medical emergency', 'Severe alcohol withdrawal is considered a medical emergency'],
      ['Delirium tremens: agitated, with fever, very fast heart, high blood pressure and heavy sweating', 'including fever, severe tachycardia, hypertension, and drenching sweats'],
      ['Jerky eye movements, unsteady walk and confusion: low thiamine can harm the brain', 'an acute, life-threatening neurological condition characterized by nystagmus, ataxia, and confusion caused by thiamine (B1) deficiency'],
    ],
    care: {
      watch: [
        ['Score with CIWA-Ar, as your unit\'s protocol says', 'the most widely used scale to determine the need for medically supervised withdrawal management'],
        ['Signs of withdrawal in anyone admitted for something else', 'nurses must be aware of signs of withdrawal in clients receiving medical care for other issues'],
        ['Fall risk, above all on the way to the toilet', 'Their risk for falls often increases when they try to go unassisted to the bathroom'],
      ],
      act: [
        ['Give the medication the protocol calls for at that score', 'typically utilized in association with a protocol containing medications to guide symptom-triggered treatment'],
        ['Tell the provider about withdrawal signs early', 'signs of withdrawal in clients receiving medical care for other issues and notify the health care provider'],
      ],
      teach: [
        ['Getting through withdrawal is a start, not the whole treatment', 'by itself, it is not an effective treatment for any substance use disorder'],
      ],
    },
    tests: [
      ['CIWA-Ar score', 'Ten questions: nausea, tremor, sweating, anxiety and more', 'There are ten questions on the CIWA-Ar related to nausea/vomiting, tremor, paroxysmal sweats, anxiety'],
    ],
    meds: [
      { cls: 'benzos', drugs: ['diazepam', 'lorazepam'], why: ['Calm the brain and prevent seizures', 'prevent progression from minor symptoms to severe symptoms of seizures, hallucinations, or delirium tremens'] },
      { cls: 'thiamine', why: ['Protects the brain', 'typically receive intravenous thiamine, along with dextrose, to prevent Wernicke’s encephalopathy'] },
      { cls: 'electrolytes', drugs: ['magnesium-sulfate'], why: ['Magnesium is often low', 'Chronic alcohol use is associated with depletion of thiamine and magnesium'] },
      { cls: 'antiseizure', why: ['Sometimes with or instead of a benzodiazepine', 'Anticonvulsants may be used concurrently or instead of benzodiazepines'] },
    ],
    skills: ['vital-signs', 'fall-prevention', 'administering-intermittent-intravenous-medicatio'],
    example: {
      who: 'Mr. Stewart, 58, had surgery yesterday. Today he sweats, his hands shake and he picks at "bugs" on the sheet.',
      q: 'What do you think of first?',
      right: 'Alcohol withdrawal. Score it and call the provider',
      wrong: ['Normal nerves after surgery', 'Old age and a strange room'],
      why: ['Seeing insects 12 to 24 hours after the last drink is typical', 'Hallucinations typically occur within 12 to 24 hours after the last drink'],
    },
  },
  {
    id: 'opioid-overdose', name: 'Opioid overdose and withdrawal', aka: ['naloxone', 'fentanyl overdose', 'COWS', 'opioid use disorder', 'OUD', 'respiratory depression'], sys: 'mind',
    src: ['od', 'wd'],
    what: [
      ['Too much opioid slows breathing until it stops', 'from a person who cannot be awakened; or respiratory arrest'],
      ['Withdrawal is what happens when the opioid is stopped', 'symptoms that occur when an opioid-dependent client stops using opioids', 'wd'],
    ],
    flow: [
      ['Opioid in the brain', 'It acts on opioid receptors', 'Opioids are substances that act on opioid receptors in the central nervous system'],
      ['Breathing slows', 'It gets slow and shallow', 'Slow, shallow breathing'],
      ['Naloxone', 'It reverses the overdose', 'Naloxone reverses the effects of an opioid overdose'],
      ['It wears off', 'The overdose can come back', 'Because naloxone has a relatively short duration of effect, overdose symptoms may return'],
    ],
    signs: [
      ['whole', 'Cannot be woken', 'Unconsciousness or inability to awaken'],
      ['face', 'Pinpoint pupils', 'Pinpoint pupils'],
      ['lungs', 'Slow, shallow breathing, gurgling or snoring', 'choking sounds or a gurgling/snoring noise from a person who cannot be awakened'],
      ['hand', 'Blue or purple nails and lips', 'Fingernails or lips turning blue or purple'],
      ['belly', 'Withdrawal: craving, restless, sweating, upset stomach, fast heart', 'drug craving, anxiety, restlessness, gastrointestinal distress, diaphoresis, and tachycardia', 'wd'],
    ],
    urgent: [
      ['No answer to a loud voice or a knuckle rub on the chest: call for emergency help', 'If the person does not respond, call 911 or obtain emergency assistance'],
      ['Not breathing: give rescue breaths', 'Provide rescue breathing if the person is not breathing on their own'],
      ['No pulse: CPR', 'If the individual becomes pulseless, provide cardiopulmonary resuscitation (CPR)'],
      ['Give naloxone', 'Naloxone should be administered to anyone suspected of an opioid overdose when there is evidence of significant respiratory depression or CNS depression'],
    ],
    care: {
      watch: [
        ['Breathing, for at least 4 hours after the last naloxone', 'monitored for recurrence of signs and symptoms of opioid toxicity for at least four hours from the last dose of naloxone'],
        ['Longer after fentanyl or long-acting opioids', 'People who have overdosed on long-acting opioids like fentanyl require prolonged monitoring'],
        ['Withdrawal score (COWS)', 'for the monitoring of withdrawal symptoms during opioid detoxification', 'wd'],
      ],
      act: [
        ['No response after 2 to 3 minutes: give a second dose', 'does not respond within 2 to 3 minutes after administering a dose of naloxone, administer a second dose of naloxone'],
        ['Aim for breathing, not for wide awake', 'The goal of naloxone therapy is to restore adequate spontaneous breathing but not necessarily achieve complete arousal'],
        ['The person may wake up confused or angry: reassure and explain', 'some people may awaken confused, agitated, or aggressive. Provide safety, reassurance, and explain what is happening'],
        ['In withdrawal: a calm, quiet room', 'A calm, quiet environment with supportive and reassuring staff is instrumental', 'wd'],
      ],
      teach: [
        ['Go to hospital even if you feel better after naloxone', 'even if the person revives after the initial dose of naloxone and seems to feel better'],
        ['Anyone can learn to give naloxone', 'providing public education about administering naloxone'],
      ],
    },
    tests: [
      ['COWS', 'Scores 11 signs of opioid withdrawal', 'COWS rates the severity of 11 signs and symptoms of opioid withdrawal', 'wd'],
    ],
    meds: [
      { cls: 'opioidantidote', why: ['Reverses the overdose. A second dose may be needed', 'It is shorter than the effects of some opioids, so a second dose may be required'] },
      { cls: 'oud', drugs: ['buprenorphine-naloxone', 'methadone'], why: ['Ease withdrawal', 'Medications commonly used to treat opioid withdrawal symptoms include opioid agonists such as buprenorphine and naloxone, or methadone', 'wd'] },
      { cls: 'clonidine', why: ['Eases sweating, cramps and nausea in withdrawal. Watch for low blood pressure', 'common side effects of hypotension and sedation limit the use of these drugs', 'wd'] },
    ],
    skills: ['pulse-oximetry', 'oxygen-therapy-systems', 'initial-and-emergency-assessment', 'intramuscular-injections'],
    example: {
      who: 'Mr. Chen got naloxone 40 minutes ago and is awake. Now he is sleepy again and breathes 7 times a minute.',
      q: 'What is happening?',
      right: 'The naloxone is wearing off before the opioid. Get help and give more as ordered',
      wrong: ['He is tired after a hard night. Let him sleep', 'It is an allergic reaction to naloxone'],
      why: ['Naloxone is shorter than some opioids, so the overdose can come back', 'It is shorter than the effects of some opioids, so a second dose may be required'],
    },
  },
];
