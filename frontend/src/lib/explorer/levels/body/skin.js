// The skin of the whole-body level (Node only: runs in the bake). kit/body.js gives the outline as a signed distance (bodySd); this
// meshes it with kit/sdf.js sdfGeometry at 0.25 cm cells (fine enough for the fingers and toes), in slabs of y (one grid of the whole body
// would be over the 6 million cells sdfGeometry allows), joins the slabs (the vertices on the shared planes are the same numbers, so they weld exactly), simplifies it with
// meshoptimizer's simplifier to a given error, and takes the normals from the field. Same input, same bytes.
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { sdfGeometry } from '../../kit/sdf.js';
import { bodySd } from '../../kit/body.js';

await MeshoptSimplifier.ready;

export const CELL = 0.25;                    // cm: the marching cubes grid (a power of two: every grid position is exact, so the slabs weld)
export const SLAB = 12;                      // cm of height per slab (48 cells)
const BLOCK = 1;                             // cm: the field is evaluated in full only within BAND of the skin (see banded)
export const BAND = 1.5;
// The grid is laid over the body shifted by this much (cm), and the vertices are shifted back: so no grid node lies exactly on a feature of the body
// (a toe resting on the floor, a round finger at a grid plane), where marching cubes makes zero-area triangles that are not closed.
export const SHIFT = [0.0671, 0.0211, 0.0759];   // 6s17: x was 0.0659; with the toes lying together that gave two non-closed edges (a touch of two toes at one grid cell, then one at the face), 0.0671 gives none
export const BOX = { min: [-24, -1, -46], max: [20, 179, 46] };   // the grid; the outline must stay inside (checked below)
// 6s32: the rest of the body (outside the tiers below) is simplified with the field's normals too (the same simplifier as the tiers' `normals`, see skinMesh), at weight REST_NORMALS and error ERROR.
// The normals do the work of the position error: a flat part takes large triangles whose corner normals differ by at most ERROR / REST_NORMALS (0.12 / 0.7 = 0.17 rad, 10 degrees), and a part where the
// skin turns keeps small ones. Measured on 21 Dec 2026 (plans/whole-body/6s32-skin-budget.md): 32,684 triangles against 38,940 (position error 0.043 alone), and fewer facets over 14 degrees in every region
// (892 -> 639 on the whole skin), fewer slivers (edge folds over 80 degrees 73 -> 5, flipped triangles over 1.5 mm2 11 -> 2). 0.12 is the largest error whose scan is no worse than 0.043's in any region (0.15 adds two
// facets in the hips and one in the right calf, 0.2 with the weight at 1 a high spot); with the normals at 0.5 instead of 0.7 the calves and the left shoulder were worse.
export const REST_NORMALS = 0.7;
export const ERROR = 0.12;                   // cm (1.2 mm): the simplifier's largest distance from the meshed surface of the rest of the body, with the normals above (before 6s32: 0.043 with positions alone; 6s5b: 0.04 gave 30,300 triangles with the nails and toe joints; 6s8: 0.042 left a sliver pair at the back of the neck that was taken out as a hole)

// The face is simplified finer (6s23). At ERROR the simplifier takes the face's triangles to about 0.3 cm2 each, which leaves flat patches with hard edges on the
// cheeks and chin, ragged lids and a faceted ring round the nostrils (the vertex normals of a big triangle differ by 20 degrees or more, and the corners of a lid are cut).
// The triangles whose centre is in a box of FACE_TIERS (the first that holds it) are simplified on their own to that box's error; the rest of the body to ERROR with the field's normals (6s32, above).
// The meshes are cut along rings of the original vertices, which the simplifier leaves in place (LockBorder), so the joins are closed. The boxes are in cm, the body's axes:
// the features (chin to brow, between the cheekbones), then the cheeks, the jaw and the forehead round them. 0.012 on the first box alone gave 34,500 triangles (over the 34,000
// of body.test.js): the errors are what the budget allows.
export const FACE_TIERS = [
  { box: { min: [-14, 151.2, -4.2], max: [-3, 158.6, 4.2] }, error: 0.02, normals: 0.6 },   // 6s27: the lips and the chin: the field's normals count too, so the pad has no flat facets
  { box: { min: [-14, 158.6, -2.8], max: [-7.8, 161.0, 2.8] }, error: 0.02, normals: 0.4 },   // 6s36: the nose's tip and wings: the field's normals count, so the round lobules and the alar crease have no flat facets
  { box: { min: [-14, 151.2, -5.6], max: [-3, 166.8, 5.6] }, error: 0.02, normals: 0.5 },   // 6s41: the field's normals count here too (below, over the cheeks and temples): position error alone left large triangles whose corner normals turn across them, dark patches with hard edges in the solid look
  { box: { min: [-14, 150.3, -8.2], max: [2.0, 168.7, 8.2] }, error: 0.03, normals: 0.25 },
];

