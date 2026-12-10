// Nursing standards and policies across Canada.
// Every point below was read from the regulator's own published document (links
// included) and is paraphrased, not quoted, unless marked with quotation marks.
// Retrieved December 2026. Regulators update documents: always open the source.

export interface Doc { title: string; url: string; date?: string }
export interface Point { t: string; src: number } // src = index into docs
export interface Jurisdiction {
  id: string;
  name: string;
  short: string;
  flag: string;
  regulator: string;
  site: string;
  note?: string;
  medTitle?: string;
  medDate?: string;
  pillars?: string[];
  points: Point[];
  docs: Doc[];
}

export const RETRIEVED = 'December 2026';

export const JURISDICTIONS: Jurisdiction[] = [
  {
    id: 'on', name: 'Ontario', short: 'ON', flag: '🍁',
    regulator: 'College of Nurses of Ontario (CNO)', site: 'https://www.cno.org/',
    note: 'The Ontario Nurses\' Association (ONA) is the nurses\' union. Practice standards are set by the regulator, CNO.',
    medTitle: 'Practice Standard: Medication', medDate: 'Updated July 2025 (a revised version takes effect March 2027)',
    pillars: ['Authority', 'Competence', 'Safety'],
    points: [
      { t: 'Applies to RNs, RPNs and NPs. All medication practices carry risk; nurses follow legislation, employer policy and CNO standards.', src: 0 },
      { t: 'Accept orders that are clear, complete and appropriate. If an order is unclear, incomplete or inappropriate, do not carry it out: follow up with the prescriber in a timely way.', src: 0 },
      { t: 'Orders can be direct (one client) or directives (more than one client). Orders for controlled substances must be direct orders.', src: 0 },
      { t: 'Authorized providers for controlled-act orders: physicians, NPs, dentists, chiropodists, midwives and RNs with prescribing authority.', src: 0 },
      { t: 'A therapeutic nurse-client relationship is required for all medication practices, including injection, inhalation and dispensing.', src: 0 },
      { t: 'Competence: get the client\'s medication history, collaborate on decisions, teach the client, assess the client, the medication and the environment, and know the limits of your knowledge.', src: 0 },
      { t: 'Safety: give the medication by the route the prescriber indicated; report medication errors, near misses and adverse reactions in a timely manner.', src: 0 },
      { t: 'Promote strategies that reduce the risk of misuse, addiction and drug diversion; store, transport, document and waste all medications (including controlled substances) per law and policy.', src: 0 },
    ],
    docs: [
      { title: 'Medication (practice standard)', url: 'https://www.cno.org/Assets/CNO/Documents/Standard-and-Learning/Practice-Standards/41007_medication.pdf', date: 'July 2025' },
      { title: 'Medication (version effective March 2027)', url: 'https://www.cno.org/Assets/CNO/Documents/Standard-and-Learning/Practice-Standards/41007_medication-march-2027.pdf' },
      { title: 'Code of Conduct', url: 'https://www.cno.org/Assets/CNO/Documents/Standard-and-Learning/Practice-Standards/49040_code-of-conduct.pdf' },
      { title: 'Documentation', url: 'https://www.cno.org/Assets/CNO/Documents/Standard-and-Learning/Practice-Standards/41001_documentation.pdf' },
      { title: 'Scope of Practice', url: 'https://www.cno.org/Assets/CNO/Documents/Standard-and-Learning/Practice-Standards/49041-scope-of-practice.pdf' },
      { title: 'Directives', url: 'https://www.cno.org/Assets/CNO/Documents/Standard-and-Learning/Practice-Standards/41019_medicaldirectives.pdf' },
      { title: 'Consent', url: 'https://www.cno.org/Assets/CNO/Documents/Standard-and-Learning/Practice-Standards/41020_consent.pdf' },
      { title: 'Confidentiality and Privacy: Personal Health Information', url: 'https://www.cno.org/Assets/CNO/Documents/Standard-and-Learning/Practice-Standards/41069_privacy.pdf' },
      { title: 'Professional Boundaries and Nurse-Client Relationships', url: 'https://www.cno.org/Assets/CNO/Documents/Standard-and-Learning/Practice-Standards/41033_therapeutic.pdf' },
      { title: 'All CNO publications', url: 'https://cno.org/en/learn-about-standards-guidelines/list-of-all-publications' },
    ],
  },
  {
    id: 'qc', name: 'Québec', short: 'QC', flag: '⚜️',
    regulator: 'Ordre des infirmières et infirmiers du Québec (OIIQ)', site: 'https://www.oiiq.org/',
    medTitle: 'Norme d\'exercice : administration sécuritaire des médicaments', medDate: 'OIIQ\'s first practice standard',
    pillars: ['Évaluation clinique', 'Intervention clinique', 'Continuité des soins'],
    points: [
      { t: 'Principle 1. Assess the client\'s clinical condition throughout administration: know relevant diagnoses, allergies and intolerances, and check objective data such as vital signs, urine output, weight and lab results.', src: 0 },
      { t: 'Principle 2. Work from the most recent original order or a pharmacist-processed source; be extra vigilant at transitions such as admission, transfer and discharge.', src: 0 },
      { t: 'Principle 3. Make sure the order is complete, clear and appropriate; clarify abbreviations and ambiguity with the prescriber; read back verbal orders and write down every element.', src: 0 },
      { t: 'Principle 4. Know the drug: class, mechanism and peak, expected effects, main adverse effects, administration conditions, usual dose, contraindications, drug and food interactions, and what to monitor.', src: 0 },
      { t: 'Principle 5. Plan and carry out clinical monitoring suited to the drug and the client\'s risk factors.', src: 0 },
      { t: 'Principle 6. Teach the client throughout and make sure they understand and take part (teaching, partnership and consent).', src: 0 },
      { t: 'Principles 7 and 8. Respect every element of the order; prepare and administer according to practice standards and accepted scientific principles.', src: 0 },
      { t: 'Principles 9 and 10. Communicate relevant information throughout, and document it in the designated tools.', src: 0 },
    ],
    docs: [
      { title: 'Norme d\'exercice : administration sécuritaire des médicaments', url: 'https://www.oiiq.org/pratique-professionnelle/encadrement-de-la-pratique/normes-exercices/administration-securitaire-medicaments' },
      { title: 'Norme d\'exercice : documentation des soins infirmiers', url: 'https://www.oiiq.org/norme-exercice-documentation' },
      { title: 'Code de déontologie des infirmières et infirmiers (RLRQ I-8, r. 9)', url: 'http://legisquebec.gouv.qc.ca/fr/ShowDoc/cr/I-8,%20r.%209' },
      { title: 'Lois et règlements', url: 'https://www.oiiq.org/pratique-professionnelle/encadrement-de-la-pratique/lois-et-reglements' },
    ],
  },
  {
    id: 'bc', name: 'British Columbia', short: 'BC', flag: '🌲',
    regulator: 'BC College of Nurses and Midwives (BCCNM)', site: 'https://www.bccnm.ca/',
    medTitle: 'Practice Standard: Nurses: Medication', medDate: 'Effective April 1, 2026 (made a bylaw)',
    points: [
      { t: 'Applies to LPNs, NPs, RNs and RPNs. Nurses perform only the medication activities allowed by law, BCCNM standards and limits, employer policy and their own competence.', src: 0 },
      { t: 'Before any medication activity, know the drug\'s therapeutic use, expected effects, dosage, precautions, contraindications, form and route, interactions, side effects and adverse effects.', src: 0 },
      { t: 'Assess whether the medication is appropriate for the client before administering, dispensing or prescribing it.', src: 0 },
      { t: 'Teach the client why they\'re getting it, how it works, how long, precautions, side and adverse effects (and what to do), interactions with food, drugs or substances, storage and follow-up.', src: 0 },
      { t: 'Take action when a medication no longer seems appropriate, evidence-informed or right for the client\'s needs and values.', src: 0 },
      { t: 'If a pharmacist hasn\'t verified suitability, check it yourself: medication history, allergies, interactions, contraindications, duplications and other problems.', src: 0 },
      { t: 'Follow infection prevention and control principles for medication-related activities.', src: 0 },
    ],
    docs: [
      { title: 'Nurses: Medication (practice standard)', url: 'https://www.bccnm.ca/Documents/standards_practice/nurses/Nurses_Medication.pdf', date: 'April 2026' },
      { title: 'RN & NP Professional Standards', url: 'https://www.bccnm.ca/Documents/standards_practice/rn/RN_NP_ProfessionalStandards.pdf' },
      { title: 'RNs: Acting under Client-specific Orders', url: 'https://www.bccnm.ca/Documents/standards_practice/rn/RN_ActingUnderOrders.pdf' },
      { title: 'Indigenous Cultural Safety, Cultural Humility, and Anti-Racism', url: 'https://www.bccnm.ca/Documents/standards_practice/All_IndigenousCSH.pdf' },
      { title: 'All RN practice standards', url: 'https://www.bccnm.ca/RN/PracticeStandards/Pages/Default.aspx' },
    ],
  },
  {
    id: 'ab', name: 'Alberta', short: 'AB', flag: '🏔️',
    regulator: 'College of Registered Nurses of Alberta (CRNA)', site: 'https://nurses.ab.ca/',
    medTitle: 'Medication Management Standards', medDate: 'Effective March 31, 2023',
    pillars: ['Safety', 'Authority', 'Knowledge-Based Practice', 'Ethical Practice'],
    points: [
      { t: 'Apply to all registrants regardless of role or setting, and set the minimum expectations for medication management.', src: 0 },
      { t: 'Follow the rights of medication administration, and never leave medication unattended.', src: 0 },
      { t: 'Do not use a standing order. Question orders that are unclear, incomplete, outdated or illegible.', src: 0 },
      { t: 'Accept verbal or telephone orders only in urgent or emergent circumstances, and read them back to the prescriber to confirm.', src: 0 },
      { t: 'Use safeguards for high-alert medications, such as independent double-checks, warning labels and programmable pumps.', src: 0 },
      { t: 'Only administer medications you or a pharmacist prepared. When an error causes harm: manage it, disclose to the client and inform the prescriber.', src: 0 },
      { t: 'Recognize, act on and report medication incidents, close calls and adverse drug reactions, and report serious ADRs as legislation requires.', src: 0 },
    ],
    docs: [
      { title: 'Medication Management Standards', url: 'https://nurses.ab.ca/media/1hyflunz/medication-management-standards-2022.pdf', date: 'Effective March 31, 2023' },
      { title: 'Standards for RNs and NPs', url: 'https://nurses.ab.ca/protecting-the-public/standards-code-of-ethics/standards-for-rns-and-nps/' },
      { title: 'Code of Ethics', url: 'https://nurses.ab.ca/protecting-the-public/standards-code-of-ethics/code-of-ethics/' },
    ],
  },
  {
    id: 'sk', name: 'Saskatchewan', short: 'SK', flag: '🌾',
    regulator: 'College of Registered Nurses of Saskatchewan (CRNS)', site: 'https://www.crns.ca/',
    medTitle: 'Medication Management Guideline', medDate: 'Effective November 24, 2026',
    points: [
      { t: 'Lists ten rights: right drug (including expiry), client, dose, route, time and frequency, documentation, history and assessment, drug approach and the right to refuse, evaluation, and education and information.', src: 0 },
      { t: 'Do three checks: when the medication is taken from storage, while preparing it, and again just before giving it to the client.', src: 0 },
      { t: 'Built on the RN Practice Standards: professional responsibility and accountability, knowledge-based practice and ethical practice.', src: 1 },
    ],
    docs: [
      { title: 'Medication Management Guideline', url: 'https://www.crns.ca/wp-content/uploads/2026/02/Medication-Management-Guideline.pdf', date: 'Nov 2026' },
      { title: 'RN Practice Standards', url: 'https://www.crns.ca/wp-content/uploads/2024/06/RN-Practice-Standards.pdf' },
      { title: 'CRNS Code of Conduct', url: 'https://www.crns.ca/wp-content/uploads/2026/01/CRNS-Code-of-Conduct.pdf' },
      { title: 'Documentation Guideline', url: 'https://www.crns.ca/wp-content/uploads/2021/02/Documentation-Guideline.pdf' },
      { title: 'Guideline for Recommending & Administering Non-prescription Drugs', url: 'https://www.crns.ca/wp-content/uploads/2020/11/Guideline-for-RNs-Recommending-and-Administering-Nonprescription-Drugs.pdf' },
    ],
  },
  {
    id: 'mb', name: 'Manitoba', short: 'MB', flag: '🦬',
    regulator: 'College of Registered Nurses of Manitoba (CRNM)', site: 'https://www.crnm.mb.ca/',
    medTitle: 'Practice Direction: Practice Expectations for RNs', medDate: 'January 2025',
    points: [
      { t: 'Every RN in Manitoba is responsible for understanding all practice expectations, and following practice directions is required.', src: 0 },
      { t: 'Items marked with an asterisk are standards of practice from Part 4 of the College\'s General Regulation.', src: 0 },
      { t: 'CRNM also publishes medication-related practice directions, including medication samples and access to prescribed medications in rural and remote areas. Open the documents below for details.', src: 3 },
    ],
    docs: [
      { title: 'Practice Expectations for RNs', url: 'https://www.crnm.mb.ca/wp-content/uploads/2022/01/2025.01-PD-Practice-Expectations-for-RNs.pdf', date: 'Jan 2025' },
      { title: 'Code of Ethical Conduct', url: 'https://www.crnm.mb.ca/wp-content/uploads/2025/01/Code-of-Ethical-Conduct-06_2026.pdf' },
      { title: 'Principles of Quality Registered Nursing Documentation', url: 'https://www.crnm.mb.ca/wp-content/uploads/2022/05/Principles-of-Quality-Registered-Nursing-Documentation-062024.pdf' },
      { title: 'Sampling: Distribution of Medication Samples to Clients', url: 'https://www.crnm.mb.ca/wp-content/uploads/2022/01/Sampling-Distribution-of-Medication-Samples-to-Clients-March-2025.pdf' },
      { title: 'Resource library', url: 'https://crnm.mb.ca/resource-library/' },
    ],
  },
  {
    id: 'nb', name: 'New Brunswick', short: 'NB', flag: '🦞',
    regulator: 'College of Nursing of New Brunswick (CNNB)', site: 'https://cnnb-opinb.ca/',
    note: 'Formerly the Nurses Association of New Brunswick (NANB).',
    medTitle: 'Standards for Medication Management', medDate: 'October 2020, amended November 2023',
    pillars: ['Authorization', 'Competence', 'Safety', 'Collaboration'],
    points: [
      { t: 'Medication management is organized under four standards: authorization, competence, safety and collaboration.', src: 0 },
      { t: 'Before giving a medication off-label, nurses may need to consult the prescriber or pharmacist about any questions or concerns.', src: 1 },
    ],
    docs: [
      { title: 'Standards for Medication Management', url: 'https://cnnb-opinb.ca/media/documents/NANB-StandardsMedicationManagement-Oct_20-E-Amended_Nov-23-E.pdf', date: 'Amended Nov 2023' },
      { title: 'FAQ: Medication Management', url: 'https://nanb.nb.ca/media/documents/NANB-FAQ-MedicationManagement-Oct-20-Sep-24-E_1.pdf' },
      { title: 'Standards of Practice: Documentation', url: 'https://cnnb-opinb.ca/media/documents/CNNB-StandardsDocumentation-Dec-26-E.pdf' },
      { title: 'Standards for the Nurse-Client Relationship', url: 'https://cnnb-opinb.ca/media/documents/NANB-StandardsNurseClientRelation-Dec-20-amended_Nov-24-E_1.pdf' },
      { title: 'Professional practice standards', url: 'https://cnnb-opinb.ca/en/standards/professional-practice/' },
    ],
  },
  {
    id: 'ns', name: 'Nova Scotia', short: 'NS', flag: '⚓',
    regulator: 'Nova Scotia Nursing and Midwifery Regulator (NSNMR)', site: 'https://www.nsnmr.ca/',
    note: 'Formerly the Nova Scotia College of Nursing (NSCN).',
    medTitle: 'Medication Guidelines for Nurses', medDate: 'Revised September 2025',
    pillars: ['Authority', 'Competence', 'Education', 'Risk & safety', 'Collaboration'],
    points: [
      { t: 'Nurses are accountable to clients for safe, competent and ethical medication administration, guided by five principles.', src: 0 },
      { t: 'If an order is unclear, act: assess the order and follow up before giving the medication.', src: 0 },
      { t: 'Verify that faxed or electronically sent orders are appropriate.', src: 0 },
      { t: 'After giving a medication, monitor the client to see whether it is working, and document.', src: 0 },
    ],
    docs: [
      { title: 'Medication Guidelines for Nurses', url: 'https://www.nsnmr.ca/sites/default/files/documents/resources/MedicationGuidelines.pdf', date: 'Sept 2025' },
      { title: 'Standards of Practice for RNs', url: 'https://www.nsnmr.ca/sites/default/files/documents/resources/RN-StandardsOfPractice.pdf' },
      { title: 'Nurses Recommending and Administering OTC Medications or Devices', url: 'https://www.nsnmr.ca/sites/default/files/documents/resources/OTC_MedicationsOrDevices.pdf' },
      { title: 'Professional standards', url: 'https://www.nsnmr.ca/professional-practice/professional-standards' },
    ],
  },
  {
    id: 'pe', name: 'Prince Edward Island', short: 'PE', flag: '🥔',
    regulator: 'PEI College of Nursing & Midwifery (PEICNM)', site: 'https://peicnm.ca/',
    note: 'Formerly the College of Registered Nurses of PEI. The medication directive below predates the merger.',
    medTitle: 'Practice Directive: Medication Administration', medDate: 'Approved May 15, 2020',
    points: [
      { t: 'A joint directive for RNs and LPNs on safe, effective and ethical medication administration, meant to be read with the Standards of Practice.', src: 0 },
      { t: 'Its rights include medication, dose, patient, time, route, documentation, the right to refuse, education, reason and evaluation.', src: 0 },
    ],
    docs: [
      { title: 'Practice Directive: Medication Administration (2020)', url: 'https://immediac.blob.core.windows.net/crnpei/pdf/Practice%20Directives/Practice%20Directive%20-%20Medication%20Administration%20with%20CLPNPEI%20-%202020-05-15.pdf' },
      { title: 'Standards for Nursing Practice: Registered Nurses', url: 'https://peicnm.ca/wp-content/uploads/2026/04/Standards-for-Nursing-Practice-Registered-Nurses.pdf' },
      { title: 'RN & NP Code of Ethical Conduct', url: 'https://peicnm.ca/wp-content/uploads/2026/05/RN-NP-Code-of-Ethical-Conduct-2024.pdf' },
      { title: 'Professional practice for RNs', url: 'https://peicnm.ca/professional-practice/for-rns/' },
    ],
  },
  {
    id: 'nl', name: 'Newfoundland and Labrador', short: 'NL', flag: '🐋',
    regulator: 'Newfoundland and Labrador College of Nurses (NLCN)', site: 'https://nlcn.ca/',
    note: 'Formerly the College of Registered Nurses of NL.',
    medTitle: 'Medication Management', medDate: 'Published 2019',
    pillars: ['Education', 'Authorization', 'Competence', 'Collaboration', 'Client-centred care'],
    points: [
      { t: 'Organized under five principles: education, authorization, competence, collaboration and client-centred care.', src: 0 },
      { t: 'Do not pre-pour medications before the scheduled time. Pre-poured meds can\'t be checked accurately against the MAR, they blur accountability for the rights, and they make errors more likely.', src: 0 },
      { t: 'Know your role in verifying prescriptions, and which electronic order formats your employer authorizes.', src: 0 },
    ],
    docs: [
      { title: 'Medication Management', url: 'https://nlcn.ca/wp-content/uploads/2026/04/Medication-Management.pdf', date: '2019' },
      { title: 'Code of Professional Conduct (RNs & NPs)', url: 'https://nlcn.ca/wp-content/uploads/2026/04/Code-Of-Professional-Conduct.pdf' },
      { title: 'Documentation Principles', url: 'https://nlcn.ca/standards-and-practice/practice-resources/documentation-principles/' },
      { title: 'Foundational documents', url: 'https://nlcn.ca/standards-and-practice/foundational-documents/' },
    ],
  },
  {
    id: 'nt', name: 'Northwest Territories & Nunavut', short: 'NT/NU', flag: '❄️',
    regulator: 'College of Nurses of the Northwest Territories and Nunavut (CNNN)', site: 'https://cannn.ca/',
    note: 'Formerly RNANT/NU. CNNN\'s standards page didn\'t list a medication-specific standard when we checked: confirm with CNNN.',
    points: [
      { t: 'CNNN\'s practice standards apply to every nurse it regulates in both territories: RNs, LPNs, RPNs and NPs.', src: 0 },
      { t: 'Published standards include cultural safety, duty to provide care, self-reporting, social media, use of title, advertising, medical aesthetics and independent practice, plus a Code of Conduct (also in Inuktitut).', src: 0 },
    ],
    docs: [
      { title: 'Standards of Practice', url: 'https://cannn.ca/about/standards-of-practice/' },
      { title: 'Code of Conduct', url: 'https://cannn.ca/wp-content/uploads/2025/Code-of-Conduct-V.3-3-1.pdf' },
      { title: 'Cultural Safety Standard', url: 'https://cannn.ca/wp-content/uploads/2025/Cultural-Safety-SOP-2.pdf' },
    ],
  },
  {
    id: 'yt', name: 'Yukon', short: 'YT', flag: '⛰️',
    regulator: 'Yukon Registered Nurses Association (YRNA)', site: 'https://www.yrna.ca/',
    note: 'LPNs and RPNs in Yukon are licensed by the Government of Yukon. YRNA\'s list didn\'t show a medication-specific standard when we checked.',
    points: [
      { t: 'YRNA publishes Standards of Practice for RNs and NPs, a Code of Ethical Conduct, a Cultural Safety and Humility Standard, documentation guidelines and a MAID standard.', src: 0 },
    ],
    docs: [
      { title: 'Standards + Guidance', url: 'https://www.yrna.ca/standards' },
      { title: 'Government of Yukon: nursing professions', url: 'https://yukon.ca/en/nursing-and-midwifery' },
    ],
  },
];

