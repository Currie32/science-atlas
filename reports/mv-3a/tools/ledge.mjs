import { warp, travelShare, chamberRadius } from 'REPO_ROOT/.claude/worktrees/cd-mv-3a/frontend/src/lib/explorer/kit/heart/warp.js';
import { beat } from 'REPO_ROOT/.claude/worktrees/cd-mv-3a/frontend/src/lib/explorer/kit/heart/beat.js';
const s = { heads: 1, ...beat(324) };
console.log('state', JSON.stringify(s));
console.log('y | a(y) | radial move of outer skin at r=a+11: +x  -x  +z  -z | of inner r=a: +x -x | new y');
for (let y = 0; y >= -90; y -= 5) {
  const a = chamberRadius(-y), R = a + 11, m = (x, z) => { const p = warp([x, y, z], s); return (Math.hypot(p[0], p[2]) - Math.hypot(x, z)).toFixed(1).padStart(6); };
  console.log(String(y).padStart(4), a.toFixed(1), '|', m(R, 0), m(-R, 0), m(0, R), m(0, -R), '|', m(a, 0), m(-a, 0), '|', warp([R, y, 0], s)[1].toFixed(1));
}
