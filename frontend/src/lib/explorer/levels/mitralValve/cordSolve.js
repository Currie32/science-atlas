// Where the cords' points are at moments of the beat (step mv-3a), worked out at bake time (Node only). Each tree of cords is a chain of
// particles: the root is carried with the wall or muscle (warp.js), each end with its place on a leaflet. Every moment starts from the drawn
// shape carried with those ends, in which a slack strand takes up its slack in one bow (and stands at most a little short); then the segments
// keep their lengths, fold no more sharply than drawn, and are pushed out of the leaflets and the wall. Each moment is worked out from the
// drawn cords alone, so that the beat closes on itself. No randomness.
import { warp, chamberRadius } from '../../kit/heart/warp.js';
import { beat } from '../../kit/heart/beat.js';
import { isAnterior } from '../../kit/heart/mitralLeaflets.js';
import { leafletSurface } from './motion.js';

// closer together where the leaflets move fast
export const KNOTS = [0, 38, 90, 150, 220, 280, 324, 380, 424, 445, 462, 471, 480, 500, 525, 555, 590, 625, 660, 693, 760, 822, 852, 882, 917];
const ITERATIONS = 200, PULL = 0.004, SMOOTH = 0.35;
const CLEAR = 1.3;          // mm from a leaflet's middle surface: half its thickness and the cord
const NEAR_END = 5;         // mm along the cord: nearer its insertion than this, it may come as close as it goes in
const RIM = 1.7;              // mm: round the leaflet's free edge
const WALL = 0.8;           // mm inside the compact wall
const OUT = 1, SHORT = 0.965;   // the sag leans this much away from the long axis; the most a slack cord may stand short (unseen; a kink would be seen)
const DOWN = 0.6;             // and a little toward the tip
const BEND = 1;          // a slack cord curves gently: two segments in a row keep this share of the drawn span of their far ends
const STEP = 0.04;          // mm at most that one round pushes a point (a bigger jump would tear the cord's lengths)

// the wall's inner radius at height y at a moment (the still wall's, carried by the warp)
function wallAt(s) {
  const line = [];
  for (let h = 0; h <= 97; h += 1) { const p = warp([chamberRadius(h), -h, 0], s); line.push([p[1], p[0]]); }
  line.sort((a, b) => a[0] - b[0]);
  return y => {
    if (y <= line[0][0]) return line[0][1];
    let i = 0;
    while (i < line.length - 2 && line[i + 1][0] < y) i++;
    const [y0, r0] = line[i], [y1, r1] = line[i + 1];
    return r0 + (r1 - r0) * Math.min(1, (y - y0) / (y1 - y0 || 1));
  };
}