// ── National ───────────────────────────────────────────────────────────
export const CNA_CODE = {
  title: 'CNA Code of Ethics for Nurses (2025)',
  url: 'https://cna-aiic.ca/en/nursing/regulated-nursing-in-canada/nursing-ethics/2025-coe',
  note: 'Released July 2025. It replaces the 2017 code and applies to every category of regulated nurse in Canada.',
  values: [
    'Honouring the Dignity and Autonomy of All People',
    'Valuing Relationships and Humanizing Care',
    'Maintaining Integrity and Accountability in Nursing Practice',
    'Pursuing Truth and Reconciliation',
    'Promoting Social Justice',
    'Providing Competent Professional Nursing Practice',
    'Preserving Privacy and Confidentiality',
  ],
};

export const ISMP = {
  title: 'ISMP Canada: Canadian High-Alert Medication List (2024)',
  url: 'https://ismpcanada.ca/wp-content/uploads/ISMP-Canada-High-Alert-Med-List-2024-11x17-1.pdf',
  def: 'A high-alert medication carries a higher risk of causing significant harm when it is used in error.',
  groups: [
    ['Anesthetic & sedation agents', 'e.g., ketamine, propofol'],
    ['Antithrombotics', 'injectable & oral anticoagulants, thrombolytics, direct thrombin inhibitors'],
    ['Chemotherapy / antineoplastics', 'entire class or subclasses'],
    ['Concentrated electrolytes', 'e.g., potassium ≥ 2 mmol/mL, calcium ≥ 10%, magnesium sulfate > 20%, NaCl > 0.9%, dextrose > 20%'],
    ['Insulins', 'risk of severe hypoglycemia'],
    ['Neuromuscular blockers', 'e.g., rocuronium, succinylcholine'],
    ['Opioids', 'risk of oversedation and respiratory depression'],
    ['IV cardiovascular agents', 'adrenergic agonists/antagonists, antiarrhythmics, inotropes, vasodilators, vasoconstrictors'],
    ['Specific circumstances', 'epidural/intrathecal routes, pregnancy-contraindicated drugs, long-acting depots'],
    ['Specific medications', 'IV acetylcysteine, injectable benzodiazepines, IM/SC epinephrine, non-oncologic methotrexate, oxytocin & analogues'],
  ],
};

