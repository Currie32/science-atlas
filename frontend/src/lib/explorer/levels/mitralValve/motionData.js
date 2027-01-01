// What motion.js needs to move the baked leaflets and cords (step mv-3a), made with the generator at bake time (Node only): the leaflets'
// middle surface at eight openings, and each cord's strands (their centre lines, where they fork, where they go in) and each vertex's place
// on them.
import { leafletPoint, wrapU, smooth, isAnterior, commissureDistance, LEAFLET } from '../../kit/heart/mitralLeaflets.js';

export const POSES = [0, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 1];
export const NU = 72, NV = 17;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const UC = LEAFLET.uc, OPEN_BUILT = 0.35;
const STEP = 0.8;   // mm between the samples of a centre line

// Where the cords hold the leaflets the table gives way to them, for the cords keep their length (our figures, from the cords as built):
// the basal cords hold the base of the posterior leaflet a little down as the valve shuts, and the cords of the posteromedial side keep that
// side from opening quite as far as the rest.
const BASE_HOLD = 0.4, SIDE_HOLD = 0.3;
const bell = (x, at, w) => Math.exp(-(((x - at) / w) ** 2));
// When shut the two rough zones are pressed a little toward each other (along x, front to back), so that no slit is left between them.
export const PRESS = 0.18;   // mm each
export function leafPoint(u, v, open, built = OPEN_BUILT) {
  if (open > built) {
    const off = Math.abs(((u - 0.82) % 1 + 1.5) % 1 - 0.5);
    return leafletPoint(u, v, built + (open - built) * (1 - SIDE_HOLD * bell(off, 0, 0.1)));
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

// trees: as mitralValve() makes them; open: the opening they were built at
export function cordData(trees, open) {
  const leaves = [], nodes = [], treeList = [], path = [], uv = [];
  trees.forEach((tree, ti) => {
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
    const first = leaves.length, ids = tubes.map((t, i) => first + i);
    const root = lines[main][0], rootG = basal ? 0 : 0.9;
    const mean = list => list.reduce((s, i) => s + insOf[i], 0) / list.length;
    // where each strand goes in: as far along it as the point of it nearest the insertion
    const insOf = lines.map((line, i) => {
      const end = leafletPoint(tubes[i].end.u, tubes[i].end.v, open);
      let best = line.length - 1, d = 1e9;
      for (let k = Math.floor(line.length / 2); k < line.length; k++) { const x = dist(line[k], end); if (x < d) { d = x; best = k; } }
      return line[best][3];
    });
    const node = (a, parent, members) => { nodes.push([a, mean(members), parent, members.map(i => first + i), ti]); return nodes.length - 1; };
    const chains = tubes.map(() => []);
    const all = tubes.map((t, i) => i), trunkEnd = tubes[0].trunk;
    const trunk = node(rootG, -1, all);
    for (const i of all) chains[i].push([trunk, trunkEnd]);
    for (const b of [...new Set(tubes.map(t => t.branch))]) {
      const members = all.filter(i => tubes[i].branch === b), split = tubes[members[0]].split;
      if (members.length === 1) { const n = node(trunkEnd, trunk, members); chains[members[0]].push([n, 1e9]); continue; }
      const shared = node(trunkEnd, trunk, members);
      for (const i of members) { chains[i].push([shared, split]); const n = node(split, shared, [i]); chains[i].push([n, 1e9]); }
    }
    // the samples of each strand
    lines.forEach((line, i) => {
      const total = line[line.length - 1][3], count = Math.ceil(total / STEP) + 1, start = path.length / 4;
      for (let k = 0; k < count; k++) { const g = (k / (count - 1)) * total; path.push(...pointAt(line, g), g); }
      leaves.push([tubes[i].end.u, tubes[i].end.v, insOf[i], start, count, chains[i]]);
    });
    // the way it bows when it is slack: down and in toward the long axis, square to the line from its root to its insertions
    const end = [0, 1, 2].map(k => tubes.reduce((s, t) => s + leafletPoint(t.end.u, t.end.v, open)[k], 0) / tubes.length);
    const chord = unit([0, 1, 2].map(k => end[k] - root[k])), mid = [0, 1, 2].map(k => (end[k] + root[k]) / 2), in_ = unit([-mid[0], 0, -mid[2]]);
    const want = [0.8 * in_[0], -0.6, 0.8 * in_[2]], dot = want[0] * chord[0] + want[1] * chord[1] + want[2] * chord[2];
    treeList.push([root[0], root[1], root[2], ...unit(want.map((x, k) => x - dot * chord[k]))]);
    // each vertex: which strand and how far along it
    for (let v = 0; v < tree.position.length / 3; v++) { const limb = tree.where[v * 2]; uv.push(ids[limb], tubes[limb].pre + tree.where[v * 2 + 1]); }
  });
  return { motion: { poses: POSES, ref: POSES.indexOf(open), nu: NU, nv: NV, leaves, nodes, trees: treeList }, cordPath: new Float32Array(path), uv: new Float32Array(uv) };
}
