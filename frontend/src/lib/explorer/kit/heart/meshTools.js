// Turning a marched surface into the package's meshes (steps mv-2, mv-2b): simplified with its normals and colours (meshoptimizer), and
// made a geometry. Pure; 1 unit = 1 mm.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { clamp } from './mitralSurface.js';

await MeshoptSimplifier.ready;

// the triangles `tris` of the mesh (P, N, COL: flat arrays) with no vertex that they do not use, simplified to `error` mm, and coarser
// while there are more than `target` triangles
export function simplifyMesh(P, COL, N, tris, error, target, colourWeight = 0.7) {
  const map = new Int32Array(P.length / 3).fill(-1), pos = [], att = [], idx = [];
  for (const i of tris) {
    if (map[i] < 0) { map[i] = pos.length / 3; pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); att.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2], COL[i * 3], COL[i * 3 + 1], COL[i * 3 + 2]); }
    idx.push(map[i]);
  }
  const positions = Float32Array.from(pos), attrs = Float32Array.from(att);
  let out;
  for (let e = error; ; e *= 1.25) {
    [out] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(idx), positions, 3, attrs, 6, [0.25, 0.25, 0.25, colourWeight, colourWeight, colourWeight], null, 0, e, ['LockBorder', 'ErrorAbsolute']);
    if (out.length / 3 <= target || e > 1) break;
  }
  return { positions, attrs, index: Array.from(out) };
}

// flat: the normal to give every point, for a flat face
export function geometryOf({ positions, attrs, index }, flat) {
  const map = new Int32Array(positions.length / 3).fill(-1), P = [], N = [], COL = [], IDX = [];
  for (const i of index) {
    if (map[i] < 0) {
      map[i] = P.length / 3;
      // (rounded to 1/256 mm and 1/255 of a colour, far under what shows: the package then packs much smaller)
      for (let k = 0; k < 3; k++) P.push(Math.round(positions[i * 3 + k] * 256) / 256);
      const n = flat || attrs.subarray(i * 6, i * 6 + 3);
      for (let k = 0; k < 3; k++) N.push(n[k]);
      for (let k = 0; k < 3; k++) COL.push(Math.round(clamp(attrs[i * 6 + 3 + k]) * 255) / 255);
    }
    IDX.push(map[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(COL, 3));
  g.setIndex(IDX);
  return g;
}

// ----- the dissection's cut, exact -----
export const WELD = 0.14;   // mm: points at the cut nearer than this are made one (else the clipping leaves slivers)
// The meshes with every edge at the cut that is shorter than WELD drawn together: onto the point on the plane, if one of the two is on it.
// The same point of two meshes moves the same way, and a triangle that loses a side goes.
function weldCut(meshes, out, key) {
  const points = new Map(), edges = [];
  for (const { positions, index } of meshes) {
    const id = i => {
      const p = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]], k = key(...p);
      if (!points.has(k)) points.set(k, { p, on: Math.abs(out(...p)) < 0.004, to: null, held: [p] });
      return points.get(k);
    };
    for (let t = 0; t < index.length; t += 3) for (let q = 0; q < 3; q++) {
      const a = id(index[t + q]), b = id(index[t + (q + 1) % 3]);
      if (a !== b && (a.on || b.on)) edges.push([Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]), a, b]);
    }
  }
  const find = q => { while (q.to) q = q.to; return q; };
  for (const [d, x, y] of edges.sort((a, b) => a[0] - b[0])) {
    if (d >= WELD) break;
    let a = find(x), b = find(y);
    if (a === b) continue;
    if (b.on && !a.on) [a, b] = [b, a];
    // (no chain of short edges draws a long stretch together)
    if (b.held.some(p => Math.hypot(p[0] - a.p[0], p[1] - a.p[1], p[2] - a.p[2]) >= WELD)) continue;
    b.to = a; a.held.push(...b.held);
  }
  return meshes.map(({ positions, attrs, index }) => {
    const pos = [], att = [], idx = [], made = new Map();
    const vertex = i => {
      const k = key(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]), q = points.get(k), to = q ? find(q) : null;
      const p = to ? to.p : [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]], at = key(...p);
      if (!made.has(at)) { made.set(at, pos.length / 3); pos.push(...p); att.push(...attrs.subarray(i * 6, i * 6 + 6)); }
      return made.get(at);
    };
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [vertex(index[t]), vertex(index[t + 1]), vertex(index[t + 2])];
      if (a !== b && b !== c && c !== a) idx.push(a, b, c);
    }
    return { positions: Float32Array.from(pos), attrs: Float32Array.from(att), index: idx };
  });
}
// Every triangle of the simplified meshes is cut off at the plane: out(x, y, z) above 0 is taken away (out is the signed distance to the
// plane, n its normal). -> the meshes (same form), and the cut's outline: the edges on the plane that only one triangle has.
export function clipByPlane(meshes, out, n) {
  const key = (x, y, z) => Math.round(x * 256) + ',' + Math.round(y * 256) + ',' + Math.round(z * 256);
  const cut = meshes.map(({ positions, attrs, index }) => {
    const pos = [], att = [], idx = [], made = new Map(), d = new Float64Array(positions.length / 3);
    for (let i = 0; i < d.length; i++) {
      d[i] = out(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      if (Math.abs(d[i]) < 0.06) d[i] = 0;   // on the plane (no slivers)
    }
    const point = (p, a) => { pos.push(...p); att.push(...a); return pos.length / 3 - 1; };
    const keep = i => {
      let id = made.get(i);
      if (id !== undefined) return id;
      const p = [0, 1, 2].map(k => positions[i * 3 + k]);
      if (d[i] === 0) { const s = out(...p); for (let k = 0; k < 3; k++) p[k] -= n[k] * s; }
      id = point(p, attrs.subarray(i * 6, i * 6 + 6));
      made.set(i, id);
      return id;
    };
    const cross_ = (i, j) => {   // the point where the edge i-j goes through the plane, worked out the same way from either mesh
      const a = key(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]), b = key(positions[j * 3], positions[j * 3 + 1], positions[j * 3 + 2]);
      if (a > b) [i, j] = [j, i];
      const k = i + '-' + j;
      let id = made.get(k);
      if (id !== undefined) return id;
      const f = d[i] / (d[i] - d[j]);
      id = point([0, 1, 2].map(q => positions[i * 3 + q] + (positions[j * 3 + q] - positions[i * 3 + q]) * f), [0, 1, 2, 3, 4, 5].map(q => attrs[i * 6 + q] + (attrs[j * 6 + q] - attrs[i * 6 + q]) * f));
      made.set(k, id);
      return id;
    };
    for (let t = 0; t < index.length; t += 3) {
      const tri = [index[t], index[t + 1], index[t + 2]];
      if (tri.every(i => d[i] >= 0)) continue;
      const poly = [];
      for (let k = 0; k < 3; k++) {
        const i = tri[k], j = tri[(k + 1) % 3];
        if (d[i] <= 0) poly.push(keep(i));
        if ((d[i] < 0 && d[j] > 0) || (d[i] > 0 && d[j] < 0)) poly.push(cross_(i, j));
      }
      for (let k = 1; k + 1 < poly.length; k++) idx.push(poly[0], poly[k], poly[k + 1]);
    }
    return { positions: Float32Array.from(pos), attrs: Float32Array.from(att), index: idx };
  });
  const clipped = weldCut(cut, out, key);
  const edges = new Map(), at = new Map();
  for (const { positions, index } of clipped) {
    const id = i => {
      const p = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]], k = key(...p);
      if (!at.has(k)) at.set(k, { p, on: Math.abs(out(...p)) < 0.004, k });
      return k;
    };
    for (let t = 0; t < index.length; t += 3) for (let q = 0; q < 3; q++) {
      const a = id(index[t + q]), b = id(index[t + (q + 1) % 3]);
      if (a === b) continue;
      const k = a < b ? a + '|' + b : b + '|' + a;
      const e = edges.get(k);
      if (e) e.n++; else edges.set(k, { a, b, n: 1 });
    }
  }
  const outline = [];
  for (const e of edges.values()) if (e.n === 1 && at.get(e.a).on && at.get(e.b).on) outline.push([e.a, e.b]);
  return { meshes: clipped, outline, points: at };
}