export const REPORTING = {
  title: 'Reporting adverse reactions in Canada',
  url: 'https://www.canada.ca/en/health-canada/services/drugs-health-products/medeffect-canada.html',
  points: [
    'CNO\'s Medication standard defines an adverse drug reaction using the Food and Drug Regulations, and points nurses to Health Canada\'s adverse reaction information.',
    'Alberta\'s standards ask nurses to report serious adverse drug reactions and medical device incidents as legislation requires, and they cite the Protecting Canadians from Unsafe Drugs Act (2014).',
  ],
};

// ── Standards Quiz: scenario cards, each answered by one regulator document ──
export interface StdQ { q: string; a: string; wrong: string[]; why: string; j: string; src: number }
export const STD_QUIZ: StdQ[] = [
  { q: 'Ontario: a medication order is unclear. What does CNO expect?', a: 'Don\'t give it: follow up with the prescriber in a timely way', wrong: ['Give the most likely dose and chart why', 'Ask a colleague to interpret it and proceed'], why: 'Nurses must not perform the medication practice when an order is unclear, incomplete or inappropriate.', j: 'on', src: 0 },
  { q: 'Ontario: can a controlled substance be given under a directive covering several clients?', a: 'No: controlled substances need a direct order', wrong: ['Yes, if the directive is signed', 'Yes, in emergencies only'], why: 'CNO: orders for controlled substances must be direct orders.', j: 'on', src: 0 },
  { q: 'Alberta: a physician says "use the unit\'s standing order for this." Allowed?', a: 'No: CRNA standards say not to use a standing order', wrong: ['Yes, if it is on file', 'Yes, for non-opioid medications'], why: 'CRNA Medication Management Standards, criterion 1.11.', j: 'ab', src: 0 },
  { q: 'Alberta: when can you accept a telephone order?', a: 'Only in urgent or emergent situations, with a read-back', wrong: ['Any time the prescriber is busy', 'Never'], why: 'CRNA criterion 1.15: urgent or emergent circumstances, read back to confirm accuracy.', j: 'ab', src: 0 },
  { q: 'Saskatchewan: when are the "three checks" done?', a: 'Taking from storage, while preparing, just before giving', wrong: ['At start of shift, mid-shift, end of shift', 'Before, during and after documentation'], why: 'CRNS Medication Management Guideline.', j: 'sk', src: 0 },
  { q: 'Newfoundland and Labrador: may you pre-pour your 0900 meds at 0700 to save time?', a: 'No: pre-pouring isn\'t allowed', wrong: ['Yes, if labelled', 'Yes, if locked in the cart'], why: 'NLCN: pre-poured meds can\'t be checked accurately against the MAR, and they raise the risk of error.', j: 'nl', src: 0 },
  { q: 'Québec: according to the OIIQ, when do you assess the client\'s clinical condition?', a: 'Throughout the whole administration process', wrong: ['Only before the first dose', 'Only if the client complains'], why: 'OIIQ Principle 1: assess throughout to anticipate and recognize changes.', j: 'qc', src: 0 },
  { q: 'British Columbia: no pharmacist has verified a medication\'s suitability. What does BCCNM expect?', a: 'Check it yourself: history, allergies, interactions, duplications', wrong: ['Give it: verification is optional', 'Wait until the next day\'s pharmacy round'], why: 'BCCNM Nurses: Medication, standard 12.', j: 'bc', src: 0 },
  { q: 'Alberta: a medication error harmed the client. What do the standards require?', a: 'Manage the harm, disclose to the client, inform the prescriber', wrong: ['Report only if the client noticed', 'Document only on an incident form'], why: 'CRNA criterion 1.20.', j: 'ab', src: 0 },
  { q: 'Ontario: what must you report "in a timely manner"?', a: 'Medication errors, near misses and adverse reactions', wrong: ['Only errors that reach the client', 'Only adverse reactions needing treatment'], why: 'CNO Medication standard: safety section.', j: 'on', src: 0 },
];
