---
name: add-recipe
description: Add a new beer or cider recipe, or update an existing one (ingredients, gravity measurements, bottling date, priming), in the Marocco's Beer site. Use when the owner sends a kit, recipe, OG/SG/FG readings or bottling info, e.g. "מתכון חדש", "מדדתי", "ביקבקנו".
---

# Add or update a recipe

## Where things live (keep them in sync)
| What | File |
|---|---|
| Recipe data | `site/data/recipes.json` (array of objects) |
| Style description (no quantities) | `STYLE` in `site/js/data.js` |
| Display order | `ORDER` in `site/js/data.js` |
| Label card: kind, ABV from label, color, taste | `INFO` in `site/js/features/lineup.js` |
| Label list (name, English name, print PDFs) | `BOTTLE_LABELS` in `site/js/features/carousel.js` |

## Recipe object
Follow the existing entries. Fields: `id` (kebab-case, same as the label id), `name` (Hebrew), `type` (`beer` / `cider`), `ingredients` (`[{name, quantity}]`), `measurements` (`[{date: "YYYY-MM-DD", sg: 1.050, type: "OG"}]`, first one marked `OG`), optional `bottling_date`, `bottles`, `priming`, `estimated_abv_percent`, `notes`.

## Rules
- Use only numbers the owner gave. Never invent quantities, readings or ABV. If something is missing, write it in `notes` as "לאמת" and list it in `ops/PROJECT_NOTES.md` > Open items.
- ABV = (OG − FG) × 131.25 (`abv()` in `js/data.js`); round to 2 decimals. Note that it is before priming sugar.
- A reading that looks wrong (e.g. OG far below the kit's value) is kept as given and flagged, not "corrected".
- A new recipe id also needs `STYLE` and `ORDER` entries; if it has a label, check `BOTTLE_LABELS` and `INFO` (the card links to the recipe automatically once the id exists).
- Never approve items in `data/photo_findings.json`.

Finish with the `release` skill.