// The back of the hand and the toes (6s24). Position error alone (ERROR) leaves large triangles over a gently curved skin, and a large triangle's corner normals (from the field)
// turn across it: the back of the hand shows flat patches with hard edges, the toes' knuckles and tops are blocky (on the hand's back the normal the pixels get was 5.7 degrees off the
// field's at the median and 11.6 at the ninth tenth; on the toes' tops 12.5 and 23.6). So the simplifier is told the field's vertex normals as well (`normals`: the weight, in cm per unit
// vector, of the turn of the normal in its error): it keeps small triangles where the normal turns and takes the flat parts as large ones. `mirror` takes the box on |z| (both hands, both feet).
// The back of the hand: z of the hand's back half (the palm and its fingers stay as before); the toes: the front of the foot from the first joints.
export const LIMB_TIERS = [
  { box: { min: [-8, 73.5, 35.3], max: [8, 88.5, 46] }, mirror: true, error: 0.043, normals: 0.7 },
  { box: { min: [-24, -1, 0], max: [-11, 6.5, 17] }, mirror: true, error: 0.043, normals: 0.8 },
  // 6s29: the fingers (below the knuckles: y from 63 to 73.5 at the hanging hand, z 31 to 40 so the thigh is not in it): the knuckles are 0.1 cm higher than the shafts, which the rest's error (0.12) would lose
  { box: { min: [-7.5, 63, 31], max: [7.5, 73.5, 40] }, mirror: true, error: 0.05, normals: 0.7 },
];

// The vault (6s39). At ERROR the dome of the head had triangles about 1.5 cm across and its outline against the background was a visible polygon (face, profile, from behind). The crown is where the skin turns
// evenly and is seen against the background, so it keeps smaller triangles with the field's normals: about 2,450 more. `regularize` (meshoptimizer's Regularize: well-shaped triangles) is needed: without it
// the simplifier folded slivers on this smooth dome at every error and normals weight tried (3 to 17 edges over 95 degrees and 1 to 5 flipped triangles, dark specks); with it there are none, and the
// triangle count is large at a small error (0.035 gave 14,500 more), so the error is the body's own (ERROR). After the face tiers, which keep the forehead and the temple below y 168.7.
export const VAULT_TIERS = [
  { box: { min: [-14, 168, -9.5], max: [14, 180, 9.5] }, error: 0.12, normals: 0.5, regularize: true },
];

// The outline of the shoulder and the outer upper arm (6s57). Seen from the front or the back against the background, the skin's outline was a polygon: straight pieces of up to 6 cm, turning by up to
// 26 degrees. The strip that makes that outline (the skin seen edge on from x, so near the middle plane in x) is simplified finer with the field's normals: the shoulder's top from the outer trapezius and
// the deltoid's side at 0.035, the outer side of the upper arm down to y 116 more coarsely; about 1,700 triangles more, the outline's largest turn about 10 degrees (skin.test.js "6s57"). The boxes of a
// tier are one mesh part (no ring of locked vertices between them), mirrored for both arms. Sized to stay inside the body's phone limit of triangles (scripts/level-limits.json; the skin is drawn twice).
export const SHOULDER_TIERS = [
  { boxes: [{ min: [-2, 138, 19], max: [3, 152, 27] }, { min: [-2, 126, 22], max: [3, 138, 29.5] }], mirror: true, error: 0.035, normals: 0.8 },
  { boxes: [{ min: [-2, 116, 26], max: [3, 126, 36] }], mirror: true, error: 0.07, normals: 0.8 },
];

