# Step h6: tidy the loose ends, and keep them in one list

Agreed with the owner in the chat, 20 December 2026, after a review of the hosted runs of 13 to 19 December. Small tooling faults have been carried from handoff to handoff for days because every run spends its time on body steps, and each handoff says "the older loose ends still stand", so a new run has to read a chain of files to find them. This step fixes the small ones, writes every one that is left into one list, and changes the handoff skill so the list stays the single place. No skin, kit or level code changes: it may run while a body step is building.

## Part 1 (about 20 minutes): gather and check
Read the "Loose ends" sections of every `handoffs/HANDOFF-*.md` (13 to 19 Dec and any newer one). For each item: is it still true on `main`? Fixed ones are dropped (say by which commit). Merge duplicates. The ones found on 20 Dec, for a start:
- **Infra:** a fresh cloud clone is shallow (`git fetch --unshallow origin` before merging, needed in two runs); the start hook does not make `.claude/worktrees/checks/logs` (a full check failed on it); `shoot-body.mjs` resolves `<outDir>` against the working directory, so a relative path from a worktree lands inside the worktree; Chrome as root needs `--no-sandbox` and a short `TMPDIR` (15d); a dev server started with `npx vite ... &` must be stopped by vite's own PID; the main dev server's background job is cut by the harness's 30-minute default; `CHECKS.md` section 8 still assumes a baseline store the cloud does not have.
- **Shots:** about one `shoot-body.mjs` shot in 100 comes out blank (about 9 KB); `HIDEBRAIN=1` hides the brain but not its glow, so solid shots light the dome orange from inside and the face looks dark by contrast (review 5).
- **Tests:** two bizygomatic tests with different limits (`kit/body.test.js` about line 915, 0.5 cm, and about line 1019, 1.0 cm, 6s27); thin margins (6s24's hand back, 6s22's profile notch, the chest breadth 0.84 cm from its limit); the fifth toe's curl capped by the five-runs toe test; `check-explorer-bounds.mjs` "wheel out ... OUTSIDE after release" fails for body and brain, and fails "never reached the place" with two places in one call (15 Dec).
- **Body and data:** the flipped-triangle specks (6s8) never recounted after 6s10; the field step under the chin (y 153.5, 6s10's scan); the tiny notch at the top back of the dome (`profile`, 6s6); `waistBreadth` 32.64 > `chestBreadth` 28.94 in `figures/body.json` with the survey's definitions not in the repo; the CSF gap 2 mm a model figure; the hippocampus level 2.4 % larger against the smaller brain (`docs/SCALES.md` note); `SPEC.md` has no paragraph on the eyes (6s26).
- **Process:** the 47-hour gap in scheduled runs (15 to 17 Dec) never traced.

## Part 2 (about 40 minutes): fix the small ones
Fix only what is small and safe here; everything else goes to the list in part 3.
1. `scripts/cloud-session-start.sh`: make `.claude/worktrees/checks/logs` with `chrome-tmp`; when the clone is shallow (`git rev-parse --is-shallow-repository` says `true`), run `git fetch --unshallow origin` and print a `[cloud-start]` line. Keep `set -euo pipefail` and the local no-op.
2. `frontend/scripts/shoot-body.mjs`:
   - resolve `<outDir>` against the repo root when it is relative, not the working directory (say so in the usage line), so a worktree's shots land in the shared checks folder;
   - after each shot, if the PNG is blank (under 15 KB, or one colour), wait for the page to settle and take it again, up to two times, and print a line when it retakes; a shot still blank after that is reported at the end;
   - `HIDEBRAIN=1` also turns off the brain's glow (find what lights the dome: a light, an emissive material or a sprite under the brain group; turn it off the same way the brain is hidden). Check with one solid `face` shot before and after.
   Keep every view and every existing env var working the same. 6s33 adds views to the same file: keep your edits small and in their own places, and rebase on `main` before reporting.
3. `kit/body.test.js`: one bizygomatic test, not two. Keep the 1.0 cm limit of 6s27 (it reads the figure from `figures/body.json`) and remove the older 0.5 cm one, or make the older one read the figure too and keep the tighter limit if the face is within it now (14.72 against 14.26: 0.46 cm, inside 0.5 with a thin margin). Say which and why.
4. Count the flipped triangles on `main`'s baked skin (a face whose normal points against the field's normal at its centre) and write the count in the list. Do not fix them here.
5. `docs/CHECKS.md` section 8: say that the cloud has no baseline store and that route (a) (before/after step shots and `shoot-steps.mjs diff`) is the route there.

