# MyCoolNurse

Handbook (diseases, medications, skills) and 3D clinical-judgment game for nurses (Vite, Three.js, TypeScript) with a serverless AWS API. See README.md for the code map.

## Content rule
Assume nothing. Every clinical fact must trace to an official source: FDA label, Health Canada DPD, a Canadian nursing regulator, ISMP Canada, CNA, NCSBN, NHLBI, CDC, NIMH, MedlinePlus, Heart & Stroke Canada, Thrombosis Canada, WHO, a BCcampus open textbook or an Open RN textbook (`wtcs.pressbooks.pub`; both CC BY 4.0). The audience is Canadian nurses: Canadian brand names and SI units. Do not copy from copyrighted textbooks.

AI-made content follows the same rule: every statement carries a quote that `server/src/evidence.ts` finds in the source. Keep those checks. Pictures come from `public/atlas` or DailyMed; never from an image generator.

## Handbook
- `src/data/handbook/`: every statement is `[text, exact quote, source]`. Never write one without a quote from the page itself, and keep numbers as the quote has them. Run `npm test` and `npm run check:handbook` (needs the internet) after editing.
- A disease page keeps its fixed order and colours (`PARTS` in `src/ui/diseases.ts`). Nurses use it tired: short lines, plain words, one idea per line, no decoration.
- Every screen has an address in `src/ui/routes.ts`; go there with `nav.open()`, or `openStep()` for a screen inside a game. Don't call another screen directly, or the back gesture breaks.
- Screens to read use the classes `hub` (shows the tabs) and `calm` (`src/styles/handbook.css`).

## Commands
- Game: `npm test`, `npm run build` (includes the type check), `npm run dev` (:5173).
- API, in `server/`: `npm run check`, `npm test`, `npm run bundle`.
- Local API without AI keys: in `server/`, set `MOCK_LLM=1` and run `npm start` (:8787), then run the game with `VITE_API_URL=http://localhost:8787`.

## Admin
- `src/console/` is the admin (React, Tailwind v4, shadcn/ui; open `console.html`), one file per menu entry in `pages/`. The game itself stays plain TypeScript: no React outside `src/console/`.
- Use the console's `useDialogs()` for confirm and prompt, never `window.confirm`. A page that lists things needs both a table and a phone card list, and any `grid` with `sm:`/`md:` columns needs `grid-cols-1` first (or it widens the phone).
- Both are mobile-first: every table needs a card list for phones. Check a 390 px wide screen before a PR.
- Add shadcn components with `npx shadcn@latest add <name>`; they land in `src/console/components/ui/`.

## Telemetry
- `server/src/telemetry.ts`: OpenTelemetry traces and logs to Grafana. Wrap new slow work (AI, outside sites, jobs) in `span()`. Never put a nurse's text, a question, a name or a URL query in a span or log attribute: ids, routes, model names and counts only.
- Keep the OpenTelemetry packages on one release line: `sdk-trace-base` 2.x needs `@opentelemetry/api` 1.9, so the log packages are pinned to 0.223.x.

## Rules
- A push to main deploys to AWS. Work on a branch and open a PR.
- AI keys stay on the server. They never reach the browser code, Terraform state or the repo. This repo is public.
- After changing a prompt, schema or check for guides or cases, raise `CONTENT_VERSION` in `server/src/cache.ts`, so saved content is made again.
- The answer key of a live case stays on the server.
- 3D characters are original toy figures, with no brand or character names.
- Models in `public/models` are compressed with `npx @gltf-transform/cli optimize`; originals stay in the git-ignored `art/`.
