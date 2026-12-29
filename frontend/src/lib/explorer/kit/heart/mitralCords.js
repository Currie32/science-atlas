// The tendinous cords (step mv-1): from the heads of the two papillary muscles to the leaflets (each muscle serves its half of BOTH
// leaflets), by kind (Lam 1970): rough zone cords that split into about three before the leaflet, two thick strut cords to the underside of
// the anterior leaflet, fan-shaped commissural cords, and basal cords from the wall to the posterior leaflet. Pure and seeded.
//
// Numbers (plans/heart/PLAN-mitral-valve.md): main cords anterolateral 11.7 ± 2.2, posteromedial 9.6 ± 2.0; length to the free edge
// A1, A2, A3 17.5, 19.4, 17.6 mm, P1, P2, P3 13.3, 14.5, 13.3 mm, commissural 13.2 and 15.0 mm (Barry 2023); diameter marginal 0.57, basal
// 0.78, strut 1.27 mm (Zuo 2016). Their places, forks, webs, curves and the slack are ours.
import { createRng } from '../../rng.js';
import { leafletPoint, leafletNormal, leafletThickness, uOfS, uOfP, LEAFLET, profile } from './mitralLeaflets.js';
import { muscleModel, muscleSd } from './mitralMuscles.js';
import { ringPoint, ringOutward, wallDepth } from './mitralRing.js';

export const DIAMETER = { marginal: 0.57, basal: 0.78, strut: 1.27 };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const len = a => Math.hypot(...a);
const unit = a => scl(a, 1 / (len(a) || 1));
const mix = (a, b, t) => add(a, scl(sub(b, a), t));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const UC = LEAFLET.uc;

// the plan of the main cords of one muscle: head 0 (toward the anterior leaflet) or 1 (posterior), what it goes to
function cordPlan(which) {
  const al = which === 'al', s = al ? 1 : -1;
  const A = (segment, sc) => ({ kind: 'rough', leaflet: 'anterior', segment, head: 0, u: uOfS(s * sc, true) });
  const P = (segment, p) => ({ kind: 'rough', leaflet: 'posterior', segment, head: 1, u: uOfP(p) });
  const strut = { kind: 'strut', leaflet: 'anterior', segment: al ? 'A2' : 'A2', head: 0, u: uOfS(s * 0.42, true) };
  const comm = { kind: 'commissural', leaflet: 'both', segment: al ? 'commAL' : 'commPM', head: 1, u: al ? UC : 1 - UC };
  if (al) return [A('A1', 0.86), A('A1', 0.62), A('A1', 0.44), A('A2', 0.27), A('A2', 0.09), P('P1', 0.11), P('P1', 0.18), P('P1', 0.26), P('P2', 0.37), P('P2', 0.46), strut, comm];
  return [A('A3', 0.85), A('A3', 0.63), A('A3', 0.45), A('A2', 0.16), P('P3', 0.79), P('P3', 0.90), P('P2', 0.55), P('P2', 0.64), strut, comm];
}

// where a cord meets a leaflet's ventricular face at (u, v): just outside it, so that the flare sinks into the leaflet but never comes through
function onLeaflet(u, v, open, out = 0.15) {
  const p = leafletPoint(u, v, open), n = leafletNormal(u, v, open), h = leafletThickness(u, v);
  // at the edge a cord comes in from beyond it, running on along the leaflet's own direction
  const edge = v > 0.95 ? unit(sub(leafletPoint(u, 1, open), leafletPoint(u, 0.92, open))) : null;
  return { p: sub(p, scl(n, h / 2 - out)), n: scl(n, -1), edge };   // n: the ventricular normal
}

const bezier = (P, t) => { const m = 1 - t; return add(add(scl(P[0], m * m * m), scl(P[1], 3 * m * m * t)), add(scl(P[2], 3 * m * t * t), scl(P[3], t * t * t))); };
const curve = (P, n) => Array.from({ length: n + 1 }, (_, i) => bezier(P, i / n));
export const polyLength = pts => pts.reduce((s, p, i) => (i ? s + len(sub(p, pts[i - 1])) : 0), 0);

// add a soft bow to a path (the slack of a cord that is not pulled tight)
function bow(pts, dir, amp) {
  const total = polyLength(pts);
  let d = 0;
  return pts.map((p, i) => { if (i) d += len(sub(p, pts[i - 1])); return add(p, scl(dir, amp * Math.sin(Math.PI * d / (total || 1)))); });
}

// radius along a path: flared into both ends
function radii(pts, r, { flareEnd = 0, flareStart = 0 } = {}) {
  const total = polyLength(pts);
  let d = 0;
  return pts.map((p, i) => { if (i) d += len(sub(p, pts[i - 1])); return r * (1 + flareStart * Math.exp(-d / 1.0) + flareEnd * Math.exp(-(total - d) / (flareEnd < 0 ? 1.6 : 0.8))); });
}

