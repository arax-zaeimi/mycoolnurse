# MyCoolNurse

3D clinical-judgment game for nurses (Vite, Three.js, TypeScript) with a serverless AWS API. See README.md for the code map.

## Content rule
Assume nothing. Every clinical fact must trace to an official source: FDA label, Health Canada DPD, a Canadian nursing regulator, ISMP Canada, CNA, NCSBN, NHLBI or CDC. The audience is Canadian nurses: Canadian brand names and SI units. Do not copy from copyrighted textbooks.

## Commands
- Game: `npm test`, `npm run build` (includes the type check), `npm run dev` (:5173).
- API, in `server/`: `npm run check`, `npm test`, `npm run bundle`.
- Local API without AI keys: in `server/`, set `MOCK_LLM=1` and run `npm start` (:8787), then run the game with `VITE_API_URL=http://localhost:8787`.

## Rules
- A push to main deploys to AWS. Work on a branch and open a PR.
- AI keys stay on the server. They never reach the browser code, Terraform state or the repo. This repo is public.
- The answer key of a live case stays on the server.
- 3D characters are original toy figures, with no brand or character names.
- Models in `public/models` are compressed with `npx @gltf-transform/cli optimize`; originals stay in the git-ignored `art/`.
