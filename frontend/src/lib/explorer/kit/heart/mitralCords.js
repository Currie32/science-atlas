// The tendinous cords (steps mv-1, mv-1b): from the heads of the two papillary muscles to the leaflets (each muscle serves its half of BOTH
// leaflets), by kind (Lam 1970): rough zone cords that split into about three before the leaflet, two thick strut cords to the underside of
// the anterior leaflet, fan-shaped commissural cords, and basal cords from the wall to the posterior leaflet. Each cord grows out of a pale
// tendon cap on its muscle (the caps are part of the muscle's surface) and arrives at the leaflet flat: it lies down on its ventricular face,
// and goes into the ridge of the leaflet's own surface that carries its fibres on (mitralRelief.js). This file makes their lines and radii
// (the tubes, and which cord's tree each belongs to); mitralCordMesh.js makes the surfaces. Pure and seeded.
//
// Numbers (plans/heart/PLAN-mitral-valve.md): main cords anterolateral 11.7 ± 2.2, posteromedial 9.6 ± 2.0; length to the free edge
// A1, A2, A3 17.5, 19.4, 17.6 mm, P1, P2, P3 13.3, 14.5, 13.3 mm, commissural 13.2 and 15.0 mm (Barry 2023); diameter marginal 0.57 ± 0.11,
// basal 0.78 ± 0.18, strut 1.27 ± 0.27 mm (Zuo 2016). Their places, forks, webs, curves, caps and the slack are ours.
import { createRng } from '../../rng.js';
import { leafletPoint, leafletLength, uOfS, uOfP, LEAFLET } from './mitralLeaflets.js';
import { muscleModel, muscleSd } from './mitralMuscles.js';
import { ringPoint, ringOutward } from './mitralRing.js';
import { theta, ringAt, wallPoint } from './ventricleShape.js';
import { faceFrame, sub, add, scl, len, unit, mix, cross, dot, insertPoints } from './mitralSurface.js';

export const DIAMETER = { marginal: 0.57, basal: 0.78, strut: 1.27 };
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

const bezier = (P, t) => { const m = 1 - t; return add(add(scl(P[0], m * m * m), scl(P[1], 3 * m * m * t)), add(scl(P[2], 3 * m * t * t), scl(P[3], t * t * t))); };
const curve = (P, n) => Array.from({ length: n + 1 }, (_, i) => bezier(P, i / n));
export const polyLength = pts => pts.reduce((s, p, i) => (i ? s + len(sub(p, pts[i - 1])) : 0), 0);

// add a soft bow to a path (the slack of a cord that is not pulled tight)
function bow(pts, dir, amp) {
  const total = polyLength(pts);
  let d = 0;
  return pts.map((p, i) => { if (i) d += len(sub(p, pts[i - 1])); return add(p, scl(dir, amp * Math.sin(Math.PI * d / (total || 1)))); });
}
// a little irregular waviness, none at the two ends
function wave(pts, rng, amp) {
  const total = polyLength(pts), a = [rng.range(-1, 1), rng.range(-0.4, 0.4), rng.range(-1, 1)], k = rng.range(1.4, 2.6), ph = rng.next() * 6;
  let d = 0;
  return pts.map((p, i) => { if (i) d += len(sub(p, pts[i - 1])); const t = d / (total || 1); return add(p, scl(a, amp * Math.sin(Math.PI * t) * Math.sin(k * Math.PI * t + ph))); });
}

// radius along a path: thicker where it grows out (flareStart)
function radii(pts, r, flareStart = 0, reach = 1.0) {
  let d = 0;
  return pts.map((p, i) => { if (i) d += len(sub(p, pts[i - 1])); return r * (1 + flareStart * Math.exp(-d / reach)); });
}

