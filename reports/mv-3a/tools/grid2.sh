#!/bin/sh
# grid2.sh <prefix>: the eight-moments grid (side over above) and the close grid
cd REPO_ROOT/.claude/worktrees/checks/shots/mv-3a
sh ../../mv-3a/grid.sh $1
montage grid-$1-side.png grid-$1-above.png -tile 1x -geometry +0+6 grid-$1-eight.png
montage -label '%t' $(for t in shut widest; do for v in above side under whole; do echo $1-close-$t-$v.png; done; done) -tile 4x -geometry 500x460+4+4 -pointsize 16 grid-$1-close.png