// The field with its far part left out: in a block of BLOCK cm the field is evaluated once at the block's centre, and when that is farther
// than BAND from the skin the whole block is taken as that one value (it can only matter for its sign: no skin passes through the block).
// Near the skin the field is the true one, so the mesh is the same as from the full field, with one grid for the whole body.
export function banded(sd, box) {
  const n = [0, 1, 2].map(k => Math.ceil((box.max[k] - box.min[k]) / BLOCK) + 1), cache = new Float32Array(n[0] * n[1] * n[2]).fill(NaN);
  return (x, y, z) => {
    const i = Math.floor((x - box.min[0]) / BLOCK), j = Math.floor((y - box.min[1]) / BLOCK), k = Math.floor((z - box.min[2]) / BLOCK);
    const at = i + n[0] * (j + n[1] * k);
    let v = cache[at];
    if (v !== v) { v = sd(box.min[0] + (i + 0.5) * BLOCK, box.min[1] + (j + 0.5) * BLOCK, box.min[2] + (k + 0.5) * BLOCK); cache[at] = v; }
    return Math.abs(v) > BAND ? v : sd(x, y, z);
  };
}

// Marching cubes (sdfGeometry) turns each triangle to face along the field's gradient, which fails where the field has a sharp crease (the
// midline between the thighs, a carved eye socket): neighbouring triangles then disagree and the mesh is not closed (an edge used twice in the
// same direction). Here the triangles are turned to agree with their neighbours across every edge that has exactly two triangles, and each
// connected piece is then turned as a whole to face outward (the field's gradient, tested on a sample of its triangles).
// tri: flat array of triangle vertex indices (changed in place); P: Float32Array of positions; sd: the field. Returns the number of triangles turned.
function orient(tri, P, sd) {
  const T = tri.length / 3, N = P.length / 3;
  const ends = new Map();
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) {
    const a = tri[3 * t + k], b = tri[3 * t + (k + 1) % 3], key = (a < b ? a : b) * N + (a < b ? b : a), e = 3 * t + k, got = ends.get(key);
    if (got === undefined) ends.set(key, e); else if (typeof got === 'number') ends.set(key, [got, e]); else got.push(e);
  }
  const mate = new Int32Array(3 * T).fill(-1);
  for (const v of ends.values()) if (typeof v !== 'number' && v.length === 2) { mate[v[0]] = v[1]; mate[v[1]] = v[0]; }
  const sign = new Int8Array(T), comp = new Int32Array(T).fill(-1), queue = new Int32Array(T);
  const dirOf = e => { const t = (e / 3) | 0, k = e % 3; return tri[3 * t + k] < tri[3 * t + (k + 1) % 3] ? 1 : -1; };
  let turned = 0;
  for (let t0 = 0, nc = 0; t0 < T; t0++) {
    if (comp[t0] >= 0) continue;
    let head = 0, tail = 0; queue[tail++] = t0; comp[t0] = nc; sign[t0] = 1;
    while (head < tail) {
      const t = queue[head++];
      for (let k = 0; k < 3; k++) {
        const e = 3 * t + k, m = mate[e]; if (m < 0) continue;
        const t2 = (m / 3) | 0; if (comp[t2] >= 0) continue;
        sign[t2] = -dirOf(e) * sign[t] * dirOf(m); comp[t2] = nc; queue[tail++] = t2;
      }
    }
    // the piece's outward side: the field's gradient against the triangles' normals (a sample of at most 300 triangles, weighted by area)
    let vote = 0; const step = Math.max(1, Math.floor(tail / 300)), h = 0.05;
    for (let i = 0; i < tail; i += step) {
      const t = queue[i], a = tri[3 * t] * 3, b = tri[3 * t + 1] * 3, c = tri[3 * t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
      const x = (P[a] + P[b] + P[c]) / 3, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
      const gx = sd(x + h, y, z) - sd(x - h, y, z), gy = sd(x, y + h, z) - sd(x, y - h, z), gz = sd(x, y, z + h) - sd(x, y, z - h);
      vote += sign[t] * (fx * gx + fy * gy + fz * gz) / (Math.hypot(gx, gy, gz) || 1);
    }
    if (vote < 0) for (let i = 0; i < tail; i++) sign[queue[i]] *= -1;
    nc++;
  }
  for (let t = 0; t < T; t++) if (sign[t] < 0) { const b = tri[3 * t + 1]; tri[3 * t + 1] = tri[3 * t + 2]; tri[3 * t + 2] = b; turned++; }
  return turned;
}

