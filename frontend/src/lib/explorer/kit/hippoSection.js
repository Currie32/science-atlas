// The transverse section of the hippocampal body, as data: the centre lines of the three folded
// sheets (the cornu ammonis; the dentate gyrus; and the sheet that runs on from CA1 through the
// subiculum, presubiculum and parasubiculum into the cortex of the parahippocampal gyrus, which keeps
// one side to the pia all the way), what lies at every point of the section, and a painted picture of it in two looks (a Nissl stain
// and natural tissue). Pure maths plus one DataTexture-free raster (a Uint8Array); no DOM, so it runs
// in the tests. 1 unit = 1.2 mm.
//
// CA1's layers are those measured in people: alveus 0.34, stratum oriens 0.06, stratum pyramidale
// 1.13 (broad and loosely filled), stratum radiatum 0.55, stratum lacunosum-moleculare 0.62 mm
// (Montero-Crespo 2020, eLife; pyramidale again 1.11 mm in Mertens 2024). CA2 keeps a narrow, dense
// cell layer and CA3 a looser one; the dentate molecular layer is 0.6 mm and the granule cell layer
// 0.2 mm (Duvernoy; Amaral & Witter). The order of the fields and the shape of the whole section follow
// the human body sections of González-Arnay et al. 2024 (looked at, not traced). The widths and layers of
// the subiculum, presubiculum, parasubiculum, the CA2 and CA3 strata and the cortex of the parahippocampal
// gyrus have no measured figure here and are our estimate.
import { smoothPoints } from './tube.js';
import { makeNoise3 } from './noise.js';
import { createRng } from '../rng.js';

export const UNIT = 1.2e-3;

// centre line of the pyramidal layer: subiculum -> CA1 -> CA2 -> CA3 -> the hook into the hilus
const CA_PTS = [[-4.3, -1.7], [-4.6, -0.3], [-4.15, 1.3], [-2.95, 2.4], [-1.2, 2.95], [0.6, 3.05], [2.2, 2.8], [3.4, 1.95], [3.95, 0.85], [3.75, -0.1], [3.0, -0.5], [2.0, -0.45], [1.1, -0.2]];
// centre line of the granule cell layer of the dentate gyrus (a C open to the right)
const DG_PTS = [[2.7, 0.85], [1.3, 1.0], [-0.6, 0.85], [-1.9, 0.2], [-2.0, -0.6], [-1.0, -1.3], [0.8, -1.5], [2.4, -1.2]];

// field boundaries as fractions of the length of the CA path (the first 12 % of the CA path is not drawn from it: there the sheet
// below runs on as the subiculum)
export const FIELDS = { ca1: [0.12, 0.5], ca2: [0.5, 0.59], ca3: [0.59, 0.86], ca4: [0.86, 1.0] };
export const STRATA_END = 0.86;   // past here the hook has only its cell band; the strata have thinned away by 0.9

// CA1's layers as measured in people, mm (mean, SD): Montero-Crespo 2020; the order goes from the ventricle inwards
export const CA1_MM = { alveus: [0.34, 0.12], so: [0.06, 0.03], sp: [1.13, 0.33], sr: [0.55, 0.31], slm: [0.62, 0.16] };
const MM = 1 / 1.2;   // units per mm
const AL0 = -0.82;    // the outer edge of the alveus (the outline runs just outside it)
// CA1 as offsets d across the CA path, units (positive is towards the dentate gyrus); d = 0 is mid pyramidale
export const CA1_LAYERS = (() => {
  const so0 = AL0 + CA1_MM.alveus[0] * MM, sp0 = so0 + CA1_MM.so[0] * MM, sp1 = sp0 + CA1_MM.sp[0] * MM;
  const sr1 = sp1 + CA1_MM.sr[0] * MM;
  return { alveus: [AL0, so0], so: [so0, sp0], sp: [sp0, sp1], sr: [sp1, sr1], slm: [sr1, sr1 + CA1_MM.slm[0] * MM] };
})();
// across the dentate gyrus (offset e; positive is away from the hilus), at the middle of a blade; the blades thin to their tips
export const DG_LAYERS = { hilus: [-1.7, -0.09], gcl: [-0.09, 0.09], ml: [0.09, 0.58] };
// across the parahippocampal (entorhinal) cortex: depth below the pial surface, in units
export const PH_LAYERS = { I: [0, 0.2], II: [0.2, 0.46], III: [0.46, 0.9], IV: [0.9, 1.05], V: [1.05, 1.4], VI: [1.4, 1.85], wm: [1.85, 2.4] };

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function makeCentre(pts, n = 280) {
  const P = smoothPoints(pts.map(([x, y]) => [x, y, 0]), n - 1);
  const c = { n, x: new Float32Array(n), y: new Float32Array(n), tx: new Float32Array(n), ty: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n) };
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
    const tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1;
    c.x[i] = P[i].x; c.y[i] = P[i].y; c.tx[i] = tx / l; c.ty[i] = ty / l; c.nx[i] = ty / l; c.ny[i] = -tx / l;
  }
  return c;
}
export const CA = makeCentre(CA_PTS), DG = makeCentre(DG_PTS);
const arcOf = c => { const s = new Float32Array(c.n); for (let i = 1; i < c.n; i++) s[i] = s[i - 1] + Math.hypot(c.x[i] - c.x[i - 1], c.y[i] - c.y[i - 1]); return s; };
export const CA_LEN = arcOf(CA)[CA.n - 1], DG_LEN = arcOf(DG)[DG.n - 1];

// a point at fraction u along a centre line, offset d to the positive side
export function at(c, u, d = 0) {
  const f = Math.min(c.n - 1.0001, Math.max(0, u * (c.n - 1))), i = Math.floor(f), t = f - i;
  const nx = c.nx[i] + (c.nx[i + 1] - c.nx[i]) * t, ny = c.ny[i] + (c.ny[i + 1] - c.ny[i]) * t, l = Math.hypot(nx, ny) || 1;
  return [c.x[i] + (c.x[i + 1] - c.x[i]) * t + nx / l * d, c.y[i] + (c.y[i + 1] - c.y[i]) * t + ny / l * d];
}
// the unit direction along the line at fraction u
export function tangent(c, u) {
  const f = Math.min(c.n - 1.0001, Math.max(0, u * (c.n - 1))), i = Math.floor(f), t = f - i;
  const tx = c.tx[i] + (c.tx[i + 1] - c.tx[i]) * t, ty = c.ty[i] + (c.ty[i + 1] - c.ty[i]) * t, l = Math.hypot(tx, ty) || 1;
  return [tx / l, ty / l];
}
// the outline of a band between two offsets, between two fractions, as a closed list of [x, y]
export function bandOutline(c, u0, u1, a, b, step = 1) {
  const i0 = Math.round(u0 * (c.n - 1)), i1 = Math.round(u1 * (c.n - 1)), out = [];
  for (let i = i0; i <= i1; i += step) out.push([c.x[i] + c.nx[i] * a, c.y[i] + c.ny[i] * a]);
  for (let i = i1; i >= i0; i -= step) out.push([c.x[i] + c.nx[i] * b, c.y[i] + c.ny[i] * b]);
  return out;
}

// ---------- the sheet that runs on from CA1: subiculum, presubiculum, parasubiculum and the parahippocampal gyrus ----------
// Its centre line starts on the underside of the gyrus, comes round the medial end, runs back towards the side under the dentate gyrus
// and turns up into CA1, where it lies on CA's own line. So its normal (and CA's) points to the pial side all the way, and the alveus and
// white matter lie on the other: the sheet never turns over.
const SH_PTS = [[-5.3, -5.3], [-3.9, -5.82], [-2.3, -6.12], [0.0, -6.25], [2.4, -6.12], [4.25, -5.65], [5.3, -4.75], [5.3, -3.95], [4.65, -3.38], [3.55, -3.2], [2.3, -3.33],
  [0.8, -3.48], [-0.9, -3.45], [-2.4, -3.05], [-3.5, -2.35], [-4.2, -1.45], ...[0.06, 0.09, 0.12, 0.15, 0.18].map(u => at(CA, u, 0))];
export const SH = makeCentre(SH_PTS, 420);
const SH_ARC = arcOf(SH);
const J_U = FIELDS.ca1[0];   // where the sheet leaves CA: the CA1 and subiculum border
const J_S = (() => { const [jx, jy] = at(CA, J_U, 0); let best = 0, bd = 1e9; for (let i = 0; i < SH.n; i++) { const d = Math.hypot(SH.x[i] - jx, SH.y[i] - jy); if (d < bd) { bd = d; best = i; } } return SH_ARC[best]; })();
export const SH_END = J_S;   // the length of the sheet from the junction to its far end (under the gyrus)
// the point at arc length s from the junction (positive away from CA, along the sheet), offset d to the pial side
export function shFraction(s) {   // the fraction along SH's own line (from its far end) of the point at arc length s from the junction
  const a = J_S - s;
  let lo = 0, hi = SH.n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (SH_ARC[m] < a) lo = m; else hi = m; }
  return (lo + clamp((a - SH_ARC[lo]) / (SH_ARC[hi] - SH_ARC[lo] || 1), 0, 1)) / (SH.n - 1);
}
export const shAt = (s, d = 0) => at(SH, shFraction(s), d);
export const shTangent = s => tangent(SH, shFraction(s));
// the fields along the sheet, in units of arc length from the junction: the subiculum (with its pre- and parasubiculum), then the
// entorhinal cortex on the crown and underside of the gyrus
export const SH_FIELDS = { sub: [0, 8.4], pre: [8.4, 10.1], para: [10.1, 11.2], ento: [11.2, SH_END] };