## Part 3 (about 20 minutes): one list
- New `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`: every loose end left after part 2, grouped (infra, shots, tests, body and data, process), each one line: what, where (file and line, or shot), since when (date and step), and what would close it. Realism faults of the body are not loose ends: they stay in `plans/whole-body/realism-loop.md` "Known faults".
- `.claude/skills/handoff/SKILL.md`, "Loose ends and open questions": a handoff adds new loose ends to `docs/LOOSE-ENDS.md` (and removes the ones it closed) in the same commit, and names only those changes; it never says "the older loose ends still stand" and never sends the reader to older handoffs for them.
- `CLAUDE.md`, "Read first": add `docs/LOOSE-ENDS.md` (one line). `docs/CLOUD.md`, "Each run ends clean" (run rule 4): the run updates `docs/LOOSE-ENDS.md`.

## Files it may touch
`scripts/cloud-session-start.sh`, `frontend/scripts/shoot-body.mjs`, `frontend/src/lib/explorer/kit/body.test.js` (the bizygomatic tests only), `frontend/src/lib/explorer/docs/LOOSE-ENDS.md` (new), `docs/CHECKS.md`, `docs/CLOUD.md` (run rule 4 only), `.claude/skills/handoff/SKILL.md`, `CLAUDE.md` (one line). Not the skin, the kit's code, any level or place. If a fix needs more than this, put it in the list instead.

## Acceptance
- `bash -n scripts/cloud-session-start.sh`; a dry run of its new lines in the worktree (the logs folder made; on a full clone the unshallow is skipped and says so).
- `shoot-body.mjs`: one run of four views (`face`, `front`, `handback`, `profile`) with a relative out dir from the worktree's `frontend/` lands in the main checks folder; a `SOLID=1 HIDEBRAIN=1` `face` shot has no orange dome and no edge above the brows (look at it, before and after, side by side); the blank check retakes a shot that is made blank on purpose (e.g. a view that looks at nothing) and reports it.
- `npm run heavy -- npx vitest related --run src/lib/explorer/kit/body.test.js` passes with one bizygomatic test.
- `docs/LOOSE-ENDS.md` lists every handoff loose end that is still true (each item from part 1 is either fixed in part 2, dropped as already fixed with the commit, or in the list).
- Dropped: bake (no package change), build, other places, the full check (the coordinator runs it once after the merge).

## Numbers checked (20 December 2026, on `main` at `2cb84ab`)
- `scripts/cloud-session-start.sh`: ends with `mkdir -p "$ROOT/.claude/worktrees/checks/chrome-tmp"` (line 32) and makes no logs folder; no unshallow.
- `frontend/scripts/shoot-body.mjs`: `mkdirSync(resolve(outDir))` line 100, `writeFileSync(join(resolve(outDir), ...))` line 107, `HIDEBRAIN` lines 95 to 98 (hides `brain:*` and `cord` objects only).
- `kit/body.test.js`: bizygomatic tests at lines 915 (limit 0.5 cm, figure `F.bizygomaticBreadth`) and 1019 (limit 1.0 cm, read from `figures/body.json`).
- `.claude/skills/handoff/SKILL.md`: "Loose ends and open questions" at line 72.

## Rules
The brief rules (the explorer-step agent type has them). Effort: **medium** (scripts and docs only; CLAUDE.md "Who does what"). Port 5247. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch (`git push -u origin cd-h6`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report.
