# MyCoolNurse ✚

A fun 3D shift-survival game for nurses. Pick a unit, survive the chaos, and learn medications by playing.

## Play it

```bash
npm install
npm run dev          # opens on http://localhost:5173 and prints a Network URL
```

Open the **Network URL** on your phone (same Wi‑Fi) to play it on Android or iPhone.
Production build: `npm run build` → `dist/`.

The game plays fully without the server. The server adds Ask Nova, nurse accounts with saved progress, and the admin dashboard (see [The server](#the-server)).

## The game

| Screen | What happens |
| --- | --- |
| **Home** | Nova, the mascot (tap her!), your level/XP, *Tonight's buddy*, the three game modes and the learning hub. |
| **Pick your unit** | ICU · CCU · Hemodialysis · ER · Mental Health (Peds, L&D, Med‑Surg, OR are teased as *coming soon*). |
| **Shift** | A 3D ward with 6 beds, live ECG monitors and unit-specific equipment. Beds start alarming; tap one, read the case and vitals, and pick the right **Med Buddy**. Stabilize 10 patients before the **CHAOS** meter hits 100%. |
| **Ward Round (3D)** | Pick a unit, then *Ward round*. A realistic ward with four bays, seen through the nurse's eyes (👁️) or over her shoulder (🎥). Walk with the left thumb or WASD, drag to look, or tap something to walk to it. Read the monitor and the chart, clean your hands at the bay entrance, get the med from the medication cabinet, check the wristband against the label, then give it (infusions are hung and started on the pump), and clean your hands on the way out. Monitors show only the case's values (`--` for anything it doesn't give); rates and settings are left to the order. Scored on the right med and the safety steps. Art can be swapped for your own: see [docs/ASSETS.md](docs/ASSETS.md). |
| **Suffix Smash** | 45-second arcade round: a drug name drops in, and you smash its family (‑olol, ‑pril, ‑sartan, ‑prazole…). |
| **Med Squad** | Your collection: every buddy you've met, with a full profile and mastery stars. Each profile links to the drug's official label. |
| **Drug Library** | Every human drug marketed in Canada (1,841 ingredient sets from 11,515 Health Canada products), searchable by name, brand or class. 212 of them have in-depth pages built ahead of time, with filters for unit, ISMP high-alert and boxed warnings: the official label, Canadian products and DINs, label-sourced interactions and sources. Every other drug opens a live page from the official databases. |
| **Unit Academy** | For nurses moving to a new unit, starting with **ICU** and **Cardiology/CCU**. Each unit has lessons (cards, nursing-priority questions, put-the-steps-in-order drills and sort-it games), a *Class match* game built from the FDA drug classes of the unit's drugs, and a timed *First shift* challenge with 3 lives. Every lesson step links to the official page it was written from. |
| **Ask Nova** | An AI tutor button on Academy lessons and drug pages. It answers only from the official pages and labels behind what's on screen, with quotes. It runs on the MyCoolNurse server, which holds the AI keys; the admin picks Claude or OpenAI and the model. Off when there is no server. |
| **Live search** | If the library doesn't have a drug, the app looks it up live in official databases (RxNorm, the FDA label, Health Canada's DPD and MedlinePlus) and shows the result on the same page. |
| **Interaction checker** | Pick any two drugs. It reads both FDA labels live and quotes every sentence where one names the other or its class, tagged by the label's own wording (contraindicated, avoid, serious, monitor). |
| **Standards** | Medication standards from every Canadian nursing regulator (CNO, OIIQ, BCCNM, CRNA, CRNS, CRNM, CNNB, NSNMR, PEICNM, NLCN, CNNN, YRNA), the CNA Code of Ethics, the ISMP Canada high-alert list and a 10-scenario Standards Quiz. |
| **NCLEX Lab** | The 2026 NCLEX-RN Test Plan (client-needs chart, the six clinical judgment steps, the pharmacology activity statements) and six-step clinical judgment case studies. |

Fun mechanics: combos, a ☕ coffee break that freezes time (earned with combos), Safety Check bonus questions, star ratings, XP and nurse ranks (Fresh Grad → Unit Legend), haptics and synthesized sound.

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

Content: 39 Med Buddies, 49 cases, 12 drug-name families, 212 library drugs, 12 regulators and 2 NCLEX-style case studies. It lives in [src/data/](src/data/) and [public/library/](public/library/).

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
| Ethics | [CNA Code of Ethics for Nurses (2025)](https://cna-aiic.ca/en/nursing/regulated-nursing-in-canada/nursing-ethics/2025-coe) |
| NCLEX-RN | NCSBN, [2026 NCLEX-RN Test Plan](https://www.ncsbn.org/files/2026_rn_test-plan.pdf) |
| Hand hygiene (Ward Round) | CDC, [Clinical Safety: Hand Hygiene for Healthcare Workers](https://www.cdc.gov/clean-hands/hcp/clinical-safety/index.html): immediately before touching a patient, and after touching a patient or their surroundings |
| Right client (Ward Round) | CRNS, [Medication Management Guideline](https://www.crns.ca/wp-content/uploads/2026/02/Medication-Management-Guideline.pdf) (the rights of medication administration) |
| ASA in a heart attack | [Heart & Stroke Foundation of Canada](https://www.heartandstroke.ca/heart-disease/conditions/heart-attack) |
| Unit Academy lessons | [NHLBI (NIH) health topics](https://www.nhlbi.nih.gov/health) (cardiac cath, arrhythmias, AF, heart attack, heart failure, cardiogenic shock, pacemakers, defibrillators, cardiac arrest, ventilator, ARDS), [CDC: About sepsis](https://www.cdc.gov/sepsis/about/index.html), [CACCN Standards for Critical Care Nursing Practice](https://www.caccn.ca/standards-for-critical-care-nursing-practice). Each step names its page in [src/data/academy.ts](src/data/academy.ts). |

Things to know:

- **Labels are US labels.** Health Canada product monographs aren't available as an open API, so the app shows the FDA label and links each drug to its DPD record, where the Canadian monograph lives. They can differ.
- **Interactions are text matches.** The checker quotes what the labels say. It isn't a full interaction database, and "not mentioned" doesn't mean safe.
- **ONA vs CNO.** The Ontario Nurses' Association is the union. Ontario's practice standards come from the regulator, the College of Nurses of Ontario.
- **Case values use Canadian SI units** (mmol/L, g/L, µmol/L).
- **Academy sources are mostly patient-level pages.** NHLBI and CDC pages are official but written for the public; the lessons stay within what they say. CACCN's standards are copyrighted, so the app links to them rather than quoting them.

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
 phone / browser ──► CloudFront + S3          the game and admin.html (static files)
        │
        ├──► Cognito                          sign-in page (email + password, optional Google)
        │
        └──► API Gateway ──► Lambda (server/) ──► DynamoDB   settings, progress, lessons, usage
                                     │
                                     ├──► SSM Parameter Store  the AI keys (encrypted)
                                     ├──► Claude or OpenAI      only from here: keys never reach the app
                                     └──► official sites        pages and FDA labels for Nova's answers
```

- **Guests play without an account.** Progress stays on the phone. Signing in (Settings → Sign in) saves it to the server and across devices; the two copies merge, keeping the best of each.
- **Ask Nova** sends the question and the lesson's official source links to the server. The server fetches only allowlisted official sites (`server/src/sources.ts`), asks the chosen AI to answer from that text, and checks every quote against it. Per-minute and per-day limits apply to guests and signed-in nurses separately.
- **Admin dashboard** (`/admin.html`, admins only):
  - *AI engine*: Claude or OpenAI, the model (listed live from the provider), effort, answer length, limits, and the prices used for cost estimates. Nova can be switched off.
  - *Compare models*: one question to up to four engines side by side, with time, tokens and estimated cost.
  - *Content*: add or edit Academy lessons and units. Every step must cite an https page on an official site; drafts stay hidden until published.
  - *Nurses*: accounts with their progress; disable, make admin, reset progress, delete.
  - *Usage & cost*: questions, tokens and estimated cost by model and day.

### Running it locally

```bash
cd server && npm install
ANTHROPIC_API_KEY=sk-ant-... OPENAI_API_KEY=sk-... npm start   # http://localhost:8787, data in memory
# no keys? MOCK_LLM=1 npm start gives canned answers
cd .. && VITE_API_URL=http://localhost:8787 npm run dev
```

Locally, "Sign in" asks for a test name instead of opening Cognito (`nurse`, or `boss:admin` for an admin). `cd server && npm test` runs the API tests.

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
# The AI keys go straight into encrypted SSM parameters: never into Terraform, GitHub or the app.
aws ssm put-parameter --overwrite --type SecureString --name /mycoolnurse/anthropic_api_key --value 'sk-ant-...'
aws ssm put-parameter --overwrite --type SecureString --name /mycoolnurse/openai_api_key   --value 'sk-...'

# Make yourself admin: sign up in the game first (Settings → Sign in), then
aws cognito-idp admin-add-user-to-group --user-pool-id <user_pool_id output> --username you@example.com --group-name admin
```

Sign out and in again so the new admin rights reach your token. From then on every push to `main` builds, tests and deploys (`.github/workflows/deploy.yml`): the API to Lambda, the game to S3, then a CloudFront refresh. Keys can be changed any time with the same `put-parameter` command; the server picks them up within five minutes.

Notes:
- **Sign-up emails** go through Cognito's built-in sender, which allows only a small number of emails a day. Before inviting many nurses, set the pool up to send through Amazon SES.
- **Native apps** (Capacitor) load from their own origin. Add it with `-var 'extra_origins=["capacitor://localhost","https://localhost"]'` so the API and sign-in accept it.
- **Costs**: with few players the AWS side stays within or near the free tiers (Lambda, API Gateway, DynamoDB on demand, CloudFront, Cognito Essentials); the budget email warns you if the account's monthly spend passes `budget_usd` (default 15 USD). The AI providers bill you separately for Nova; the dashboard's *Usage & cost* page estimates it.

## Code map

```
src/                       the game (browser)
  main.ts                  start-up: fonts, finishing a sign-in, first screen
  data/                    content, all from official sources
    meds.ts                Med Buddies and shift cases
    departments.ts         playable units and unit labels
    academy.ts             Unit Academy tracks, lessons and their sources
    standards.ts, nclex.ts Canadian standards, NCLEX test plan and case studies
    stems.ts               drug-name endings for Suffix Smash
  core/                    store.ts (the save, levels, best scores), fx.ts (sound, vibration)
  engine/                  Three.js: gfx.ts (renderer, toon look), mascot.ts (Nova),
                           homeScene.ts, unitScene.ts (the 3D ward)
  game/                    shift.ts (the shift loop and its RULES), shiftSheets.ts (case sheets),
                           smash.ts (Suffix Smash)
  library/                 Drug Library data: data.ts (load), search.ts, live.ts (official APIs),
                           interactions.ts (the checker)
  net/                     the server: api.ts (config, sign-in, requests), sync.ts (progress),
                           content.ts (admin-added lessons), tutor.ts (Nova)
  ui/                      screens: screens.ts (home, units, squad, results, settings),
                           library.ts, academy.ts, learn.ts (Standards, NCLEX), tutor.ts (Ask Nova),
                           and helpers: router.ts, dom.ts, html.ts (esc), quiz.ts, buddy.ts
  styles/                  game.css, learn.css, academy.css
  admin/                   the admin dashboard (admin.html)
test/                      tests for the game's logic (npm test)
scripts/                   build-library.mjs, build-catalog.mjs, formulary.mjs
public/library/            generated drug data

server/                    the API (TypeScript; AWS Lambda, or locally)
  src/app.ts               the route table: path, who may call it, handler
  src/routes/              tutor.ts (POST /ask), progress.ts, content.ts, admin.ts
  src/ai/                  engine.ts (pick Claude or OpenAI), claude.ts, openai.ts,
                           prompt.ts (Nova's instructions), mock.ts (local testing)
  src/sources.ts           which official sites Nova may read, and reading them
  src/validate.ts          checks for admin-added lessons and units
  src/store.ts             DynamoDB, or memory for local runs and tests
  src/settings.ts, auth.ts, users.ts, keys.ts, http.ts
  src/handler.ts, local.ts entry points: Lambda, and the local server
  test/                    API tests (cd server && npm test)
infra/                     Terraform: bootstrap/ (state bucket), stack/ (everything else)
```

Checks: `npm test` and `npm run check` for the game, `cd server && npm test && npm run check` for the API. Every pull request runs them.

Tech: Three.js + TypeScript + Vite. No art or audio files: every character is built from code.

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