// ---------- nearest point on a centre line (a coarse grid finds the neighbourhood, then a short scan) ----------
const BX0 = -7, BY0 = -8, BW = 14.5, BH = 15, GC = 0.06;
const GNX = Math.ceil(BW / GC), GNY = Math.ceil(BH / GC);
class Nearest {
  constructor(c, grid = true) {
    this.c = c;
    this.r = 0; this.d = 0; this.a = 0; this.i = 0;
    if (!grid) return;   // a full scan for every point: only for the few points the outline is made from
    this.cell = new Int16Array(GNX * GNY);
    for (let gy = 0; gy < GNY; gy++) for (let gx = 0; gx < GNX; gx++) {
      const x = BX0 + (gx + 0.5) * GC, y = BY0 + (gy + 0.5) * GC;
      let best = 0, bd = 1e9;
      for (let i = 0; i < c.n; i++) { const d = (c.x[i] - x) ** 2 + (c.y[i] - y) ** 2; if (d < bd) { bd = d; best = i; } }
      this.cell[gy * GNX + gx] = best;
    }
  }
  // sets this.i (index), this.u, this.d (signed offset), this.a (along the line beyond an end), this.r (distance)
  at(x, y) {
    const c = this.c;
    let from = 0, to = c.n - 1;
    if (this.cell) {
      const gx = Math.min(GNX - 1, Math.max(0, Math.floor((x - BX0) / GC))), gy = Math.min(GNY - 1, Math.max(0, Math.floor((y - BY0) / GC)));
      from = Math.max(0, this.cell[gy * GNX + gx] - 6); to = Math.min(c.n - 1, this.cell[gy * GNX + gx] + 6);
    }
    let best = from, bd = 1e9;
    for (let i = from; i <= to; i++) { const d = (c.x[i] - x) ** 2 + (c.y[i] - y) ** 2; if (d < bd) { bd = d; best = i; } }
    const dx = x - c.x[best], dy = y - c.y[best];
    this.i = best; this.u = best / (c.n - 1);
    const a = dx * c.tx[best] + dy * c.ty[best];
    // the offset from the chord to the neighbouring sample, with the normal turning smoothly between them: no steps
    const nb = clamp(best + (a >= 0 ? 1 : -1), 0, c.n - 1);
    const sx = c.x[nb] - c.x[best], sy = c.y[nb] - c.y[best], len2 = sx * sx + sy * sy;
    const t = len2 ? clamp((dx * sx + dy * sy) / len2, 0, 1) : 0;
    const nx = c.nx[best] + (c.nx[nb] - c.nx[best]) * t, ny = c.ny[best] + (c.ny[nb] - c.ny[best]) * t;
    this.d = ((dx - sx * t) * nx + (dy - sy * t) * ny) / Math.hypot(nx, ny);
    this.a = (best === 0 && a < 0) || (best === c.n - 1 && a > 0) ? a : 0;
    this.r = Math.sqrt(bd);
    return this;
  }
}
// ---------- the outline of the whole section ----------
// Along the top and the left it hugs the alveus (the CA path offset by -0.82); past the fimbria it comes round the dentate gyrus's free
// edge, into the open mouth of the hippocampal sulcus, and out again along the pial surface of the subiculum and the parahippocampal
// gyrus, round its medial end and back along its underside; on the side away from the middle the white matter is cut off.
// Each point is tagged with what surface it is: 'alveus' (ventricle side), 'dg' (the dentate gyrus and the sulcus), 'sub' (the pial side
// of the subiculum with the pre- and parasubiculum) or 'ph' (the pial side of the gyrus's entorhinal cortex).
function closedSpline(pts, n) {
  const P = smoothPoints(pts.map(([x, y]) => [x, y, 0]), n, true);
  return P.slice(0, n).map(p => [p.x, p.y]);
}
export const MOUTH_U = 0.9;   // the sulcus is open from the tip of the lower blade to about here on the dentate gyrus; further in, it is closed
// the fimbria: an oval of white matter on the top right edge (a cut across the bundle)
export const FIMBRIA = { c: [4.7, 2.8], rx: 0.95, ry: 0.5, rot: 0.85 };

export function insideOutline(x, y, poly = OUTLINE) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function insideFimbria(x, y, k = 1) {
  const f = FIMBRIA, c = Math.cos(-f.rot), s = Math.sin(-f.rot), dx = x - f.c[0], dy = y - f.c[1];
  const u = (dx * c - dy * s) / f.rx, v = (dx * s + dy * c) / f.ry;
  return u * u + v * v <= k * k;
}

// ---------- the nearest-point grids ----------
let NCA = null, NDG = null, NSH = null;
function nearests() { if (!NCA) { NCA = new Nearest(CA); NDG = new Nearest(DG); NSH = new Nearest(SH); } return [NCA, NDG, NSH]; }

// ---------- the dentate gyrus: its blades thin and end rounded ----------
const dgEndDist = u => Math.min(u, 1 - u) * DG_LEN;
const dgTau = u => sm(0, 1.1, dgEndDist(u));      // 0 at a tip, 1 in the middle of a blade
export const gclHalf = u => DG_LAYERS.gcl[1] * (0.45 + 0.55 * dgTau(u));
export const mlEnd = u => gclHalf(u) + (DG_LAYERS.ml[1] - DG_LAYERS.ml[0]) * (0.25 + 0.75 * dgTau(u));

// beyond a tip the cap is rounded: as wide as the granule layer on the hilus side, as the molecular layer on the other
function capReach(n, x, y, gh, me) {
  const dx = x - n.c.x[n.i], dy = y - n.c.y[n.i], r = Math.hypot(dx, dy) || 1e-9;
  return gh + (me - gh) * clamp((dx * n.c.nx[n.i] + dy * n.c.ny[n.i]) / r, 0, 1);
}

// ---------- the thickness of the CA layers along the path ----------
// The distance across a line (offset d) at which its normal first reaches the dentate gyrus's molecular layer
function dgGap(ndg, line, u) {
  for (let d = 0.2; d < 2.8; d += 0.01) {
    const [x, y] = at(line, u, d);
    ndg.at(x, y);
    const lim = mlEnd(ndg.u);
    if (ndg.a ? ndg.r < capReach(ndg, x, y, gclHalf(ndg.u), lim) : Math.abs(ndg.d) < lim) return d;
  }
  return 2.8;
}
const dgGapAt = u => dgGap(nearests()[1], CA, u);
const CLEFT = 0.06;   // the hippocampal sulcus: at least about 70 µm between the two molecular layers
// the six edges [alveus, oriens, pyramidale, radiatum, lacunosum-moleculare, end] as offsets d, at u, with `gap` to the dentate gyrus
function edgesFor(u, gap) {
  const L = CA1_LAYERS, so0 = L.so[0], sp0 = L.sp[0], sp1 = L.sp[1];
  // CA1: measured thickness; radiatum and lacunosum-moleculare share the room there is, within one SD of their means
  const room = gap - CLEFT - sp1;
  const sr = clamp(room * 0.47, (CA1_MM.sr[0] - 0.2) * MM, 0.58);
  const slm = clamp(room - sr, (CA1_MM.slm[0] - 0.12) * MM, 0.60);
  const ca1 = [AL0, so0, sp0, sp1, sp1 + sr, sp1 + sr + slm];
  // CA2 and CA3: narrower cell layer (CA2 dense, CA3 a little looser), thinner strata where the dentate gyrus lies close
  const tq = clamp((u - 0.45) / 0.3, 0, 1), sre = 0.95 - 0.38 * tq, slme = sre + 0.35 - 0.12 * tq;
  const hw = 0.12 + 0.04 * sm(0.57, 0.63, u);
  const end = Math.min(slme, gap - 0.04);
  const ca23 = [AL0, -0.56, -hw, hw, hw + (end - hw) * (sre - hw) / (slme - hw), end];
  const w = sm(0.43, 0.53, u), e = ca1.map((v, i) => lerp(v, ca23[i], w));
  e[5] = Math.min(e[5], gap - 0.03);
  e[4] = Math.min(e[4], e[5] - 0.1);
  // the strata thin away into the hook; only the cell band goes on
  const t = sm(0.76, 0.9, u);
  e[0] = lerp(e[0], e[2], t); e[1] = lerp(e[1], e[2], t); e[4] = lerp(e[4], e[3], t); e[5] = lerp(e[5], e[3], t);
  return e;
}
let EDGES = null;
function edgeTable() {
  if (EDGES) return EDGES;
  const n = CA.n, raw = new Float32Array(n);
  for (let i = 0; i < n; i++) raw[i] = dgGapAt(i / (n - 1));
  const smooth = raw.map((_, i) => { let s = 0, w = 0; for (let k = -6; k <= 6; k++) { const j = clamp(i + k, 0, n - 1), q = 7 - Math.abs(k); s += raw[j] * q; w += q; } return s / w; });
  EDGES = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) EDGES.set(edgesFor(i / (n - 1), smooth[i]), i * 6);
  return EDGES;
}
// edges at u, written into `out` (6 numbers)
function edgesAt(u, out) {
  const E = edgeTable(), f = clamp(u, 0, 1) * (CA.n - 1), i = Math.min(CA.n - 2, Math.floor(f)), t = f - i;
  for (let k = 0; k < 6; k++) out[k] = E[i * 6 + k] + (E[(i + 1) * 6 + k] - E[i * 6 + k]) * t;
  return out;
}
// the offsets of CA's layers at u
export function caEdges(u) {
  const e = edgesAt(u, []);
  return { alveus: [e[0], e[1]], so: [e[1], e[2]], sp: [e[2], e[3]], sr: [e[3], e[4]], slm: [e[4], e[5]] };
}
export const srEnd = u => caEdges(u).sr[1];
export const slmEnd = u => caEdges(u).slm[1];
// the half width of the cell band of the hook (CA3c / CA4), which tapers to a rounded end
export const hookHalf = u => 0.16 + 0.13 * sm(STRATA_END, 0.91, u) - 0.17 * sm(0.91, 1.0, u);