// a tube of the cords: points, radius, flatness, width direction (near the leaflet) and how much it counts
const tube = (pts, r, more = {}) => ({ pts, r, e: pts.map(() => 1.2), major: pts.map(() => null), w: pts.map(() => 0), ...more });
// a branch starts as thick as what it grows out of and thins to its own radius over some millimetres, so that a fork splays
function splay(path, from, reach = 2.0) {
  let d = 0;
  const r = path.r.map((r, i) => { if (i) d += len(sub(path.pts[i], path.pts[i - 1])); return from + (r - from) * smooth01(d / reach); });
  return { ...path, r };
}
const smooth01 = x => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
// join two pieces of one cord into one tube (b starts where a ends); the radius blends over the first millimetre or so of b
function join(a, b) {
  let d = 0;
  const from = a.r[a.r.length - 1];
  const rb = b.r.map((r, i) => { if (i) d += len(sub(b.pts[i], b.pts[i - 1])); const t = Math.min(1, d / 1.6); return from + (r - from) * t; });
  return {
    ...b, pts: [...a.pts, ...b.pts.slice(1)], r: [...a.r, ...rb.slice(1)], e: [...a.e, ...b.e.slice(1)], major: [...a.major, ...b.major.slice(1)], w: [...a.w, ...b.w.slice(1)],
    free: b.free === undefined ? undefined : a.pts.length - 1 + b.free,
  };
}