// the leaflets as triangles in a grid of cells, to ask whether a stretch of cord goes through one (the last bit before an insertion is where it
// goes in, and does not count)
const NU = 240, NV = 60, CELL = 3;
const colliders = new Map();
export function leafletCollider(open) {
  let hit = colliders.get(open);
  if (hit) return hit;
  const tris = [], grid = new Map();
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => leafletPoint(a / NU, b / NV, open));
    tris.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
  }
  tris.forEach((t, n) => {
    const lo = [0, 1, 2].map(k => Math.floor(Math.min(t[0][k], t[1][k], t[2][k]) / CELL)), hi = [0, 1, 2].map(k => Math.floor(Math.max(t[0][k], t[1][k], t[2][k]) / CELL));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      const key = x + ',' + y + ',' + z;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(n);
    }
  });
  const segTri = (p, q, [a, b, c]) => {
    const d = sub(q, p), e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h);
    if (Math.abs(det) < 1e-10) return false;
    const s = sub(p, a), u = dot(s, h) / det;
    if (u < 0 || u > 1) return false;
    const g = cross(s, e1), v = dot(d, g) / det;
    if (v < 0 || u + v > 1) return false;
    const t = dot(e2, g) / det;
    return t > 0 && t < 1;
  };
  const crosses = (p, q) => {
    const lo = [0, 1, 2].map(k => Math.floor(Math.min(p[k], q[k]) / CELL)), hi = [0, 1, 2].map(k => Math.floor(Math.max(p[k], q[k]) / CELL));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) for (const n of grid.get(x + ',' + y + ',' + z) || []) if (segTri(p, q, tris[n])) return true;
    return false;
  };
  // how many stretches of a path go through a leaflet, not counting its last `end` mm
  const count = (pts, end = 0) => {
    let n = 0;
    const last = pts[pts.length - 1];
    for (let i = 0; i + 1 < pts.length; i++) if (!(end && len(sub(pts[i + 1], last)) < end) && crosses(pts[i], pts[i + 1])) n++;
    return n;
  };
  hit = { count };
  colliders.set(open, hit);
  return hit;
}

