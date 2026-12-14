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
const BAND = 1.5;
export const BOX = { min: [-24, -1, -46], max: [20, 179, 46] };   // the grid; the outline must stay inside (checked below)
export const ERROR = 0.05;                   // cm (0.5 mm): the simplifier's largest distance from the meshed surface

// The field with its far part left out: in a block of BLOCK cm the field is evaluated once at the block's centre, and when that is farther
// than BAND from the skin the whole block is taken as that one value (it can only matter for its sign: no skin passes through the block).
// Near the skin the field is the true one, so the mesh is the same as from the full field, with one grid for the whole body.
function banded(sd, box) {
  const n = [0, 1, 2].map(k => Math.ceil((box.max[k] - box.min[k]) / BLOCK) + 1), cache = new Float32Array(n[0] * n[1] * n[2]).fill(NaN);
  return (x, y, z) => {
    const i = Math.floor((x - box.min[0]) / BLOCK), j = Math.floor((y - box.min[1]) / BLOCK), k = Math.floor((z - box.min[2]) / BLOCK);
    const at = i + n[0] * (j + n[1] * k);
    let v = cache[at];
    if (v !== v) { v = sd(box.min[0] + (i + 0.5) * BLOCK, box.min[1] + (j + 0.5) * BLOCK, box.min[2] + (k + 0.5) * BLOCK); cache[at] = v; }
    return Math.abs(v) > BAND ? v : sd(x, y, z);
  };
}

// -> { position: Float32Array, normal: Float32Array, index: Uint16Array | Uint32Array, stats }
export function skinMesh(frame, { cell = CELL, slab = SLAB, box = BOX, error = ERROR } = {}) {
  const sd = (x, y, z) => bodySd(x, y, z, frame);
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
  // simplify (a closed surface; the error is a distance in cm)
  const [simple, err] = MeshoptSimplifier.simplify(I, P, 3, 0, error, ['ErrorAbsolute']);
  // keep only the vertices still used, in order of first use
  const re = new Int32Array(P.length / 3).fill(-1), keep = [];
  const out = new Uint32Array(simple.length);
  for (let i = 0; i < simple.length; i++) { const v = simple[i]; if (re[v] < 0) { re[v] = keep.length; keep.push(v); } out[i] = re[v]; }
  const position = new Float32Array(keep.length * 3), normal = new Float32Array(keep.length * 3);
  const h = 0.03;
  keep.forEach((v, i) => {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    let nx = sd(x + h, y, z) - sd(x - h, y, z), ny = sd(x, y + h, z) - sd(x, y - h, z), nz = sd(x, y, z + h) - sd(x, y, z - h);
    const l = Math.hypot(nx, ny, nz) || 1;
    position[i * 3] = x; position[i * 3 + 1] = y; position[i * 3 + 2] = z;
    normal[i * 3] = nx / l; normal[i * 3 + 1] = ny / l; normal[i * 3 + 2] = nz / l;
  });
  const index = keep.length < 65536 ? Uint16Array.from(out) : out;
  return { position, normal, index, stats: { slabs, trianglesBefore: before, trianglesAfter: out.length / 3, verticesAfter: keep.length, simplifierError: err, min: lo, max: hi } };
}