export function buildCords(open = 0) {
  const tubes = [], cords = [], arrivals = [], caps = { al: [], pm: [] };
  const hit = leafletCollider(open);
  const models = { al: muscleModel('al', open), pm: muscleModel('pm', open) };
  const sds = { al: muscleSd(models.al), pm: muscleSd(models.pm) };
  // where a cord leaves a head: from inside the head's dome, out toward where it is going, to the surface
  const origin = (which, head, toward, rng) => {
    const m = models[which], H = m.heads[head], axis = unit(sub(H, m.fork));
    let from = add(H, add(scl(axis, -2.2), [rng.range(-1.5, 1.5), rng.range(-0.5, 0.3), rng.range(-1.5, 1.5)]));
    for (let k = 0; k < 4 && sds[which](...from) > -0.4; k++) from = mix(from, add(H, scl(axis, -3.2)), 0.5);
    const d = unit(add(scl(unit(sub(toward, from)), 0.8), scl(axis, 0.7)));
    let p = from, i = 0;
    while (sds[which](...p) < 0 && i++ < 90) p = add(p, scl(d, 0.12));
    return { at: p, dir: d };
  };

  // The last of a cord lies on the leaflet: it comes in along the ventricular face from below, flattens and widens there and sinks into it.
  // Returns the path from `from` (the fork) to the insertion at (u, v), and records the arrival for mitralRelief.js.
  const arrive = (from, u, v, rng, o) => {
    // it touches the face at least a millimetre in from the free edge, so that its fibres have leaflet to run into
    if (o.kind !== 'basal') v = Math.min(v, 1 - 0.9 / leafletLength(u));
    const frame = faceFrame(u, v, open, []);
    const F = o.foot, r = o.r;
    // the cord comes from the free edge and runs on toward the ring; a basal cord comes from the wall behind the ring and runs the other way
    const way = o.kind === 'basal' ? -1 : 1, lay = (y, lift) => frame.at(0, way * y, lift);
    // the foot: the cord comes down onto the face and goes into the ridge it raises there (mitralRelief.js), its own height falling until it
    // is inside it
    const FOOT = [[-1, 1.2, 1.0, 1.2], [-0.7, 0.7, 1.0, 1.4], [-0.45, 0.28, 1.0, 1.8], [-0.2, -0.02, 0.9, 2.3], [0.1, -0.42, 0.65, 2.6]];
    const at = FOOT.map(([y, lift]) => lay(y * F, lift * r)), A = at[0];
    const tin = unit(sub(lay(-F + 0.35, r * 1.3).p, A.p)), n = A.n;
    const d = sub(A.p, from), lead = o.along ? unit(add(scl(unit(o.along), 0.75), scl(unit(d), 0.6))) : unit(d);
    const c1 = add(add(from, scl(lead, len(d) * 0.34)), [rng.range(-0.5, 0.5), rng.range(-0.3, 0.4), rng.range(-0.5, 0.5)]);
    const side = [rng.range(-0.3, 0.3), 0, rng.range(-0.3, 0.3)], amp = o.sag * rng.range(0.6, 1.1);
    let best, worst = 1e9;
    for (const [k, b] of [[1, 1], [1.5, 1], [2.2, 0.5], [1.2, 0], [0.6, 0], [3, 0.3], [4, 0]]) {
      const a = o.approach * k;
      const c2 = add(add(A.p, add(scl(tin, -a), scl(n, a * 0.25))), side);
      let pts = curve([from, c1, c2, A.p], 14);
      pts = bow(wave(pts, createRng(`mitral-wave-${u.toFixed(4)}`), o.kind === 'commissural' ? 0.2 : 0.14), unit([n[0], -0.7, n[2]]), amp * b);
      const count = hit.count(pts, 0.5);
      if (count < worst) { best = pts; worst = count; }
      if (!count) break;
    }
    const along = frame.across;
    const out = {
      pts: [...best, ...at.slice(1).map(q => q.p)],
      r: [...radii(best, r, o.flare ?? 0.45), ...FOOT.slice(1).map(q => r * q[2])],
      e: [...best.map((p, i) => 1.2 + 0.3 * Math.max(0, i / (best.length - 1) - 0.7) / 0.3), ...FOOT.slice(1).map(q => q[3])],
      major: [...best.map(() => along), ...at.slice(1).map(() => along)],
      w: [...best.map((p, i) => Math.max(0, i / (best.length - 1) - 0.6) / 0.4), ...at.slice(1).map(() => 1)],
      free: best.length - 1, ins: true, end: { u, v },
    };
    arrivals.push({ u, v, r, kind: o.kind, muscle: o.muscle, foot: F, feet: FOOT.map(([y, lift, k, e]) => ({ y: y * F, lift: lift * r, r: r * k, e })), seed: `${o.muscle}-${o.kind}-${u.toFixed(4)}-${v.toFixed(3)}` });
    return out;
  };

  for (const which of ['al', 'pm']) {
    cordPlan(which).forEach((c, ci) => {
      const rng = createRng(`mitral-cord-${which}-${ci}`);
      const tipV = c.kind === 'commissural' ? 0.98 : c.kind === 'strut' ? 0.64 : 1;
      const tip = faceFrame(c.u, tipV, open, []);
      const closedTip = faceFrame(c.u, tipV, 0, []).origin;
      const O = origin(which, c.head, tip.origin, rng);
      // how long the cord is: from the head to the edge of the closed valve, when it is pulled straight (heads at closed)
      const Hc = muscleModel(which, 0).heads[c.head], taut = len(sub(closedTip, Hc));
      const now = len(sub(tip.origin, O.at)), slack = Math.max(0, taut - now);
      const sag = Math.min(1.7, Math.sqrt(0.375 * now * slack)) * (c.kind === 'commissural' ? 0.5 : 1);
      const size = rng.range(0.72, 1.3);
      const thick = c.kind === 'strut' ? 0.66 * rng.range(0.93, 1.1) : (c.kind === 'commissural' ? 0.36 : 0.35) * size;
      // the cap: a low pale mound on the head (part of the muscle's surface); the cord's own tree takes it into its field, so the two are one
      caps[which].push({ a: add(O.at, scl(O.dir, -3.8)), b: add(O.at, scl(O.dir, 1.1)), ra: 1.35 + thick, rb: thick * 1.2 + 0.08 });
      const P0 = add(O.at, scl(O.dir, -0.9));
      const f = c.kind === 'strut' ? rng.range(0.66, 0.72) : c.kind === 'commissural' ? rng.range(0.28, 0.34) : rng.range(0.42, 0.62);
      let fork = mix(O.at, tip.origin, f);
      // a strut cord goes under the free edge to the underside of the leaflet
      if (c.kind === 'strut') fork = add(add(tip.origin, scl(tip.normal, 5)), [0, -6.5, 0]);
      fork = add(fork, [rng.range(-0.8, 0.8), rng.range(-0.9, 0.4), rng.range(-0.8, 0.8)]);
      const j2 = [rng.range(-0.5, 0.5), 0, rng.range(-0.5, 0.5)];
      let trunk;
      for (const [back, b] of [[0, 1], [0, 0], [0.15, 0], [0.3, 0]]) {   // if it goes through a leaflet: less slack, then fork sooner
        const fk0 = mix(fork, O.at, back);
        const ahead = unit(sub(tip.origin, fk0));
        trunk = curve([P0, add(O.at, scl(O.dir, 2.4)), add(sub(fk0, scl(ahead, len(sub(fk0, O.at)) * 0.3)), j2), fk0], 14);
        trunk = bow(wave(trunk, createRng(`mitral-trunk-${which}-${ci}`), 0.2), unit([ringOutward(c.u)[0], -0.5, ringOutward(c.u)[2]]), sag * 0.45 * b);
        if (!hit.count(trunk)) break;
      }
      const fk = trunk[trunk.length - 1], trunkLength = polyLength(trunk);
      // the cord swells into its cap, so that the two are one rising shape
      const tree = cords.length, root = { at: O.at, thick };
      const stemTube = tube(trunk, radii(trunk, thick, 1.2, 1.5).map((r, i) => r * (1 - 0.08 * Math.max(0, (i / (trunk.length - 1) - 0.6) / 0.4))), { muscle: which, kind: c.kind, tree, root });
      // the branches
      let targets;
      const br = () => (c.kind === 'commissural' ? 0.215 : 0.255) * size * rng.range(0.85, 1.2);
      if (c.kind === 'rough') {
        const w = () => rng.range(-0.006, 0.006);
        targets = [[w(), 1, br() * 1.1], [rng.range(0.006, 0.013), rng.range(0.85, 0.9), br()], [-rng.range(0.006, 0.013), rng.range(0.72, 0.8), br()]];
      } else if (c.kind === 'strut') {
        targets = [[-0.008, 0.66, 0.5], [0.003, 0.62, 0.54], [0.011, 0.69, 0.45]];
      } else {
        const s = which === 'al' ? 1 : -1;
        targets = [[0.01 * s, 1, br() * 1.1], [-0.021 * s, 0.94, br()], [-0.012 * s, 0.98, br()], [0.022 * s, 0.93, br() * 0.9]];
      }
      let marginal = null, first = null;
      const paths = [];
      targets.forEach(([du, v, r], bi) => {
        const u = c.u + du, split = c.kind === 'rough' && bi < 2 && rng.chance(0.6);
        const F = c.kind === 'strut' ? 3.4 : rng.range(1.9, 2.7);
        const before = arrivals.length;
        const path = arrive(fk, u, v, rng, { r, sag: sag * (c.kind === 'strut' ? 0.2 : c.kind === 'commissural' ? 0.6 : 0.5), approach: c.kind === 'strut' ? 1.6 : c.kind === 'commissural' ? 0.6 : 2.0, along: sub(fk, trunk[trunk.length - 2]), foot: F, kind: c.kind, muscle: which });
        let main = path, split_ = null;
        if (split) {
          const cut = 6 + Math.floor(rng.next() * 3), stem = path.pts.slice(0, cut + 1);
          const forks = [-1, 1].map(s => {
            const du2 = du + s * rng.range(0.003, 0.007), v2 = Math.max(0.7, Math.min(1, v + (s > 0 ? 0 : -rng.range(0, 0.05))));
            return { du2, v2, path: arrive(stem[stem.length - 1], c.u + du2, v2, rng, { r: r * 0.76, sag: sag * 0.2, approach: 1.3, along: sub(stem[stem.length - 1], stem[stem.length - 2]), foot: rng.range(1.4, 2.0), kind: c.kind, muscle: which, flare: 0.25 }) };
          });
          // a split that would take a strand through a leaflet is left whole
          if (forks.some(f => hit.count(f.path.pts.slice(0, f.path.free + 1), 0.5))) arrivals.length = before + 1;
          else {
            arrivals.splice(before, 1);   // the whole path was only needed for its stem
            const stemPart = tube(stem, path.r.slice(0, cut + 1));
            main = join(stemPart, forks[0].path);
            split_ = trunkLength + polyLength(stem);
            tubes.push({ ...splay(forks[1].path, path.r[cut] * 0.95, 1.4), muscle: which, kind: c.kind, tree, pre: split_, branch: bi, split: split_, trunk: trunkLength });
          }
        }
        paths.push({ path, r });
        if (bi === 0) {
          // as far as the insertion itself (between the foot's fourth and fifth points)
          marginal = [...path.pts.slice(0, path.free + 4), mix(path.pts[path.free + 3], path.pts[path.free + 4], 0.67)]; first = join(stemTube, main); tubes.push({ ...first, muscle: which, kind: c.kind, tree, root, pre: 0, branch: 0, split: split_, trunk: trunkLength }); } else tubes.push({ ...splay(main, stemTube.r[stemTube.r.length - 1] * 0.9), muscle: which, kind: c.kind, tree, pre: trunkLength, branch: bi, split: split_, trunk: trunkLength });
      });
      cords.push({ muscle: which, kind: c.kind, leaflet: c.leaflet, segment: c.segment, u: c.u, head: c.head, taut: taut + 0, drawn: polyLength(trunk) - 0.9 + polyLength(marginal), trunk, marginal });
    });
  }
  // the basal cords: from the ventricle's wall under the posterior ring to the base of the posterior leaflet
  [0.22, 0.33, 0.45, 0.56, 0.67, 0.79].forEach((p, i) => {
    const rng = createRng(`mitral-basal-${i}`);
    const u = uOfP(p + rng.range(-0.02, 0.02)), R = ringPoint(u);
    // (on the wall's face under the ring, its foot a little inside it)
    const angle = theta(R[0], R[2]), from = wallPoint(angle, ringAt(angle).top + 8.5 + rng.range(-1, 1.5), 0.5);
    const to = faceFrame(u, 0.26, open, []).origin;
    const fk = add(mix(from, to, 0.45), [rng.range(-0.5, 0.5), rng.range(-0.3, 0.3), rng.range(-0.5, 0.5)]);
    const stem = curve([from, add(mix(from, fk, 0.33), [0, -0.5, 0]), add(mix(from, fk, 0.66), [0, -0.5, 0]), fk], 10);
    // a spreading root on the wall
    const tree = cords.length;
    const size = rng.range(0.85, 1.15), stemTube = tube(stem, radii(stem, 0.41 * size, 1.0, 0.9), { muscle: null, kind: 'basal', basal: true, tree });
    // (no wider than the cut wall it grows out of: the rounded foot must stay inside it)
    stemTube.e = stem.map((p, i) => 1.2 + 0.3 * Math.exp(-i / 2.0));
    let marginal = null;
    const paths = [[-0.006, 0.02], [0.007, -0.03]].map(([du, dv]) => {
      const v = Math.max(0.17, 0.27 + dv);
      return arrive(fk, u + du, v, rng, { r: 0.33 * size, sag: 0.3, approach: 1.1, along: sub(fk, stem[stem.length - 2]), foot: rng.range(1.5, 2.0), kind: 'basal', muscle: 'wall', flare: 0.2 });
    });
    paths.forEach((path, k) => {
      const trunkLength = polyLength(stem), more = { muscle: null, kind: 'basal', basal: true, tree, branch: k, split: null, trunk: trunkLength };
      if (!k) { marginal = path.pts; tubes.push({ ...join(stemTube, path), ...more, pre: 0 }); } else tubes.push({ ...splay(path, stemTube.r[stemTube.r.length - 1] * 0.9, 1.6), ...more, pre: trunkLength });
    });
    cords.push({ muscle: null, kind: 'basal', leaflet: 'posterior', segment: 'basal', u, taut: polyLength(stem) + len(sub(to, fk)), drawn: polyLength(stem) + polyLength(marginal), trunk: stem });
  });
  return { tubes, cords, arrivals, caps, inserts: arrivals, points: insertPoints(arrivals, open) };
}
