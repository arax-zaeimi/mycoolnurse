# MyCoolNurse ✚

A fun 3D shift-survival game for nurses. Pick a unit, survive the chaos, and learn medications by playing.

## Play it

```bash
npm install
npm run dev          # opens on http://localhost:5173 and prints a Network URL
```

Open the **Network URL** on your phone (same Wi‑Fi) to play it on Android or iPhone.
Production build: `npm run build` → `dist/` (static files, host anywhere).

## The game

| Screen | What happens |
| --- | --- |
| **Home** | Nova, the mascot (tap her!), your level/XP, *Tonight's buddy*, and the three modes. |
| **Pick your unit** | ICU · CCU · Hemodialysis · ER (Peds, L&D, Med‑Surg, OR are teased as *coming soon*). |
| **Shift** | A 3D ward with 6 beds, live ECG monitors and unit-specific equipment. Beds start alarming; tap one, read the case and vitals, and pick the right **Med Buddy**. Stabilize 10 patients before the **CHAOS** meter hits 100%. |
| **Suffix Smash** | 45-second arcade round: a drug name drops in, and you smash its family (‑olol, ‑pril, ‑sartan, ‑prazole…). |
| **Med Squad** | Your collection: every buddy you've met, with a full profile and mastery stars. |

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

Content: 30 Med Buddies, 40 cases, 12 drug-name families. It lives in [src/data/](src/data/) and is easy to extend.

> ⚠️ Learning tool, not a clinical reference. Always follow orders, drug references and facility protocols.
> Content should get a review by a clinical educator / pharmacist before release.

## Code map

```
src/
  data/        meds.ts (buddies + cases), departments.ts, stems.ts
  engine/      gfx.ts (renderer, toon shading, outlines), mascot.ts (Nova),
               homeScene.ts (hub), unitScene.ts (the 3D ward)
  game/        shift.ts (core loop + HUD), smash.ts (Suffix Smash)
  ui/          screens.ts, buddy.ts (CSS Med Buddy characters), dom.ts, router.ts
  core/        store.ts (local save), fx.ts (sound + haptics)
```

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
