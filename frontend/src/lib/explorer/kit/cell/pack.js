// The general packer (k5): places organelles inside any cell shape from the spec alone (spec.shape.sd, spec.shape.body, the nucleus as a
// keep-out, spec.clearances and the spec.pack section: per kind a `count` or a `volumeFraction` of the cytoplasm, and a size range).
// Larger pieces go first (largest volume first across all kinds), so the small ones fill the gaps. A piece lies inside the surface with its
// kind's wall clearance, outside the nucleus plus its gap, and clear of every piece already placed (capsule and sphere distance tests,
// found through a uniform grid so about 2,000 pieces stay fast). One seeded stream (key 'pack'); pure: plain data in, plain data out.
// Output: the shapes layoutCell returns for the same kinds (mitos, lyso, vesicles) plus perox, and a report.
import { createRng } from '../../rng.js';

// the kinds the packer knows, with their shape ('capsule' has length and width, 'sphere' has radius), the spec.clearances key for the wall
export const PACK_KINDS = {
  mitochondria: { shape: 'capsule', out: 'mitos', wall: 'mitoWall' },
  lysosomes: { shape: 'sphere', out: 'lyso', wall: 'lysoWall' },
  peroxisomes: { shape: 'sphere', out: 'perox', wall: 'peroxWall' },
  vesicles: { shape: 'sphere', out: 'vesicles', wall: 'vesicleWall' },
};
const DEFAULT_WALL = 0.05, DEFAULT_APART = 0.02, SAMPLES = 60000, CELL = 1.0, PTS = 9;

const capsuleVolume = (len, w) => { const r = w / 2; return Math.PI * r * r * Math.max(0, len - w) + (4 / 3) * Math.PI * r * r * r; };
const sphereVolume = r => (4 / 3) * Math.PI * r * r * r;

// distance from a point to an ellipsoid's surface, first order (negative inside): good enough for a keep-out
function ellipsoidDist(p, c, r) {
  const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2];
  const k0 = Math.hypot(x, y, z);
  const k1 = Math.hypot(x / r[0], y / r[1], z / r[2]);
  return k1 < 1e-12 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
}

// shortest distance between segments (a1,b1) and (a2,b2) (closest points of two segments)
export function segSegDist(a1, b1, a2, b2) {
  const d1 = [b1[0] - a1[0], b1[1] - a1[1], b1[2] - a1[2]], d2 = [b2[0] - a2[0], b2[1] - a2[1], b2[2] - a2[2]];
  const r = [a1[0] - a2[0], a1[1] - a2[1], a1[2] - a2[2]];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), EPS = 1e-12;
  const clamp = x => Math.max(0, Math.min(1, x));
  let s, t;
  if (a <= EPS && e <= EPS) { s = 0; t = 0; }
  else if (a <= EPS) { s = 0; t = clamp(f / e); }
  else {
    const c = dot(d1, r);
    if (e <= EPS) { t = 0; s = clamp(-c / a); }
    else {
      const b = dot(d1, d2), den = a * e - b * b;
      s = den > EPS ? clamp((b * f - c * e) / den) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); }
    }
  }
  return Math.hypot(r[0] + d1[0] * s - d2[0] * t, r[1] + d1[1] * s - d2[1] * t, r[2] + d1[2] * s - d2[2] * t);
}