// -> { position: Float32Array, normal: Float32Array, index: Uint16Array | Uint32Array, stats }
export function skinMesh(frame, { cell = CELL, slab = SLAB, box = BOX, error = ERROR, shift = SHIFT, tiers = [...FACE_TIERS, ...LIMB_TIERS, ...VAULT_TIERS, ...SHOULDER_TIERS], restNormals = REST_NORMALS } = {}) {
  const SHIFT = shift;
  const sd0 = (x, y, z) => bodySd(x, y, z, frame), sd = (x, y, z) => bodySd(x + SHIFT[0], y + SHIFT[1], z + SHIFT[2], frame);
  const field = banded(sd, box);
  const pos = [], idx = new Map(), tri = [];   // welded: key of the three floats -> index
  const weld = (px, py, pz) => {
    const k = Math.fround(px) + ',' + Math.fround(py) + ',' + Math.fround(pz);
    let i = idx.get(k);
    if (i === undefined) { i = pos.length / 3; idx.set(k, i); pos.push(Math.fround(px), Math.fround(py), Math.fround(pz)); }
    return i;
  };
  let slabs = 0, before = 0;
  for (let y0 = box.min[1]; y0 < box.max[1] - 1e-9; y0 += slab) {
    const g = sdfGeometry(field, [box.min[0], y0, box.min[2]], [box.max[0], Math.min(y0 + slab, box.max[1]), box.max[2]], cell);
    const P = g.attributes.position.array, I = g.index.array;
    const map = new Int32Array(P.length / 3);
    for (let i = 0; i < map.length; i++) map[i] = weld(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    for (let i = 0; i < I.length; i += 3) { const a = map[I[i]], b = map[I[i + 1]], c = map[I[i + 2]]; if (a !== b && b !== c && a !== c) tri.push(a, b, c); }
    g.dispose(); slabs++;
  }
  before = tri.length / 3;
  let P = new Float32Array(pos), I = new Uint32Array(tri);
  // the outline must not touch the walls of the grid (it would be cut flat there)
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); }
  for (let k = 0; k < 3; k++) if (lo[k] <= box.min[k] + cell || hi[k] >= box.max[k] - cell) throw new Error(`skin: the outline reaches the wall of the grid on axis ${k} (${lo[k]} .. ${hi[k]})`);
  const turned = orient(I, P, sd);
  // simplify (a closed surface; the error is a distance in cm): the face finer than the rest
  const tierOf = t => {
    const a = I[3 * t] * 3, b = I[3 * t + 1] * 3, c = I[3 * t + 2] * 3, m = [0, 1, 2].map(k => (P[a + k] + P[b + k] + P[c + k]) / 3 + SHIFT[k]), mz = Math.abs(m[2]);
    return tiers.findIndex(({ box, boxes = [box], mirror }) => boxes.some(B => m.every((v, k) => { if (k === 2 && mirror) v = mz; return v >= B.min[k] && v <= B.max[k]; })));
  };
  const parts = tiers.map(() => []), restI = [];
  for (let t = 0; t < I.length / 3; t++) (parts[tierOf(t)] || restI).push(I[3 * t], I[3 * t + 1], I[3 * t + 2]);
  // a tier with `normals` (a weight) also keeps the field's vertex normals: the simplifier counts the turn of the normal (times the weight, in cm per unit vector) as error, so a
  // large triangle is not left where the normals turn across it (the flat patches with hard edges that a position error alone leaves on a gently curved skin)
  const fieldNormal = (v, out) => {
    const x = P[v * 3] + SHIFT[0], y = P[v * 3 + 1] + SHIFT[1], z = P[v * 3 + 2] + SHIFT[2], h = 0.03;
    const nx = sd0(x + h, y, z) - sd0(x - h, y, z), ny = sd0(x, y + h, z) - sd0(x, y - h, z), nz = sd0(x, y, z + h) - sd0(x, y, z - h), l = Math.hypot(nx, ny, nz) || 1;
    out[v * 3] = nx / l; out[v * 3 + 1] = ny / l; out[v * 3 + 2] = nz / l;
  };
  const simplifyTier = (idx, tier) => {
    const ix = Uint32Array.from(idx), e = Math.min(error, tier.error), flags = tier.regularize ? ['ErrorAbsolute', 'LockBorder', 'Regularize'] : ['ErrorAbsolute', 'LockBorder'];
    if (!tier.normals) return MeshoptSimplifier.simplify(ix, P, 3, 0, e, flags)[0];
    const NA = new Float32Array(P.length), done = new Uint8Array(P.length / 3);
    for (const v of ix) if (!done[v]) { done[v] = 1; fieldNormal(v, NA); }
    const w = tier.normals;
    return MeshoptSimplifier.simplifyWithAttributes(ix, P, 3, NA, 3, [w, w, w], null, 0, e, flags)[0];
  };
  const [restS, err] = restNormals ? [simplifyTier(restI, { error, normals: restNormals }), error] : MeshoptSimplifier.simplify(Uint32Array.from(restI), P, 3, 0, error, ['ErrorAbsolute', 'LockBorder']);
  const outS = [restS, ...parts.map((idx, i) => idx.length ? simplifyTier(idx, tiers[i]) : new Uint32Array(0))];
  const simple = new Uint32Array(outS.reduce((n, a) => n + a.length, 0)); let at = 0; for (const a of outS) { simple.set(a, at); at += a.length; }
  // The simplifier can leave two triangles on the same three vertices facing opposite ways (a sliver of zero volume folded onto itself, where a thin
  // part of the skin is thinner than the error): the edges of the pair are then used twice in each direction. Both are taken out (they enclose nothing).
  const seen = new Map(), dropT = new Set();
  for (let t = 0; t < simple.length; t += 3) {
    const k = [simple[t], simple[t + 1], simple[t + 2]].sort((x, y) => x - y).join(',');
    if (seen.has(k)) { dropT.add(seen.get(k)); dropT.add(t); } else seen.set(k, t);
  }
  const kept = dropT.size ? simple.filter((_, i) => !dropT.has(i - (i % 3))) : simple;
  // keep only the vertices still used, in order of first use
  const re = new Int32Array(P.length / 3).fill(-1), keep = [];
  const out = new Uint32Array(kept.length);
  for (let i = 0; i < kept.length; i++) { const v = kept[i]; if (re[v] < 0) { re[v] = keep.length; keep.push(v); } out[i] = re[v]; }
  const position = new Float32Array(keep.length * 3), normal = new Float32Array(keep.length * 3);
  const h = 0.03;
  keep.forEach((v, i) => {
    const x = P[v * 3] + SHIFT[0], y = P[v * 3 + 1] + SHIFT[1], z = P[v * 3 + 2] + SHIFT[2];
    let nx = sd0(x + h, y, z) - sd0(x - h, y, z), ny = sd0(x, y + h, z) - sd0(x, y - h, z), nz = sd0(x, y, z + h) - sd0(x, y, z - h);
    const l = Math.hypot(nx, ny, nz) || 1;
    position[i * 3] = x; position[i * 3 + 1] = y; position[i * 3 + 2] = z;
    normal[i * 3] = nx / l; normal[i * 3 + 1] = ny / l; normal[i * 3 + 2] = nz / l;
  });
  const index = keep.length < 65536 ? Uint16Array.from(out) : out;
  return { position, normal, index, stats: { slabs, trianglesBefore: before, trianglesAfter: out.length / 3, verticesAfter: keep.length, turned, simplifierError: err, doubledFaces: dropT.size / 2, min: lo.map((v, k) => v + SHIFT[k]), max: hi.map((v, k) => v + SHIFT[k]) } };
}