// The cross-section inside the outline, triangulated (the outline's loops, holes and all), then cut finer until no edge inside it is longer
// than `edge` mm, so that the paint on it has points to sit on. n: the plane's normal (level); colour(p): the paint at a point.
export function capOutline({ outline, points }, n, colour, edge = 1.3) {
  const e2 = [-n[2], 0, n[0]];   // level, in the plane
  const ids = new Map(), P = [], Q = [];   // points in space and in the plane
  const id = k => {
    if (!ids.has(k)) { const p = points.get(k).p; ids.set(k, P.length); P.push(p); Q.push([p[0] * e2[0] + p[2] * e2[2], p[1]]); }
    return ids.get(k);
  };
  const next = new Map();
  const link = (a, b) => { if (!next.has(a)) next.set(a, []); next.get(a).push(b); };
  for (const [a, b] of outline) { const i = id(a), j = id(b); link(i, j); link(j, i); }
  const fixed = new Set(), pair = (a, b) => (a < b ? a * 1e7 + b : b * 1e7 + a);
  const take = (a, b) => { const l = next.get(a), at = l.indexOf(b); if (at >= 0) l.splice(at, 1); };
  const loops = [];
  for (const start of next.keys()) {
    while (next.get(start).length) {
      const loop = [start];
      let a = start;
      for (let guard = 0; guard < 1e5; guard++) {
        const b = next.get(a)[0];
        if (b === undefined) break;
        take(a, b); take(b, a); fixed.add(pair(a, b));
        if (b === start) break;
        loop.push(b);
        a = b;
      }
      if (loop.length > 2) loops.push(loop);
    }
  }
  const area = loop => loop.reduce((s, i, k) => { const j = loop[(k + 1) % loop.length]; return s + Q[i][0] * Q[j][1] - Q[j][0] * Q[i][1]; }, 0) / 2;
  const inside = (p, loop) => {
    let c = false;
    for (let k = 0, m = loop.length - 1; k < loop.length; m = k++) {
      const a = Q[loop[k]], b = Q[loop[m]];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  };
  const size = loops.map(l => Math.abs(area(l)));
  const holders = loops.map((l, i) => loops.map((o, j) => j).filter(j => j !== i && size[j] > size[i] && inside(Q[l[0]], loops[j])));
  let tris = [];
  const V = i => new THREE.Vector2(Q[i][0], Q[i][1]);
  loops.forEach((outer, i) => {
    if (holders[i].length % 2 || size[i] < 0.02) return;
    const holes = loops.map((l, j) => j).filter(j => holders[j].length === holders[i].length + 1 && holders[j].includes(i)).map(j => loops[j]);
    const all = [outer, ...holes].flat();
    for (const t of THREE.ShapeUtils.triangulateShape(outer.map(V), holes.map(h => h.map(V)))) tris.push(t.map(k => all[k]));
  });
  // turned to face along n, flipped toward even triangles, and cut finer
  const turn = (a, b, c) => (Q[b][0] - Q[a][0]) * (Q[c][1] - Q[a][1]) - (Q[b][1] - Q[a][1]) * (Q[c][0] - Q[a][0]);
  const inCircle = (a, b, c, d) => {
    const m = [a, b, c].map(i => { const x = Q[i][0] - Q[d][0], y = Q[i][1] - Q[d][1]; return [x, y, x * x + y * y]; });
    return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  };
  const even = () => {   // Lawson's flips, never across the outline
    for (let pass = 0; pass < 12; pass++) {
      const seen = new Map(), done = new Uint8Array(tris.length);
      let flips = 0;
      for (let t = 0; t < tris.length; t++) for (let k = 0; k < 3; k++) {
        const a = tris[t][k], b = tris[t][(k + 1) % 3], key = pair(a, b);
        if (fixed.has(key)) continue;
        const other = seen.get(key);
        if (other === undefined) { seen.set(key, [t, k]); continue; }
        const [s, j] = other;
        if (done[s] || done[t]) continue;
        const c = tris[t][(k + 2) % 3], d = tris[s][(j + 2) % 3];
        // a triangle with (next to) no area: its long side is given to the neighbour; else the usual rule
        const flat = i => Math.abs(i) < 1e-3, mine = turn(a, b, c), theirs = turn(b, a, d);
        const sign = Math.sign(flat(mine) ? theirs : mine);
        if (!sign || (!flat(mine) && !flat(theirs) && inCircle(a, b, c, d) * sign <= 1e-9)) continue;
        if (flat(turn(a, d, c)) || flat(turn(d, b, c)) || Math.sign(turn(a, d, c)) !== sign || Math.sign(turn(d, b, c)) !== sign) continue;
        tris[t] = [a, d, c]; tris[s] = [d, b, c]; done[s] = done[t] = 1; flips++;
      }
      if (!flips) break;
    }
  };
  even();
  for (let pass = 0; pass < 8; pass++) {
    const mids = new Map();
    const long = (a, b) => !fixed.has(pair(a, b)) && Math.hypot(Q[a][0] - Q[b][0], Q[a][1] - Q[b][1]) > edge;
    const mid = (a, b) => {
      const key = pair(a, b);
      if (!mids.has(key)) { mids.set(key, P.length); P.push(P[a].map((v, k) => (v + P[b][k]) / 2)); Q.push([(Q[a][0] + Q[b][0]) / 2, (Q[a][1] + Q[b][1]) / 2]); }
      return mids.get(key);
    };
    const out = [];
    for (const [a, b, c] of tris) {
      const ab = long(a, b) ? mid(a, b) : -1, bc = long(b, c) ? mid(b, c) : -1, ca = long(c, a) ? mid(c, a) : -1;
      const ring = [a, ab, b, bc, c, ca].filter(i => i >= 0);
      if (ring.length === 3) out.push([a, b, c]);
      else if (ring.length === 6) out.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
      else {   // fan from a midpoint
        const at = ring.findIndex(i => i === ab || i === bc || i === ca);
        for (let k = 1; k + 1 < ring.length; k++) out.push([ring[at], ring[(at + k) % ring.length], ring[(at + k + 1) % ring.length]]);
      }
    }
    tris = out;
    even();
    if (!mids.size) break;
  }
  const attrs = new Float32Array(P.length * 6);
  P.forEach((p, i) => attrs.set([...n, ...colour(p)], i * 6));
  const rounded = P.map(p => p.map(v => Math.round(v * 256) / 256));   // as geometryOf will write them: the winding goes by these
  const index = [];
  for (const [a, b, c] of tris) {
    const u = [0, 1, 2].map(k => rounded[b][k] - rounded[a][k]), v = [0, 1, 2].map(k => rounded[c][k] - rounded[a][k]);
    const f = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    if (f >= 0) index.push(a, b, c); else index.push(a, c, b);
  }
  return { positions: Float32Array.from(P.flat()), attrs, index, loops: loops.length };
}
