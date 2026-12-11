# Art for the realistic Ward Round

The Ward Round (pick a unit, then **Ward round 3D**) is built from procedural 3D props, so it works with no art files. Every prop and surface can be replaced by a file you drop into [src/assets/real/](../src/assets/real/). The game picks it up on the next build, with nothing to register.

| Folder | File | Replaces |
| --- | --- | --- |
| `textures/` | `floor.jpg`, `wall.jpg`, `ceiling.jpg`, `curtain.jpg`, `wood.jpg`, `gown.jpg` | Tiling surfaces |
| `textures/` | `window-night.jpg` | The view out of the window |
| `textures/` | `patient-gary.jpg`, `patient-maria.jpg`, … (one per patient, lower-case name) | The patient's picture on the bedside sheets |
| `models/` | `nurse.glb` | The nurse you see in the over-the-shoulder view (plays clips named `walk` and `idle` if it has them) |
| `models/` | `bed.glb`, `patient.glb`, `monitor.glb`, `ivpole.glb`, `ventilator.glb`, `dialysis.glb`, `cabinet.glb`, `recliner.glb` | The equipment and the patient |

**In the game now:** all seven textures and the fourteen patient portraits (December 2026), resized for phones: textures at 1024 px, portraits at 256 px, about 1 MB in all. **Still needed:** every `.glb` model. The ward uses its built-in props until they arrive. Resize new art the same way before committing it, because the whole folder ships to phones.

`.png` and `.webp` work too. Any scale works: each model is resized to its real-world size and stood on the floor.

**Model orientation:** Y is up. The front faces +Z (toward you). A bed's or patient's head points to -Z.

**What stays procedural:** the monitor, pump, ventilator, dialysis and cabinet **screens** are drawn by the game, from the case data only, so a model's own screen should be plain black. The chart clipboard, the wristband and the pump also stay, because you tap them.

## Images vs 3D models

GPT image models make **images**, not 3D models. So there are two kinds of prompts below:

1. **Textures and portraits.** The image is the final file. Save it and drop it in.
2. **Reference sheets for 3D.** The image is the input to an image-to-3D tool that exports `.glb`, such as Meshy, Tripo or Hyper3D Rodin. For the nurse, upload the 3D model to Adobe Mixamo to add a skeleton, plus a *Walking* and an *Idle* animation. Then export it, convert it to `.glb` in Blender (File → Export → glTF 2.0) and name the clips `walk` and `idle`.

Keep each model under about 50,000 triangles and 5 MB, with 1K–2K textures. Phones have to render four beds of it.

## Rules for every prompt

