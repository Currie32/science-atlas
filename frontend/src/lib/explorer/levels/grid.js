// The grid mesh positions are stored on (Node only, used by bake.js). One power of two for all the numbers of a mesh: the packed
// file then holds no precision that grows toward the origin, which did not pack. The rule, per mesh:
//  * short edges: the 10th percentile of its edges' lengths. The step is at most short / 64 and need not be under short / 256.
//  * between those two, no finer than the old encoding (16 bits, an exponent for each number) was at the mesh's farthest number.
//  * made finer until not more than one triangle in 1,000 has a corner moved by over a quarter of the triangle's least height
//    (thin and tiny parts in a large mesh; slivers that are nearly a line are left out).
//  * meshes with a vertex at exactly the same place (a shared edge, a face on its wall) take the finest step among them, so the
//    shared vertices stay shared.
//  * a flat sheet (one value on an axis for the whole mesh: the cut faces and overlays 0.0006 apart) keeps that value almost
//    exactly, and so does every mesh of its group that has the same value there.
//  * only indexed meshes: one without an index is a small shape with nothing to gain, or a list of places (the spines), whose
//    "edges" would mean nothing. Those keep the old encoding.
import { Buffer } from 'node:buffer';
import { MeshoptEncoder } from 'meshoptimizer/encoder';

const SHORT = 0.1, COARSEST = 64, FINEST = 256, OLD_BITS = 15, MOVED = 4, SHARE = 1000;
const lg = x => Math.floor(Math.log2(x));
// the finest exponent the filter's 24-bit number can hold a value of this size at
const floorFor = v => (v ? Math.max(-100, lg(Math.abs(v)) - 22) : -100);

// the edges' length at the percentile, and each real triangle's corners and least height
function shape(a, index) {
  const n = index ? index.length : a.length / 3, tris = Math.floor(n / 3);
  const edges = new Float64Array(tris * 3), corners = new Uint32Array(tris * 3), heights = new Float64Array(tris);
  let e = 0, t = 0;
  for (let f = 0; f < tris; f++) {
    const i = (index ? index[f * 3] : f * 3) * 3, j = (index ? index[f * 3 + 1] : f * 3 + 1) * 3, k = (index ? index[f * 3 + 2] : f * 3 + 2) * 3;
    const ux = a[j] - a[i], uy = a[j + 1] - a[i + 1], uz = a[j + 2] - a[i + 2], vx = a[k] - a[i], vy = a[k + 1] - a[i + 1], vz = a[k + 2] - a[i + 2];
    const wx = vx - ux, wy = vy - uy, wz = vz - uz;
    const u = Math.sqrt(ux * ux + uy * uy + uz * uz), v = Math.sqrt(vx * vx + vy * vy + vz * vz), w = Math.sqrt(wx * wx + wy * wy + wz * wz);
    if (u > 0) edges[e++] = u;
    if (v > 0) edges[e++] = v;
    if (w > 0) edges[e++] = w;
    const long = Math.max(u, v, w), cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    const h = long > 0 ? Math.sqrt(cx * cx + cy * cy + cz * cz) / long : 0;
    if (h < long * 0.02 || !(h > 0)) continue;   // a sliver is already next to nothing
    corners[t * 3] = i; corners[t * 3 + 1] = j; corners[t * 3 + 2] = k; heights[t++] = h;
  }
  const sorted = edges.subarray(0, e).sort();
  return { short: e ? sorted[Math.floor((e - 1) * SHORT)] : 0, corners, heights, count: t };
}

function moved(a, exponent, s) {
  const q = 2 ** exponent, n = a.length / 3, off = new Float64Array(n);
  for (let v = 0; v < n; v++) {
    const x = a[v * 3], y = a[v * 3 + 1], z = a[v * 3 + 2];
    const dx = Math.round(x / q) * q - x, dy = Math.round(y / q) * q - y, dz = Math.round(z / q) * q - z;
    off[v] = Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  let bad = 0;
  for (let t = 0; t < s.count; t++) {
    const lim = s.heights[t] / MOVED;
    if (off[s.corners[t * 3] / 3] > lim || off[s.corners[t * 3 + 1] / 3] > lim || off[s.corners[t * 3 + 2] / 3] > lim) bad++;
  }
  return bad;
}

// the step a mesh would take by itself (null: nothing to judge it by)
export function meshExponent(a, index) {
  const s = shape(a, index);
  if (!(s.short > 0)) return null;
  let far = 0;
  for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > far) far = v; }
  const least = floorFor(far);
  let e = Math.max(lg(s.short / FINEST), Math.min(lg(s.short / COARSEST), lg(far) - OLD_BITS));
  while (e > least && moved(a, e, s) * SHARE > s.count) e--;
  return Math.max(e, least);
}

// which meshes have a vertex at exactly the same place: -> the group number of each
function groups(meshes) {
  const parent = meshes.map((_, i) => i);
  const find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const seen = new Map();   // hash of a place -> [mesh, first number of the vertex]
  const bits = meshes.map(m => new Int32Array(m.position.buffer, m.position.byteOffset, m.position.length));
  bits.forEach((u, k) => {
    for (let i = 0; i < u.length; i += 3) {
      let h = (Math.imul(u[i], 73856093) ^ Math.imul(u[i + 1], 19349663) ^ Math.imul(u[i + 2], 83492791)) | 0;
      for (;;) {
        const o = seen.get(h);
        if (!o) { seen.set(h, [k, i]); break; }
        const w = bits[o[0]], j = o[1];
        if (w[j] === u[i] && w[j + 1] === u[i + 1] && w[j + 2] === u[i + 2]) { parent[find(k)] = find(o[0]); break; }
        h = (h + 1) | 0;
      }
    }
  });
  return meshes.map((_, i) => find(i));
}

// meshes: [{ position, index? }] -> Map mesh -> { exponent, flat: [Set, Set, Set] } (the flat values of its group, per axis)
export function positionGrids(meshes) {
  const out = new Map();
  const list = meshes.filter(m => m.index && m.position instanceof Float32Array && m.position.length % 3 === 0 && m.position.length);
  const group = groups(list), own = list.map(m => meshExponent(m.position, m.index));
  const shared = new Map();   // group -> { exponent, flat }
  list.forEach((m, k) => {
    const g = shared.get(group[k]) || shared.set(group[k], { exponent: Infinity, flat: [new Set(), new Set(), new Set()] }).get(group[k]);
    if (own[k] !== null) g.exponent = Math.min(g.exponent, own[k]);
    const a = m.position;
    for (let c = 0; c < 3; c++) {
      let flat = a.length > 3;
      for (let i = c + 3; flat && i < a.length; i += 3) flat = a[i] === a[c];
      if (flat) g.flat[c].add(a[c]);
    }
  });
  list.forEach((m, k) => { if (own[k] !== null) out.set(m, shared.get(group[k])); });
  return out;
}

// the positions on their grid, as the exponential filter's words (exponent in the top byte, a 24-bit number below), meshopt-encoded
export function encodeGrid(a, { exponent, flat }) {
  const n = a.length / 3, words = new Int32Array(a.length);
  for (let i = 0; i < a.length; i++) {
    const v = a[i];
    let e = flat[i % 3].has(v) && v !== 0 ? floorFor(v) : exponent, m = Math.round(v * 2 ** -e);
    while (m >= 2 ** 23 || m < -(2 ** 23)) m = Math.round(v * 2 ** -++e);
    words[i] = (e << 24) | (m & 0xffffff);
  }
  return MeshoptEncoder.encodeVertexBuffer(Buffer.from(words.buffer), n, 12);
}
