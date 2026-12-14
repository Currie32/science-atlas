# Step body-labels: no notes about the drawing on the body level; a link to the tracker

The owner (14 Dec 2026, chat): "the body's text and circles are dumb. I don't need to read that the skin is almost clear." and "Add a link to the tracker on the main page of the website." One subagent turn, small. **Visible** at `#body` and in the page header.

## What is wrong now (`.claude/worktrees/checks/shots/owner-look/ui-default.png`)
- `levels/body/bake.js` lines 71-74: three labels with rings: "brain: both halves, about 14 cm wide" (ring on the brain, next to the "Brain ›" chip), "spinal cord: 42 cm, ends at L1 and L2" (ring on the shoulder, where the cord is not), "skin, drawn almost clear" (ring on the thigh).
- The place's `text`, `what` and `legend` (lines 68-70) talk about how it is drawn ("seen through a translucent skin", "The skin is drawn almost clear", "skin (translucent)", "colours as in the brain level"); the part cards may too (`src/knowledge/parts/body.json` and the package's parts).

## What to build
1. **No labels on the body level**: remove the three labels (so no rings, no boxes). The "Brain ›" chip and the brain's glow marker (the way into the brain level) stay as they are. Clicking a part still opens its card.
2. **Text about the body, not the drawing**: rewrite the body place's `text` and `what`, the legend and the part cards (brain, spinal cord, skin) so they say plain facts about the body and its parts (sourced as now; keep every existing source id, add none unless checked) and never describe the rendering (no "drawn", "translucent", "almost clear", "colours as in", "seen from his left"). Short: two or three sentences each. Drop the legend if all it lists is colours of the drawing; keep it only if it helps tell parts apart, without "(translucent)".
3. **A link to the tracker in the page header** (`src/App.jsx`): a "Progress" (or "Tracker") link to `/tracker/` next to the GitHub link, same style, opening in the same tab. Check it works on the dev server (the tracker page is built into `public/tracker/` or by the build: find how and make the link correct in dev and on the live site; say how you checked).
4. Re-bake the body package.

## Files it may touch
`src/lib/explorer/levels/body/bake.js` (labels, text, what, legend, part texts), `src/knowledge/parts/body.json` if the cards live there, `levels/body/body.test.js` (tests that name the labels), `src/App.jsx`, `levels/levels.json` (the bake writes it), `src/knowledge/parts-index.json` and `public/data/*` (regenerated only). Not `kit/body.js`, `runtime.js`, `skin.js` (other steps run on them now). If anything else must change, stop and say why.

## Acceptance
- Shots at 1100x820 with the UI shown: `#body` default view (no label boxes or rings; the Brain chip still there), the body's info panel open, the brain's and the skin's cards; and the page header with the new link. Look at them; absolute paths.
- The header link opens the tracker page on the dev server.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820` (one call, `gtimeout 2400`, pass the URL): 0 problems.
- Dropped: other places, build (say if the tracker link needs the build to check it, then run `npm run heavy -- npm run build` once).

## Numbers checked (14 December 2026)
- `levels/body/bake.js`: `text` line 68, `what` 69, `legend` 70, `labels` 71-74.
- `src/App.jsx`: header with the title, the subtitle and a GitHub link (line ~24); no router, every path shows the explorer.
- Live tracker page: https://science-atlas-32.web.app/tracker/ (built from `tracker.json` with every deploy; never cached).

## Rules
The brief rules (the explorer-step agent type has them). Port 5245. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start, before you report.