// ---------- the sheet beyond CA1: its pial surface and its layers ----------
// offsets d as across CA (0 near the middle of the cell layer, positive to the pia). The pial surface follows the dentate gyrus at the
// width of the sulcus where the dentate gyrus lies over it, and elsewhere is as thick as the field there (all our estimate).
const E5_J = (() => edgesFor(J_U, dgGap(new Nearest(DG, false), CA, J_U))[5])();   // CA1's pial surface where the sheet leaves it
const tmax = s => lerp(lerp(lerp(lerp(E5_J, 1.38, sm(0.0, 2.4, s)), 1.15, sm(SH_FIELDS.pre[0] - 1.2, SH_FIELDS.pre[0] + 0.8, s)),
  1.02, sm(SH_FIELDS.para[0] - 0.4, SH_FIELDS.para[0] + 0.5, s)), 0.95, sm(SH_FIELDS.ento[0] - 0.4, SH_FIELDS.ento[0] + 0.6, s));
const TOP_STEP = 0.1, TOP_FROM = -1;
const TOP = (() => {
  const ndg = new Nearest(DG, false), n = Math.ceil((SH_END - TOP_FROM) / TOP_STEP) + 2, raw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = TOP_FROM + i * TOP_STEP;
    const t = tmax(s);
    // under the dentate gyrus the surfaces lie a sulcus width apart
    raw[i] = s < 0 || s > SH_FIELDS.para[0] ? t : Math.min(t, dgGap(ndg, SH, shFraction(s)) - CLEFT);
  }
  return raw.map((_, i) => { let v = 0, w = 0; for (let k = -4; k <= 4; k++) { const j = clamp(i + k, 0, n - 1), q = 5 - Math.abs(k); v += raw[j] * q; w += q; } return v / w; });
})();
// the offset of the pial surface at arc length s from the junction
export function shTop(s) {
  const f = clamp((s - TOP_FROM) / TOP_STEP, 0, TOP.length - 1.001), i = Math.floor(f);
  return TOP[i] + (TOP[i + 1] - TOP[i]) * (f - i);
}
// the subiculum: a broad molecular layer, a broad and loose layer of pyramidal cells and the alveus under it, from CA1's own edges at the
// junction (d from the pia side down: c1 top of the cells, c0 their bottom)
const SUB_C0 = CA1_LAYERS.sp[0], MOL_J = E5_J - CA1_LAYERS.sp[1];
export function subEdges(s) {
  const top = shTop(s), mol = lerp(lerp(MOL_J, 0.74, sm(0.0, 2.2, s)), 0.42, sm(SH_FIELDS.pre[0] - 1.8, SH_FIELDS.pre[0] + 0.2, s));
  return { top, c1: top - mol, c0: SUB_C0, alveus: AL0 };
}
// the cortex beyond it: depths below the pia where one layer ends [I, II, III, IV, V, VI], for the presubiculum (a dense layer II of small
// cells, then a pale gap), the parasubiculum and the entorhinal cortex (PH_LAYERS), blended into each other
const CORTEX_PRE = [0.42, 0.74, 0.92, 1.08, 1.45, 1.85], CORTEX_PARA = [0.3, 0.72, 0.96, 1.1, 1.45, 1.85];
const CORTEX_ENTO = [PH_LAYERS.I, PH_LAYERS.II, PH_LAYERS.III, PH_LAYERS.IV, PH_LAYERS.V, PH_LAYERS.VI].map(l => l[1]);
export function cortexEdges(s, out = []) {
  const a = sm(SH_FIELDS.para[0] - 0.5, SH_FIELDS.para[0] + 0.5, s), b = sm(SH_FIELDS.ento[0] - 0.6, SH_FIELDS.ento[0] + 0.7, s);
  for (let i = 0; i < 6; i++) out[i] = lerp(lerp(CORTEX_PRE[i], CORTEX_PARA[i], a), CORTEX_ENTO[i], b);
  return out;
}

// ---------- the outline ----------
// (the points are listed with what surface each is on)
function buildOutline() {
  const pts = [], tags = [];
  const push = (tag, ...p) => { for (const q of p) { pts.push(q); tags.push(tag); } };
  // the ventricle side: the alveus of the subiculum's start and of CA1, CA2 and CA3, over the top and down to the dentate gyrus
  push('alveus', [-5.14, -2.1], [-5.3, -1.2]);
  for (let k = 0; k <= 15; k++) { const u = 0.14 + 0.605 * k / 15, i = Math.round(u * (CA.n - 1)); push('alveus', [CA.x[i] + CA.nx[i] * -0.84, CA.y[i] + CA.ny[i] * -0.84]); }
  push('alveus', [4.12, -0.86], [3.55, -1.12]);
  // the dentate gyrus's free edge below the hook, then along its lower blade into the mouth of the sulcus
  push('dg', [2.98, -1.2], [2.64, -1.26]);
  for (let k = 0; k <= 4; k++) { const u = 0.975 - (0.975 - MOUTH_U) * k / 4; push('dg', at(DG, u, mlEnd(u) + 0.02)); }
  // the pial surface of the subiculum, presubiculum, parasubiculum and entorhinal cortex, out along the top, round the medial end and back
  const mx = at(DG, MOUTH_U, mlEnd(MOUTH_U))[0];
  let sm0 = 3;
  while (sm0 < SH_FIELDS.ento[0] && shAt(sm0, shTop(sm0))[0] < mx + 0.05) sm0 += 0.05;
  // the gyrus runs on out of the picture at the side away from the middle: it is cut straight across there, with the white matter above it
  let end = SH_END;
  while (end > sm0 && shAt(end, shTop(end))[0] < -4.75) end -= 0.05;
  const n = Math.ceil((end - sm0) / 0.62);
  for (let k = 0; k <= n; k++) { const s = sm0 + (end - sm0) * k / n; push(s < SH_FIELDS.ento[0] ? 'sub' : 'ph', shAt(s, shTop(s))); }
  push('ph', [-4.95, -6.2], [-5.0, -5.0]);
  push('alveus', [-5.04, -4.0], [-5.04, -3.1]);
  return { pts, tags };
}
const BUILT = buildOutline();
const SPLINED = closedSpline(BUILT.pts, 200);
// what surface each point of the outline lies on: the tag of the nearest stretch of the listed points
const tagOf = ([x, y]) => {
  let best = 0, bd = 1e9;
  const P = BUILT.pts, n = P.length;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = P[i], [bx, by] = P[(i + 1) % n], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (d < bd) { bd = d; best = t < 0.5 ? i : (i + 1) % n; }
  }
  return BUILT.tags[best];
};
const TAGS = SPLINED.map(tagOf);
// the list starts where the ventricle side starts (after the pial side), so that each surface is one unbroken run of points
const FIRST = Math.max(0, TAGS.findIndex((t, i) => t === 'alveus' && TAGS[(i + TAGS.length - 1) % TAGS.length] === 'ph'));   // (the last surface is the entorhinal one)
const turnList = a => a.slice(FIRST).concat(a.slice(0, FIRST));
export const OUTLINE = turnList(SPLINED);
export const OUTLINE_ARC = turnList(TAGS);
export const BOX = (() => { const xs = OUTLINE.map(p => p[0]), ys = OUTLINE.map(p => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; })();
// The point of the section the solid's long axis passes through (the middle of the box of the outline before step hr-3, kept so that the
// cornu ammonis, the dentate gyrus and the fimbria of the solid stay where they were)
export const CENTRE = [-0.308766, -0.545121];

// ---------- what lies at a point ----------
// kinds: alveus so sp sr slm ml gcl hilus ca4 | ph(I..VI, wm) | fimbria | fissure | white | out
export const KIND = { out: 0, alveus: 1, so: 2, sp: 3, sr: 4, slm: 5, ml: 6, gcl: 7, hilus: 8, ca4: 9, phI: 10, phII: 11, phIII: 12, phIV: 13, phV: 14, phVI: 15, phwm: 16, fimbria: 17, fissure: 18, white: 19, subp: 20 };
const KIND_NAME = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [v, k]));
export const kindName = k => KIND_NAME[k];

// every layer border wanders by some tens of micrometres: the offsets are shifted by smooth seeded noise
const WARP = makeNoise3(613);
const fbm = (x, y, z, oct) => WARP.fbm(x, y, z, oct);
// the hilus opens towards CA3: between the tips of the two blades, a soft-edged patch
const MOUTH = (() => {
  const a = at(DG, 0, -0.05), b = at(DG, 1, -0.05);
  return closedSpline([a, [2.98, 0.66], [3.2, 0.1], [3.05, -0.5], [2.72, -0.95], b, [2.0, -1.0], [1.6, 0.2], [2.0, 0.8]], 60);
})();

const cortexKind = (p, b) => (p < b[0] ? KIND.phI : p < b[1] ? KIND.phII : p < b[2] ? KIND.phIII : p < b[3] ? KIND.phIV : p < b[4] ? KIND.phV : p < b[5] ? KIND.phVI : KIND.phwm);
const caKind = (d, e) => (d < e[1] ? KIND.alveus : d < e[2] ? KIND.so : d < e[3] ? KIND.sp : d < e[4] ? KIND.sr : KIND.slm);

