# Working agreements

Standing instructions from the owner. Read this first; don't re-confirm them in chat.

## Git
- **Commit straight to `main` and push.** No branches, no pull requests, no merges — the owner is the only committer here.
- **Never watch a PR.** Don't call `subscribe_pr_activity`; every wake event replays the whole conversation.
- **One commit per session**, not per fix. Batch related work.
- Risky change you want a record of? Say so in one line and ask — don't open a PR unprompted.

## Test before you commit
- **Run the thing yourself**, read the real output, fix what's broken. Find the bug before the owner does.
- Never report "it works" without having run it.
- For anything with judgement in it (search, scoring, matching), use a harness measuring real results against what a right answer looks like — not one hand-picked case.

## Saving tokens
- Bullets, not prose. Tables over paragraphs. No preamble, no recap, no "I'm about to…".
- Read only the files the task names. Don't survey the repo.
- `grep` and `sed -n` ranges over whole-file reads; targeted edits over rewrites.
- Batch independent tool calls into one turn.
- Don't re-read a file you just edited; don't re-verify what a tool already confirmed.
- **Don't ask permission** for deploys, settings, schema changes, or deleting what's been replaced. Decide, do it, report in one line. Ask only about decisions only the owner can make.

## Comments in code
- **No comment per chunk of code.** Don't narrate the code as you write it — it costs tokens and goes stale.
- Instead: **one short bullet list at the top of each file or section** saying what it does and why. Update it when the code changes.
- Inline comments only where the code can't say it itself: a non-obvious reason, a trap, a decision someone would otherwise undo.
- Delete dead code; never comment it out.

## This repo
- Chrome MV3, plain JS, no build step, nothing leaves the browser.
- After changing `background.js` or `manifest.json`, reload at `chrome://extensions` — the popup won't pick them up on its own.
- The hide catalog is `rules.js`: add a site to a group there and both the content script and the popup pick it up.
- **Hide settings are per site**, stored as `{ defaults, sites: { 'youtube.com': {...} } }`.
  Feeds off on YouTube and on at X is the normal case. An install that predates
  this stored one flat object; it is read as `defaults`, so an old install keeps
  hiding exactly what it hid until a site is changed on its own. Don't break that.
- `node rules.test.mjs` before pushing. `node declutter.browser.test.mjs` too when
  the content script or the storage shape changes — it loads the real extension and
  checks a setting reaches an open tab. It needs playwright and skips without it,
  and it must run headed or with `--headless=new`: old headless loads no extension
  and every check passes vacuously.
- A loosened limit waits for midnight; a tightened one applies at once. Don't add an override button.

## Answering style

- **Every answer ends with two things: a 2-3 sentence summary, then a graph.** Both, every
  time, even for a one-line change.
- The summary is 2-3 sentences and nothing more: what changed, and what it means.
- The graph is a small text chart of whatever moved. ASCII bars by default; a mermaid
  diagram when the shape matters more than the numbers. A table is not a graph - draw bars.
- Nothing numeric moved? Chart what the work touched: files changed, steps run, items
  found, tests passing.

```
recall   before  ███████▌            0.75
         after   █████████▍          0.93
```