export function buildCords(open = 0) {
  const tubes = [], webs = [], cords = [], inserts = [], joints = [];
  const joint = (p, r) => joints.push({ p, r: r * 1.04 });
  const hit = leafletCollider(open);
  const sds = { al: muscleSd(muscleModel('al', open)), pm: muscleSd(muscleModel('pm', open)) };
  const models = { al: muscleModel('al', open), pm: muscleModel('pm', open) };
  // where a cord leaves a head: from the head's tip toward where it is going, the first point outside the muscle, then a hair back in
  const origin = (which, head, toward, rng) => {
    const H = add(models[which].heads[head], [rng.range(-1.2, 1.2), rng.range(-0.8, 0.4), rng.range(-1.2, 1.2)]);
    const dir = unit(sub(toward, H));
    let p = H, i = 0;
    while (sds[which](...p) < -0.15 && i++ < 60) p = add(p, scl(dir, 0.15));
    return sub(p, scl(dir, 0.35));
  };
  // the last of a cord lies on the leaflet and goes into it, thinning
  const buried = (tube, u, v) => {
    const L = profile(u).L, pts = [...tube.pts], r = [...tube.r], at = pts.length - 1, base = r[at];
    [[0.55, 0.45, 0.62], [1.1, 0.8, 0.3], [1.6, 1.0, 0.08]].forEach(([back, sink, thin]) => {
      pts.push(onLeaflet(u, Math.max(0.05, v - back / L), open, 0.3 + sink * 0.45).p);
      r.push(base * thin);
    });
    return { ...tube, pts, r, at };
  };
  const branchPath = (from, ins, rng, sag, approach = 2.2, along = null) => {
    const d = sub(ins.p, from), lead = along ? unit(add(scl(unit(along), 0.75), scl(unit(d), 0.6))) : unit(d);
    const c1 = add(add(from, scl(lead, len(d) * 0.34)), [rng.range(-0.5, 0.5), rng.range(-0.3, 0.4), rng.range(-0.5, 0.5)]);
    const side = [rng.range(-0.3, 0.3), 0, rng.range(-0.3, 0.3)], amp = sag * rng.range(0.6, 1.1);
    let best, worst = 1e9;
    for (const [k, b] of [[1, 1], [1.5, 1], [2.2, 0.5], [1.2, 0], [3, 0.3], [4, 0]]) {
      const a = approach * k;
      const c2 = ins.edge
        ? add(add(ins.p, add(scl(ins.edge, a), scl(ins.n, a * 0.12))), side)
        : add(add(ins.p, scl(ins.n, a * 0.45)), add(side, [0, -a, 0]));
      let pts = curve([from, c1, c2, ins.p], 14);
      pts = bow(pts, unit([ins.n[0], -0.7, ins.n[2]]), amp * b);
      const n = hit.count(pts, 0.9);
      if (n < worst) { best = pts; worst = n; }
      if (!n) break;
    }
    return best;
  };
  for (const which of ['al', 'pm']) {
    cordPlan(which).forEach((c, ci) => {
      const rng = createRng(`mitral-cord-${which}-${ci}`);
      const side = c.u > 0.5 ? c.u - 1 : c.u;
      const at = (du, v) => onLeaflet(c.u + du, v, open);
      const tip = c.kind === 'commissural' ? at(0, 0.98) : c.kind === 'strut' ? at(0, 0.64) : at(0, 1);
      const closedTip = c.kind === 'commissural' ? onLeaflet(c.u, 0.98, 0) : c.kind === 'strut' ? onLeaflet(c.u, 0.64, 0) : onLeaflet(c.u, 1, 0);
      const O = origin(which, c.head, tip.p, rng);
      // how long the cord is: from the head to the edge of the closed valve, when it is pulled straight (heads at closed)
      const Hc = muscleModel(which, 0).heads[c.head], taut = len(sub(closedTip.p, Hc));
      const now = len(sub(tip.p, O)), slack = Math.max(0, taut - now);
      const sag = Math.min(1.7, Math.sqrt(0.375 * now * slack));
      const thick = c.kind === 'strut' ? DIAMETER.strut / 2 : c.kind === 'commissural' ? 0.5 : DIAMETER.marginal / 2 * 1.55 * rng.range(0.82, 1.18);
      const f = c.kind === 'strut' ? rng.range(0.66, 0.72) : c.kind === 'commissural' ? rng.range(0.38, 0.45) : rng.range(0.42, 0.62);
      let fork = mix(O, tip.p, f);
      // a strut cord goes under the free edge to the underside of the leaflet
      if (c.kind === 'strut') fork = add(add(tip.p, scl(tip.n, 5)), [0, -6.5, 0]);
      fork = add(fork, [rng.range(-0.8, 0.8), rng.range(-0.9, 0.4), rng.range(-0.8, 0.8)]);
      const j1 = [rng.range(-0.5, 0.5), rng.range(-0.3, 0.7), rng.range(-0.5, 0.5)], j2 = [rng.range(-0.5, 0.5), 0, rng.range(-0.5, 0.5)];
      let trunk;
      for (const [back, b] of [[0, 1], [0, 0], [0.15, 0], [0.3, 0]]) {   // if it goes through a leaflet: less slack, then fork sooner
        const fk0 = mix(fork, O, back);
        const ahead = unit(sub(tip.p, fk0));
        trunk = curve([O, add(mix(O, fk0, 0.35), j1), add(sub(fk0, scl(ahead, len(sub(fk0, O)) * 0.3)), j2), fk0], 12);
        trunk = bow(trunk, unit([ringOutward(c.u)[0], -0.5, ringOutward(c.u)[2]]), sag * 0.45 * b);
        if (!hit.count(trunk)) break;
      }
      const fk = trunk[trunk.length - 1];
      tubes.push({ pts: trunk, r: radii(trunk, thick, { flareStart: 1.1 }).map((r, i) => r * (1 - 0.22 * Math.max(0, (i / (trunk.length - 1) - 0.6) / 0.4))), sides: 7, muscle: which });
      joint(fk, thick * 0.76);
      // the branches
      let targets;
      if (c.kind === 'rough') {
        const w = () => rng.range(-0.006, 0.006);
        targets = [[w(), 1, DIAMETER.marginal / 2 * rng.range(0.9, 1.15)], [rng.range(0.006, 0.013), rng.range(0.85, 0.9), DIAMETER.marginal / 2 * rng.range(0.8, 1.05)], [-rng.range(0.006, 0.013), rng.range(0.72, 0.8), DIAMETER.marginal / 2 * rng.range(0.85, 1.15)]];
      } else if (c.kind === 'strut') {
        targets = [[-0.008, 0.66, 0.4], [0.003, 0.62, 0.42], [0.011, 0.69, 0.36]];
      } else {
        const s = which === 'al' ? 1 : -1;
        targets = [[0.004 * s, 1, 0.24], [-0.016 * s, 0.93, 0.2], [-0.006 * s, 0.98, 0.22], [0.016 * s, 0.92, 0.19]];
      }
      let marginal = null;
      const paths = [];
      targets.forEach(([du, v, r], bi) => {
        const ins = at(du, v), split = c.kind === 'rough' && bi < 2 && rng.chance(0.6);
        const path = branchPath(fk, ins, rng, sag * (c.kind === 'strut' ? 0.2 : 0.5), c.kind === 'strut' ? 1.6 : 2.2, sub(fk, trunk[trunk.length - 2]));
        paths.push({ path, r });
        if (bi === 0) marginal = path;
        if (!split) { tubes.push(buried({ pts: path, r: radii(path, r, { flareEnd: -0.42, flareStart: 0.45 }), sides: 6, muscle: which, ins: true }, c.u + du, v)); inserts.push({ u: c.u + du, v, side: side >= 0 ? 1 : -1, kind: c.kind, r }); return; }
        const cut = 7 + Math.floor(rng.next() * 3), stem = path.slice(0, cut + 1);
        const forks = [-1, 1].map(s => {
          const du2 = du + s * rng.range(0.003, 0.007), v2 = Math.max(0.7, Math.min(1, v + (s > 0 ? 0 : -rng.range(0, 0.05)))), ins2 = at(du2, v2);
          return { du2, v2, path: branchPath(stem[stem.length - 1], ins2, rng, sag * 0.2, 1.4, sub(stem[stem.length - 1], stem[stem.length - 2])) };
        });
        // a split that would take a strand through a leaflet is left whole
        if (forks.some(f => hit.count(f.path, 0.9))) { tubes.push(buried({ pts: path, r: radii(path, r, { flareEnd: -0.42, flareStart: 0.45 }), sides: 6, muscle: which, ins: true }, c.u + du, v)); inserts.push({ u: c.u + du, v, side: side >= 0 ? 1 : -1, kind: c.kind, r }); return; }
        tubes.push({ pts: stem, r: radii(stem, r, { flareStart: 0.45 }), sides: 6, muscle: which });
        joint(stem[stem.length - 1], r * 0.82);
        for (const f of forks) {
          tubes.push(buried({ pts: f.path, r: radii(f.path, r * 0.72, { flareEnd: -0.38, flareStart: 0.3 }), sides: 5, muscle: which, ins: true }, c.u + f.du2, f.v2));
          inserts.push({ u: c.u + f.du2, v: f.v2, side: side >= 0 ? 1 : -1, kind: c.kind, r: r * 0.72 });
        }
      });
      // a thin web where the branches leave the trunk
      const a = paths[0].path, b = paths[Math.min(1, paths.length - 1)].path;
      webs.push({ a: a.slice(0, 4), b: b.slice(0, 4), muscle: which });
      cords.push({ muscle: which, kind: c.kind, leaflet: c.leaflet, segment: c.segment, u: c.u, head: c.head, taut: taut + 0, drawn: polyLength(trunk) + polyLength(marginal), trunk, marginal });
    });
  }
  // the basal cords: from the cut wall under the posterior ring to the base of the posterior leaflet
  [0.22, 0.33, 0.45, 0.56, 0.67, 0.79].forEach((p, i) => {
    const rng = createRng(`mitral-basal-${i}`);
    const u = uOfP(p + rng.range(-0.02, 0.02)), R = ringPoint(u), out = ringOutward(u);
    const from = add(R, add(scl(out, 1.1), [0, -(wallDepth(u) - 1.6), 0]));
    const ins = onLeaflet(u + rng.range(-0.008, 0.008), rng.range(0.2, 0.3), open);
    const fk = add(mix(from, ins.p, 0.55), [rng.range(-0.5, 0.5), rng.range(-0.3, 0.3), rng.range(-0.5, 0.5)]);
    const stem = curve([from, add(mix(from, fk, 0.33), [0, -0.3, 0]), add(mix(from, fk, 0.66), [0, -0.3, 0]), fk], 8);
    tubes.push({ pts: stem, r: radii(stem, DIAMETER.basal / 2, { flareStart: 0.6 }), sides: 6, basal: true });
    joint(fk, DIAMETER.basal / 2);
    [[-0.006, 0.02], [0.007, -0.03]].forEach(([du, dv]) => {
      const v = Math.max(0.15, 0.26 + dv), t = onLeaflet(u + du, v, open);
      const path = curve([fk, mix(fk, t.p, 0.35), add(t.p, scl(t.n, 1.0)), t.p], 8);
      tubes.push(buried({ pts: path, r: radii(path, DIAMETER.basal / 2 * 0.7, { flareEnd: -0.3 }), sides: 5, basal: true, ins: true }, u + du, v));
      inserts.push({ u: u + du, v, side: 1, kind: 'basal', r: 0.27 });
    });
    cords.push({ muscle: null, kind: 'basal', leaflet: 'posterior', segment: 'basal', u, taut: polyLength(stem) + len(sub(ins.p, fk)), drawn: polyLength(stem) + len(sub(ins.p, fk)), trunk: stem });
  });
  return { tubes, webs, cords, inserts, joints };
}