// out: { kind, family ('ca' | 'sub' | 'ph' | 'dg' | null), u, d } and, for painting, the sheet's arc length, pial surface and field
// (subiculum or cortex), the dentate gyrus's offsets and the jitter. `u` is the fraction along CA or the dentate gyrus, and for the sheet
// ('sub' and 'ph') the arc length from the junction with CA1, in units.
export function classify(x, y, out = {}) {
  const [nca, ndg, nsh] = nearests();
  const e = out.edges || (out.edges = [0, 0, 0, 0, 0, 0]);
  out.family = null; out.u = 0; out.d = 0; out.kind = KIND.white; out.fw = 0; out.x = x; out.y = y; out.top = 0;
  // the wander of the borders: jA for the thin outer layers, jB for the broad ones, jD for the dentate gyrus and cortex
  const jA = 0.022 * fbm(x * 3.3, y * 3.3, 11.5, 2), jB = 0.085 * fbm(x * 2.5, y * 2.5, 3.7, 3), jD = 0.05 * fbm(x * 4.1, y * 4.1, 8.2, 3);
  out.jA = jA; out.jB = jB; out.jD = jD;
  if (insideFimbria(x, y)) { out.kind = KIND.fimbria; return out; }
  nca.at(x, y); ndg.at(x, y); nsh.at(x, y);
  // the arc length of the nearest point of the sheet, from the junction
  const ss = J_S - (SH_ARC[nsh.i] + nsh.a);
  // the dentate gyrus: the granule cell layer and the molecular layer, thinning to rounded tips
  const uDg = ndg.u, eDg = ndg.a ? ndg.r : ndg.d, gh = gclHalf(uDg) + 0.034 * fbm(x * 8, y * 8, 2.2, 3), me = mlEnd(uDg) + jD;
  out.eDg = eDg; out.gh = gh; out.me = me; out.uDg = uDg; out.dgEnd = ndg.a !== 0;
  const inDgBand = ndg.a ? ndg.r < capReach(ndg, x, y, gh, me) : ndg.d >= -gh && ndg.d < me;
  if (inDgBand) {
    out.family = 'dg'; out.u = uDg; out.d = ndg.a ? ndg.r : ndg.d;
    out.kind = out.d < gh ? KIND.gcl : KIND.ml;
    return out;
  }
  // the strata of CA: the hook first (a band of cells inside the hilus)
  const uu = nca.u + 0.02 * fbm(x * 5, y * 5, 6.1, 2);
  if (uu > STRATA_END && Math.abs(nca.a ? nca.r : nca.d) < hookHalf(nca.u) + jB * 0.6) {
    out.family = 'ca'; out.u = nca.u; out.d = nca.a ? nca.r : nca.d; out.kind = KIND.ca4; return out;
  }
  // CA1, CA2 and CA3
  if (!nca.a && nca.u >= J_U && nca.u <= STRATA_END + 0.04) {
    edgesAt(nca.u, e);
    // the thin rim outside the alveus belongs to it, but not where the strata have thinned into the hook
    if (nca.d > e[0] - 0.18 * (1 - sm(0.74, 0.86, nca.u)) + jA && nca.d < e[5] + jB) {
      out.family = 'ca'; out.u = nca.u; out.d = nca.d; out.kind = caKind(nca.d - (nca.d < 0 ? jA : jB), e); out.top = e[5];
      return out;
    }
  }
  // the sheet beyond CA1: the subiculum, then the presubiculum, parasubiculum and the cortex of the parahippocampal gyrus
  if (ss > -0.15 && (!nsh.a || (nsh.i === 0 && nsh.r < 1.6))) {
    const d = nsh.d, top = shTop(ss);
    // the fields change across a slanted, wavering border (never along one straight line)
    const se = ss + 0.4 * fbm(x * 2.2, y * 2.2, 9.4, 3) + 0.55 * clamp(top - d - 0.9, -1, 1);
    const sub = se < SH_FIELDS.pre[0];
    const depth = top - d;
    if (d <= top + jB && depth < (sub ? top - AL0 + 0.18 : 2.5)) {
      out.u = ss; out.d = d; out.top = top; out.se = se;
      const p = depth - jD;
      if (sub) {
        const E = subEdges(ss);
        out.family = 'sub';
        // the first stretch continues CA1's strata; beyond it one molecular layer
        const near = ss + 0.45 * fbm(x * 3, y * 3, 2.6, 2) < 1.0;
        // under the subiculum the cells and the alveus run into each other unevenly: the borders there wander more
        const jS = out.jS = jB * 0.6 + 0.24 * fbm(x * 1.9, y * 1.9, 21.7, 3);
        if (near) { edgesAt(J_U, e); out.kind = caKind(d - (d < 0 ? jA : jB), e); }
        else out.kind = d - jB > E.c1 ? KIND.phI : d - jS > E.c0 ? KIND.subp : d > E.alveus + jS * 1.4 ? KIND.alveus : KIND.white;
        if (ss < 2.0 && d < AL0 + jA && d > AL0 - 0.18) out.kind = KIND.alveus;   // near CA1 the thin rim outside the alveus belongs to it
        return out;
      }
      out.family = 'ph';
      out.kind = cortexKind(p, cortexEdges(ss, out.cortex || (out.cortex = [0, 0, 0, 0, 0, 0])));
      if (out.kind === KIND.phwm) out.kind = KIND.white;   // under layer VI it is the same white matter as elsewhere
      return out;
    }
  }
  // the hilus: inside the C of the dentate gyrus, and the patch that opens towards CA3
  if ((!ndg.a && ndg.d < -gh && ndg.d > DG_LAYERS.hilus[0]) || insideOutline(x + jB * 1.5, y + jA * 4, MOUTH)) {
    out.family = 'dg'; out.u = uDg; out.d = Math.min(ndg.d, -gh); out.kind = KIND.hilus; return out;
  }
  // between the sheets: the closed hippocampal sulcus (a thin seam with pia and vessels), else white matter
  const nearCa = !nca.a && nca.u >= J_U && nca.u < 0.62, nearSh = !nsh.a && ss > -0.15 && ss < SH_FIELDS.para[0];
  if (nearCa || nearSh) {
    let top, d, fwu;
    if (nearCa && (!nearSh || nca.r <= nsh.r)) { edgesAt(nca.u, e); top = e[5]; d = nca.d; fwu = sm(0.0, 0.08, nca.u - J_U + 0.06); }
    else { top = shTop(ss); d = nsh.d; fwu = 1; }
    if (d > top - 0.05) {
      out.fw = sm(1.9, 1.2, ndg.r + jB * 2) * fwu;
      out.dCa = d; out.u = 0; out.top = top;
      if (out.fw > 0.5) { out.kind = KIND.fissure; return out; }
    }
  }
  return out;
}

// ---------- colours of the two looks ----------
const rgb = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const LOOKS = {
  // Nissl (cresyl violet): the dye binds the rough ER and the DNA, so cell bodies come out blue-violet
  // on a pale ground; white matter, which has almost no cell bodies, stays nearly unstained
  nissl: {
    bg: rgb(0xe4dfee), neuro: rgb(0xdcd5ea), wm: rgb(0xf1eee9), fissure: rgb(0xe6e0ed), pia: rgb(0xc3b3d3), cleft: rgb(0xf4f1f4),
    dense: rgb(0xb4a4d4), loose: rgb(0xc9bee0), mid: rgb(0xcbc0e1), ml: rgb(0xded8ed), slm: rgb(0xd6cee7), sr: rgb(0xe3ddef), so: rgb(0xd9d2e9), alveus: rgb(0xefece8),
    cortex: [rgb(0xe3ddee), rgb(0xb8a7d5), rgb(0xcdc1e2), rgb(0xe4dff0), rgb(0xbbabd8), rgb(0xcfc4e4), rgb(0xf0ede8)],
    fimbria: rgb(0xf0ede6), vessel: rgb(0xae8fb5), lumen: rgb(0xf1eaf0),
  },
  // fresh tissue: grey matter is pinkish grey, white matter creamy; the layers show only as faint tone changes
  natural: {
    bg: rgb(0xd9c5bc), neuro: rgb(0xd6beb4), wm: rgb(0xede4d1), fissure: rgb(0xd5aca3), pia: rgb(0xbf8880), cleft: rgb(0xe3c4bb),
    dense: rgb(0xc2a39b), loose: rgb(0xccafa6), mid: rgb(0xcdb1a8), ml: rgb(0xdcc7be), slm: rgb(0xd5beb5), sr: rgb(0xdbc4ba), so: rgb(0xd8c1b7), alveus: rgb(0xeee6d4),
    cortex: [rgb(0xdfcbc2), rgb(0xc7aaa1), rgb(0xd1b9b0), rgb(0xdac5bc), rgb(0xc6a9a0), rgb(0xd0b8af), rgb(0xede4d1)],
    fimbria: rgb(0xf1e9d7), vessel: rgb(0xa8564c), lumen: rgb(0x8e3f38),
  },
};
export const LOOK_NAMES = Object.keys(LOOKS);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// the colour across CA at offset d (jittered), with soft edges between the layers
function caColour(C, u, d, k) {
  const e = k.edges, dA = d - (d < 0 ? k.jA : k.jB), dB = d - k.jB;
  const narrow = sm(0.43, 0.53, u), sp = mix(C.loose, C.dense, narrow);
  let col = mix(C.alveus, C.so, sm(e[1] - 0.04, e[1] + 0.02, dA));
  // the cell layer fades in from the thin stratum oriens and out into radiatum: wide, soft edges where it is broad
  const soft = lerp(0.13, 0.05, narrow);
  col = mix(col, mix(sp, C.so, 0.35 * (1 - narrow) * (1 - sm(e[2], lerp(e[2], e[3], 0.7), dB))), sm(e[2] - 0.04, e[2] + soft, dA));
  col = mix(col, C.sr, sm(e[3] - soft, e[3] + soft, dB));
  col = mix(col, C.slm, sm(e[4] - 0.12, e[4] + 0.12, dB));
  col = mix(col, C.pia, 0.7 * sm(e[5] - 0.07, e[5] + 0.01, dB));
  return col;
}

