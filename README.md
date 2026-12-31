# MyCoolNurse ✚

Built by [Arax Zaeimi](https://arax.zaeimi.dev), Backend & AI Engineer.

A handbook and a 3D game for nurses, from students to expert critical-care nurses. Look up a disease, a medication or a skill in seconds, every fact with its official source. Then, when you feel like it, work a shift of AI-written patients who change with every decision you make, at a difficulty that adapts to you.

## Play it

```bash
npm install
npm run dev          # opens on http://localhost:5173 and prints a Network URL
```

Open the **Network URL** on your phone (same Wi‑Fi) to play it on Android or iPhone.

The game fits phones, tablets and computers. Held upright, a phone gets the phone layout. Anything wider gets the whole window ([src/styles/big.css](src/styles/big.css)): menus turn into grids, the tabs move to the left edge, and in a case the panel becomes a column on the right so the 3D unit fills the rest ([src/ui/layout.ts](src/ui/layout.ts) decides when).
Production build: `npm run build` → `dist/`.

Shifts, NCLEX case studies and standards cases are written live by the AI on the server, so they need it (locally: `MOCK_LLM=1` gives a canned case, see [Running it locally](#running-it-locally)). Diseases, Medications, Skills, the Academy and Suffix Smash work without it. The server also adds Ask Nova, nurse accounts with saved progress, and the admin console (see [The server](#the-server)).

## The app

Five tabs, always in the same place: **Home, Diseases, Meds, Skills, Practice**. Every page has its own address (`#disease/heart-failure`), so the back gesture, a reload and a shared link work.

| Screen | What happens |
| --- | --- |
| **Home** | One search over diseases (also by symptom), medications, classes and skills; the nine body systems; the pages opened last; and one card for practice. |
| **Diseases** | 47 diseases in nine colour-coded body systems. Every page has the same parts in the same order and colours: what it is (and what happens in the body, step by step), signs numbered on a body figure, when to get help now, nursing care (watch, do, teach) with links to the skills, tests, medications by class with the reason, a short example to think through, and Nova with the page's own sources. The *Sources* switch shows the exact words behind every line. |
| **Meds** | 212 medications in 14 categories and 94 classes: what a class does, what to check, and the drugs in it. Lists for ISMP high-alert, boxed warnings, each unit, and every human drug marketed in Canada (1,841 ingredient sets from 11,515 Health Canada products). |
| **A medication** | Its class and checks, the diseases it is used for, its Med Squad card (bedside tips, a memory hook, a quick check), then the official label, Canadian products and DINs, label-sourced interactions and sources. A drug without an in-depth page opens live from the official databases. |
| **Practice** | Your level, live shifts, a friend's shift code, the Academy, Suffix Smash, NCLEX and standards. |
| **Pick your unit** | ICU · CCU · ER · Hemodialysis · Mental Health · Med‑Surg · L&D · Pediatrics · OR/PACU · Oncology, and a focus: *Clinical judgment* or *Pharmacology & calcs*. |
| **Shift (live cases)** | No prebuilt cases: the AI writes each patient live. You get a handover (SBAR), then several decision points, each with new vitals, labs, ABGs, rhythms, orders or MAR entries and a question: single best answer, select all that apply, priority ordering, a dose or infusion calculation, or a written answer such as an SBAR call (graded by the AI against a rubric). The patient improves or deteriorates from what you chose. Rhythms are drawn as ECG strips and vitals as trend charts. After each answer: what was right and why for every option, how it fits together as a flow, photos of the equipment, the take-away, a button for a full illustrated guide, and the exact lines from the official sources behind it. The case ends with a debrief (outcome, what was going on, strengths, gaps, clinical pearls). See [Live cases](#live-cases). |
| **Suffix Smash** | 45-second arcade round: a drug name drops in, and you smash its family (‑olol, ‑pril, ‑sartan, ‑prazole…). |
| **Med Squad** | The character cards on the medication pages. 39 come built in; the admin can edit, hide or add more (Admin → Med Squad). Cards the AI drafted can also show a how-it-works diagram, conflicting drugs (with the label's own words), pictures from the drug's label and their sources. |
| **Unit Academy** | For nurses moving to a new unit, starting with **ICU** and **Cardiology/CCU**. Each unit has lessons (cards, nursing-priority questions, put-the-steps-in-order drills and sort-it games), a *Class match* game built from the FDA drug classes of the unit's drugs, and a timed *First shift* challenge with 3 lives. Every lesson step links to the official page it was written from. |
| **Skills & Equipment** | 100 pages of photos, diagrams and videos: IV lines and pumps, chest tubes, injections, catheters, airway, vital signs, and how the body works. Each page opens the real pictures, or an AI-made illustrated guide. |
| **Ask Nova** | One button, always in the same corner, that knows the page you are on. A short answer comes first, then an [illustrated guide](#illustrated-guides). It answers only from the official pages and labels behind what's on screen, with quotes. It runs on the MyCoolNurse server, which holds the AI keys; the admin picks Claude or OpenAI and the model. Off when there is no server. |
| **Live search** | If the library doesn't have a drug, the app looks it up live in official databases (RxNorm, the FDA label, Health Canada's DPD and MedlinePlus) and shows the result on the same page. |
| **Interaction checker** | Pick any two drugs. It reads both FDA labels live and quotes every sentence where one names the other or its class, tagged by the label's own wording (contraindicated, avoid, serious, monitor). |
| **Standards** | Medication standards from every Canadian nursing regulator (CNO, OIIQ, BCCNM, CRNA, CRNS, CRNM, CNNB, NSNMR, PEICNM, NLCN, CNNN, YRNA), the CNA Code of Ethics, the ISMP Canada high-alert list, and a live standards case for the chosen province, grounded in that regulator's pages. |
| **NCLEX Lab** | The 2026 NCLEX-RN Test Plan (client-needs chart, the six clinical judgment steps, the pharmacology activity statements) and live six-step case studies: one question per clinical judgment step, in eight settings. |

Game mechanics: a difficulty level from 1 to 5 that moves after every answer, points for accuracy, difficulty and speed, a patient-stability meter, star ratings per unit, XP and nurse ranks (Fresh Grad → Unit Legend), haptics and synthesized sound.

## The handbook

The disease pages and medication classes are written by hand in [src/data/handbook/](src/data/handbook/), and nothing goes in without proof: each statement is stored with the exact words of the official page or label it comes from.

- `npm test` checks, offline, that every label quote is in the label word for word, that every number in a statement is in its quote, that all 212 drugs are in exactly one class, and that every link leads somewhere.
- `npm run check:handbook` opens every other page the handbook quotes and looks for each quote. Run it after editing, and now and then: pages change.

To add a disease, add its pages to `sources.ts` and an entry to the file of its body system in `conditions/`. The checks prove the quotes, not the judgment: a clinical educator should review the pages before nurses rely on them.

## Live cases

The shift, the NCLEX case studies and the standards cases all run on one engine on the server ([server/src/sim/](server/src/sim/), [server/src/routes/sim.ts](server/src/routes/sim.ts)):

1. **Plan.** The AI plans a case for the unit, the focus and the nurse's level: the patient, the handover, a private "hidden course" (what is really going on and the complications to come), the drugs involved and any procedure pages.
2. **Ground.** The server fetches the official text for that case: the FDA label of each drug, the open-textbook procedure pages, and for standards cases the regulator's pages.
3. **Stage by stage.** For each decision point the AI writes what happens next from everything the nurse has done so far, with a question and its answer key. The key stays on the server: the app sees the question only. Quotes the AI gives as evidence are kept only if they appear word for word in the official text; otherwise the rationale is marked as AI-written.
4. **Grade.** The server grades fixed-answer questions in code (select-all uses NCLEX-style +/- scoring; ordering gives partial credit; calculations accept the stated tolerance). Written answers are graded by the AI against the rubric it wrote with the question.
5. **Adapt.** The server times every answer and moves the level: right and fast moves up most, wrong moves down. The next stage is told to *escalate* (add a complication, a competing priority, a subtle cue, an unsafe order to catch), *hold*, or *ease* (show the consequence, make cues clearer). New cases start at the nurse's current level.

| Level | Tier (Benner) | What cases look like |
| --- | --- | --- |
| 1 | Novice | One system, textbook presentation, one clear priority |
| 2 | Advanced beginner | Two interacting problems, distractors, select-all and ordering, weight-based doses |
| 3 | Competent | Multi-system, atypical presentation, ABG/12-lead/lab interpretation, titration to parameters, mcg/kg/min |
| 4 | Proficient | Competing priorities, subtle early deterioration, unsafe or conflicting orders, interactions, scope and ethics |
| 5 | Expert | Rapid multi-organ deterioration, look-alike syndromes, ventilator and CRRT troubleshooting, escalation under pressure |

Nurses pick a starting point the first time (student to expert); Settings → *Case level* changes it.

## Illustrated guides

Any drug, skill, case decision or question to Nova can become an illustrated guide, made on demand for the nurse's level ([server/src/learn/](server/src/learn/), [server/src/routes/learn.ts](server/src/routes/learn.ts)): step-by-step photos, cause-and-effect flows, range charts, ECG strips, tables, worked calculations, videos, common mistakes and a short quiz.

**Nothing is assumed.** The AI may only use the official text the server gives it:

1. The server collects the sources: FDA labels, textbook pages, NHLBI, CDC, MedlinePlus, regulator pages.
2. The AI writes each statement with the exact quote that proves it, and picks pictures from the atlas by id. It never makes a picture or a link.
3. Code checks that each quote is really in the source and that the statement's numbers are in the quote.
4. A second AI call checks that each quote supports its statement. Anything unproven is dropped; if this check can't run, no guide is shown.
5. The guide lists its sources and says what they do not cover.

Photos are real and openly licensed. Charts, flows and ECG strips are drawn by the app; the strips are labelled as schematic.

### Reusing AI content

A guide is saved and opens at once for the next nurse who needs the same topic at the same level. Live cases are reused too, but a nurse never gets the same case twice, and a step is reused only when the case has gone exactly the same way. Saved content:

- expires after 30 days (adjustable), so it is made again from current sources;
- is keyed by the model and `CONTENT_VERSION` ([server/src/cache.ts](server/src/cache.ts)): raise the version when the prompts or checks change;
- is removed at once when a nurse reports it as wrong, unsafe or outdated.

*App & features* in the dashboard turns reuse off; *Budget & spend* shows what it saved.

## Co-op shifts

Up to six nurses cover one unit together (sign-in required). One taps *Start a shift* under Practice, picks the unit, then *Invite nurses* and shares the code or the invite link (`…/#join=CODE`); friends open the link or tap *Have a shift code? Join a friend* under Practice, pick a scrub colour, and the charge nurse starts the shift.

- **The unit grows with the team**: two beds per nurse, up to eight. Each nurse is drawn in their own scrub colour with an initials badge, and walks where they go.
- **The charge nurse's app runs the unit**: pace, admissions and surprises (the AI shift director), relayed to everyone. If the charge nurse leaves or goes quiet for 45 s, the server hands the role to a teammate.
- **Any nurse can take a patient.** Assessing a bed makes it theirs; everyone sees who answered what. Teammates looking at the same question see each other's picks.
- **Talk**: typed chat, one-tap phrases ("On my way", "Cover me?") and walkie-talkie voice clips (hold the 🎙️, up to 15 s). Messages pop up as speech bubbles over the nurse who said them.
- **Help**: *Need a hand* and *Code blue* call the team to a bed (code blue flashes every screen); *Cover me* asks someone to take your patients. Answering runs your nurse there.
- **End of shift**: a team report with awards (MVP, Sharpshooter, Code hero, Best backup, Quickest responder).

Events go out over an API Gateway **WebSocket** (`wss://…/live`). If it can't connect, the app polls instead, and every event carries a sequence number, so a dropped message, a reconnect or a phone that slept fills its gap from the server's log. Joining late replays the whole log.

### Community rules

Every chat message and display name is checked before anyone sees it ([server/src/moderation.ts](server/src/moderation.ts)): a built-in word list (catches spacing, l33t and repeated letters; clinical words are left alone) plus the admin's own words, then a small, cheap AI model for slurs, hate, threats, harassment, sexual content, real patient details and dangerous advice. A refused message is never sent and counts as a strike: *warning*, then a *final warning* with chat paused, then a *ban* from chat and co-op (optionally the whole account). Strikes expire after 30 days. Voice clips are not AI-checked; teammates can report any message or clip to the admin's queue.

### Reporting a problem

A ⚑ button on case questions, explanations and debriefs, Nova's answers, disease pages and drug pages sends a report to the admin's review queue, with a copy of what the nurse saw (for live cases, the stage with its answer key). A clinician checks it against the source and sets the outcome; the nurse sees it in Settings → *My reports*.

## The learning method (instead of flashcards)

Each medication is a **character** whose personality *is* its mechanism, so the facts hang on a story:

- **Nickname + catchphrase** = what it does (*Furosemide, "The Drainer": "Extra fluid? I'm pulling the plug!"*)
- **Superpower** = indication / purpose
- **Watch out** = nursing checks & side effects
- **Sidekick** = antidote / reversal (Heparin ↔ Protamine)
- **Memory hook** = a trick for the name (*"LASIX = LAsts SIX hours"*)
- **Body shape = route**: capsule (oral/SL), vial (injection/IV push), IV bag (infusion), inhaler (inhaled)

Learning loops:

1. **Retrieval under realistic pressure**: you choose the drug from a clinical picture, not a definition.
2. **Safety Check** after every save: one high-yield nursing question (hold parameters, antidotes, monitoring).
3. **Mistakes teach**: a wrong pick shows *what you picked does* vs *what the patient needed*.
4. **Spaced practice**: cases for meds with low mastery or never seen come up more often.
5. **Suffix Smash**: learn name stems once, recognise dozens of drugs.

Content: live AI cases in 10 units, 47 disease pages, 94 medication classes, 212 library drugs, 39 Med Buddies, 12 drug-name families and 12 regulators. Static content lives in [src/data/](src/data/) and [public/library/](public/library/).

## Sources (official only)

Every clinical fact in the app comes from one of these, and the app links to it:

| Content | Source |
| --- | --- |
| Drug labels (indications, warnings, dosing, interactions) | FDA Structured Product Labeling through the [openFDA drug label API](https://open.fda.gov/apis/drug/label/), linked to [DailyMed](https://dailymed.nlm.nih.gov/) |
| Canadian products, DINs, schedules, routes, ATC | Health Canada [Drug Product Database](https://www.canada.ca/en/health-canada/services/drugs-health-products/drug-products/drug-product-database.html) (data extract and API; Open Government Licence – Canada) |
| Drug classes, name normalization | NLM [RxNorm / RxClass](https://lhncbc.nlm.nih.gov/RxNav/) |
| Plain-language summaries (live search) | NLM [MedlinePlus Connect](https://medlineplus.gov/medlineplus-connect/overview/) |
| High-alert medications | [ISMP Canada, Canadian High-Alert Medication List (2024)](https://ismpcanada.ca/) |
| Nursing standards | Each provincial or territorial regulator's own documents, linked per point in [src/data/standards.ts](src/data/standards.ts) |
| Disease pages | Open RN nursing textbooks (WisTech Open, CC BY 4.0): [Health Alterations](https://wtcs.pressbooks.pub/healthalts/) and [Nursing: Mental Health and Community Concepts](https://wtcs.pressbooks.pub/nursingmhcc/); [MedlinePlus](https://medlineplus.gov/), [NHLBI](https://www.nhlbi.nih.gov/health) and [NIMH](https://www.nimh.nih.gov/health) (NIH); [Heart & Stroke Foundation of Canada](https://www.heartandstroke.ca/); [Thrombosis Canada](https://thrombosiscanada.ca/); [WHO](https://www.who.int/). Each page is listed in [src/data/handbook/sources.ts](src/data/handbook/sources.ts) |
| Icons | [Lucide](https://lucide.dev/), ISC licence |
| Ethics | [CNA Code of Ethics for Nurses (2025)](https://cna-aiic.ca/en/nursing/regulated-nursing-in-canada/nursing-ethics/2025-coe) |
| NCLEX-RN | NCSBN, [2026 NCLEX-RN Test Plan](https://www.ncsbn.org/files/2026_rn_test-plan.pdf) |
| ASA in a heart attack | [Heart & Stroke Foundation of Canada](https://www.heartandstroke.ca/heart-disease/conditions/heart-attack) |
| Procedures, photos and diagrams | BCcampus open textbooks, all CC BY 4.0: [Clinical Procedures for Safer Patient Care](https://opentextbc.ca/clinicalskills/), [Vital Sign Measurement Across the Lifespan](https://opentextbc.ca/vitalsignmeasurement/) and [Concepts of Biology](https://opentextbc.ca/biology/), 1st Canadian Edition. Pictures are resized; each one links to its page |
| Skill videos | Thompson Rivers University, School of Nursing, and the videos those textbooks link to. They play from their makers' sites |
| Conditions and tests in guides | NLM [MedlinePlus](https://medlineplus.gov/) |
| Label pictures | [DailyMed](https://dailymed.nlm.nih.gov/), from the same label the text comes from |
| Live cases: drugs and standards | The same FDA labels and regulator pages as above, fetched by the server for each case |
| Unit Academy lessons | [NHLBI (NIH) health topics](https://www.nhlbi.nih.gov/health) (cardiac cath, arrhythmias, AF, heart attack, heart failure, cardiogenic shock, pacemakers, defibrillators, cardiac arrest, ventilator, ARDS), [CDC: About sepsis](https://www.cdc.gov/sepsis/about/index.html), [CACCN Standards for Critical Care Nursing Practice](https://www.caccn.ca/standards-for-critical-care-nursing-practice). Each step names its page in [src/data/academy.ts](src/data/academy.ts). |

Things to know:

- **Labels are US labels.** Health Canada product monographs aren't available as an open API, so the app shows the FDA label and links each drug to its DPD record, where the Canadian monograph lives. They can differ.
- **The disease textbooks are American.** They are openly licensed and written for nurses. The pages leave out US lab units, but practice can still differ in Canada: a Canadian clinical educator should review them.
- **Interactions are text matches.** The checker quotes what the labels say. It isn't a full interaction database, and "not mentioned" doesn't mean safe.
- **ONA vs CNO.** The Ontario Nurses' Association is the union. Ontario's practice standards come from the regulator, the College of Nurses of Ontario.
- **Case values use Canadian SI units** (mmol/L, g/L, µmol/L).
- **Live cases are AI-written.** Drug facts are checked against the label text the server supplies, and only quotes found word for word in an official source are shown as sources. Clinical reasoning beyond those quotes (pathophysiology, priorities) is the model's and is marked so. A clinical educator should review sample cases at each level before nurses rely on them.
- **Copyrighted textbooks are not used.** *Pharmacology Made Incredibly Easy!*, *Davis's Canadian Drug Guide for Nurses*, *Perry & Potter's Canadian Clinical Nursing Skills and Techniques* and *Critical Care Nursing Made Incredibly Easy!* are commercial books: their text can't be put in the app or sent to the AI. The drug facts they cover come from the official labels; *Clinical Procedures for Safer Patient Care* is openly licensed and is used.
- **Regulator PDFs can't ground a case.** The server reads web pages, not PDFs, so for provinces whose standards are only PDFs the standards case uses the regulator's site page and fewer quotes match.
- **Academy sources are mostly patient-level pages.** NHLBI and CDC pages are official but written for the public; the lessons stay within what they say. CACCN's standards are copyrighted, so the app links to them rather than quoting them.

## Rebuilding the picture atlas

`public/atlas/` (pictures and their list) and `server/src/data/atlas-text.json` (the text guides quote) come from the textbooks' own downloads. The steps are at the top of [scripts/build-atlas.mjs](scripts/build-atlas.mjs); the pages are listed in [scripts/atlas-chapters.mjs](scripts/atlas-chapters.mjs), and [scripts/atlas-hires.py](scripts/atlas-hires.py) swaps in full-size pictures from the PDF.

## Rebuilding the Drug Library

```bash
node scripts/build-library.mjs              # downloads the Health Canada extract, then queries openFDA and RxClass
node scripts/build-library.mjs --dpd <dir>  # or reuse an unzipped DPD extract (allfiles.zip)
```

The Canadian catalogue (`public/library/catalog.json`) is built from the same Health Canada extract, with no network calls:

```bash
node scripts/build-catalog.mjs --dpd <dir>
```

The list of in-depth drugs is [scripts/formulary.mjs](scripts/formulary.mjs). Add an entry there and rebuild. API responses are cached in `scripts/.cache/` (git-ignored). The output goes to `public/library/` (one JSON file per drug, plus `index.json` and `rules.json`).

> ⚠️ Learning tool, not a clinical reference. Always follow orders, drug references and facility protocols.
> Content should get a review by a clinical educator / pharmacist before release.

## The server

```
 phone / browser ──► CloudFront + S3          the game and console.html (static files)
        │
        ├──► Cognito                          accounts: email + password, signed in from the game's own sheet
        │
        └──► API Gateway ──► Lambda (server/) ──► DynamoDB   settings, progress, lessons, usage
                                     │
                                     ├──► SSM Parameter Store  the AI keys (encrypted)
                                     ├──► Claude or OpenAI      only from here: keys never reach the app
                                     └──► official sites        pages and FDA labels for Nova's answers
        │
        └──► API Gateway WebSocket ──► the same Lambda          co-op shifts' live feed
```

- **Guests play without an account.** Progress stays on the phone. Signing in (Settings → Sign in) saves it to the server and across devices; the two copies merge, keeping the best of each.
- **Sign-in never leaves the game.** A sheet asks for email and password, creates accounts (confirmed with a 6-digit emailed code) and resets forgotten passwords, all straight against Cognito's API (`src/net/cognito.ts`, `src/ui/signin.ts`). Passwords need 8 characters and a number. Cognito's hosted page stays set up as a fallback: `config.json` turns the sheet on with `auth.inApp`.
- **Med Squad drafts.** An admin names drugs (up to 10 at a time) and the server drafts a card for each in the background, from the drug's FDA label and Health Canada's product list (`POST /admin/meds-generate`, [server/src/medgen.ts](server/src/medgen.ts)). Same rule as guides: every clinical statement carries a quote that is found word for word in the label, every number must be in the quote, and a second AI call checks that each quote supports its statement; what fails is dropped, and a card left with fewer than two things to watch for is not made. The result waits as a **draft** for an admin (or goes live by itself when the *auto-publish* switch is on and nothing was left out). For a card that already exists the new draft is kept as a proposal to apply or dismiss. Spend has its own line and daily cap (`meds`).
- **Live cases** run on `POST /sim/start`, `/sim/next` and `/sim/answer`. A case in progress, with its answer keys, is kept in DynamoDB for six hours. Every AI call counts toward per-minute and per-day limits (guests and signed-in nurses separately).
  Writing a case, writing a step and grading a written answer can take longer than the HTTP API's 30-second limit on a large model, so that work runs in the background: the function invokes itself asynchronously (`lambda:InvokeFunction` on its own ARN; timeout 300 s; no automatic retries), the route answers `{ pending: true }`, and the app checks `POST /sim/poll` every 2 seconds. Each AI call in a job gets up to 4 minutes. If an AI call fails, the engine's error message is shown to the nurse in small print, so an admin can fix the engine settings. Messages about a rejected key are not shown.
- **Ask Nova** sends the question and the lesson's official source links to the server. The server fetches only allowlisted official sites (`server/src/sources.ts`), asks the chosen AI to answer from that text, and checks every quote against it. Per-minute and per-day limits apply to guests and signed-in nurses separately.
- **AI budget.** Every AI call is checked against the caps *before* it runs ([server/src/budget.ts](server/src/budget.ts)): a daily and a monthly cap for all AI, a daily cap per feature (Nova, guides, cases, shift director, moderation, admin tests), and a daily cap per signed-in nurse and per guest device. Past the warning line (default 80%) a cheaper *saver model* can take over; at a cap that feature pauses until the day (UTC) or month resets, and the app says so. Spend is counted from token usage and the model prices on the AI engine page, so a model with no price counts as $0: the dashboard warns about those. A guide that has started is always finished, so a per-person cap can be passed by the rest of that guide.
- **Logs and metrics.** Errors, slow requests (over 3 s), every AI call (model, tokens, cost, time), moderation, admin actions (with what changed) and the app's own crash reports and load times go to a log in DynamoDB, kept for 30 days (adjustable). Requests are counted per route and hour. Every log line is also printed as JSON to CloudWatch.
- **OpenTelemetry and Grafana.** The server sends its logs and traces over OTLP to [Grafana](https://grafana.com) (the free Grafana Cloud plan is enough; see [Grafana](#grafana-logs-and-traces)). Every request is a trace, with spans for each AI call (model, tokens) and each official site it reads. Cost stays low because a trace is only sent when it failed, was slow, had a warning logged in it, or by chance (10%, `TRACE_SAMPLE`), while every log entry is sent. Each entry in the console's *Logs* page names its trace id. Nothing is sent until the connection below is set, and the app works the same without it.
- **Admin console** (`/console.html`, admins only; phone, tablet and desktop): built with React, Tailwind and [shadcn/ui](https://ui.shadcn.com) in [src/console/](src/console/). Light and dark themes; tables become card lists on phones; destructive actions ask first. The menu groups its pages:
  - **Monitor**
    - *Overview*: alerts (budget, maintenance, unpriced models, missing keys, error spikes), requests, errors, response time and app load time over 24 hours, AI spend against the caps, open co-op shifts and reports, and switches for every feature. Refreshes itself.
    - *Live shifts*: co-op shifts open now; read one's log (chat included), message everyone in it, or close it.
    - *Logs*: filter by day, level, kind, text or person; live tail; export; each entry's trace id and the Grafana link.
    - *Performance*: response time, slow requests and errors per route over 1, 7 or 14 days; app load times from nurses' browsers.
  - **Money**
    - *Budget & spend*: spend today and this month against the caps, a 30-day projection, spend per feature and day, top spenders, every cap and the saver model, export to CSV, and one button to stop all AI.
    - *Usage by model*: questions, tokens and estimated cost by model and day.
  - **AI**
    - *AI engine*: Claude or OpenAI, the model (listed live from the provider), effort, answer length, limits, and the prices used for cost estimates. Live cases, the shift director and chat moderation can each use their own model.
    - *Compare models*: one question to up to four engines side by side, with time, tokens and estimated cost.
  - **Community**
    - *Moderation*: reports from nurses (voice clips play in the page), nurses with strikes, mutes and bans (clear, unmute, ban, unban), the policy (word list only or with AI, strikes to ban, expiry, mute length, extra words) and a box to test a message.
    - *Content reports*: the review queue for ⚑ reports, by status, with what the nurse saw and a note back to them.
    - *Nurses*: accounts with their progress; details (30-day AI spend, strikes, today's log); disable, make admin, reset progress, delete.
  - **Manage**
    - *Audit trail*: who changed what.
    - *Med Squad*: every card with its status; draft cards with the AI from the Drug Library or by name; review a draft next to its proof, edit, publish, hide, or apply/dismiss a newer draft; the auto-publish switch.
    - *Academy content*: add or edit Academy lessons and units. Every step must cite an https page on an official site; drafts stay hidden until published.
    - *App & features*: maintenance mode, the home-screen announcement, co-op size and how many shifts may run at once, log retention and detail, and the Grafana link.

### Running it locally

```bash
cd server && npm install
ANTHROPIC_API_KEY=sk-ant-... OPENAI_API_KEY=sk-... npm start   # http://localhost:8787, data in memory
# no keys? MOCK_LLM=1 npm start gives canned answers and a short canned case
cd .. && VITE_API_URL=http://localhost:8787 npm run dev
```

Locally, "Sign in" asks for a test name instead of opening Cognito (`nurse`, or `boss:admin` for an admin). The co-op live feed is a WebSocket on the same port (`ws://localhost:8787/ws`); try co-op with two browser profiles signed in under different names. `cd server && npm test` runs the API tests.

### Deploying to AWS

Everything is Terraform in `infra/`, region `ca-central-1`. You need the AWS CLI, Terraform 1.10+ and the GitHub CLI.

```bash
aws login
# 1. Once: the bucket for Terraform's state
cd infra/bootstrap && terraform init && terraform apply
echo 'bucket = "<state_bucket from the output>"' >  ../stack/backend.hcl
echo 'region = "ca-central-1"'                    >> ../stack/backend.hcl

# 2. The app
cd ../../server && npm ci && npm run bundle          # the first API version
cd ../infra/stack
export GITHUB_TOKEN=$(gh auth token)                 # Terraform writes the deploy settings into the repo
terraform init -backend-config=backend.hcl
terraform apply -var budget_email=you@example.com    # add -var create_oidc_provider=true if the account has no GitHub OIDC provider yet
```

Then, once:

```bash
# The AI keys are GitHub secrets (each command asks for the value; it never shows).
# Every deploy copies them into encrypted SSM parameters, where the API reads them.
gh secret set ANTHROPIC_API_KEY
gh secret set OPENAI_API_KEY

# Optional: logs and traces in Grafana (see "Grafana: logs and traces" below).
# gh secret set OTLP_ENDPOINT
# gh secret set OTLP_AUTH

# Make yourself admin: sign up in the game first (Settings → Sign in), then
aws cognito-idp admin-add-user-to-group --user-pool-id <user_pool_id output> --username you@example.com --group-name admin
```

Sign out and in again so the new admin rights reach your token. From then on every push to `main` builds, tests and deploys (`.github/workflows/deploy.yml`): the API to Lambda, the game to S3, then a CloudFront refresh. To change a key, update its GitHub secret, then run the deploy (Actions → *Build and deploy* → *Run workflow*, or `gh workflow run deploy.yml --ref main`); the server picks it up within five minutes. Terraform never holds the keys: a resource it manages would copy their values into its state and plan files.

Notes:
- **Sign-up emails** (account codes and password resets) go through Cognito's built-in sender: 50 a day, from `no-reply@verificationemail.com`. Signing in sends no email. Before inviting many nurses, move to Amazon SES: the domain identity is already set up in `infra/stack/email.tf`; request SES production access, then point the user pool's `email_configuration` at it.
- **Custom domain** (the DNS host is outside AWS, so this takes two steps): first `terraform apply -var custom_domain=mycoolnurse.zaeimi.dev -target='aws_acm_certificate.site'` and add the CNAME from the `certificate_validation` output at the DNS host, set to DNS only. Then run a full `terraform apply` with the same `-var`, which waits for the certificate, and add a CNAME from the domain to the `distribution_id`'s CloudFront address (DNS only). The CloudFront address keeps working.
- **Native apps** (Capacitor) load from their own origin. Add it with `-var 'extra_origins=["capacitor://localhost","https://localhost"]'` so the API and sign-in accept it.
- **Costs**: with few players the AWS side stays within or near the free tiers (Lambda, API Gateway, DynamoDB on demand, CloudFront, Cognito Essentials); the budget email warns you if the account's monthly spend passes `budget_usd` (default 15 USD). The AI providers bill you separately for Nova; the dashboard's *Usage & cost* page estimates it.

### Grafana: logs and traces

1. Make a free stack at grafana.com. Under *Connections → OpenTelemetry (OTLP)* it shows the endpoint (like `https://otlp-gateway-prod-us-east-0.grafana.net/otlp`) and makes a token.
2. Set the two GitHub secrets: `OTLP_ENDPOINT` is that endpoint, `OTLP_AUTH` is the whole header value, `Basic ` followed by the base64 of `<instance id>:<token>` (`[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("<id>:<token>"))` in PowerShell). Run the deploy; the workflow copies them into SSM, where the API reads them within five minutes. They are never in the repo or Terraform state.
3. The first time, `terraform apply` in `infra/stack` so the API may read the two new parameters (a small IAM change, nothing else).
4. In the admin console's menu, the *Logs* page shows *Also sent to Grafana* once data flows. Set *Grafana address* on the console's *App & features* page to get an *Open Grafana* link.

In Grafana, *Explore* with the Loki data source: `{service_name="mycoolnurse-api"}` for all logs; add `| detected_level="error"` for errors, or a log entry's trace id in a Tempo query to see its spans. To run it on your own computer: `OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 npm start` in `server/` with a local collector.

## Code map

```
src/                       the game (browser)
  main.ts                  start-up: fonts, finishing a sign-in, first screen
  data/                    content, all from official sources
    meds.ts                the 39 built-in Med Buddies (the admin can change, hide or add cards: see server/src/meds.ts)
    departments.ts         playable units and unit labels
    academy.ts             Unit Academy tracks, lessons and their sources
    standards.ts, nclex.ts Canadian standards, NCLEX test plan and case studies
    stems.ts               drug-name endings for Suffix Smash
  core/                    store.ts (the save, levels, best scores), fx.ts (sound, vibration)
  engine/                  Three.js: gfx.ts (renderer, toon look), mascot.ts (Nova),
                           homeScene.ts, unitScene.ts (the 3D ward)
  game/                    smash.ts (Suffix Smash)
  library/                 Drug Library data: data.ts (load), search.ts, live.ts (official APIs),
                           interactions.ts (the checker)
  net/                     the server: api.ts (config, sign-in, requests), cognito.ts (accounts), sync.ts (progress),
                           content.ts (admin-added lessons), tutor.ts (Nova), learn.ts (guides, the atlas), sim.ts (live cases),
                           room.ts (co-op: rooms and the live feed), status.ts (switches, crash and load reports)
  ui/                      medExtras.ts (a card's diagram, conflicts, pictures), novaFab.ts (Ask Nova anywhere); screens: screens.ts (home, units, squad, settings), sim.ts (a live case in the ward),
                           library.ts, academy.ts, learn.ts (Standards, NCLEX), tutor.ts (Ask Nova),
                           ward.ts (the 3D unit, solo or co-op), coop.ts (co-op lobby), coopHud.ts (team strip,
                           chat, voice, help calls), flag.ts (report a problem), invite.ts,
                           guide.ts (illustrated guides), visuals.ts (photos, flows, charts, tables, videos), ecg.ts (rhythm
                           strips), skills.ts (Skills & Equipment), signin.ts (sign-in sheet),
                           and helpers: router.ts, dom.ts, html.ts (esc), quiz.ts, buddy.ts
  styles/                  game.css, learn.css, academy.css, sim.css, ward.css, coop.css, lesson.css (guides, skills)
  console/                 the admin console (console.html): React + Tailwind + shadcn/ui; pages/ (one per menu entry), components/ (shared pieces: confirm dialogs, charts, nurse panel, med and lesson editors), components/ui (shadcn, generated), lib/ (formatting, settings, API hooks)
test/                      tests for the game's logic (npm test)
scripts/                   build-library.mjs, build-catalog.mjs, formulary.mjs, build-atlas.mjs, atlas-chapters.mjs, atlas-hires.py
public/library/            generated drug data
public/atlas/              generated textbook pictures

server/                    the API (TypeScript; AWS Lambda, or locally)
  src/app.ts               the route table: path, who may call it, handler
  src/routes/              tutor.ts (POST /ask), learn.ts (illustrated guides), sim.ts (live cases), progress.ts, content.ts, admin.ts,
                           rooms.ts (co-op shifts), flags.ts (content reports), ops.ts (health, logs, spend, moderation)
  src/budget.ts            AI spend: caps checked before each call, the saver model, spend counters
  src/moderation.ts        the word list, the AI check, strikes, mutes and bans
  src/obs.ts               the log and per-route metrics
  src/learn/               atlas.ts (textbook pages and pictures), schema.ts (guide shape and its checks), prompt.ts
  src/evidence.ts          quote and number checks
  src/cache.ts, jobs.ts    reusing AI content; background work
  src/sim/                 levels.ts (tiers and the adaptive rule), schema.ts (case shapes, grading,
                           quote checks), prompt.ts (the case engine's instructions), catalog.ts (units,
                           focuses)
  src/ai/                  engine.ts (pick Claude or OpenAI), claude.ts, openai.ts, json.ts (structured
                           JSON from either), prompt.ts (Nova's instructions), mock.ts (local testing)
  src/sources.ts           which official sites Nova may read, and reading them
  src/validate.ts          checks for admin-added lessons and units
  src/meds.ts, medgen.ts   Med Squad cards: checks, the table, what the app gets (GET /meds); the AI's drafting and its proof checks
  src/store.ts             DynamoDB, or memory for local runs and tests (settings, progress, cases)
  src/settings.ts, auth.ts, users.ts, keys.ts, http.ts
  src/handler.ts, local.ts entry points: Lambda, and the local server
  test/                    API tests (cd server && npm test)
infra/                     Terraform: bootstrap/ (state bucket), stack/ (everything else)
```

Checks: `npm test` and `npm run check` for the game, `cd server && npm test && npm run check` for the API. Every pull request runs them.

Tech: Three.js + TypeScript + Vite. No art or audio files: every character is built from code. The game is plain TypeScript; only the admin console uses React.

## Shipping to the App Store / Google Play

The game is a static web app, so [Capacitor](https://capacitorjs.com) wraps it as native apps:

```bash
npm i @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android @capacitor/haptics
npx cap init MyCoolNurse com.yourname.mycoolnurse --web-dir dist
npm run build && npx cap add android && npx cap add ios
npx cap open android   # Android Studio
npx cap open ios       # Xcode (needs a Mac)
```

Swap `navigator.vibrate` for `@capacitor/haptics` to get vibration on iPhone too (iOS Safari has no vibration API).
