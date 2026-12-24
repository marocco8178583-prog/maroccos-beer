# Marocco's Beer: project notes

## Background
- Marocco's Beer is a static PWA in Hebrew (RTL) for home-brewing beer and cider workshops. There is no build step.
- Site: https://maroccobeer.netlify.app. Netlify site `maroccobeer`, id `7496a2dc-a612-4019-b2d5-5adc5c01ee5b`.
- Cloud features (accounts, events, journal) use Supabase (`js/backend/config.js`). The rest of the site works without it.
- The owner is not a programmer. Write reports and explanations in plain, short Hebrew.

## Repo layout
- `site/`: the full site, exactly as uploaded to Netlify. `site/netlify.toml` holds the security headers.
- `ops/`: instructions for the daily check, plus these notes.
- `reports/`: daily check reports (`YYYY-MM-DD.md`).
- Release notes for every version also live in the claude.ai project "סדנת בירה" (`claude/release-*-notes.md`).

## Deploying
- Netlify is **not** linked to this repo. Deploys are a manual drag-and-drop of a zip of `site/` (Netlify > Deploys).
- Claude's direct deploy (`npx @netlify/mcp --proxy-path`, run from `site/`) worked on 9.12.2026 when the owner asked for it ("תפרסם עכשיו"). In cloud sessions it needs `mcp.netlify.com` allowed in the environment (added to maroccos-beer on 24.12) and `NODE_USE_ENV_PROXY=1` before `npx`, or it fails with "fetch failed". It used to be blocked; if it is blocked again, the owner uploads the zip.
- After each upload, check that the live `sw.js` has the new `VERSION`.
- If Netlify is ever linked to the repo, set the base/publish directory to `site`. The daily check's commits end with `[skip netlify]`.