// the colour of the subiculum across its depth: the alveus, a broad loose layer of pyramidal cells and a molecular layer whose outer
// part is a little denser (it carries on from CA1's stratum radiatum and lacunosum-moleculare), with pia on top
function subColour(C, k) {
  const E = subEdges(k.u), d = k.d, dA = d - (k.jS || 0), dB = d - k.jB, spread = sm(0.0, 2.6, k.u);
  let col = mix(C.alveus, mix(C.loose, C.so, 0.45), sm(E.c0 - 0.06, E.c0 + 0.14, dA));
  const inner = E.c1 + (E.top - E.c1) * 0.5;
  const mol = mix(mix(C.sr, C.slm, sm(inner - 0.18, inner + 0.18, dB)), C.cortex[0], 0.55 * spread);
  col = mix(col, mol, sm(E.c1 - 0.14, E.c1 + 0.14, dB));
  return col;
}

// the colour of the cortex beyond it, at depth p below the pia: the presubiculum's dense layer II with its pale gap, the parasubiculum,
// the entorhinal cortex (layer II in islands, so the picture of them is darker in clumps)
function sheetColour(C, k, n2) {
  const p = Math.max(0, k.top - k.d - k.jD * 0.7 + 0.09 * fbm(k.x * 1.5, k.y * 1.5, 12.3, 3)), b = cortexEdges(k.u, k.cortex || (k.cortex = [0, 0, 0, 0, 0, 0]));
  const pre = 1 - sm(SH_FIELDS.para[0] - 0.5, SH_FIELDS.para[0] + 0.5, k.u), ento = sm(SH_FIELDS.ento[0] - 0.6, SH_FIELDS.ento[0] + 0.7, k.u);
  const tones = [C.cortex[0], mix(C.cortex[1], C.dense, 0.3 * pre), mix(C.cortex[2], C.cortex[3], 0.85 * pre), C.cortex[3], C.cortex[4], C.cortex[5], C.cortex[6]];
  let col = tones[0];
  // the layers' borders are soft and wander each its own way, and the layers are not of even tone
  for (let i = 0; i < 6; i++) {
    const w = 0.09 * fbm(k.x * 2.1 + i * 7.3, k.y * 2.1, 4.4, 3), soft = i < 2 ? 0.07 : 0.13;
    col = mix(col, tones[i + 1], sm(b[i] - soft + w, b[i] + soft + w, p));
  }
  col = mix(col, C.cortex[3], 0.22 * sm(-0.25, 0.35, fbm(k.x * 1.1, k.y * 1.1, 6.6, 3)) * sm(0.35, 0.8, p) * (1 - sm(1.6, 1.85, p)));
  // layer II: islands of cells with paler gaps between them
  const at2 = 1 - sm(0.07, 0.19, Math.abs(p - (b[0] + b[1]) / 2)), clumps = sm(-0.12, 0.2, fbm(k.u * 2.7, 3.1, 8.8, 2));
  col = mix(col, C.dense, 0.45 * at2 * clumps * (ento + 0.5 * pre));
  return mix(col, C.cortex[2], 0.85 * at2 * (1 - clumps) * ento * sm(-0.3, 0.2, n2));
}

// colour (r, g, b, 0..255) at a classified point
function paintColour(k, look, n1, n2) {
  const C = LOOKS[look];
  const white = mix(C.wm, C.bg, 0.1 + 0.18 * sm(-0.3, 0.4, n1));
  let col;
  if (k.family === 'sub' || k.family === 'ph') {
    const cortex = sm(SH_FIELDS.pre[0] - 0.7, SH_FIELDS.pre[0] + 0.7, k.se);
    col = k.u < SH_FIELDS.pre[0] + 1 ? mix(subColour(C, k), cortex > 0 ? sheetColour(C, k, n2) : C.bg, cortex) : sheetColour(C, k, n2);
    // where the sheet leaves CA1 its layers carry on from CA1's, over a stretch of the sheet
    const join = sm(0.0, 1.8, k.u);
    if (join < 1) col = mix(caColour(C, J_U, k.d, { ...k, edges: edgesAt(J_U, k.joined || (k.joined = [0, 0, 0, 0, 0, 0])) }), col, join);
    // the deep edge fades into the white matter, and the free surface carries the pia
    const deep = k.family === 'sub' ? sm(AL0 - 0.02, AL0 - 0.22, k.d - (k.jS || 0) * 1.4) : sm(cortexEdges(k.u, k.cortex || [])[5] - 0.1, cortexEdges(k.u, k.cortex || [])[5] + 0.3, k.top - k.d - k.jD * 0.7);
    col = mix(col, white, deep);
    col = mix(col, C.pia, 0.65 * sm(0.09, 0.01, k.top - k.d + k.jB * 0.5) * join);
  } else switch (k.kind) {
    case KIND.alveus: case KIND.so: case KIND.sp: case KIND.sr: case KIND.slm: col = caColour(C, k.u, k.d, k); break;
    case KIND.ml: {
      const t = (k.d - k.gh) / (k.me - k.gh);
      col = mix(C.dense, C.ml, sm(0.0, 0.3, t)); col = mix(col, C.pia, 0.7 * sm(0.82, 1.0, t)); break;
    }
    case KIND.gcl: col = mix(C.dense, C.loose, sm(0.6, 1.0, Math.abs(k.d) / k.gh) * 0.55); break;
    case KIND.hilus: col = mix(C.neuro, C.mid, 0.3 * sm(-0.1, 0.3, n2)); col = mix(col, C.dense, 0.25 * sm(-0.2 - k.gh, -k.gh, k.d)); break;
    case KIND.ca4: {
      const h = hookHalf(k.u);
      col = mix(C.neuro, C.loose, (1 - sm(h * 0.3, h * 1.25, Math.abs(k.d - k.jB))) * (1 - sm(0.88, 1.0, k.u)));
      break;
    }
    case KIND.fimbria: col = C.fimbria; break;
    default: {   // white matter and the fissure
      col = white;
      if (k.fw > 0) {
        // a seam between the two molecular layers: pia on each side and a thin cleft in the middle
        const dc = k.dCa - k.top - k.jB, dd = k.eDg - k.me;
        const near = Math.min(Math.abs(dc), Math.abs(dd));
        let seam = mix(C.fissure, C.slm, 0.35 * sm(-0.2, 0.3, n1));
        seam = mix(seam, C.cleft, sm(0.02, 0.0, Math.abs(dc - dd) * 0.5 - 0.02) * sm(0.02, 0.06, near));
        seam = mix(seam, C.pia, sm(0.05, 0.0, near) * 0.9);
        col = mix(white, seam, k.fw);
      }
      break;
    }
  }
  // the hook thins into the hilus
  if (k.family === 'ca' && k.u > 0.76 && k.kind !== KIND.ca4) col = mix(col, mix(C.neuro, col, 0.4), sm(0.8, 0.9, k.u));
  return col;
}

// ---------- the direction of the fibres in the white matter: a smooth blend of the tangents of the two sheets ----------
function grainDir(x, y) {
  const [nca, , nsh] = nearests();
  let c = 0, s = 0;
  for (const n of [nca.at(x, y), nsh.at(x, y)]) {
    const a = 2 * Math.atan2(n.c.ty[n.i], n.c.tx[n.i]), w = 1 / (n.r * n.r + 0.12);
    c += w * Math.cos(a); s += w * Math.sin(a);
  }
  return 0.5 * Math.atan2(s, c);
}

// ---------- blood vessels: cut across (a ring) or along (a short wandering line) ----------
export function makeVessels(seed = 'hippo-vessels') {
  const rng = createRng(seed), list = [], k = {};
  const want = { grey: 70, fissure: 26, white: 34 }, got = { grey: 0, fissure: 0, white: 0 };
  const kindOf = v => (v === KIND.fissure ? 'fissure' : v === KIND.white || v === KIND.phwm || v === KIND.alveus ? 'white' : 'grey');
  for (let tries = 0; tries < 40000; tries++) {
    const x = rng.range(BOX.x0, BOX.x1), y = rng.range(BOX.y0, BOX.y1);
    if (!insideOutline(x, y)) continue;
    classify(x, y, k);
    if (k.kind === KIND.fimbria) continue;
    const t = kindOf(k.kind);
    if (got[t] >= want[t]) continue;
    got[t]++;
    if (rng.next() < (t === 'fissure' ? 0.5 : 0.65)) list.push({ x, y, r: rng.range(0.008, t === 'white' ? 0.026 : 0.022) });
    else {
      const th = t === 'fissure' || t === 'white' ? grainDir(x, y) : rng.range(0, 6.28), len = rng.range(0.12, 0.4), pts = [];
      let px = x, py = y, a = th;
      for (let i = 0; i <= 8; i++) { pts.push([px, py]); a += rng.gaussian(0, 0.28); px += Math.cos(a) * len / 8; py += Math.sin(a) * len / 8; }
      list.push({ pts, r: rng.range(0.006, 0.012) });
    }
  }
  return list;
}

