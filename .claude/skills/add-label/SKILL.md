---
name: add-label
description: Add or replace bottle labels (front/back images, print PDFs) for a beer or cider in the Marocco's Beer site, including the home-page "הבירות שלנו" card. Use when the owner sends label files ("תווית", "תוויות", "קובץ להדפסה").
---

# Add or replace a label

1. **Look at every file the owner sent** before using it. Known trap: the owner's `American_IPA_Back.png` actually holds the Amber Ale back label, and their IPA back still says El Dorado / HBC630 (the site's Citra / Galaxy version is correct). If a file looks wrong, ask; don't overwrite.
2. **Images.** Convert to WebP, keep the aspect ratio, similar size to the existing ones (check with `python3 -c "from PIL import Image; print(Image.open('site/assets/labels/amber-ale-front.webp').size)"`). Save as `site/assets/labels/<id>-front.webp` and `<id>-back.webp`. If an identical file already exists, leave it.
3. **Label list.** Add `{ id, name, en }` to `BOTTLE_LABELS` in `site/js/features/carousel.js` (if new).
4. **Home card.** Add `'<id>': { kind, abv, color, taste }` to `INFO` in `site/js/features/lineup.js`. ABV and taste are copied from the label text, not from the recipe.
5. **SHELL.** New front images go in `SHELL` in `site/sw.js` (the back images and PDFs do not).
6. **Print PDFs** (optional): save in `site/assets/labels/print/` as `<id>-<side>-<W>x<H>cm.pdf` and add `print: [{ side, size: 'W×H ס״מ', file }]` to the label in `BOTTLE_LABELS`. Update the Open items line about print PDFs in `ops/PROJECT_NOTES.md`.
7. If a label's ABV or text changed, update `INFO` too.

Finish with the `release` skill.
