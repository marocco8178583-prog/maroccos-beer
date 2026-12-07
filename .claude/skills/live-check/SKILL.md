---
name: live-check
description: Check the live Marocco's Beer site (https://maroccobeer.netlify.app) — which version is running, whether every SHELL file returns 200 and matches the repo, and the latest Netlify deploy. Use after the owner uploads a zip ("העליתי"), or when asked whether the site is up or updated.
---

# Live check

```bash
python3 .claude/skills/live-check/live.py
```

The script fetches the live `sw.js`, compares its VERSION with `site/sw.js`, downloads every SHELL file and compares it byte-for-byte with the repo.

- Live VERSION older than the repo: the new zip was not uploaded yet (or the browser/CDN is still serving the old one — wait a minute and retry once).
- A file that is not 200: the service worker will not install on the live site. Treat this as urgent.
- A file that differs: the upload was built from a different copy of `site/`.
- Netlify deploy state: site `maroccobeer`, id `7496a2dc-a612-4019-b2d5-5adc5c01ee5b`, through the Netlify MCP tools (`netlify-deploy-services-reader`) if available.
- Errors reaching Supabase from the sandbox (ERR_TUNNEL) are not a site bug.

When it is live and matching, update `ops/PROJECT_NOTES.md` > Versions (mark the version live, with the deploy id if known) and commit. Reply to the owner in short Hebrew.
