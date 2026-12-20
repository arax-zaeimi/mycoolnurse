"""Swaps the small pictures of an unzipped EPUB for the full-size ones in the same book's PDF.

    pip install pymupdf pillow numpy
    python scripts/atlas-hires.py <book>.pdf <dir>/<book>/OEBPS/assets

Run it before build-atlas.mjs, for books whose EPUB only has thumbnails (clinicalskills).
A picture is swapped only when the two are clearly the same photo; otherwise it stays small.
"""
import io
import sys
from pathlib import Path

import numpy as np
import pymupdf
from PIL import Image

SIZE = 24  # compare as 24 x 24 colour thumbnails


def look(im):
    a = np.asarray(im.convert("RGB").resize((SIZE, SIZE), Image.LANCZOS), dtype=np.float32)
    return ((a - a.mean()) / (a.std() + 1e-3)).ravel()


pdf, assets = pymupdf.open(sys.argv[1]), Path(sys.argv[2])
seen, big = set(), []
for page in pdf:
    for ref in page.get_images():
        if ref[0] in seen or ref[2] < 320 or ref[3] < 200:
            continue
        seen.add(ref[0])
        try:
            pix = pymupdf.Pixmap(pdf, ref[0])
            if pix.colorspace and pix.colorspace.n > 3:
                pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
            im = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
        except Exception as e:  # an odd mask or colour space: leave the small one
            print("skipped", ref[0], e)
            continue
        im.thumbnail((1200, 1200))
        big.append((im.width / im.height, look(im), im))
print(len(big), "large pictures in the PDF")
looks = np.stack([b[1] for b in big])

swapped = kept = 0
for f in sorted(assets.iterdir()):
    if f.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
        continue
    try:
        small = Image.open(f)
        small.load()
    except Exception:
        continue
    d = ((looks - look(small)) ** 2).mean(axis=1)
    i = int(d.argmin())
    ratio, best, im = big[i]
    # Two photos of the same scene a moment apart could be mixed up, and would show the wrong step.
    rivals = [k for k in np.flatnonzero(d < max(0.05, d[i] * 3)) if ((looks[k] - best) ** 2).mean() > 0.002]
    if d[i] < 0.02 and not rivals and abs(ratio - small.width / small.height) < 0.04 * ratio and im.width > small.width * 1.2:
        im.save(f, quality=92)
        swapped += 1
    else:
        kept += 1
print(swapped, "swapped,", kept, "kept")