function distToLine(x, y, pts) {
  let best = 1e9;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return best;
}
export const NATURAL_TOP = 244;
// where two kinds of tissue of very different tone meet, the border is a little blurred, as in a section of some thickness
function soften(images, kinds, w, h, r) {
  const pale = k => k === KIND.white || k === KIND.phwm || k === KIND.alveus || k === KIND.fissure;
  const edge = [];
  for (let j = r; j < h - r; j++) for (let i = r; i < w - r; i++) {
    const q = j * w + i, a = pale(kinds[q]);
    // only a step in tone is blurred: where the tone runs on smoothly (the strata fading into white, step hr-2) a blur would leave
    // a smooth line in the grain
    if (kinds[q] && [q - r, q + r, q - r * w, q + r * w].some(n => kinds[n] && pale(kinds[n]) !== a && [0, 1, 2].some(c => Math.abs(images[0][n * 4 + c] - images[0][q * 4 + c]) > 14))) edge.push(q);
  }
  for (const d of images) {
    const src = d.slice();
    for (const q of edge) {
      const sum = [0, 0, 0];
      let n = 0;
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
        const m = q + a * w + b;
        if (!src[m * 4 + 3]) continue;
        n++;
        for (let c = 0; c < 3; c++) sum[c] += src[m * 4 + c];
      }
      for (let c = 0; c < 3; c++) d[q * 4 + c] = sum[c] / n;
    }
  }
}

// Painted section: a Uint8Array of RGBA, w x h, covering BOX plus a margin. Alpha 0 outside the outline and the fimbria.
// `looks` is a name or a list of names; all are painted in one pass (the classification is the expensive part). Returns data for the first and `images` for all.
export function paintSection(looks = 'nissl', w = 1280, seed = 'hippo-paint') {
  const list = Array.isArray(looks) ? looks : [looks];
  const m = 0.2, x0 = BOX.x0 - m, y0 = BOX.y0 - m, W = BOX.x1 - BOX.x0 + 2 * m, H = BOX.y1 - BOX.y0 + 2 * m;
  const h = Math.round(w * H / W), px = W / w;
  const images = Object.fromEntries(list.map(l => [l, new Uint8Array(w * h * 4)]));
  const noise = makeNoise3(41), rng = createRng(seed), k = {};
  const kinds = new Uint8Array(w * h);
  // scanline mask of the outline
  const rowSpans = [];
  for (let j = 0; j < h; j++) {
    const y = y0 + H - (j + 0.5) * px, xs = [];
    for (let i = 0, jj = OUTLINE.length - 1; i < OUTLINE.length; jj = i++) {
      const [xi, yi] = OUTLINE[i], [xj, yj] = OUTLINE[jj];
      if ((yi > y) !== (yj > y)) xs.push((xj - xi) * (y - yi) / (yj - yi) + xi);
    }
    xs.sort((a, b) => a - b);
    rowSpans.push(xs);
  }
  for (let j = 0; j < h; j++) {
    const y = y0 + H - (j + 0.5) * px, xs = rowSpans[j];
    for (let i = 0; i < w; i++) {
      const x = x0 + (i + 0.5) * px;
      let ins = false;
      for (let q = 0; q + 1 < xs.length; q += 2) if (x >= xs[q] && x < xs[q + 1]) { ins = true; break; }
      const o = (j * w + i) * 4;
      if (!ins && !insideFimbria(x, y)) continue;   // alpha stays 0
      classify(x, y, k);
      kinds[j * w + i] = k.kind;
      const n1 = noise.fbm(x * 9, y * 9, 1.3, 3), n2 = noise.fbm(x * 3.2 + 7, y * 3.2, 4.1, 3);
      // neuropil mottling, broad soft variation in tone, and fibre texture: radial streaks in the strata that hold radial dendrites
      let g = 1 + 0.035 * noise.fbm(x * 38, y * 38, 2.2, 2) + 0.05 * (rng.next() - 0.5) + 0.05 * noise.fbm(x * 1.5, y * 1.5, 7.7, 2);
      if (k.kind === KIND.sr || k.kind === KIND.slm || k.kind === KIND.ml) g += 0.035 * noise.fbm(k.u * 130, k.d * 6, 3.3, 2);
      if (k.kind === KIND.fimbria) g += 0.035 * noise.fbm(x * 30, y * 30, 5.5, 2);
      for (const look of list) {
        const col = paintColour(k, look, n1, n2), data = images[look];
        data[o] = Math.max(0, Math.min(255, col[0] * g)); data[o + 1] = Math.max(0, Math.min(255, col[1] * g)); data[o + 2] = Math.max(0, Math.min(255, col[2] * g)); data[o + 3] = 255;
      }
    }
  }
  soften(list.map(l => images[l]), kinds, w, h, 3);
  // where a point of the section falls in the picture
  const idx = (x, y) => { const i = Math.floor((x - x0) / px), j = Math.floor((y0 + H - y) / px); return i < 0 || j < 0 || i >= w || j >= h ? -1 : j * w + i; };
  const blend = (look, q, col, a) => { const d = images[look]; if (!d[q * 4 + 3]) return; for (let c = 0; c < 3; c++) d[q * 4 + c] += (col[c] - d[q * 4 + c]) * a; };
  // the grain of the white matter: short strokes along the fibres, lighter and darker, as strong as the point is white, so that
  // it thins away with the white matter and never ends in a line (step hr-2)
  const sr = createRng(seed + '-grain');
  const key = list.includes('natural') ? 'natural' : list[0], pic = images[key].slice(), C = LOOKS[key];
  const axis = [0, 1, 2].map(c => C.wm[c] - C.bg[c]), len2 = axis.reduce((a, v) => a + v * v, 0);
  const whiteness = q => {
    if (q < 0 || !pic[q * 4 + 3] || kinds[q] === KIND.fimbria) return 0;
    return sm(0.35, 0.85, axis.reduce((a, v, c) => a + v * (pic[q * 4 + c] - C.bg[c]), 0) / len2);
  };
  for (let n = 0; n < 26000; n++) {
    let x = sr.range(BOX.x0, BOX.x1), y = sr.range(BOX.y0, BOX.y1);
    if (whiteness(idx(x, y)) <= 0) continue;
    const dark = sr.next() < 0.6, tone = sr.range(0.04, 0.1), len = sr.int(4, 13), dir = sr.next() < 0.5 ? -1 : 1;
    for (let s = 0; s < len; s++) {
      const q = idx(x, y), white = whiteness(q);
      if (white <= 0) break;
      const fade = Math.sin(Math.PI * (s + 0.5) / len) * tone * white;
      for (const look of list) { const d = images[look]; for (let c = 0; c < 3; c++) d[q * 4 + c] = clamp(d[q * 4 + c] * (dark ? 1 - fade : 1 + fade * 0.7), 0, 255); }
      const th = grainDir(x, y) + sr.gaussian(0, 0.12);
      x += Math.cos(th) * px * 1.2 * dir; y += Math.sin(th) * px * 1.2 * dir;
    }
  }
  // blood vessels: a wall round a lumen; a ring where one is cut across, a wandering tube where it lies in the section
  for (const v of makeVessels()) {
    const pts = v.pts || [[v.x, v.y]], xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), pad = v.r + px * 2;
    const a0 = Math.floor((Math.min(...xs) - pad - x0) / px), a1 = Math.ceil((Math.max(...xs) + pad - x0) / px);
    const b0 = Math.floor((y0 + H - Math.max(...ys) - pad) / px), b1 = Math.ceil((y0 + H - Math.min(...ys) + pad) / px);
    for (let j = Math.max(0, b0); j <= Math.min(h - 1, b1); j++) for (let i = Math.max(0, a0); i <= Math.min(w - 1, a1); i++) {
      const x = x0 + (i + 0.5) * px, y = y0 + H - (j + 0.5) * px;
      const d = v.pts ? distToLine(x, y, v.pts) : Math.hypot(x - v.x, y - v.y);
      const wall = sm(v.r + px * 0.8, v.r - px * 0.4, d);
      if (wall <= 0) continue;
      const inner = v.r * (v.pts ? 0.45 : 0.62), lumen = sm(inner + px * 0.5, inner - px * 0.5, d);
      for (const look of list) { blend(look, j * w + i, LOOKS[look].vessel, wall * (v.pts ? 0.5 : 0.75)); blend(look, j * w + i, LOOKS[look].lumen, lumen * 0.75); }
    }
  }
  // the fresh tissue's palest point stays below white, so that the moist sheen over it can never burn it out (step hr-2)
  if (images.natural) { const d = images.natural; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) if (d[i + c] > NATURAL_TOP) d[i + c] = NATURAL_TOP; }
  return { data: images[list[0]], images, w, h, x0, y0, W, H };
}

// ---------- the cell bodies ----------
// kinds of instanced cell: 'pyr' (pyramidal, triangular), 'gran' (small round, dense), 'big' (large pale: hilar mossy cells,
// interneurons, cortical neurons), 'glia' (small dark dots). Sizes are cell diameters in units (1 unit = 1.2 mm).
const D_PYR = 0.0158, D_GRAN = 0.0115, D_CORT = 0.017, D_BIG = 0.021, D_GLIA = 0.0085;
// pyramidal cell bodies per field (a sample of the real count, as a section of a few tens of micrometres would show)
export const PYR_COUNT = { sub: 2300, ca1: 5400, ca2: 750, ca3: 2600 };
// the cortex cells: presubiculum, parasubiculum and the entorhinal cortex
export const CORTEX_COUNT = { pre: 520, para: 290, ento: 2790 };

