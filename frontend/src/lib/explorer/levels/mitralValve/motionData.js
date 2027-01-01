// What motion.js needs to move the baked leaflets and cords (step mv-3a), made with the generator at bake time (Node only): the leaflets'
// middle surface at seven openings, and each cord's strands cut into segments (a few points each, where they go in) and each vertex's place
// on them. cordSolve.js then works out where those points are through the beat.
import { WIDEST } from '../../kit/heart/beat.js';
import { leafletPoint, wrapU, smooth, isAnterior, commissureDistance, LEAFLET } from '../../kit/heart/mitralLeaflets.js';

export const POSES = [0, 0.1, 0.2, 0.35, 0.5, 0.65, WIDEST];   // no wider than the beat opens them
export const NU = 72, NV = 17;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const UC = LEAFLET.uc, OPEN_BUILT = 0.35;

// Where the cords hold the leaflets the table gives way to them, for the cords keep their length (our figures, from the cords as built):
// the basal cords hold the base of the posterior leaflet a little down as the valve shuts, and the cords of the posteromedial side keep that
// side from opening quite as far as the rest.
const BASE_HOLD = 0.4, SIDE_HOLD = 0.4;
const bell = (x, at, w) => Math.exp(-(((x - at) / w) ** 2));
// When shut the two rough zones are pressed a little toward each other (along x, front to back), so that no slit is left between them.
const TIPS = [0.32, 0.6], ROUND = [2, 2];   // the two muscles' tips (u), and how far the edge goes round them (mm, x and y)
export const PRESS = 0.18;   // mm each
export function leafPoint(u, v, open, built = OPEN_BUILT) {
  if (open > built) {
    const off = Math.abs(((u - 0.82) % 1 + 1.5) % 1 - 0.5);
    const p = leafletPoint(u, v, built + (open - built) * (1 - SIDE_HOLD * bell(off, 0, 0.1)));
    // half way open, the posterior leaflet's edge swings past the muscles' tips: there it goes round them, a little higher and further out
    const round = smooth(built, 0.5, open) * (1 - smooth(0.65, WIDEST, open)) * smooth(0.5, 1, v) * Math.max(...TIPS.map(at => bell(u, at, 0.06)));
    p[0] += ROUND[0] * round; p[1] += ROUND[1] * round;
    return p;
  }
  const full = leafletPoint(u, v, open);
  if (open < 0.05) full[0] += (isAnterior(u) ? 1 : -1) * PRESS * smooth(0.6, 0.8, v) * smooth(0.04, 0.12, commissureDistance(u));
  const k = BASE_HOLD * bell(v, 0.27, 0.2) * smooth(0.02, 0.1, v) * smooth(UC - 0.02, UC + 0.06, Math.abs(wrapU(u)));   // (the posterior only)
  if (k < 1e-4) return full;
  const at = leafletPoint(u, v, built);
  return full.map((x, n) => x + (at[n] - x) * k);
}
export function leafTable() {
  const out = new Float32Array(POSES.length * NU * NV * 3);
  POSES.forEach((open, p) => {
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) out.set(leafPoint(i / NU, j / (NV - 1), open), ((p * NU + i) * NV + j) * 3);
  });
  return out;
}

// a centre line with the length along it at each point, from `g0`
const withLength = (pts, g0) => { let g = g0; return pts.map((p, i) => { if (i) g += dist(p, pts[i - 1]); return [...p, g]; }); };
const pointAt = (line, g) => {
  let i = 0;
  while (i < line.length - 2 && line[i + 1][3] < g) i++;
  const a = line[i], b = line[i + 1], t = Math.max(0, Math.min(1, (g - a[3]) / (b[3] - a[3] || 1)));
  return [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * t);
};

// trees: as mitralValve() makes them; open: the opening they were built at. Each tree's strands are cut into segments (trunk, branch, twig;
// shared ones once), each kept as a few points along it: `rest` is all of them, and each strand names its segments from the root.
const SPACING = 2.5;   // mm between a segment's points
export function cordData(trees, open) {
  const leaves = [], segments = [], rest = [], uv = [], treeList = [];
  trees.forEach(tree => {
    const tubes = tree.tubes, basal = tree.kind === 'basal';
    // each strand as one line from its root: its own points, after the points it shares with the others
    const lines = tubes.map(t => (t.pre === 0 ? withLength(t.pts, 0) : null));
    const main = tubes.findIndex(t => t.pre === 0);
    const prefix = (line, g) => [...line.filter(q => q[3] < g - 0.05), [...pointAt(line, g), g]];
    // (a branch from the trunk's end, then the second strand of a split branch, which shares the branch's first part)
    const order = tubes.map((t, i) => i).filter(i => i !== main).sort((a, b) => tubes[a].pre - tubes[b].pre);
    for (const i of order) {
      const t = tubes[i];
      const from = t.pre > t.trunk + 0.5 ? lines[tubes.findIndex((o, j) => j !== i && o.branch === t.branch && lines[j])] : lines[main];
      lines[i] = [...prefix(from, t.pre), ...withLength(t.pts, t.pre).slice(1)];
    }
    // where each strand goes in: as far along it as the point of it nearest the insertion
    const insOf = lines.map((line, i) => {
      const end = leafletPoint(tubes[i].end.u, tubes[i].end.v, open);
      let best = line.length - 1, d = 1e9;
      for (let k = Math.floor(line.length / 2); k < line.length; k++) { const x = dist(line[k], end); if (x < d) { d = x; best = k; } }
      return line[best][3];
    });
    const segment = (line, g0, g1) => {
      const n = Math.max(3, Math.ceil((g1 - g0) / SPACING) + 1), first = rest.length / 3;
      for (let k = 0; k < n; k++) rest.push(...pointAt(line, g0 + (g1 - g0) * k / (n - 1)));
      segments.push([first, n, g0, g1]);
      return segments.length - 1;
    };
    const firstSegment = segments.length, first = leaves.length;
    const trunkEnd = tubes[0].trunk, trunk = segment(lines[main], 0, trunkEnd);
    const chains = tubes.map(() => [trunk]);
    for (const b of [...new Set(tubes.map(t => t.branch))]) {
      const members = tubes.map((t, i) => i).filter(i => tubes[i].branch === b);
      if (members.length === 1) { chains[members[0]].push(segment(lines[members[0]], trunkEnd, insOf[members[0]])); continue; }
      const split = tubes[members[0]].split, shared = segment(lines[members[0]], trunkEnd, split);
      for (const i of members) chains[i].push(shared, segment(lines[i], split, insOf[i]));
    }
    tubes.forEach((t, i) => leaves.push([t.end.u, t.end.v, insOf[i], chains[i]]));
    treeList.push({ basal, first, count: tubes.length, firstSegment, segments: segments.length - firstSegment });
    // each vertex: which strand and how far along it
    for (let v = 0; v < tree.position.length / 3; v++) { const limb = tree.where[v * 2]; uv.push(first + limb, tubes[limb].pre + tree.where[v * 2 + 1]); }
  });
  return { motion: { poses: POSES, ref: POSES.indexOf(open), nu: NU, nv: NV, segments, leaves }, trees: treeList, rest: new Float32Array(rest), uv: new Float32Array(uv) };
}