Add these to every prompt (they're already in the ones below):

- **No text, labels, logos or brand names.** Image models misspell text, and real brands mustn't appear. The game draws its own labels.
- **No readings on screens.** A screen with numbers would invent clinical values. The game shows only the values in the case.
- **Fictional people only.** Never ask for a real person's likeness.

---

## 1. Textures (final files)

Save as JPG, 2048×2048 unless noted. Each should tile seamlessly.

**`floor.jpg`: hospital sheet vinyl**
```
Seamless tileable texture, top-down orthographic view of a hospital sheet-vinyl floor: light warm grey with fine multicolour speckles (grey, off-white, a little sage), subtle satin sheen, very faint mottling. Flat even lighting, no shadows, no perspective, no seams, no text or logos. Photorealistic, 2048x2048.
```

**`wall.jpg`: painted drywall**
```
Seamless tileable texture of a hospital wall painted in eggshell off-white (very slightly warm), faint paint-roller stipple, perfectly flat even lighting, no shadows, no objects, no seams, no text. Photorealistic, 2048x2048.
```

**`ceiling.jpg`: one acoustic ceiling tile**
```
Seamless tileable texture of a single square 600 mm lay-in acoustic ceiling tile seen straight on, fine fissured mineral-fibre surface, off-white, with a thin light-grey T-bar grid line along all four edges so tiles repeat as a grid. Flat even lighting, no shadows, no text. Photorealistic, 2048x2048.
```

**`curtain.jpg`: privacy curtain fabric**
```
Seamless tileable texture of a hospital cubicle privacy curtain fabric, front view, flat: soft teal and pale aqua woven check pattern on polyester, visible weave, no folds, no shadows, no text or logos. Photorealistic, 2048x2048.
```

**`wood.jpg`: laminate for the nurses' station**
```
Seamless tileable texture of a light maple wood-grain laminate countertop, straight grain running horizontally, satin finish, flat even lighting, no shadows, no knots, no text. Photorealistic, 2048x1024.
```

**`gown.jpg`: patient gown print**
```
Seamless tileable texture of a hospital patient gown cotton fabric, pale blue with a small repeating navy dot print, flat front view, soft even lighting, no folds, no text. Photorealistic, 1024x1024.
```

**`window-night.jpg`: the view outside** (not tiled)
```
View through a hospital window at night over a mid-size Canadian city: dark navy sky, office and apartment buildings with scattered warm-lit windows, a few distant street lights, slight depth haze, no visible brand names or signs with text, no people. Photorealistic, wide 2:1 aspect, 2048x1024.
```

## 2. Patient portraits (final files)

These appear on the bedside sheets in place of the emoji. Square, 512×512 or larger, saved as `patient-<name>.jpg`. Use this template and swap in each line from the table:

```
Photorealistic head-and-shoulders portrait of a fictional hospital patient: {DESCRIPTION}. Wearing a pale blue hospital gown with a small navy dot print, sitting up against a white hospital pillow, calm neutral expression, soft daylight from a window, shallow depth of field, plain softly blurred hospital room behind. Not a real person. No text, no logos, no jewellery with writing. Square 1:1.
```

| File | {DESCRIPTION} |
| --- | --- |
| `patient-gary.jpg` | a 67-year-old man with short grey hair and light skin |
| `patient-maria.jpg` | a 54-year-old woman with shoulder-length dark brown hair and light olive skin |
| `patient-kwame.jpg` | a 71-year-old man with short white hair and dark brown skin |
| `patient-yuki.jpg` | a 45-year-old East Asian woman with straight black hair in a low ponytail |
| `patient-fatima.jpg` | a 62-year-old woman wearing a plain soft grey hijab, medium skin |
| `patient-tom.jpg` | an 80-year-old man with thin white hair and light skin |
| `patient-priya.jpg` | a 38-year-old South Asian woman with long dark hair in a loose braid |
| `patient-luis.jpg` | a 59-year-old Latino man with short salt-and-pepper hair and a moustache |
| `patient-olga.jpg` | a 73-year-old woman with short curly white hair and fair skin |
| `patient-ben.jpg` | a 29-year-old man with short light-brown hair and light skin |
| `patient-amara.jpg` | a 48-year-old Black woman with short natural hair |
| `patient-hiro.jpg` | a 66-year-old Japanese man with short grey hair and glasses |
| `patient-rosa.jpg` | an 81-year-old Latina woman with silver hair in a bun |
| `patient-dev.jpg` | a 34-year-old South Asian man with a short dark beard |

## 3. Reference sheets for 3D models (input to image-to-3D)

Image-to-3D tools work best with **one object, a plain white background, even studio light and a clear 3/4 view**. Where a tool accepts several views, generate the front, side and back too ("same object, side view", …).

**`nurse.glb`: the nurse**
```
Full-body character reference of a fictional adult nurse in realistic proportions (about 1.68 m tall), standing in an A-pose with arms 45 degrees from the body, facing the camera. Navy blue scrub top and trousers, white clinical shoes, hair in a neat low bun, a stethoscope around the neck, a blank white ID badge with no writing. Photorealistic but clean, even studio lighting, plain pure white background, no shadows on the background, whole body in frame with margin. No text, no logos. Also produce matching side and back views of the same character.
```

**`patient.glb`: a patient lying in bed (no bed)**
```
A single 3D-scannable object: a fictional adult patient lying on their back as if in a hospital bed, but shown WITHOUT the bed or pillow, head slightly raised, eyes closed, arms resting on top of a pale blue-grey hospital blanket that covers the body up to the chest, wearing a pale blue dotted hospital gown at the shoulders, a plain white wristband on the right wrist. Seen from a 3/4 elevated side view, plain white background, soft even studio light. No text, no logos.
```

**`bed.glb`: ICU hospital bed**
```
Product photo of a modern electric ICU hospital bed, 3/4 view from the foot end: white and light-grey moulded plastic head and foot boards, split side rails raised at the head, grey steel frame on four castors, blue vinyl mattress with a plain white fitted sheet, no pillow, no patient. Plain white background, soft studio lighting. No logos, no brand names, no text, no control-panel labels.
```

**`monitor.glb`: bedside patient monitor**
```
Product photo of a wall-arm mounted bedside patient monitor, 3/4 front view: dark grey rounded plastic housing, about 15-inch landscape screen that is completely BLACK and switched off, a thin row of plain buttons below the screen, a short articulated wall arm behind. Plain white background, studio lighting. No text, no logos, no numbers or waveforms on the screen.
```

**`ivpole.glb`: IV pole**
```
Product photo of a stainless-steel IV pole, full height about 2 metres, with a five-leg castor base and four hooks at the top, nothing hanging on it. Front 3/4 view, plain white background, studio lighting. No text, no logos.
```

**`ventilator.glb`: ICU ventilator on a stand**
```
Product photo of a generic ICU mechanical ventilator on a wheeled stand: white main unit, a tilted touchscreen on top that is completely BLACK and switched off, two clear corrugated breathing hoses looping from the front, five-castor base. 3/4 view, plain white background, studio lighting. No text, no logos, no brand names, nothing on the screen.
```

**`dialysis.glb`: hemodialysis machine**
```
Product photo of a generic hemodialysis machine: tall white cabinet on castors, two round blood-pump heads on the front, a dialyzer cartridge clipped to the side, a tilted touchscreen on top that is completely BLACK and switched off. 3/4 view, plain white background, studio lighting. No text, no logos, no brand names, nothing on the screen.
```

**`cabinet.glb`: automated medication cabinet**
```
Product photo of a generic automated medication dispensing cabinet: a light-grey metal tower about 1.4 m tall with two columns of white pull-out drawers, a touchscreen on a short stand on top that is completely BLACK and switched off. 3/4 view, plain white background, studio lighting. No text, no logos, no brand names.
```

**`recliner.glb`: patient-room recliner**
```
Product photo of a hospital patient-room recliner chair in teal-grey wipeable vinyl, upright position, wooden-look armrest caps, 3/4 front view, plain white background, studio lighting. No text, no logos.
```

---

### Checking the result

Run `npm run dev`, pick a unit, choose **Ward round 3D**, and switch between 👁️ (nurse's eyes) and 🎥 (over the shoulder). If a model comes out sideways or backwards, rotate it in Blender so the front faces +Z, then export again.
