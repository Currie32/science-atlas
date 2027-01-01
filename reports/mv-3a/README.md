# mv-3a: helper scripts and pictures of 1 January 2027

For the next worker of `mv-3a` (`plans/heart/mv-3-beat.md`). Remove this folder when the step is merged.

Put the scripts back where they expect to be (from the repo's root; the worktree is `.claude/worktrees/cd-mv-3a`):

    mkdir -p .claude/worktrees/checks/mv-3a .claude/worktrees/checks/shots/mv-3a
    for f in reports/mv-3a/tools/*; do sed "s#REPO_ROOT#$PWD#g" "$f" > .claude/worktrees/checks/mv-3a/$(basename "$f"); done

- `shoot2.mjs <outDir> <prefix> beat <ms,...>` or `still`: the whole heart; `shoot.mjs <outDir> <prefix> all`: leaflets and cords alone; `grid2.sh <prefix>`: a grid. They need the worktree's server on 5233.
- `cache.mjs` once, then `fast.mjs all` (cord lengths, crossings) and `open.mjs` (the opening, leaflet against wall); `cache2.mjs` once, then `joins.mjs`, `fold.mjs`, `way.mjs`. Run with `run.sh <file>`.
- `ledge.mjs`: how far the outer and inner wall move at each height at the end of the contraction.

Pictures: `grid-w-def.jpg`, `grid-w-into.jpg` (the whole heart, sixteen moments), `grid-r4d-eight.jpg` (the valve alone).

Added with the second half of "2b", items 1 and 2: `time.mjs` (the script time of a frame of the beat, in Chrome, at full speed and with the CPU 4 times slower; needs the server on 5233), and `grid-r6b-def.jpg`, `-above.jpg`, `-into.jpg` (sixteen moments, the leaflets and cords moved by their shader). `joins.mjs` needs `surf.mjs`, which was not kept.