// data: cordData()'s result; -> { table: Float32Array (moments x points x 3, mm), knots }
export function solveCords({ motion, trees, rest }, leafTable) {
  const { segments, leaves } = motion, S = leafletSurface(motion, leafTable), { nu, nv, surf, surf0, D, R, F, F0, cell, at } = S, NN = nu * nv;
  // particles: one for each point of the segments, but where segments join they are the same one
  const index = new Int32Array(rest.length / 3), at3 = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]];
  const P = [], edges = [], parts = [];   // rest places, [a, b, length], and for each tree its ranges
  for (const T of trees) {
    const first = P.length, e0 = edges.length;
    const ends = new Map();   // segment -> the particle at its far end
    const parent = new Map();
    for (let l = T.first; l < T.first + T.count; l++) leaves[l][3].forEach((s, k, chain) => parent.set(s, k ? chain[k - 1] : -1));
    for (let s = T.firstSegment; s < T.firstSegment + T.segments; s++) {
      const [start, n] = segments[s], up = parent.get(s);
      for (let k = 0; k < n; k++) {
        const p = up >= 0 && k === 0 ? ends.get(up) : P.push(at3(rest, start + k)) - 1;
        index[start + k] = p;
        if (k) edges.push([index[start + k - 1], p, Math.hypot(...[0, 1, 2].map(c => rest[(start + k) * 3 + c] - rest[(start + k - 1) * 3 + c]))]);
      }
      ends.set(s, index[start + n - 1]);
    }
    parts.push({ first, last: P.length, e0, e1: edges.length, basal: T.basal, root: first, strands: Array.from({ length: T.count }, (_, i) => T.first + i) });
  }
  const count = P.length;
  // of each particle: how far along its strands (0 root .. 1 insertion, the mean), how far short of the nearest insertion, and which strands
  const along = new Float64Array(count), short = new Float64Array(count).fill(1e9), of = Array.from({ length: count }, () => []), fixed = new Uint8Array(count), tip = new Map();
  leaves.forEach(([, , ins, chain], l) => {
    for (const s of chain) {
      const [start, n, g0, g1] = segments[s];
      for (let k = 0; k < n; k++) {
        const p = index[start + k], g = g0 + (g1 - g0) * k / (n - 1);
        if (!of[p].includes(l)) { of[p].push(l); along[p] += Math.min(1, g / ins); }
        short[p] = Math.min(short[p], ins - g);
      }
    }
    const [start, n] = segments[chain[chain.length - 1]];
    tip.set(l, index[start + n - 1]);
  });
  for (let p = 0; p < count; p++) along[p] /= of[p].length || 1;
  for (const T of parts) fixed[T.root] = 1;
  for (const p of tip.values()) fixed[p] = 1;
  const next = Array.from({ length: count }, () => []);
  for (const [a, b] of edges) { next[a].push(b); next[b].push(a); }
  // the far ends of two segments in a row, and the least they may come to each other (a segment runs from its root end to its far end)
  const bends = [];
  for (const [a, b] of edges) for (const [c, d] of edges) if (c === b) bends.push([a, d, BEND * Math.hypot(P[d][0] - P[a][0], P[d][1] - P[a][1], P[d][2] - P[a][2])]);

  // which way of the leaflets' normal the cords are on: as drawn
  S.update(beat(0));
  // (each point is kept off the leaflet, or leaflets, that its own strands go into: the other one's cords lie beyond it when shut)
  const leafOf = Array.from({ length: NN }, (_, n) => (isAnterior(Math.floor(n / nv) / nu) ? 1 : 2));
  const mask = of.map(list => list.reduce((m, l) => m | (isAnterior(leaves[l][0]) ? 1 : 2), 0));
  const nearest = (x, y, z, A, want = 3) => { let best = 0, d = 1e18; for (let n = 0; n < NN; n++) { if (!(leafOf[n] & want)) continue; const q = (A[n * 3] - x) ** 2 + (A[n * 3 + 1] - y) ** 2 + (A[n * 3 + 2] - z) ** 2; if (q < d) { d = q; best = n; } } return best; };
  let side = 0;
  for (let p = 0; p < count; p++) if (short[p] > 2 && short[p] < 9) {
    const k = nearest(...P[p], surf0, mask[p]);
    side += Math.sign([0, 1, 2].reduce((sum, c) => sum + (P[p][c] - surf0[k * 3 + c]) * F0[k * 9 + 3 + c], 0));
  }
  side = Math.sign(side) || 1;

  // each strand as its particles from the root, and its own length
  const strandPoints = leaves.map(([, , , chain]) => chain.flatMap((s, k) => { const [start, n] = segments[s]; return Array.from({ length: n - (k ? 1 : 0) }, (_, i) => index[start + i + (k ? 1 : 0)]); }));
  const length = (A, ids) => { let l = 0; for (let i = 1; i < ids.length; i++) l += Math.hypot(A[ids[i] * 3] - A[ids[i - 1] * 3], A[ids[i] * 3 + 1] - A[ids[i - 1] * 3 + 1], A[ids[i] * 3 + 2] - A[ids[i - 1] * 3 + 2]); return l; };
  const strandBasal = trees.flatMap(T => Array(T.count).fill(T.basal));
  const own = strandPoints.map(ids => length(P.flat(), ids));

  const edgeOf = new Map(edges.map(([a, b], e) => [a + ',' + b, e])), short_ = new Float64Array(edges.length);
  const strandEdges = strandPoints.map(ids => ids.slice(1).map((p, i) => edgeOf.get(ids[i] + ',' + p)));

  // A slack strand takes up its slack in one bow, away from the side of the leaflet it hangs on, across the line from root to insertion.
  function bow(base) {
    short_.fill(1);
    const add = new Float64Array(count * 3), times = new Float64Array(count), at_ = new Float64Array(9), trial = new Float64Array(count * 3);
    leaves.forEach(([u, v], l) => {
      const ids = strandPoints[l], a = ids[0], b = ids[ids.length - 1];
      at(F, cell(u, v), 9, at_);
      const chord = [0, 1, 2].map(c => base[b * 3 + c] - base[a * 3 + c]), cl = Math.hypot(...chord) || 1;
      const m = [0, 2].map(c => base[a * 3 + c] + base[b * 3 + c]), r = Math.hypot(...m) || 1;
      const out = strandBasal[l] ? 0 : OUT;   // (a basal cord runs along the wall: it has no room further out)
      const want = [at_[3] * side + out * m[0] / r, at_[4] * side - DOWN, at_[5] * side + out * m[1] / r];
      const along_ = want.reduce((sum, w, c) => sum + w * chord[c] / cl, 0), dir = want.map((w, c) => w - along_ * chord[c] / cl), dl = Math.hypot(...dir) || 1;
      const place = H => { for (const p of ids) { const h = H * Math.sin(Math.PI * Math.min(1, along[p])) / dl; for (let c = 0; c < 3; c++) trial[p * 3 + c] = base[p * 3 + c] + dir[c] * h; } return length(trial, ids); };
      let H = 0;
      const L0 = place(0), want_ = own[l] * Math.max(SHORT, Math.min(1, L0 / own[l]));   // (a slack cord may stand a little shorter)
      for (const e of strandEdges[l]) short_[e] = Math.min(short_[e], want_ / own[l]);
      if (L0 < want_) {   // (the length is convex in H, so there is one height that fits)
        let lo = 0, hi = 30;
        for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (place(m) < want_) lo = m; else hi = m; }
        H = lo;
      }
      for (const p of ids) { const h = H * Math.sin(Math.PI * Math.min(1, along[p])) / dl; times[p]++; for (let c = 0; c < 3; c++) add[p * 3 + c] += dir[c] * h; }
    });
    for (let p = 0; p < count; p++) for (let c = 0; c < 3; c++) base[p * 3 + c] += add[p * 3 + c] / (times[p] || 1);
  }

  const x = new Float64Array(count * 3), base = new Float64Array(count * 3), near = new Int32Array(count).fill(-1);
  const table = new Float32Array(KNOTS.length * (rest.length / 3) * 3);

  function solveMoment(ms) {
    const s = beat(ms), wall = wallAt(s);
    S.update(s);
    // the ends: each root with the warp, each insertion with its leaflet; and in between, the move shared out along the cord
    const dRoot = [], dTip = [], tmp = [0, 0, 0], d = [0, 0, 0], M = new Float64Array(9);
    for (const T of parts) {
      const p = P[T.root], to = warp(p, s);
      for (const l of T.strands) dRoot[l] = [0, 1, 2].map(c => to[c] - p[c]);
    }
    leaves.forEach(([u, v], l) => {
      const p = tip.get(l), q = cell(u, v);
      at(surf0, q, 3, tmp); at(D, q, 3, d); at(R, q, 9, M);
      const o = [0, 1, 2].map(c => P[p][c] - tmp[c]);
      dTip[l] = [0, 1, 2].map(c => d[c] + M[c * 3] * o[0] + M[c * 3 + 1] * o[1] + M[c * 3 + 2] * o[2] - o[c]);
    });
    for (let p = 0; p < count; p++) for (let c = 0; c < 3; c++) {
      const a = of[p].reduce((sum, l) => sum + dRoot[l][c], 0) / of[p].length, b = of[p].reduce((sum, l) => sum + dTip[l][c], 0) / of[p].length;
      base[p * 3 + c] = P[p][c] + a + (b - a) * along[p];
    }
    bow(base);
    const pin = () => {
      for (const T of parts) { const p = T.root; for (let c = 0; c < 3; c++) x[p * 3 + c] = base[p * 3 + c]; }
      for (const [l, p] of tip) for (let c = 0; c < 3; c++) x[p * 3 + c] = P[p][c] + dTip[l][c];
    };
    x.set(base);
    pin();
    // out of the leaflets: a point near one and on the wrong side of its plane is put back
    const push = (px, py, pz, k, clear, out) => {
      const nx = F[k * 9 + 3] * side, ny = F[k * 9 + 4] * side, nz = F[k * 9 + 5] * side, rx = px - surf[k * 3], ry = py - surf[k * 3 + 1], rz = pz - surf[k * 3 + 2];
      const h = rx * nx + ry * ny + rz * nz, t = Math.hypot(rx - h * nx, ry - h * ny, rz - h * nz);
      out[0] = out[1] = out[2] = 0;
      // at the free edge the leaflet ends in a rounded rim: a cord passes under it, round it
      if (k % nv === nv - 1) {
        const d = Math.hypot(rx, ry, rz), want = Math.min(clear + 0.4, RIM);
        if (clear < 0.2 || d >= want || !d) return;
        const m = Math.min(STEP, want - d) / d;
        out[0] = m * rx; out[1] = m * ry; out[2] = m * rz;
        return;
      }
      if (h >= clear || h < -5 || t > 2.5) return;
      const m = Math.min(STEP, clear - h);
      out[0] = m * nx; out[1] = m * ny; out[2] = m * nz;
    };
    const o = [0, 0, 0];
    const clearOf = p => CLEAR * Math.min(1, short[p] / NEAR_END);
    for (let it = 0; it < ITERATIONS; it++) {
      const settle = it > ITERATIONS - 50;
      if (!settle) for (let p = 0; p < count; p++) {
        if (fixed[p]) continue;
        // toward the drawn shape, carried: each point's move like its neighbours'
        for (let c = 0; c < 3; c++) {
          let m = 0;
          for (const q of next[p]) m += x[q * 3 + c] - base[q * 3 + c];
          x[p * 3 + c] += SMOOTH * (m / next[p].length - (x[p * 3 + c] - base[p * 3 + c])) + PULL * (base[p * 3 + c] - x[p * 3 + c]);
        }
      }
      if (it % 12 === 0) for (let p = 0; p < count; p++) near[p] = nearest(x[p * 3], x[p * 3 + 1], x[p * 3 + 2], surf, mask[p]);
      for (let p = 0; p < count; p++) {
        if (fixed[p]) continue;
        push(x[p * 3], x[p * 3 + 1], x[p * 3 + 2], near[p], clearOf(p), o);
        x[p * 3] += o[0]; x[p * 3 + 1] += o[1]; x[p * 3 + 2] += o[2];
        const r = Math.hypot(x[p * 3], x[p * 3 + 2]), limit = wall(x[p * 3 + 1]) - WALL;
        if (r > limit && Math.hypot(P[p][0], P[p][2]) < chamberRadius(-P[p][1]) - WALL) { x[p * 3] *= limit / r; x[p * 3 + 2] *= limit / r; }
      }
      // between the points too
      for (const [a, b] of edges) for (const f of [0.25, 0.5, 0.75]) {
        const mx = x[a * 3] + (x[b * 3] - x[a * 3]) * f, my = x[a * 3 + 1] + (x[b * 3 + 1] - x[a * 3 + 1]) * f, mz = x[a * 3 + 2] + (x[b * 3 + 2] - x[a * 3 + 2]) * f;
        const k = (mx - surf[near[a] * 3]) ** 2 + (my - surf[near[a] * 3 + 1]) ** 2 + (mz - surf[near[a] * 3 + 2]) ** 2 < (mx - surf[near[b] * 3]) ** 2 + (my - surf[near[b] * 3 + 1]) ** 2 + (mz - surf[near[b] * 3 + 2]) ** 2 ? near[a] : near[b];
        push(mx, my, mz, k, clearOf(a) * (1 - f) + clearOf(b) * f, o);
        for (const [p, w] of [[a, 1 - f], [b, f]]) if (!fixed[p]) { x[p * 3] += o[0] * w; x[p * 3 + 1] += o[1] * w; x[p * 3 + 2] += o[2] * w; }
      }
      // the lengths, and no sharp folds
      const hold = (a, b, L, least) => {
        const wa = fixed[a] ? 0 : 1, wb = fixed[b] ? 0 : 1;
        if (!(wa + wb)) return;
        const dx = x[b * 3] - x[a * 3], dy = x[b * 3 + 1] - x[a * 3 + 1], dz = x[b * 3 + 2] - x[a * 3 + 2], l = Math.hypot(dx, dy, dz) || 1;
        if (least && l >= L) return;
        const k = (l - L) / l / (wa + wb) * (least ? 0.5 : 1);
        x[a * 3] += wa * k * dx; x[a * 3 + 1] += wa * k * dy; x[a * 3 + 2] += wa * k * dz;
        x[b * 3] -= wb * k * dx; x[b * 3 + 1] -= wb * k * dy; x[b * 3 + 2] -= wb * k * dz;
      };
      for (let sweep = 0; sweep < (settle ? 10 : 3); sweep++) {
        if (sweep < 3) for (const [a, b, L] of bends) hold(a, b, L, true);   // (the lengths have the last word)
        for (let i = 0; i < edges.length; i++) { const e = sweep % 2 ? edges.length - 1 - i : i; hold(edges[e][0], edges[e][1], edges[e][2] * short_[e]); }
      }
    }
  }

  const points = rest.length / 3;
  KNOTS.forEach((ms, m) => {
    solveMoment(ms);
    for (let p = 0; p < points; p++) for (let c = 0; c < 3; c++) table[(m * points + p) * 3 + c] = x[index[p] * 3 + c];
  });
  return { table, knots: KNOTS };
}