## Versions
- 1.5.32 (24.12.2026, live, deploy 6b2cd132 via Claude's direct deploy; all 120 SHELL files return 200 and match the repo; checked on the live site): cherry-cider priming 7 g sugar per litre.
- 1.5.31 (24.12.2026, was live, deploy 6b2cd049 via Claude's direct deploy; all 120 SHELL files return 200 and match the repo; IPA numbers checked on the live site): american-ipa FG 1.0098 on 15.12 → 3.96% before priming; priming 7 g sugar per litre.
- 1.5.30 (24.12.2026, was live, deploy 6b2ccf54 via Claude's direct deploy; all 120 SHELL files return 200 and match the repo; service worker active): personal reads of workshop_bookings and brew_logs (account bookings and data export, journal cloud list and import checks, events "you're registered") filter by `user_id` via `api.mine()`. Verified: the `user_id` column exists in both tables, and anon cannot read them. Events, shop and next-workshop were checked against the live Supabase: no errors, and no published workshops, products or content pages yet.
- 1.5.29 (24.12.2026, was live, deploy 6b2ccba9 via Claude's direct deploy; all 120 SHELL files return 200 and match the repo; fixes checked on the live site): 8 bugs from the 24.12 deep review — two tabs no longer ping-pong saves and wipe forms (storage handler keeps own ui.lastRoute and skips no-op re-renders; route() saves lastRoute only when changed); skip link focuses #app instead of routing to 'not found'; mobile menu closes on Esc/outside click; focus restored by id on same-page re-render; ABV calculator accepts points (1050) and rejects >1.2; JSON-backup photo restore decodes data: URLs without fetch (CSP); uploaded-photo zoom gets a fresh blob URL; events list/seats and content pages read with auth:false so a dead session doesn't hide them; CSV keeps +972 phones, neutralizes tab/CR.
- 1.5.28 (24.12.2026, was live, deploy 6b2cc2af via Claude's direct deploy; all 120 SHELL files return 200 and match the repo; checked on the live site): lineup cards of bottled batches whose last measurement was not on bottling_date say "(בוקבק ב-D.M)" instead of "(הערכת ביניים)" (amber, bavarian-wheat, belgian-blond, apple-cider draft). `measuredAbv()` returns `bottled`. Found by the 23.12 daily check.
- 1.5.27 (21.12.2026, was live, deploy 6b28f953 via Claude's direct deploy; all 120 SHELL files return 200 and match the repo; checked on the live site): lineup cards say "(נמדד בביקבוק)" instead of "(הערכת ביניים)" when the last measurement was taken on bottling_date (now: cherry-cider). `measuredAbv()` returns `atBottling`.
- 1.5.26 (20.12.2026, was live, deploy 6b27e0a9 via Claude's direct deploy): bottle counter under "הבירות שלנו" on the home page (sum of `bottles` in recipes.json).
- 1.5.25 (15.12.2026, live, deploy 6b215203 via Claude's direct deploy): american-ipa bottled 15.12 — 63 bottles. No FG reading or priming amount given, so no ABV.
- 1.5.24 (15.12.2026, was live, deploy 6b214f7a via Claude's direct deploy; includes 1.5.23; new files checked 200 and match the repo): American IPA bottling photo IPA_20261215 (recipe american-ipa, step bottle). 
- 1.5.23 (14.12.2026, uploaded with 1.5.24): cherry-cider bottled 14.12 — FG 1.012, 58 bottles, ABV 7.61% before priming; bottling photo IMG_20261214 (recipe cherry-cider, step bottle).
- 1.5.22 (14.12.2026, live, deploy 6b1f9e31 via Claude's direct deploy; all 118 SHELL files return 200 and match the repo; popup line and .ics checked on the live site with mocked Supabase data — real data not reachable from the cloud): the contact popup shows the next published workshop (date, time, free seats; link to #/events), fetched without the user token (`js/features/next-workshop.js`); no line when there is none or Supabase fails. The events page has an "הוסיפו ליומן" button per non-cancelled workshop (.ics, alarms 1 day and 2 hours before). Tested locally with mocked Supabase; on phones the popup is 25% of the screen when the line shows (18% without).
- 1.5.21 (13.12.2026, was live, deploy 6b1e986b via Claude's direct deploy; all 117 SHELL files return 200 and match the repo; popup measured on the live site): on phones (≤600px) the contact popup is compact (title + WhatsApp/call in one row; description and the contact-page button hidden): 18–21% of the screen instead of 34–58%.
- 1.5.20 (13.12.2026, was live, deploy 6b1e9796 via Claude's direct deploy; all 117 SHELL files return 200 and match the repo; menu checked on the live site): clicking empty space inside the desktop "עוד" menu no longer closes it (the 1.5.19 focusout handler now ignores relatedTarget null). Found by the 13.12 daily check.
- 1.5.19 (10.12.2026, was live, deploy 6b1a421e via Claude's direct deploy; all 117 SHELL files return 200 and match the repo; both fixes checked on the live site): the desktop "עוד" menu closes on every route change (incl. Back/Forward) and when keyboard focus leaves it (focusout). Found by the 10.12 daily check.
- 1.5.17 (9.12.2026, live as part of 1.5.18): accessibility on all 25 pages (axe 0) and room under the content for the WhatsApp button on phones.
- 1.5.16 (9.12.2026, live, deploy 6b196d30; all 117 SHELL files return 200 and match the repo): the lineup card CTA ("למתכון ולמדידות") moved to the left of the card, away from the floating WhatsApp button that covered it on phones.
- 1.5.18 (9.12.2026, was live, deploy 6b19c10e; all 117 SHELL files return 200 and match the repo; nav checked in the browser on desktop and phone): desktop nav = 5 main links + an "עוד" dropdown (#navMoreW / #navMoreBtn / #navMore in index.html, handlers in js/app.js); on phones (≤1180px) the list is flat as before.
- 1.5.15 (9.12.2026, deploy 6b196c33; all 117 SHELL files return 200 and match the repo): tap targets of at least 44px on phones (lineup flip buttons, beer/cider filters, "see all" links, footer backup link).
- 1.5.14 (9.12.2026, was live, deploy 6b196ae9; all 117 SHELL files return 200 and match the repo): the lineup cards also show the measured ABV (same calculation as the recipe page), marked "הערכת ביניים" until fermentation is proven stable. Includes 1.5.13.
- 1.5.13 (9.12.2026, not uploaded on its own): accessibility fixes (axe: 3 findings to 0) and tapping a label flips it.
- 1.5.12 (9.12.2026, deploy 6b1969cb; all 117 SHELL files return 200 and match the repo). The flip button on the "הבירות שלנו" cards moved below the label (on phones it hid label text). Includes 1.5.11.
- 1.5.11 (2.12.2026, never uploaded on its own). Home page "הבירות שלנו" section (`js/features/lineup.js`): label cards with a flip to the back, ABV from the label, and beer/cider filters.
- 1.5.10 (2.12.2026, live). Print PDFs for the Belgian Blond labels (`assets/labels/print/`), with download buttons in the label dialog.
- 1.5.9 (deploy 6b0fe0c, 2.12.2026). All 116 SHELL files return 200 and match the repo; the service worker installs.
  - 1.5.9 restored `crops/IMG_1051.jpg`. Without it, 1.5.8's service worker never installed, so there was no offline mode.
  - 1.5.8 was built on 1.5.5, plus the 1.5.6 fix, the 1.5.7 IPA content applied again from its notes, and two fixes from 2.12.
  - The 1.5.6 and 1.5.7 zips were never uploaded.

## Open items
- `photo_findings.json`: 21 findings waiting for the instructor's decision. Never approve them automatically.
- american-ipa:
  - The measured OG 1.040 is far below the kit's 1.080 and needs to be checked.
  - The label says 6.6% while the kit says ~8%.
  - Bottled 15.12 (63 bottles). FG 1.0098 on 15.12 (owner's correction on 24.12 of the earlier '1.098' typo) → ~3.96% before priming. Priming: 7 g sugar per litre (owner, 24.12).
- cherry-cider (bottled 14.12, 58 bottles, FG 1.012):
  - Priming: 7 g sugar per litre (owner, 24.12).
  - Measured ABV 7.61% (before priming) vs 9.2% on the label (INFO in lineup.js).
- The brew-day photos IPA_20261201_1 and IPA_20261201_2 were lost with the 1.5.7 zip. They can be added again if the owner sends them.
- The owner's folder: the file `תוויות/American_IPA_Back.png` actually contains the Amber Ale back label. The site's label is fine.
- ABV and taste notes in `js/features/lineup.js` (INFO) are copied from the labels. Update them there if a label changes.
- Print PDFs exist only for belgian-blond. The others can be added to `print` in `js/features/carousel.js` once the owner sends them.
- The American IPA back label in the owner's folder still says El Dorado / HBC630. The site's copy (Citra / Galaxy) is the correct one.
- double-neipa has labels (in the carousel) but no recipe yet.

## Already fixed or ruled out (do not report again)
- 24.12 (1.5.29): two-tab form wipe, skip link, ABV points, JSON photo restore, upload zoom, dead session on events, mobile menu Esc, CSV phones — fixed.
- 27.11: the "bug" in restoring a backup turned out not to exist.
- 29.11: "כ-0 שעות" on the event card is not a bug. The schema sets duration_min NOT NULL DEFAULT 180, CHECK 30–720.
- Calculator showing "הזינו" above 60 participants: fixed in 1.5.8.
- stability() saying "ירדה" for a rising reading: fixed in 1.5.8.
- The ERR_TUNNEL errors in headless tests come from Supabase being blocked in the sandbox. They are not a site bug.

## Upgrade ideas (not built yet, by value)
- Done 14.12 (1.5.22): next workshop date in the popup; add-to-calendar on the events page.
1. A "My beer" page for each participant after the workshop, with measurement and bottling reminders.
2. A QR code on the label or printout that opens the recipe page.
3. A gift voucher for a workshop.
4. A personal bottle label generator.
5. An accessibility statement.
6. Real testimonials.
- Done 9.12: measured ABV next to the label ABV on the lineup cards (1.5.14). Use only real ones the owner provides.

## Claude skills (`.claude/skills/`)
- `site-check`: offline check of `site/` (SHELL files, node --check, imports, JSON). Script: `check.py`.
- `live-check`: live VERSION and SHELL files vs. the repo. Script: `live.py`.
- `release`: bump VERSION, CHANGELOG, notes, check, zip for Netlify.
- `add-recipe`, `add-label`: where recipe and label data live and the rules for them.
- `daily-check`: short pointer to `ops/DAILY_CHECK.md`.
- `webapp-testing`, `frontend-design`: official Anthropic skills (browser testing with Playwright; design guidance). Sources in `.claude/skills/SOURCES.md`.
