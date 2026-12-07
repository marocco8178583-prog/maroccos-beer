---
name: site-check
description: Offline integrity check of the Marocco's Beer site in site/ — every SHELL file in sw.js exists, every JS file passes node --check, every relative import resolves and is in SHELL, and all JSON parses. Use before any release/zip, after editing JS, data or sw.js, or when asked "is the site OK?".
---

# Site check (offline)

Run:

```bash
python3 .claude/skills/site-check/check.py
```

- Exit 0 and `OK` means the service worker will install (a missing SHELL file breaks `cache.addAll`, as happened in 1.5.8).
- On problems, fix each one and run again. Typical fixes:
  - `SHELL file missing`: restore the file or remove it from `SHELL` in `site/sw.js`.
  - `imported but not in SHELL`: add the path to `SHELL` (otherwise the page breaks offline).
  - `node --check failed` / `invalid JSON`: fix the syntax.
- This does not test the live site; for that use the `live-check` skill.
- Report to the owner in short, plain Hebrew (they are not a programmer).
