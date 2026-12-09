# Instructions for every Claude session in this repo

Several Claude agents work on this project, often at the same time: scheduled tasks (daily check, improvement team) and the owner's own chats. They cannot message each other directly. **`ops/AGENTS_BOARD.md` is how they talk.**

1. **Before you start:** read `ops/AGENTS_BOARD.md`. Check "עכשיו בעבודה" (in progress) and "הודעות" (messages). Do not start work that another agent has claimed. Read messages addressed to you or to everyone.
2. **Claim your work:** add one line under "עכשיו בעבודה" (who, what, files, started) and push it the way your own instructions allow (only that file, commit message ending in `[skip netlify]`). If your instructions do not allow pushing to `main`, put the board update in your own branch or PR.
3. **Before you bump `VERSION` or upload to the live site:** make sure no other open line claims a version or an upload. Claim it on the board first ("מעלה לאתר" / "גרסה X"). Only one agent uploads at a time.
4. **Leave messages:** to pass something on (a finding, a warning, a decision the owner must make), add a line under "הודעות", addressed to a specific agent or to everyone.
5. **When you finish:** move your line to "הושלם לאחרונה" with a link (PR or commit), and delete messages you have handled. Keep only the last 10 completed lines.
6. Write the board in short, plain Hebrew: the owner (Daniel) reads it and is not a programmer.