// packCell(spec, opts): opts { seed (a number or string, mixed into the stream), tries (per piece, default 3000) }
export function packCell(spec, opts = {}) {
  const sd = spec.shape && spec.shape.sd, body = spec.shape && spec.shape.body;
  if (typeof sd !== 'function' || !body || !body.x || !body.y || !body.z) throw new Error('packCell: spec.shape.sd and spec.shape.body {x, y, z} are required');
  const stream = (spec.streams || []).find(s => s.key === 'pack');
  if (!stream) throw new Error("packCell: spec.streams needs a 'pack' stream");
  const rng = createRng(opts.seed !== undefined ? `${stream.name}#${opts.seed}` : stream.name);
  const maxTries = opts.tries || 3000;
  const CL = spec.clearances || {}, nu = spec.nucleus;
  const apart = CL.packApart ?? DEFAULT_APART;
  const nucGap = nu ? (nu.gap ?? 0) : 0;
  const nucDist = nu ? p => ellipsoidDist(p, nu.centre, nu.radii) : () => Infinity;
  const [bx, by, bz] = [body.x, body.y, body.z];
  const boxVol = (bx[1] - bx[0]) * (by[1] - by[0]) * (bz[1] - bz[0]);
  const sample = () => [rng.range(bx[0], bx[1]), rng.range(by[0], by[1]), rng.range(bz[0], bz[1])];

  // the cytoplasm: cell volume minus the nucleus, by sampling the box
  let inside = 0;
  for (let i = 0; i < SAMPLES; i++) { const p = sample(); if (sd(p[0], p[1], p[2]) < 0 && nucDist(p) > 0) inside++; }
  const cytoVolume = boxVol * inside / SAMPLES;

  // the work list: every piece with its size, drawn in advance (so the order of draws does not depend on how the placing goes)
  const kinds = Object.keys(PACK_KINDS).filter(k => spec.pack && spec.pack[k]);
  const work = [], report = {};
  for (const kind of kinds) {
    const e = spec.pack[kind], K = PACK_KINDS[kind];
    const draw = () => K.shape === 'capsule' ? { len: rng.range(...e.length), w: rng.range(...e.width) } : { r: rng.range(...e.radius) };
    const vol = s => K.shape === 'capsule' ? capsuleVolume(s.len, s.w) : sphereVolume(s.r);
    const items = [];
    if (e.count !== undefined) for (let i = 0; i < e.count; i++) items.push(draw());
    else { let v = 0; const target = e.volumeFraction * cytoVolume; while (v < target) { const s = draw(); items.push(s); v += vol(s); } }
    items.forEach((s, i) => work.push({ kind, order: i, size: s, volume: vol(s) }));
    report[kind] = { askedCount: items.length, placedCount: 0, askedVolumeFraction: e.volumeFraction ?? null, placedVolumeFraction: 0, tries: 0 };
  }
  const kindIndex = Object.fromEntries(kinds.map((k, i) => [k, i]));
  work.sort((a, b) => b.volume - a.volume || kindIndex[a.kind] - kindIndex[b.kind] || a.order - b.order);

  // the grid: piece ids by cell (every cell the piece's box touches)
  const pieces = [], grid = new Map(), stamp = [];
  let stampNow = 0;
  const cellKey = (i, j, k) => ((i + 256) * 1024 + (j + 256)) * 1024 + (k + 256);
  const cellsOf = (lo, hi) => {
    const out = [];
    const i0 = Math.floor((lo[0] - bx[0]) / CELL), i1 = Math.floor((hi[0] - bx[0]) / CELL);
    const j0 = Math.floor((lo[1] - by[0]) / CELL), j1 = Math.floor((hi[1] - by[0]) / CELL);
    const k0 = Math.floor((lo[2] - bz[0]) / CELL), k1 = Math.floor((hi[2] - bz[0]) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) out.push(cellKey(i, j, k));
    return out;
  };
  const clashes = (a, b, r, lo, hi) => {
    stampNow++;
    for (const key of cellsOf(lo, hi)) {
      const ids = grid.get(key); if (!ids) continue;
      for (const id of ids) {
        if (stamp[id] === stampNow) continue;
        stamp[id] = stampNow;
        const o = pieces[id];
        if (segSegDist(a, b, o.a, o.b) < r + o.r + apart) return true;
      }
    }
    return false;
  };

  const out = { mitos: [], lyso: [], vesicles: [], perox: [] };
  for (const w of work) {
    const K = PACK_KINDS[w.kind], wall = CL[K.wall] ?? DEFAULT_WALL, rep = report[w.kind];
    const r = K.shape === 'capsule' ? w.size.w / 2 : w.size.r, half = K.shape === 'capsule' ? Math.max(0, w.size.len - w.size.w) / 2 : 0;
    for (let t = 0; t < maxTries; t++) {
      rep.tries++;
      const p = sample();
      if (sd(p[0], p[1], p[2]) > -(r + wall)) continue;
      const dir = half > 0 ? rng.unit() : [1, 0, 0];
      const a = [p[0] - dir[0] * half, p[1] - dir[1] * half, p[2] - dir[2] * half], b = [p[0] + dir[0] * half, p[1] + dir[1] * half, p[2] + dir[2] * half];
      let ok = true;
      for (let i = 0; ok && i < PTS; i++) {
        const f = PTS === 1 ? 0.5 : i / (PTS - 1), q = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
        if (sd(q[0], q[1], q[2]) > -(r + wall) || nucDist(q) < r + nucGap) ok = false;
      }
      if (!ok) continue;
      const pad = r + apart;
      const lo = [Math.min(a[0], b[0]) - pad, Math.min(a[1], b[1]) - pad, Math.min(a[2], b[2]) - pad];
      const hi = [Math.max(a[0], b[0]) + pad, Math.max(a[1], b[1]) + pad, Math.max(a[2], b[2]) + pad];
      if (clashes(a, b, r, lo, hi)) continue;
      const id = pieces.length;
      pieces.push({ a, b, r });
      for (const key of cellsOf([lo[0] + apart, lo[1] + apart, lo[2] + apart], [hi[0] - apart, hi[1] - apart, hi[2] - apart])) { let l = grid.get(key); if (!l) grid.set(key, l = []); l.push(id); }
      if (K.shape === 'capsule') out.mitos.push({ p, dir, w: w.size.w, L: w.size.len, roll: rng.range(0, 2 * Math.PI) });
      else out[K.out].push({ p, r });
      rep.placedCount++; rep.placedVolumeFraction += w.volume / cytoVolume;
      break;
    }
  }
  return { ...out, report: { cytoplasmVolume: cytoVolume, kinds: report } };
}
