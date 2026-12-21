# Marocco's Beer: project notes

## Background
- Marocco's Beer is a static PWA in Hebrew (RTL) for home-brewing beer and cider workshops. There is no build step.
- Site: https://maroccobeer.netlify.app. Netlify site `maroccobeer`, id `7496a2dc-a612-4019-b2d5-5adc5c01ee5b`.
- Cloud features (accounts, events, journal) use Supabase (`js/backend/config.js`). The rest of the site works without it.
- The owner is not a programmer. Write reports and explanations in plain, short Hebrew.

## Repo layout
- `ops/tools/make_qr.py`: rebuilds the QR codes (needs `pip install segno`).
- `site/`: the full site, exactly as uploaded to Netlify. `site/netlify.toml` holds the security headers.
- `ops/`: instructions for the daily check, plus these notes.
- `reports/`: daily check reports (`YYYY-MM-DD.md`).
- Release notes for every version also live in the claude.ai project "סדנת בירה" (`claude/release-*-notes.md`).

## Deploying
- Netlify is **not** linked to this repo. Deploys are a manual drag-and-drop of a zip of `site/` (Netlify > Deploys).
- Claude's direct deploy (`npx @netlify/mcp --proxy-path`) is blocked by the permission classifier, so the owner uploads the zip.
- After each upload, check that the live `sw.js` has the new `VERSION`.
- If Netlify is ever linked to the repo, set the base/publish directory to `site`. The daily check's commits end with `[skip netlify]`.

## Versions
- **In repo, waiting for upload:** 1.10.1 (21.12.2026). Accessibility coordinator name set to דניאל מרוקו.
- 1.10.0 (20.12.2026, waiting for upload with 1.10.1). Accessibility statement #/accessibility (in `js/views/legal.js`) and fixes for every axe finding (WCAG 2.1 AA, 28 routes clean). Coordinator name: set `accessibilityCoordinator` in `site-config.js` (empty = business name). If the site changes a lot, re-run an axe check and update the statement date.
- 1.9.0 (7.12.2026, waiting for upload with 1.10.0). Personal label generator #/my-label (`js/views/mylabel.js`), prefilled from "הבירה שלי", prints at real size (5×4 / 7×6 / 9×7 cm).
- 1.8.0 (7.12.2026, waiting for upload with 1.9.0). Gift voucher page #/gift (`js/views/gift.js`): the order goes to the owner on WhatsApp with a voucher number (MB-YYMM-XXXX); payment is arranged by the owner; the printed voucher is valid only after the owner confirms. No price, expiry or cancellation terms on purpose. The owner should keep a list of issued voucher numbers.
- 1.7.0 (7.12.2026, waiting for upload with 1.8.0). QR codes: `assets/qr/<id>.svg` (built by `ops/tools/make_qr.py`; run it again after adding a label or a recipe), a printable sticker page #/qr, a QR in the label dialog and a "קוד QR" button on the recipe page.
- 1.6.0 (7.12.2026, waiting for upload with 1.7.0). New "הבירה שלי" page (`js/views/mybeer.js`, #/my-beer): the participant's batch stage, next measurement with a calendar reminder, bottling, a countdown to the drink date. Local only, shares data with the guided workshop.
- 1.5.12 (7.12.2026, waiting for upload with 1.6.0). Bug fixes from a code review: two tabs no longer re-save in an endless loop, a measurement without a valid date is no longer "stable", chart values are escaped, and ingredient checks reset when the recipe changes.
- 1.5.11 (2.12.2026, waiting for upload together with 1.5.12). Home page "הבירות שלנו" section (`js/features/lineup.js`): label cards with a flip to the back, ABV from the label, and beer/cider filters.
- 1.5.10 (2.12.2026, live). Print PDFs for the Belgian Blond labels (`assets/labels/print/`), with download buttons in the label dialog.
- 1.5.9 (deploy 6b0fe0c, 2.12.2026). All 116 SHELL files return 200 and match the repo; the service worker installs.
  - 1.5.9 restored `crops/IMG_1051.jpg`. Without it, 1.5.8's service worker never installed, so there was no offline mode.
  - 1.5.8 was built on 1.5.5, plus the 1.5.6 fix, the 1.5.7 IPA content applied again from its notes, and two fixes from 2.12.
  - The 1.5.6 and 1.5.7 zips were never uploaded.

## Open items
- Supabase security (RLS) was not checked on 7.12: the project is in a separate Supabase account that Claude's connector can't reach, and the sandbox blocks supabase.co. Check it in the Supabase dashboard (Advisors > Security) or connect that account.
- `photo_findings.json`: 21 findings waiting for the instructor's decision. Never approve them automatically.
- american-ipa:
  - The measured OG 1.040 is far below the kit's 1.080 and needs to be checked.
  - The label says 6.6% while the kit says ~8%.
  - The kit gives no priming amount.
- The brew-day photos IPA_20261201_1 and IPA_20261201_2 were lost with the 1.5.7 zip. They can be added again if the owner sends them.
- The owner's folder: the file `תוויות/American_IPA_Back.png` actually contains the Amber Ale back label. The site's label is fine.
- ABV and taste notes in `js/features/lineup.js` (INFO) are copied from the labels. Update them there if a label changes.
- Print PDFs exist only for belgian-blond. The others can be added to `print` in `js/features/carousel.js` once the owner sends them.
- The American IPA back label in the owner's folder still says El Dorado / HBC630. The site's copy (Citra / Galaxy) is the correct one.
- double-neipa has labels (in the carousel) but no recipe yet.

## Already fixed or ruled out (do not report again)
- 27.11: the "bug" in restoring a backup turned out not to exist.
- 29.11: "כ-0 שעות" on the event card is not a bug. The schema sets duration_min NOT NULL DEFAULT 180, CHECK 30–720.
- Calculator showing "הזינו" above 60 participants: fixed in 1.5.8.
- stability() saying "ירדה" for a rising reading: fixed in 1.5.8.
- 7.12: two tabs saving to each other forever, "stable" for an undated measurement, unescaped chart dates, ingredient checks carried over to a new recipe: fixed in 1.5.12.
- The ERR_TUNNEL errors in headless tests come from Supabase being blocked in the sandbox. They are not a site bug.

## Upgrade ideas (not built yet, by value)
1. ~~A "My beer" page~~: built in 1.6.0 (local). A later step could save it to the cloud account.
2. ~~A QR code~~: built in 1.7.0.
3. ~~A gift voucher~~: built in 1.8.0. If the owner sets a validity period or terms, add them to the voucher card in gift.js.
4. ~~A personal bottle label generator~~: built in 1.9.0.
5. ~~An accessibility statement~~: built in 1.10.0.
6. Real testimonials. Use only real ones the owner provides.