// dart throwing with a grid so cells do not overlap: returns accepted points
class Darts {
  constructor(minDist) { this.m = minDist; this.cell = minDist; this.g = new Map(); this.pts = []; }
  tryAdd(x, y, r = this.m) {
    const cx = Math.floor(x / this.cell), cy = Math.floor(y / this.cell);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const l = this.g.get((cx + a) * 7919 + (cy + b));
      if (l) for (const p of l) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < r * r) return false;
    }
    const k = cx * 7919 + cy; let l = this.g.get(k); if (!l) { l = []; this.g.set(k, l); }
    l.push([x, y]); return true;
  }
}

// the rotation of a cell picture whose apex points along the sheet's normal (to the pia) at arc length s
const shRot = s => { const i = Math.round(shFraction(s) * (SH.n - 1)); return Math.atan2(SH.ny[i], SH.nx[i]) - Math.PI / 2; };
const rotOf = (c, u) => { const i = Math.round(clamp(u, 0, 1) * (c.n - 1)); return Math.atan2(c.ny[i], c.nx[i]) - Math.PI / 2; };

// returns { pyr, gran, big, glia, cort }: arrays of { x, y, rot, s, shade, u }
export function makeCells(seed = 'hippo-cells') {
  const rng = createRng(seed);
  const out = { pyr: [], gran: [], big: [], glia: [] };
  const darts = new Darts(0.0135), e = [0, 0, 0, 0, 0, 0];
  const clump = makeNoise3(91);
  // --- pyramidal cells: CA1 broad and loosely, unevenly filled; CA2 dense and narrow; CA3 a little looser
  // (CA1's thin out over its border with the subiculum, where the subiculum's take over)
  const ranges = { ca1: [J_U - 0.03, FIELDS.ca1[1]], ca2: FIELDS.ca2, ca3: [FIELDS.ca3[0], 0.93] };
  for (const [field, [ua, ub]] of Object.entries(ranges)) {
    for (let n = 0, tries = 0; n < PYR_COUNT[field] && tries < PYR_COUNT[field] * 14; tries++) {
      const u = ua + rng.next() * (ub - ua);
      if (field === 'ca3' && rng.next() < sm(0.82, 0.93, u)) continue;
      if (field === 'ca1' && u < J_U + 0.04 && rng.next() > sm(J_U - 0.03, J_U + 0.04, u)) continue;
      edgesAt(u, e);
      const narrow = sm(0.43, 0.53, u), wide = e[3] - e[2];
      let x, y, d, rot = rotOf(CA, u), gap;
      if (rng.next() >= narrow) {
        // a broad layer: a little denser towards radiatum, thinning at both edges, a few strays beyond
        const t = rng.next() < 0.015 ? rng.pick([rng.range(-0.3, -0.05), rng.range(1.02, 1.3)]) : rng.range(-0.14, 1.14);
        const stray = t < -0.14 || t > 1.14;
        if (!stray) {
          const weight = sm(-0.14, 0.14, t) * (1 - sm(0.86, 1.14, t)) * (0.7 + 0.35 * clamp(t, 0, 1));
          const patch = clamp(0.85 + 1.2 * clump.fbm(u * 70, t * 3.5, 1.7, 3), 0.35, 1.25);
          if (rng.next() * 1.25 > weight * patch) continue;
        }
        d = e[2] + wide * t; gap = 0.0175 + 0.004 * rng.next();
      } else {
        const hw = wide / 2;
        d = (e[2] + e[3]) / 2 + clamp(rng.gaussian(0, hw * 0.55), -hw * 1.1, hw * 1.1);
        gap = D_PYR * (u < FIELDS.ca2[1] ? 0.8 : 0.9);
      }
      [x, y] = at(CA, u, d);
      if (!darts.tryAdd(x, y, gap)) continue;
      const size = D_PYR * (u < FIELDS.ca2[1] ? 1 : 1.12) * rng.range(0.78, 1.22);
      out.pyr.push({ x, y, rot: rot + rng.gaussian(0, narrow > 0.5 ? 0.2 : 0.38), s: size, shade: rng.range(0.78, 1.1), u }); n++;
    }
  }
  // --- the subiculum's pyramidal cells: larger, looser and more unevenly spread than CA1's, thinning into CA1 at one end and into
  // the presubiculum at the other
  for (let n = 0, tries = 0; n < PYR_COUNT.sub && tries < PYR_COUNT.sub * 16; tries++) {
    const s = rng.range(-0.7, SH_FIELDS.pre[0] + 0.5);
    const t = rng.next() < 0.015 ? rng.pick([rng.range(-0.3, -0.05), rng.range(1.02, 1.25)]) : rng.range(-0.1, 1.1);
    const stray = t < -0.1 || t > 1.1;
    if (!stray) {
      const weight = sm(-0.1, 0.18, t) * (1 - sm(0.82, 1.1, t)) * sm(-0.7, 0.7, s) * (1 - sm(SH_FIELDS.pre[0] - 0.8, SH_FIELDS.pre[0] + 0.5, s));
      const patch = clamp(0.8 + 1.4 * clump.fbm(s * 2.6, t * 3.0, 9.7, 3), 0.25, 1.3);
      if (rng.next() * 1.2 > weight * patch) continue;
    }
    const E = subEdges(s), d = E.c0 + (E.c1 - E.c0) * t;
    const [x, y] = shAt(s, d);
    if (!insideOutline(x, y) || !darts.tryAdd(x, y, 0.019 + 0.005 * rng.next())) continue;
    out.pyr.push({ x, y, rot: shRot(s) + rng.gaussian(0, 0.45), s: D_PYR * rng.range(0.82, 1.35), shade: rng.range(0.75, 1.05), u: -1 }); n++;   // u -1: not on CA
  }
  // scattered large cells in the hook (CA4)
  for (let k = 0, tries = 0; k < 90 && tries < 5000; tries++) {
    const u = STRATA_END + 0.005 + rng.next() * (1 - STRATA_END - 0.01), d = rng.gaussian(0, 0.12) * (1 - sm(0.92, 1.0, u) * 0.6);
    const [x, y] = at(CA, u, d);
    if (!darts.tryAdd(x, y, D_BIG * 0.9)) continue;
    out.big.push({ x, y, rot: rng.range(0, 6.28), s: D_BIG * rng.range(0.9, 1.2), shade: rng.range(0.8, 1), u }); k++;
  }
  // --- granule cells of the dentate gyrus: two or three cells deep per 0.2 mm (smaller, denser), thinning to the tips
  const dg = new Darts(0.0105);
  for (let tries = 0; tries < 90000 && out.gran.length < 12500; tries++) {
    const u = rng.next(), tau = dgTau(u), hw = gclHalf(u);
    if (rng.next() > 0.35 + 0.65 * tau) continue;
    const d = clamp(rng.gaussian(0, hw * 0.45), -hw * 1.15, hw * 1.15);
    const [x, y] = at(DG, u, d);
    if (!dg.tryAdd(x, y, D_GRAN * 0.82)) continue;
    out.gran.push({ x, y, rot: rng.range(0, 6.28), s: D_GRAN * rng.range(0.85, 1.12), shade: rng.range(0.8, 1.1), u });
  }
  // a few stray granule cells past the tips of the blades
  for (const [end, dir] of [[0, -1], [1, 1]]) {
    const [tx, ty] = tangent(DG, end), [ex, ey] = at(DG, end, 0);
    for (let n = 0; n < 45; n++) {
      const a = rng.range(0, 0.22), b = rng.gaussian(0, 0.035);
      const x = ex + tx * dir * a - ty * b, y = ey + ty * dir * a + tx * b;
      if (dg.tryAdd(x, y, D_GRAN)) out.gran.push({ x, y, rot: rng.range(0, 6.28), s: D_GRAN * rng.range(0.8, 1.05), shade: rng.range(0.8, 1), u: end });
    }
  }
  // hilar cells: large, pale, sparse; some in the patch that opens towards CA3
  for (let k = 0, tries = 0; k < 190 && tries < 20000; tries++) {
    const mouth = k >= 150;
    let x, y, u = 0.12 + rng.next() * 0.76;
    if (mouth) { x = rng.range(1.9, 3.0); y = rng.range(-0.9, 0.7); if (!insideOutline(x, y, MOUTH)) continue; u = 0; } else [x, y] = at(DG, u, -rng.range(0.15, 1.35));
    if (!dg.tryAdd(x, y, D_BIG * 1.4)) continue;
    out.big.push({ x, y, rot: rng.range(0, 6.28), s: D_BIG * rng.range(0.9, 1.25), shade: rng.range(0.75, 1), u }); k++;
  }
  // --- interneurons in the strata (sparse), and the rows of small glial nuclei in the white matter
  for (let k = 0, tries = 0; k < 230 && tries < 9000; tries++) {
    let x, y, u = 0;
    if (k < 170) {
      u = J_U + rng.next() * (0.8 - J_U);
      edgesAt(u, e);
      const d = rng.pick([rng.range(e[0] + 0.06, e[2]), rng.range(e[3], e[5] - 0.05), rng.range(e[3], e[5] - 0.05), rng.range(e[2], e[3])]);
      [x, y] = at(CA, u, d);
    } else {
      const s = rng.range(0, SH_FIELDS.pre[0]), E = subEdges(s);
      [x, y] = shAt(s, rng.next() < 0.6 ? rng.range(E.c1, E.top - 0.08) : rng.range(E.c0 - 0.2, E.c0 + 0.2));
    }
    if (!insideOutline(x, y) || !darts.tryAdd(x, y, D_BIG * 1.4)) continue;
    out.big.push({ x, y, rot: rng.range(0, 6.28), s: D_BIG * rng.range(0.7, 1), shade: rng.range(0.8, 1), u }); k++;
  }
  // glia in the alveus, and scattered through the grey matter
  const inAlveus = (lo, hi) => rng.range(lo, hi);
  for (let k = 0; k < 420; k++) {
    let x, y;
    if (k < 300) { const u = J_U + rng.next() * (0.8 - J_U); edgesAt(u, e); [x, y] = at(CA, u, inAlveus(e[0] + 0.02, e[1])); }
    else { const s = rng.range(0, SH_FIELDS.pre[0]); [x, y] = shAt(s, inAlveus(AL0 + 0.02, subEdges(s).c0)); }
    out.glia.push({ x, y, rot: rng.range(0, 6.28), s: D_GLIA * rng.range(0.8, 1.2), shade: 1, u: 0 });
  }
  for (let k = 0; k < 700; k++) {
    let x, y, u = 0;
    if (k < 430) { u = rng.range(J_U, 0.8); edgesAt(u, e); [x, y] = at(CA, u, rng.range(e[1], e[5])); }
    else { const s = rng.range(0, SH_FIELDS.ento[0]); [x, y] = shAt(s, rng.range(AL0 + 0.3, shTop(s) - 0.05)); }
    if (!insideOutline(x, y)) continue;
    out.glia.push({ x, y, rot: rng.range(0, 6.28), s: D_GLIA * rng.range(0.8, 1.2), shade: 1, u });
  }
  // rows of glial nuclei along the fibres in the white matter
  const kk = {};
  for (let rows = 0, tries = 0; rows < 220 && tries < 30000; tries++) {
    let x = rng.range(BOX.x0, BOX.x1), y = rng.range(BOX.y0, BOX.y1);
    if (!insideOutline(x, y)) continue;
    classify(x, y, kk);
    if (kk.kind !== KIND.white && kk.kind !== KIND.phwm) continue;
    const n = rng.int(2, 5), dir = rng.next() < 0.5 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      classify(x, y, kk);
      if ((kk.kind !== KIND.white && kk.kind !== KIND.phwm) || !insideOutline(x, y)) break;
      out.glia.push({ x, y, rot: rng.range(0, 6.28), s: D_GLIA * rng.range(0.7, 1.05), shade: rng.range(0.85, 1.05), u: 0 });
      const th = grainDir(x, y) + rng.gaussian(0, 0.45), step = rng.range(0.018, 0.045);
      x += Math.cos(th) * step * dir + rng.gaussian(0, 0.006); y += Math.sin(th) * step * dir + rng.gaussian(0, 0.006);
    }
    rows++;
  }
  // --- the cortex beyond the subiculum: the presubiculum's and parasubiculum's small cells crowded in layer II (islands), with few
  // deeper down, and the entorhinal cortex with layer II in islands, III, V and VI; layers I and IV nearly empty
  const ph = new Darts(0.0145);
  const noise = makeNoise3(77), cortex = [], edges = [];
  const zones = { pre: [SH_FIELDS.pre[0] - 0.4, SH_FIELDS.pre[1]], para: SH_FIELDS.para, ento: SH_FIELDS.ento };
  for (const [zone, [s0, s1]] of Object.entries(zones)) {
    for (let n = 0, tries = 0; n < CORTEX_COUNT[zone] && tries < CORTEX_COUNT[zone] * 20; tries++) {
      const s = rng.range(s0, s1), small = zone !== 'ento';
      const [name, i] = rng.pick([['II', 1], ['II', 1], ['III', 2], ['V', 4], ['VI', 5]]);
      const b = cortexEdges(s, edges), a = b[i - 1], z = b[i], p = rng.range(a - 0.04, z + 0.04);
      const [x, y] = shAt(s, shTop(s) - p);
      if (s < SH_FIELDS.pre[0] + 0.3 && rng.next() > sm(SH_FIELDS.pre[0] - 0.4, SH_FIELDS.pre[0] + 0.3, s)) continue;
      if (!insideOutline(x, y)) continue;
      const isl = noise.fbm(x * 5.5, y * 5.5, 2.2, 2);
      if (name === 'II' && isl < (small ? -0.12 : 0.02)) continue;                  // islands
      if (name === 'III' && rng.next() > (zone === 'pre' ? 0.1 : 0.55)) continue;   // the presubiculum's pale gap
      if (name === 'VI' && rng.next() > 0.45) continue;
      if (small && name !== 'II' && rng.next() > 0.5) continue;
      const size = D_CORT * (name === 'II' ? (small ? 0.66 : 0.95) : name === 'V' ? 1.2 : 1) * rng.range(0.85, 1.15);
      if (!ph.tryAdd(x, y, D_CORT * (name === 'II' ? (small ? 0.62 : 0.82) : 1.0))) continue;
      // (the cortex cells' picture is drawn upside down, so its turn is the other way round from the pyramidal cells')
      cortex.push({ x, y, rot: shRot(s) + Math.PI + rng.gaussian(0, 0.3), s: size, shade: rng.range(0.8, 1.05), u: s }); n++;
    }
  }
  out.cort = cortex;
  return out;
}

