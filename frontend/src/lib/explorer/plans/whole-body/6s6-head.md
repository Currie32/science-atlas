# Step 6s6: a real head round a real brain

The owner (14 Dec 2026, chat), answering the question `head-shape`: "the question can be answered by following the realistic principle" (`docs/DECISIONS.md`, 2026-12-14). The brain keeps its sourced size (17.7 cm long, 12.3 cm high, cortex; Lancaster 2007); the head is built round it with the real thickness of scalp, skull and the coverings of the brain, and rounded as a real skull is, even if that makes it a little larger than the ANSUR mean. One subagent turn. **Visible** at `#body`. Starts after 6s5 is merged (the same skin mesh).

## What is wrong now
- `kit/body.js` `headSd` (line ~357): the cranium is a `vault` (an ellipsoid whose top half is boxier, exponent `n` 2.6) of the ANSUR head length and breadth, 8 cm tall (shape), changed in 6c1 to a boxier shape because the true brain came within 0.25 cm of a plain ellipsoid. From the side the head reads as a loaf; the brain is only 0.6 to 1 cm under the skin on top (`scalpSkullGap` 1.0 cm in `figures/body.json` is marked **noSource**; `minGap` 0.5 cm too).

## What to build
1. **Sources first** (Crossref-checked; DOI in `sources.json`; never invent): the thickness of the scalp, of the skull (frontal, parietal, occipital; adult men; CT studies), and of the space between skull and brain (meninges and CSF). Abstracts are acceptable if they state the figures; say which. Put the figures in `figures/body.json` (`scalpThickness`, `skullThickness` by region, `subarachnoidGap` or similar, each with its source id), replacing the noSource `scalpSkullGap` and `minGap` with a sourced total per region. If no source states a figure, stop and report: do not guess.
2. **The head shape from the brain outward**: the skull's outer surface is the brain's (smooth, unfolded) outer surface offset by the sourced coverings and bone, smoothed into a skull's rounded form (rounded forehead, the parietal bosses, the occiput's curve, the flatter temporal sides above the ears); the scalp is that plus the scalp thickness. Keep the face, jaw, ears, neck as they are where they join (step 6s7 rebuilds the face next). Report the new head length and breadth against ANSUR's (`headLength`, `headBreadth`): a difference of up to about 1 cm is expected and right.
3. Tests: every brain vertex is inside the skin by at least the sourced total at the top, front, back and sides (each with its tolerance); the head length and breadth printed against ANSUR; closed mesh; same bytes twice.

## Files it may touch
`src/lib/explorer/kit/body.js` (head and cranium only), `kit/body.test.js`, `src/knowledge/figures/body.json`, `src/knowledge/sources.json` (checked sources only), `src/lib/explorer/levels/body/skin.js` (grid shift only), `skin.test.js`, `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `src/knowledge/parts-index.json` and `public/data/*` (regenerated only). Not the brain. If anything else must change, stop and say why.

## Acceptance (verify more than before)
- All body and skin tests pass.
- Shots at 1100x820 with the UI hidden, before and after: the head from the left side, the front, the back, above, three-quarter front; and the whole body at the default view. One line per after-shot: what still looks wrong compared with photos of an adult male head (shaved head photos are the best reference for the skull's form). Fix what you can before reporting; do not report done while the head reads as a loaf or a box.
- Each new source: its DOI checked on Crossref (give the title Crossref returns).
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820` (one call, `gtimeout 2400`, pass the URL).
- Dropped: other places, build.

## Numbers checked (14 December 2026; re-check line numbers after 6s4 and 6s5 merge)
- `kit/body.js`: `vault` line 52; cranium half sizes line 243 `[headLength / 2, 8.0 s, headBreadth / 2]`; `pieces.cranium` line 292 `n 2.6, nLow 2.4, shear 1.2`; `headSd` line 357.
- Brain box measured in 6c1: 17.64 × 12.29 × 14.05 cm; `brainAnchor` (0.531, 169.086, 0) cm; least gap 0.60 to 0.63 cm.
- `figures/body.json` noSource: `scalpSkullGap` 1.0 cm, `minGap` 0.5 cm.

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start, before you report.

## Status (15 Dec 2026, scheduled run)
Stopped at step 1 (sources): the cloud proxy blocks PubMed Central, PubMed, Springer, MDPI, bioRxiv, OpenAlex and Europe PMC; only Crossref and search snippets work. Checked on Crossref: Calisan 2021 (10.3390/app112110483, abstract has men's skull thickness by region, but ages 0 to 72); Lillie 2016 (10.1002/jbmr.2613, no figures in the abstract); Van Hoornweder 2023 (10.1101/2023.04.18.537177, scalp, skull and CSF by region in the full text only). No code changed (branch `cd-6s6` at `889fbf0`). Question `head-sources` in `tracker.json`. Worker notes for the next attempt: `scalpSkullGap` and `minGap` are also read by `kit/body.test.js` (lines about 55, 216, 227, 230), `levels/body/body.test.js` (about 115), `bodyFrame`, `headFrame` and `brain.js`; `levels/body/bake.js` reads `headFrame` and `brainAnchor` and is not in "Files it may touch" (add it if the head frame changes).
- **Answer (owner, 15 Dec):** "allow those sites in the cloud environment's network setting" (`docs/DECISIONS.md`, 2026-12-15). Before briefing the worker, check from the session that `pmc.ncbi.nlm.nih.gov`, `link.springer.com` and `www.biorxiv.org` answer (`curl -s -o /dev/null -w "%{http_code}" https://<host>/`); if any is still refused (403 from the agent proxy), the setting has not reached this machine yet: say so and work on 6s9 instead.
- **Brain size (owner, 15 Dec, "Option two"; `docs/DECISIONS.md`):** the head built round the ICBM-152-sized brain was 17.1 cm wide (ANSUR 15.4). The brain is scaled to a measured average adult man's brain at both levels (brain level and body), then the head is rebuilt round it. Branch `cd-6s6` holds the head build (sources, SH cranium, nape fix at `52031f7`); the brain scaling is the next part of the same step.
