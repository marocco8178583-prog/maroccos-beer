---
name: release
description: Prepare a new version of the Marocco's Beer site for upload — bump VERSION in site/sw.js, write the CHANGELOG entry, update ops/PROJECT_NOTES.md, run the site check and build the zip the owner drags into Netlify. Use whenever a change to site/ is finished, or when the owner says "תכין גרסה", "תעלה", "zip" or "פריסה".
---

# Release a new version

Netlify is not linked to the repo and Claude's direct deploy is blocked, so a release ends with a zip the owner uploads by hand (Netlify > Deploys).

## Steps
1. **Version number.** Read `const VERSION = 'mb-vX.Y.Z'` in `site/sw.js`. Bump the patch (1.5.11 → 1.5.12) unless the owner asked otherwise. Change only that line.
2. **New files** that pages need offline (JS, CSS, small images) go in `SHELL` in `site/sw.js`. Large downloads (print PDFs, originals) stay out of `SHELL`.
3. **CHANGELOG.** Add an entry at the top of `site/CHANGELOG.md`, in Hebrew, same format as the existing ones:
   `## X.Y.Z — D.M.YYYY (short title)` then bullets naming each changed file and what changed, ending with `sw.js: VERSION mb-vX.Y.Z.`
4. **Project notes.** In `ops/PROJECT_NOTES.md` > Versions, set the new version as "In repo, waiting for upload" and move the previous one to live/uploaded only if that is known. Update Open items if something was resolved.
5. **Check.** Run `python3 .claude/skills/site-check/check.py`. Do not continue until it prints OK.
6. **Zip.** Build it from inside `site/`, so `index.html` is at the root of the zip:
   ```bash
   cd site && zip -r -X "../maroccos-beer-X.Y.Z.zip" . -x '.*' && cd ..
   ```
   The zip is git-ignored; never commit it. Send it to the owner with SendUserFile.
7. **Commit and push** the site, CHANGELOG and notes on the working branch.
8. **Tell the owner** in plain Hebrew: what changed, "גררו את קובץ ה-zip ל-Netlify > Deploys", and that after the upload you can confirm it went live (`live-check` skill).
