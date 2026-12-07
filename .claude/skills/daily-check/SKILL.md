---
name: daily-check
description: Run the daily check of the Marocco's Beer site and write the Hebrew report to reports/YYYY-MM-DD.md. Use for the scheduled daily check or when the owner asks for "בדיקה יומית" / a status report.
---

# Daily check

The full instructions are in `ops/DAILY_CHECK.md`. Read it and follow it exactly; it wins over this summary.

Short version:
1. Read `ops/PROJECT_NOTES.md` and the latest file in `reports/`.
2. Live site and versions: `python3 .claude/skills/live-check/live.py`.
3. Code: `python3 .claude/skills/site-check/check.py`, then review the JS/CSS for real bugs (logic, data loss, accessibility/RTL, mobile). Mark each finding "ודאי" or "לא ודאי — לאמת".
4. Data: the site's numbers match `site/data/recipes.json`. Never approve `photo_findings.json`.
5. 2–3 upgrade ideas by value; don't repeat earlier ones without saying so.
6. Don't re-report anything in "Already fixed or ruled out".
7. Save `reports/YYYY-MM-DD.md` (Israel time). Push only the report to main, commit message ending in `[skip netlify]`. Read-only otherwise.
8. End with: "לתיקון ופריסה — שלח לי 'תתקן' בשיחה."
