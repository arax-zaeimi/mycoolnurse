import type { Condition } from '../types';

export const HORMONES: Condition[] = [
  {
    id: 'diabetes', name: 'Diabetes', aka: ['diabetes mellitus', 'DM', 'type 1', 'type 2', 'high blood sugar', 'hyperglycemia'], sys: 'hormones',
    src: ['dm'],
    picture: 'endocrine-glands.5',
    what: [
      ['Blood sugar stays too high, because insulin is missing or does not work well', 'issues with insulin secretion by the pancreas, cellular insulin resistance, or both'],
      ['Type 1: the body makes no insulin. Type 2: the body resists insulin, or does not make enough', 'During type 1 diabetes , the immune system mistakenly attacks and destroys beta islet cells, leading to an absolute deficiency of insulin. During type 2 diabetes , the body\'s cells become resistant to the effects of insulin and/or the pancreas does not produce sufficient insulin'],
    ],
    flow: [
      ['Insulin is missing or resisted', 'Too little of it, or cells that do not respond', 'cells become resistant to the effects of insulin and/or the pancreas does not produce sufficient insulin'],
      ['Sugar stays in the blood', 'It cannot move into the cells well', 'insulin does not effectively facilitate the uptake of glucose by the body\'s cells'],
      ['Vessels and nerves are harmed', 'High sugar does this over time', 'Elevated blood sugar levels damage blood vessels and nerves'],
      ['Complications', 'Heart, kidneys, eyes, brain, feet', 'can lead to long-term, serious complications'],
    ],
    signs: [
      ['whole', 'Very thirsty, very hungry, passing a lot of urine', 'excessive thirst, polyphagia , or excessive hunger, polyuria , or excessive urination'],
      ['head', 'Vision changes', 'Diabetic retinopathy, vision changes, and potential blindness'],
      ['foot', 'Pain, tingling or numb feet', 'pain, tingling, and numbness called paresthesia'],
      ['foot', 'Wounds that heal slowly', 'can lead to foot ulcerations, slow wound healing, and skin infections'],
    ],
    urgent: [
      ['Low sugar: shaky, sweaty, confused, fast pulse. Give sugar now', 'confusion, hunger, shakiness or tremors, sweating, tachycardia'],
      ['Fruity breath, vomiting, deep hard breathing: think of ketoacidosis (DKA)', 'nausea and vomiting, deep and labored breathing, or Kussmaul respirations, confusion and altered mental status, fruity breath odor'],
    ],
    care: {
      watch: [
        ['Blood sugar before every meal and at bedtime, as ordered', 'bedside blood glucose monitoring before every meal and bedtime'],
        ['Signs of low sugar, above all on insulin', 'Hypoglycemia is a common side effect of medications used to lower blood sugar, especially insulin'],
        ['Feet, every day, also between the toes', 'inspecting the feet daily (including between the toes)'],
      ],
      act: [
        ['Know the onset, peak and duration of the insulin you give, and match it to meals', 'the onset, peak, and duration of insulin, as well as the importance of timing insulin administration with meal intake'],
        ['Do not trim the toenails yourself: that is for a podiatrist or a specially trained nurse', 'only podiatrists or specially trained nurses should trim toenails'],
      ],
      teach: [
        ['Never walk barefoot, and wear shoes that fit', 'wearing appropriate footwear at all times, and avoiding walking barefoot'],
        ['Report any sore that does not heal', 'immediately report any nonhealing breaks in the skin to their health care provider'],
        ['Sick days: check sugar at least every 4 hours and keep drinking', 'Check your blood glucose at least every four hours'],
        ['Eye exam every year', 'including annual eye exams and routine kidney function tests'],
      ],
    },
    tests: [
      ['A1C', 'The average of the last 2 to 3 months. 6.5% or higher means diabetes', 'over the preceding two to three months. HbA1C is a form of hemoglobin, a protein found in red blood cells. When glucose is in the bloodstream, it attaches to hemoglobin, forming glycated hemoglobin. The percentage of hemoglobin that is glycated is directly proportional to the average blood glucose levels during the red blood cells\' life spans, which is approximately 120 days. The normal range for HbA1C is typically less than 5.7%. An HbA1C level between 5.7% and 6.4% (or 39-47 mmol/mol) is indicative of prediabetes, which means that blood glucose levels are higher than normal but not yet in the diabetic range. An HbA1C level of 6.5% (or 48 mmol/mol) or higher is diagnostic of diabetes mellitus'],
      ['Fasting blood sugar', 'Nothing but water for at least 8 hours', 'no caloric intake for at least eight hours (although water intake is permitted)'],
      ['Urine albumin', 'Finds kidney damage early', 'microalbumin, an early detection of kidney dysfunction'],
    ],
    meds: [
      { cls: 'insulin', why: ['In type 1 the body makes none, so it must be given', 'During type 1 diabetes , the immune system mistakenly attacks and destroys beta islet cells, leading to an absolute deficiency of insulin'] },
      { cls: 'metformin', why: ['Liver makes less sugar, and muscles use insulin better', 'Decrease the amount of glucose produced by the liver and increase the sensitivity of muscle cells to insulin'] },
      { cls: 'sglt2', why: ['Sugar leaves through the urine', 'increases urinary glucose excretion', 'fda:empagliflozin'] },
      { cls: 'incretins', why: ['Better sugar control, with diet and exercise', 'as an adjunct to diet and exercise to improve glycemic control in adults', 'fda:semaglutide'] },
      { cls: 'sulfonylurea', why: ['Make the pancreas release more insulin, so low sugar can happen', 'Stimulate the pancreas to release more insulin when there is still some insulin production'] },
    ],
    skills: ['glucometer-use', 'hypoglycemia-and-hyperglycemia', 'intradermal-and-subcutaneous-injections', 'wound-healing-and-assessment'],
    example: {
      who: 'Mr. Haddad, 60, has type 2 diabetes. You see a small sore under his toe. He says: "I didn\'t feel anything."',
      q: 'Why does this matter?',
      right: 'He may have lost feeling in his feet, and the sore can get worse: report it today',
      wrong: ['It doesn\'t hurt, so it is minor', 'He can treat it at home with a corn plaster'],
      why: ['Less blood flow and less feeling make foot sores dangerous', 'high risk for foot ulcers and injuries due to decreased blood flow and sensation of the lower extremities'],
    },
  },
  {
    id: 'hypoglycemia', name: 'Low blood sugar', aka: ['hypoglycemia', 'insulin reaction', 'low glucose'], sys: 'hormones',
    src: ['dm'],
    picture: 'endocrine-glands.5',
    what: [
      ['Blood sugar that is too low. It is a common side effect of insulin and some diabetes pills', 'Hypoglycemia is a common side effect of medications used to lower blood sugar'],
      ['It needs treatment within minutes', 'provide rapid treatment'],
    ],
    flow: [
      ['Too much medicine, or too little food', 'A late or missed meal is a common cause', 'Mismatch of medication administration and meal administration or delayed or missed meals'],
      ['Sugar drops', 'Exercise and alcohol can add to it', 'Excessive physical activity'],
      ['The body sounds the alarm', 'Epinephrine causes the shaking and the fast pulse', 'triggers the release of epinephrine (the "fight or flight" hormone)'],
      ['Severe', 'The person cannot swallow, faints or has a seizure', 'the inability to swallow, unconsciousness, or convulsions'],
    ],
    signs: [
      ['hand', 'Shaky, sweaty, cold and clammy skin', 'cold, clammy skin, rapid pulse, and drowsiness'],
      ['heart', 'Fast heartbeat', 'shakiness or tremors, sweating, tachycardia'],
      ['head', 'Confused, dizzy, irritable, blurred vision', 'anxiety and irritability, weakness or fatigue, dizziness or lightheadedness, and blurred vision'],
      ['belly', 'Hungry', 'confusion, hunger, shakiness'],
    ],
    urgent: [
      ['Cannot swallow, unconscious or having a seizure: call for emergency help. Nothing by mouth', 'the inability to swallow, unconsciousness, or convulsions. It is imperative to call for emergency assistance'],
      ['Give glucagon or IV dextrose 50%, by your unit\'s protocol', 'Administer glucagon nasal spray, glucagon injection, or D50 IV push per agency protocol'],
    ],
    care: {
      watch: [
        ['Older adults and people on beta blockers may not show the usual signs', 'may be difficult to recognize in the elderly and in people who are taking beta-adrenergic blocking drugs'],
        ['Check the sugar again after 15 minutes', 'followed by a 15-minute wait and then remeasurement of blood glucose level'],
      ],
      act: [
        ['Awake and can swallow: give 15 g of fast sugar, such as half a cup of juice', 'consuming or administering 15 grams of a carbohydrate'],
        ['Still low at the next check? Do it again', 'These steps are repeated until blood glucose is at least'],
        ['When it is normal again, give a meal', 'A meal tray or complex carbohydrates may be provided if appropriate and the client is able to swallow'],
        ['Follow your unit\'s low-sugar protocol, and tell the provider', 'always follow agency policy'],
      ],
      teach: [
        ['Eat on time after insulin', 'the importance of timing insulin administration with meal intake'],
        ['Know the signs, and when to call', 'Recognizing and managing episodes of low blood sugar (hypoglycemia) and high blood sugar (hyperglycemia) and when to notify the provider'],
      ],
    },
    tests: [
      ['Finger-prick glucose', 'Now, and again 15 minutes after sugar', 'Recheck the bedside glucose level in 15 minutes after carbohydrate administration'],
    ],
    meds: [
      { cls: 'lowsugar', why: ['For severe low sugar, when the person cannot swallow', 'Administer glucagon nasal spray, glucagon injection, or D50 IV push per agency protocol'] },
      { cls: 'insulin', why: ['The usual cause: check the last dose and the last meal', 'Too much insulin administered or too high of dose of oral medication'] },
      { cls: 'sulfonylurea', why: ['Can also cause it', 'insulin or oral medications that affect the release of insulin (e.g., sulfonylureas'] },
    ],
    skills: ['hypoglycemia-and-hyperglycemia', 'glucometer-use'],
    example: {
      who: 'Mrs. Kim, 68, had her insulin at 8:00. Breakfast is late. At 8:40 she is sweaty, shaky and says she feels odd. She can talk and swallow.',
      q: 'What do you do first?',
      right: 'Check her sugar and give 15 g of fast sugar, such as juice',
      wrong: ['Wait for breakfast to arrive', 'Give the next insulin dose early'],
      why: ['She is awake and can swallow, so sugar by mouth works fast', 'consuming or administering 15 grams of a carbohydrate, followed by a 15-minute wait'],
    },
  },
  {
    id: 'dka', name: 'Diabetic ketoacidosis (DKA)', aka: ['DKA', 'ketoacidosis', 'ketones', 'HHS', 'hyperosmolar'], sys: 'hormones',
    src: ['dka', 'dm'],
    picture: 'endocrine-glands.5',
    what: [
      ['Without enough insulin, the body burns fat too fast and the blood becomes acidic', 'when the body starts breaking down fat at a rate that is much too fast'],
      ['It is a medical emergency. It can be the first sign of type 1 diabetes', 'DKA is sometimes the first sign of type 1 diabetes'],
    ],
    flow: [
      ['Almost no insulin', 'Missed doses, an infection or a serious illness', 'Infection, injury, a serious illness, missing doses of insulin shots, or the stress of surgery can lead to DKA'],
      ['Cells cannot use sugar', 'Sugar stays in the blood', 'can\'t go into cells to be used as a fuel source'],
      ['Fat becomes ketones', 'The liver turns fat into ketones', 'The fat is broken down by the liver into a fuel called ketones'],
      ['Acid blood', 'Ketones build up and make the blood acidic', 'they can be toxic by making the blood acidic'],
    ],
    signs: [
      ['lungs', 'Deep, rapid breathing', 'Deep, rapid breathing'],
      ['face', 'Breath that smells like fruit', 'Fruity-smelling breath'],
      ['belly', 'Nausea, vomiting, stomach pain', 'Nausea and vomiting Stomach pain'],
      ['whole', 'Very thirsty, passing a lot of urine, dry', 'Frequent urination or thirst that lasts for a day or more'],
      ['head', 'Less alert', 'Decreased alertness'],
    ],
    urgent: [
      ['A person with diabetes who has fruity breath, vomiting, trouble breathing or is less conscious: emergency care now', 'Decreased consciousness Fruity breath Nausea and vomiting Trouble breathing'],
      ['Potassium: levels can cause dangerous heart rhythms', 'associated with elevated potassium levels that can cause life-threatening cardiac arrhythmias', 'dm'],
    ],
    care: {
      watch: [
        ['Sugar, ketones, potassium, sodium and blood gases', 'a group of blood tests that measure your sodium and potassium levels, kidney function'],
        ['Heart rhythm, because potassium moves', 'associated with elevated potassium levels that can cause life-threatening cardiac arrhythmias', 'dm'],
        ['Less alert or a new headache: fluid can build up in the brain', 'Fluid buildup in the brain (cerebral edema)'],
      ],
      act: [
        ['Give IV fluids and insulin as ordered', 'typically treated with insulin drips, IV fluids, and medications to restore normal electrolyte and pH balance', 'dm'],
        ['Help find the cause, such as an infection', 'search for and treat the cause of DKA, such as an infection'],
      ],
      teach: [
        ['Test for ketones when you are sick', 'Know when to test for ketones, such as when you are sick'],
        ['Insulin pump: check that the tube is not blocked or loose', 'Make sure the tube is not blocked, kinked or disconnected from the pump'],
        ['Ketones? Contact your provider right away', 'If ketones are present, contact your provider right away'],
      ],
    },
    tests: [
      ['Ketones', 'In urine first, then in blood', 'Most often, urine testing is done first'],
      ['Blood gas', 'Shows how acidic the blood is', 'Other tests for ketoacidosis include: Arterial blood gas'],
      ['Basic metabolic panel', 'Sodium, potassium, kidneys and the anion gap', 'other chemicals and functions, including the anion gap'],
    ],
    meds: [
      { cls: 'insulin', drugs: ['insulin-regular'], why: ['Brings sugar down and stops ketones', 'correct the high blood sugar level with insulin'] },
      { cls: 'electrolytes', drugs: ['potassium-chloride'], why: ['Replaced as ordered, by the blood results', 'medications to restore normal electrolyte and pH balance', 'dm'] },
    ],
    skills: ['intravenous-fluid-therapy', 'glucometer-use', 'administering-intermittent-intravenous-medicatio'],
    example: {
      who: 'Emma, 17, has type 1 diabetes and a stomach bug. She stopped her insulin because she could not eat. Now she breathes fast and deep.',
      q: 'What went wrong?',
      right: 'Without insulin her body makes ketones: she needs emergency care',
      wrong: ['Not eating means no insulin is needed', 'Fast breathing is only from the stomach bug'],
      why: ['Missing insulin during an illness is a classic trigger', 'missing doses of insulin shots'],
    },
  },
  {
    id: 'hypothyroidism', name: 'Hypothyroidism', aka: ['underactive thyroid', 'Hashimoto', 'myxedema', 'low thyroid'], sys: 'hormones',
    src: ['thy'],
    picture: 'endocrine-glands.2',
    what: [
      ['The thyroid makes too little hormone, so the whole body slows down', 'an underactive thyroid gland that causes reduced production of thyroid hormones'],
      ['The most common cause is an autoimmune disease, Hashimoto\'s thyroiditis', 'The most common cause of hypothyroidism is an autoimmune disease called Hashimoto\'s thyroiditis'],
    ],
    flow: [
      ['Thyroid is damaged', 'By the immune system, surgery, radiation or lack of iodine', 'autoimmune disease, thyroid surgery, radiation therapy, medications, iodine deficiency'],
      ['Too little T4 and T3', 'The metabolic rate goes down', 'fails to produce sufficient levels of thyroxine (T4) and triiodothyronine (T3), the body\'s metabolic rate decreases'],
      ['TSH goes up', 'The pituitary pushes the thyroid to work harder', 'in hypothyroidism, the TSH level is typically elevated'],
    ],
    signs: [
      ['whole', 'Tired, always cold, gaining weight', 'Fatigue and weakness, cold intolerance, weight gain'],
      ['heart', 'Slow heart rate, low blood pressure', 'Bradycardia and hypotension'],
      ['belly', 'Constipation', 'Constipation, abdominal bloating and pain'],
      ['head', 'Poor memory, slow thinking, low mood', 'memory problems or poor concentration, depression, slow mental processing'],
      ['arm', 'Dry, cool skin, thin hair', 'Dry, pale, cool, itchy skin; dry, coarse, brittle hair or hair loss'],
    ],
    urgent: [
      ['Myxedema coma: very cold body, very slow heart, confused or hard to wake', 'Hypothermia is a hallmark sign of myxedema coma. Other classic signs and symptoms of myxedema coma include severe bradycardia, hypotension'],
      ['It needs immediate medical attention', 'It is a rare condition that requires immediate medical attention'],
    ],
    care: {
      watch: [
        ['Heart rate, temperature, breathing and alertness', 'Breathing can become shallow, resulting in hypoxia and hypercapnia. Impaired cognitive function with decreased levels of consciousness'],
        ['TSH after treatment starts', 'TSH levels must be routinely monitored to assess thyroid function'],
      ],
      act: [
        ['Be careful with sedatives and opioids: their effect is stronger', 'must use sedatives and opioids with caution because of the increased effects of sedation and respiratory depression'],
        ['Help with fluids, fibre and movement for constipation', 'prevent constipation, such as increased fluids, fiber, and physical activity'],
      ],
      teach: [
        ['Take the tablet at the same time each day, best on an empty stomach', 'taking thyroid medication at the same time each day, preferably on an empty stomach'],
        ['Not together with calcium, iron or soy', 'interfere with absorption (e.g., calcium supplements, iron, and soy)'],
        ['Do not change the brand without asking', 'the importance of not changing the brand of thyroid medication without consulting their health care provider'],
      ],
    },
    tests: [
      ['TSH', 'High in hypothyroidism', 'in hypothyroidism, the TSH level is typically elevated'],
      ['T4', 'Low in hypothyroidism', 'Low T4 levels indicate hypothyroidism'],
    ],
    meds: [
      { cls: 'thyroid', why: ['Replaces the missing hormone, usually every day', 'is a synthetic T4 hormone and is the classic treatment for hypothyroidism. It is usually taken orally as a daily medication'] },
    ],
    skills: ['vital-signs', 'administering-medications-by-mouth-and-gastric-t'],
    example: {
      who: 'Mrs. Ali, 63, takes levothyroxine together with her calcium tablet and breakfast. Her TSH is still high.',
      q: 'What do you look at first?',
      right: 'When and how she takes it: calcium and food can block it',
      wrong: ['She needs to stop levothyroxine', 'A high TSH means the dose is too strong'],
      why: ['Timing changes how much of the medicine gets in', 'interfere with absorption (e.g., calcium supplements, iron, and soy)'],
    },
  },
  {
    id: 'hyperthyroidism', name: 'Hyperthyroidism', aka: ['overactive thyroid', 'Graves', 'thyroid storm', 'thyrotoxicosis'], sys: 'hormones',
    src: ['thy'],
    picture: 'endocrine-glands.2',
    what: [
      ['The thyroid makes too much hormone, so the whole body speeds up', 'the excess secretion of thyroxine (T4) and triiodothyronine (T3) from the thyroid gland'],
      ['Graves\' disease, an autoimmune disorder, is a common cause', 'Common causes of hyperthyroidism include Graves\' disease (an autoimmune disorder)'],
    ],
    flow: [
      ['Control fails', 'The gland no longer listens to the stop signal', 'there is a failure of negative feedback control mechanisms'],
      ['Too much T3 and T4', 'More hormone than the body needs', 'producing excessive levels of thyroid hormones regardless of the body\'s actual need'],
      ['Everything runs fast', 'Heart, bowels, nerves and temperature', 'Tachycardia, palpitations, hypertension, chest pain or angina, and arrhythmias'],
    ],
    signs: [
      ['heart', 'Fast heart, palpitations, high blood pressure', 'Tachycardia, palpitations, hypertension'],
      ['whole', 'Losing weight while eating more', 'Increased appetite and weight loss'],
      ['hand', 'Shaky, nervous, cannot sleep', 'Nervousness and anxiety, restlessness and irritability, tremors'],
      ['arm', 'Hot, sweaty, warm moist skin', 'Warm, moist skin; fine, soft hair and hair loss'],
      ['neck', 'Swollen thyroid (goiter)', 'Goiter, or enlargement of the thyroid gland'],
      ['face', 'Bulging eyes', 'double vision, photophobia, and exophthalmos , or bulging eyes'],
    ],
    urgent: [
      ['Thyroid storm: extremely high temperature, very fast heart, high blood pressure', 'Clients with thyroid storm often have hyperthermia, an extremely high body temperature'],
      ['It is an emergency. Stopping the medicine suddenly can start it', 'or if antithyroid medication is abruptly stopped'],
    ],
    care: {
      watch: [
        ['Temperature, heart rate and blood pressure', 'The heart rate becomes excessively fast, which can strain the cardiovascular system'],
        ['After thyroid surgery: trouble breathing, neck swelling, stridor', 'Difficulty breathing, neck swelling, stridor, low oxygen levels'],
        ['After thyroid surgery: tingling and cramps can mean low calcium', 'Low serum calcium levels, numbness, tingling, muscle cramping'],
      ],
      act: [
        ['A calm room and rest', 'nurses encourage rest and a calm environment'],
        ['High-calorie food and enough fluids', 'encourage a high-calorie diet to support the increased metabolic rate'],
        ['After surgery: keep the neck straight and a tracheostomy tray close', 'Ensure tracheostomy tray is nearby'],
      ],
      teach: [
        ['Never stop the thyroid medicine suddenly', 'or if antithyroid medication is abruptly stopped'],
        ['Come for the blood tests', 'the importance of regular follow-up appointments and blood tests to monitor thyroid hormone levels'],
        ['Eye drops for dry, bulging eyes', 'are typically prescribed eye drops to alleviate discomfort'],
      ],
    },
    tests: [
      ['T3 and T4', 'High', 'Excessive T3 and T4 levels cause the symptoms and metabolic changes seen in hyperthyroidism'],
      ['TSH', 'Low', 'the TSH (thyroid-stimulating hormone) level is typically decreased'],
      ['Radioactive iodine', 'Slowly shrinks the thyroid', 'gradually shrinks the thyroid and reduces hormone production'],
      ['Thyroidectomy', 'Surgery removes part or all of the gland', 'surgical removal of part or all of the thyroid gland may be necessary'],
    ],
    meds: [
      { cls: 'bb', drugs: ['propranolol', 'atenolol'], why: ['Calm the fast heart, shaking and anxiety. They do not change the hormone level', 'They do not affect thyroid hormone levels but help alleviate some of the uncomfortable symptoms. Examples include propranolol and atenolol'] },
    ],
    medsNote: ['Methimazole and propylthiouracil (PTU) stop the thyroid from making hormone', 'These medications work by blocking the production of thyroid hormones in the thyroid gland'],
    skills: ['vital-signs', 'tracheostomies', 'focused-assessments'],
    example: {
      who: 'Ms. Novak, 35, had her thyroid removed this morning. Her voice is hoarse, her neck looks fuller and she makes a high sound when she breathes in.',
      q: 'What do you do?',
      right: 'Call for emergency help: her airway may be closing',
      wrong: ['A sore throat is normal: give her ice chips', 'Lay her flat so she can rest'],
      why: ['Bleeding or swelling in the neck can block the airway', 'Difficulty breathing, neck swelling, stridor, low oxygen levels, difficulty swallowing, or drooling'],
    },
  },
  {
    id: 'adrenal-insufficiency', name: 'Adrenal insufficiency', aka: ['Addison disease', 'Addison\'s', 'adrenal crisis', 'low cortisol', 'steroid withdrawal'], sys: 'hormones',
    src: ['adr'],
    picture: 'endocrine-glands.4',
    what: [
      ['The adrenal glands make too little cortisol and aldosterone', 'resulting in inadequate production of cortisol and aldosterone'],
      ['Stopping long-term, high-dose steroids suddenly can also cause it', 'the sudden cessation of long-term, high-dose glucocorticoid treatment'],
    ],
    flow: [
      ['Glands are damaged, or steroids stop', 'Often the immune system is the cause', 'often the result of an autoimmune response and destruction of the adrenal glands'],
      ['Low cortisol and aldosterone', 'Blood levels are low', 'serum cortisol and aldosterone levels are abnormally low'],
      ['Sodium falls, potassium rises', 'And blood pressure drops', 'including hyponatremia (low sodium) and hyperkalemia (elevated potassium)'],
      ['Stress can start a crisis', 'An infection, surgery or an injury', 'in response to a stressful event, such as an infection, surgery, trauma'],
    ],
    signs: [
      ['whole', 'Tired, weak, losing weight, craving salt', 'Fatigue, weakness, weight loss, and salt cravings'],
      ['head', 'Low blood pressure, dizzy, fainting', 'Hypotension, dizziness, and fainting episodes'],
      ['arm', 'Darker skin', 'darkening of the skin, especially in sun-exposed areas'],
      ['belly', 'Belly pain, nausea, vomiting, diarrhea', 'Abdominal pain, diarrhea, nausea and vomiting'],
    ],
    urgent: [
      ['Adrenal crisis: very low blood pressure. It can kill', 'Low blood pressure is another hallmark sign of an Addisonian crisis'],
      ['High potassium: watch the heart rhythm', 'These electrolyte imbalances can result in various life-threatening complications, including cardiac arrhythmias'],
    ],
    care: {
      watch: [
        ['Blood pressure, sodium and potassium', 'Sodium (Na) levels fall, leading to hyponatremia, while potassium (K) levels rise, causing hyperkalemia'],
        ['Low blood sugar', 'Hypoglycemia, loss of pubic and axillary hair'],
      ],
      act: [
        ['Crisis: IV saline and IV hydrocortisone, as ordered', 'Intravenous corticosteroids, such as hydrocortisone, are administered to rapidly replace the deficient cortisol'],
        ['High potassium: heart monitor', 'require urgent treatment to lower their potassium levels, along with close cardiac monitoring'],
      ],
      teach: [
        ['Never skip or stop steroids', 'The disease process and the importance of medication adherence'],
        ['Sick, hurt or stressed? You may need a higher dose: call', 'increase their glucocorticoid medication during times of illness, injury, or stress to prevent an adrenal crisis'],
        ['Wear a medical alert bracelet', 'Wearing a medical alert bracelet or necklace'],
      ],
    },
    tests: [
      ['Cortisol and aldosterone', 'Both are low', 'serum cortisol and aldosterone levels are abnormally low'],
      ['Electrolytes', 'Low sodium, high potassium', 'including hyponatremia (low sodium) and hyperkalemia (elevated potassium)'],
    ],
    meds: [
      { cls: 'steroids', why: ['Replace cortisol, often in several doses a day', 'prescribed oral glucocorticoid medications, such as hydrocortisone, prednisone, or dexamethasone, to replace deficient cortisol levels'] },
    ],
    medsNote: ['Fludrocortisone replaces aldosterone, for salt and water balance', 'mineralocorticoid replacement with medications like fludrocortisone to replace aldosterone and regulate salt and water balances'],
    skills: ['how-is-blood-pressure-measured', 'intravenous-fluid-therapy', 'vital-signs'],
    example: {
      who: 'Mr. Costa, 49, takes prednisone every day for years. He ran out 3 days ago and has a chest infection. He is dizzy, and his blood pressure is 78/45.',
      q: 'What do you think of?',
      right: 'Adrenal crisis: get emergency help and tell them about the missed steroids',
      wrong: ['Side effects of the antibiotic', 'He needs a salty snack and rest'],
      why: ['Stopping long-term steroids plus an infection can start a crisis', 'the sudden cessation of long-term, high-dose glucocorticoid treatment'],
    },
  },
];
