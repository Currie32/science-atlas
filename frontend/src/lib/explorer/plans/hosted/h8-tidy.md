# Step h8: tidy tooling and docs loose ends

Planned by the scheduled coordinator, 22 December 2026. A scripts-and-docs step, run beside the brain steps 6s38 and 6s39: it must not touch the kit, a level, a place or `scripts/shoot-body.mjs`'s view table. Nothing visible on the site.

## Goal (each item is small; commit after each)
1. **`fetch-references.mjs` must not hang** (6s36: it hung on the two `kesterke-2016` entries). Give every network call in `scripts/fetch-references.mjs` and `scripts/references-lib.mjs` a time limit (`AbortSignal.timeout`, 60 s, covering the body's download too), so a stuck entry prints its FAILED line and the run goes on. Run it for `kesterke-2016`'s entries: fetched, or a clear message; say the cause if you find it.
2. **The port check and the proxy** (`requireServer` in `scripts/shoot-steps.mjs`): Node's `fetch` ignores `HTTPS_PROXY`, so a remote base URL can be refused although Chrome reaches it. Check only local URLs (localhost, 127.0.0.1, [::1]); skip the check for the rest.
3. **Blank shots**: `shoot-body.mjs` retakes a blank shot (its `BLANK_BYTES` loop); `shoot-steps.mjs` does not. Move the retake into one shared helper and use it in both. `shoot-body.mjs`'s behaviour and messages stay the same.
4. **`check-explorer-bounds.mjs` with two places**: "never reached the place" (line 70) when one call names two places: the navigate-then-reload bug the drag script had. One load per place, as the drag script does it now. Do not touch the engine; the "wheel out ... OUTSIDE" failure stays a loose end.
5. **Docs lines** (plain words, one or two sentences each):
   - `docs/ADDING-A-LEVEL.md`: a step that changes `sources.json` also runs `npm run knowledge` and commits `public/data/graph.json` (the knowledge test fails otherwise); the plan's file list names it.
   - `docs/WORKFLOW.md`: a change to `sources.json` re-bakes every level (identical output).
   - `docs/CLOUD.md`: the routine now runs **every 12 hours** and its prompt says "under 12 hours old" (the task's own name and prompt, 22 Dec 2026): correct the interval, the prompt block and run rule 1.
   - `SPEC.md`: one paragraph on the eyes (`kit/eye.js`: read it and 6s26's plan first).
   - `.claude/agents/explorer-step.md`: the `Co-Authored-By` line names a fixed model version; let it say to use the line the harness gives, and the present one only if there is none.
6. **`docs/LOOSE-ENDS.md`**: remove what this step closes (the kesterke hang, the port check and the proxy, the blank shots, the graph.json line, the sources.json re-bake line, the SPEC eyes line; the two-places half of the bounds entry).

## Files it may touch
`frontend/scripts/fetch-references.mjs`, `references-lib.mjs`, `references-lib.test.js`, `shoot-steps.mjs`, `shoot-body.mjs` (the retake only), a new small helper beside them if needed, `check-explorer-bounds.mjs`; `docs/ADDING-A-LEVEL.md`, `docs/WORKFLOW.md`, `docs/CLOUD.md`, `docs/LOOSE-ENDS.md`, `SPEC.md` (under `frontend/src/lib/explorer/`); `.claude/agents/explorer-step.md`. Not `tracker.json`.

## Acceptance
- `npx vitest run scripts/references-lib.test.js` and any test of the scripts you changed; eslint clean on them.
- One short run of each changed script that shows it works: `fetch-references.mjs` on the kesterke entries; `shoot-body.mjs` with `VIEWS=face` and `shoot-steps.mjs` with one step; `check-explorer-bounds.mjs` with `body` and `brain` in one call. Quote the lines.
- Dropped: bake, build, labels, the full check (after the merge).

## Numbers checked (22 December 2026, on `main` at `9f13cf5`)
- `fetch-references.mjs` line 16 (`fetch` with no limit); `shoot-body.mjs` lines 139 to 156 (the retake); `check-explorer-bounds.mjs` lines 65 to 70 (navigate, reload, the error).

## Rules
The brief rules (the explorer-step agent type has them). Port 5237. Chrome scripts take the lock themselves and may wait behind 6s38's jobs. No npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Push the branch (`git push -u origin cd-h8`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID). About 45 minutes.