// ---------- the nerve pathways, in section coordinates ----------
// Control points follow the real routes: perforant path (entorhinal cortex -> white matter of the gyrus -> through the subiculum and
// across the closed hippocampal sulcus -> dentate molecular layer, and -> CA1 stratum lacunosum-moleculare), mossy fibres (granule cells
// -> hilus -> CA3 stratum lucidum), Schaffer collaterals (CA3 -> CA1 stratum radiatum), CA1 -> subiculum -> entorhinal cortex. Each is a
// list of fibre routes (a bundle).
export function pathways() {
  const P = {};
  // a point of the sheet at arc length s from CA1, at a depth below the pia or at an offset d
  const deep = (s, p) => shAt(s, shTop(s) - p), ofs = (s, d) => shAt(s, d);
  const ecA = deep(13.4, 0.36), ecB = deep(14.9, 0.34);
  // a point in the middle of a CA layer (layer borders move along the path)
  const mid = (u, layer, t = 0.5) => { const [a, b] = caEdges(u)[layer]; return at(CA, u, a + (b - a) * t); };
  // perforant path to the dentate molecular layer: from layer II of the entorhinal cortex into the white matter of the gyrus, up through
  // the subiculum and across the closed sulcus (the top blade is reached round the end of the dentate gyrus, the bottom blade straight on)
  P.perforant = {
    id: 'perforant', color: 0x4f78c0, fibres: 14, spread: 0.07,
    routes: [
      [ecA, deep(13.0, 1.4), ofs(10.5, -1.15), ofs(8.0, -1.0), ofs(6.0, -0.4), ofs(5.0, 0.55), ofs(4.7, shTop(4.7) - 0.1), at(DG, 0.64, 0.36), at(DG, 0.55, 0.36), at(DG, 0.4, 0.34), at(DG, 0.26, 0.34), at(DG, 0.14, 0.3)],
      [ecB, deep(14.4, 1.4), ofs(10.8, -1.1), ofs(8.6, -0.6), ofs(7.6, 0.4), ofs(7.1, shTop(7.1) - 0.15), at(DG, 0.82, 0.4), at(DG, 0.88, 0.34), at(DG, 0.93, 0.27), at(DG, 0.98, 0.17)],
    ],
    // the temporoammonic part: into CA1 stratum lacunosum-moleculare and along it
    extra: [[ofs(5.4, -1.05), ofs(3.0, -0.4), ofs(1.6, 0.55), mid(0.13, 'slm'), mid(0.2, 'slm'), mid(0.3, 'slm'), mid(0.4, 'slm')]],
  };
  // mossy fibres: from the granule cells of both blades, through the hilus, along CA3 (stratum lucidum, just beyond its cells)
  P.mossy = {
    id: 'mossy', color: 0x2f9a7e, fibres: 12, spread: 0.05,
    routes: [
      [at(DG, 0.22, 0), at(DG, 0.22, -0.55), [1.4, 0.15], at(CA, 0.94, 0.16), at(CA, 0.88, 0.18), at(CA, 0.8, 0.2), at(CA, 0.72, 0.2), at(CA, 0.64, 0.2)],
      [at(DG, 0.75, 0), at(DG, 0.75, -0.55), [1.4, -0.4], at(CA, 0.94, 0.14), at(CA, 0.88, 0.16), at(CA, 0.8, 0.18), at(CA, 0.7, 0.18)],
    ],
  };
  // Schaffer collaterals: from CA3 across CA2 into CA1 stratum radiatum
  P.schaffer = {
    id: 'schaffer', color: 0xd48a2a, fibres: 16, spread: 0.1,
    routes: [[at(CA, 0.66, 0.02), mid(0.64, 'sr', 0.3), mid(0.58, 'sr'), mid(0.52, 'sr'), mid(0.46, 'sr'), mid(0.4, 'sr'), mid(0.33, 'sr'), mid(0.26, 'sr'), mid(0.19, 'sr', 0.4)]],
  };
  // CA1 -> subiculum (along stratum oriens), then subiculum -> entorhinal cortex (through the white matter of the gyrus)
  P.ca1sub = {
    id: 'ca1sub', color: 0xb1509a, fibres: 10, spread: 0.03,
    routes: [[mid(0.3, 'sp', 0.45), mid(0.28, 'so'), mid(0.2, 'so'), mid(0.13, 'so'), ofs(1.0, -0.4), ofs(2.4, -0.2), ofs(4.0, -0.3), ofs(6.0, -0.72), ofs(8.5, -1.1), ofs(10.8, -1.1), deep(12.6, 1.42), deep(13.2, 1.1)]],
  };
  return P;
}
