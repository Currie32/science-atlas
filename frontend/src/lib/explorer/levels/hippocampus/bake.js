// Level 2 (the hippocampal formation, life size) as a level package: this file runs the generators once, in Node, and
// returns the scene as buffers (bake.js encodes them). The browser never runs this code; levels/hippocampus/runtime.js
// builds the three.js objects from the decoded package. 1 unit = 1.2 mm, so the organ is about 4.3 cm long.
//
// The solid is built from the transverse section: the section's outline is swept along the curved long axis
// (kit/hippoOrgan.js), with the digitations of the head, the toothed margin of the dentate gyrus and the white fimbria
// that leaves the tail as the fornix. One cut across the body (the plane z = 0) shows the section itself
// (kit/hippoSection.js): a picture painted by our own code, in two looks, a Nissl stain and natural tissue, with every
// cell body of the pyramidal, granule and cortical layers an instance on top. Thin fibre bundles show the loop
// entorhinal cortex -> dentate gyrus -> CA3 -> CA1 -> subiculum.
//
// The cut face shows one sheet running on from CA1 through the subiculum (under the dentate gyrus, its pial side up, the hippocampal
// sulcus between them), the presubiculum and parasubiculum, into the parahippocampal gyrus, which rounds down at the medial end with
// layer I on the outside all the way; the white matter of the gyrus lies under the subiculum.
//
// Orientation: the cut face looks towards +z; medial is +x (a left hippocampus seen from behind); the head is at -z
// (front of the brain), the tail at +z, curling up. The child place (CA1 neurons) hangs at a point in CA1.
// The camera of a step cannot be turned by the engine, so step 1 turns the whole solid instead (about a vertical
// axis through that point, which therefore stays put) to show it from the side and above; steps 2 to 5 turn it back
// to face the camera, with the posterior half cut away.
//
// Names, texts, sources and standard ids of the parts are in src/knowledge/parts/hippocampus.json; this file only says
// which objects each part is (the bake joins the two).
import * as THREE from 'three';
import { tubeGeometry, smoothPoints } from '../../kit/tube.js';
import { createRng } from '../../rng.js';
import { attachKnowledge } from '../../../../knowledge/steps.js';
import { VIEWS, anchorFor } from '../../places/layout.js';
import {
  CA, DG, FIELDS, STRATA_END, OUTLINE, FIMBRIA, SH_FIELDS, SH_END, MOUTH_U, caEdges, slmEnd, gclHalf, mlEnd, hookHalf, at,
  shAt, shTop, subEdges, cortexEdges, paintSection, makeCells, pathways,
} from '../../kit/hippoSection.js';
import { buildOrgan, buildFimbria, fissureVessels } from '../../kit/hippoOrgan.js';
import { paintSkin } from '../../kit/hippoSkin.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sourceRefs } from '../refs.js';
import { HIPPO } from '../../kit/brain.js';

// where the child place (CA1 neurons) hangs: in the cell-body layer of CA1 (stratum pyramidale, towards radiatum), on the cut face
export const CA1_ANCHOR = [...at(CA, 0.3, 0.2), 0];

const Z_FACE = 0, Z_CELL = 0.004, Z_OVER = 0.008, Z_FIBRE = 0.016;
const clamp01 = v => Math.min(1, Math.max(0, v));
const PAINT_W = 1100;
const SKIN = 1024;   // the painted skin of the solid, texels along the organ and round its outline
const FIBRE_TUBE = { radius: 0.0105, sides: 4 };   // a thin bundle of axons, about 25 µm across

// ---------- helpers ----------
const V2 = ([x, y]) => new THREE.Vector2(x, y);
function shapeGeo(poly, z = 0, uvFrom = null) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(poly.map(V2)), 1);
  const pa = g.attributes.position;
  for (let i = 0; i < pa.count; i++) pa.setZ(i, z);
  if (uvFrom) { const uv = g.attributes.uv; for (let i = 0; i < pa.count; i++) uv.setXY(i, (pa.getX(i) - uvFrom.x0) / uvFrom.W, (uvFrom.y0 + uvFrom.H - pa.getY(i)) / uvFrom.H); }
  return g;
}
// a band of a centre line whose two edges may change along its length
function varBand(c, u0, u1, aFn, bFn, n = 140) {
  const lo = [], hi = [];
  for (let k = 0; k <= n; k++) { const u = u0 + (u1 - u0) * k / n; lo.push(at(c, u, aFn(u))); hi.push(at(c, u, bFn(u))); }
  return [...lo, ...hi.reverse()];
}
// a band of the sheet beyond CA1 between two arc lengths, whose edges may change along it
function sheetBand(s0, s1, aFn, bFn, n = 90) {
  const lo = [], hi = [];
  for (let k = 0; k <= n; k++) { const s = s0 + (s1 - s0) * k / n; lo.push(shAt(s, aFn(s))); hi.push(shAt(s, bFn(s))); }
  return [...lo, ...hi.reverse()];
}
// where the sheet's surface passes the mouth of the sulcus (the arc length from the junction)
const MOUTH_S = (() => { const x = at(DG, MOUTH_U, mlEnd(MOUTH_U))[0]; let s = 3; while (s < SH_FIELDS.ento[0] && shAt(s, shTop(s))[0] < x) s += 0.05; return s; })();
// the fissure: the closed sulcus between the two sheets, from the dentate molecular layer to CA1's lacunosum-moleculare and the
// molecular layer of the subiculum
function fissurePolygon() {
  const a = [], b = [];
  for (let k = 0; k <= 60; k++) { const u = 0.03 + (MOUTH_U - 0.03) * k / 60; a.push(at(DG, u, mlEnd(u) - 0.02)); }
  for (let k = 0; k <= 30; k++) { const s = MOUTH_S * (1 - k / 30); b.push(shAt(s, shTop(s) - 0.03)); }
  for (let k = 0; k <= 60; k++) { const u = FIELDS.ca1[0] + (0.55 - FIELDS.ca1[0]) * k / 60; b.push(at(CA, u, slmEnd(u) - 0.03)); }
  return [...a, ...b];
}
function ellipsePoly(f, g = 1, n = 48) {
  const out = [], c = Math.cos(f.rot), s = Math.sin(f.rot);
  for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, ex = Math.cos(t) * f.rx * g, ey = Math.sin(t) * f.ry * g; out.push([f.c[0] + ex * c - ey * s, f.c[1] + ex * s + ey * c]); }
  return out;
}

// ---------- cell sprites: procedural pictures of single cell bodies as a section shows them ----------
// Four shapes of each kind, in a 2 x 2 atlas (the runtime mirrors them too). Red = how pale the spot is (1 the pale nucleus,
// about 0.4 the cytoplasm with its clumps of Nissl substance, 0 the nucleolus); alpha = how much of the cell there is.
// +y of a picture is the cell's apex: towards stratum radiatum in the cornu ammonis, so the picture's lower half holds the
// cortex cells' apical dendrite (their rows point at the white matter, their dendrites at the pia).
export const SPR = 64, ATLAS = 2;
// how wide the quad of each kind is, as a multiple of the cell body's diameter: room for the stumps of dendrites round the body
export const CELL_SCALE = { pyr: 2.0, gran: 1.35, big: 2.0, glia: 1.3, cort: 2.0 };

const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// signed distance to a tapering stroke from a to b, radius ra to rb; `s` is how far along it the nearest point lies
function taper(x, y, ax, ay, bx, by, ra, rb) {
  const dx = bx - ax, dy = by - ay, s = clamp01(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
  return { d: Math.hypot(x - ax - dx * s, y - ay - dy * s) - (ra + (rb - ra) * s), s };
}
// one shape's pixels, written into `data` (RGBA, the atlas is SPR * ATLAS wide) at the tile (tx, ty); y points up, row 0 of the
// atlas is the bottom of the picture
function drawShape(data, kind, variant, seed, tx, ty) {
  const rng = createRng(seed), W = SPR * ATLAS;
  const jit = (a, b) => rng.range(a, b);
  const lobes = [jit(0, 6.28), jit(0, 6.28), jit(0, 6.28)], wob = kind === 'big' ? 0.09 : kind === 'glia' ? 0.07 : 0.05;
  const wobble = (x, y, cx, cy) => { const a = Math.atan2(y - cy, x - cx); return wob * (Math.sin(2 * a + lobes[0]) * 0.6 + Math.sin(3 * a + lobes[1]) * 0.8 + Math.sin(5 * a + lobes[2]) * 0.5); };
  // the body (radius about 0.5 of the tile is the cell's diameter / 2 once the quad is CELL_SCALE wide), its dendrite stumps and nucleus
  let body, stumps = [], nuc, nucleolus;
  if (kind === 'pyr' || kind === 'cort') {
    const lean = jit(-0.12, 0.12), rx = jit(0.43, 0.54), ry = jit(0.38, 0.45), tip = jit(0.35, 0.55);
    body = (x, y) => Math.min((Math.hypot(x / rx, (y + 0.1) / ry) - 1) * Math.min(rx, ry), taper(x, y, 0, -0.08, lean * 0.6, tip, rx * 0.72, 0.13).d) + wobble(x, y, 0, -0.1);
    const top = jit(0.82, 0.98);
    stumps = [[lean * 0.5, tip - 0.12, lean * 1.8 + jit(-0.12, 0.12), top, 0.18, 0.07]];
    if (rng.next() < 0.75) stumps.push([-0.3, -0.34, jit(-0.82, -0.6), jit(-0.78, -0.5), 0.1, 0.03]);
    if (rng.next() < 0.75) stumps.push([0.3, -0.34, jit(0.6, 0.82), jit(-0.78, -0.5), 0.1, 0.03]);
    nuc = [jit(-0.07, 0.07), jit(-0.14, -0.02), jit(0.2, 0.26), jit(0.22, 0.29)];
    nucleolus = 0.078;
  } else if (kind === 'big') {
    const rx = jit(0.42, 0.55), ry = jit(0.36, 0.48);
    body = (x, y) => (Math.hypot(x / rx, y / ry) - 1) * Math.min(rx, ry) + wobble(x, y, 0, 0);
    const start = jit(0, 6.28), count = 3 + (variant % 2);
    for (let i = 0; i < count; i++) {
      const a = start + i / count * 6.28 + jit(-0.4, 0.4), r = jit(0.75, 0.95);
      stumps.push([Math.cos(a) * 0.3, Math.sin(a) * 0.3, Math.cos(a) * r, Math.sin(a) * r, 0.12, 0.03]);
    }
    nuc = [jit(-0.08, 0.08), jit(-0.08, 0.08), jit(0.24, 0.3), jit(0.22, 0.28)];
    nucleolus = 0.085;
  } else if (kind === 'gran') {
    const rx = jit(0.6, 0.74), ry = jit(0.54, 0.66);
    body = (x, y) => (Math.hypot(x / rx, y / ry) - 1) * Math.min(rx, ry) + wobble(x, y, 0, 0) * 0.6;
    nuc = [jit(-0.05, 0.05), jit(-0.05, 0.05), rx * 0.76, ry * 0.76];
    nucleolus = variant % 2 ? 0.1 : 0;
  } else {   // glia: a small dark nucleus and hardly any cytoplasm
    const rx = jit(0.5, 0.74), ry = jit(0.45, 0.66);
    body = (x, y) => (Math.hypot(x / rx, y / ry) - 1) * Math.min(rx, ry) + wobble(x, y, 0, 0);
    nuc = [0, 0, rx * 0.9, ry * 0.9];
    nucleolus = 0;
  }
  if (kind === 'cort') { const b0 = body; body = (x, y) => b0(x, -y); stumps = stumps.map(([ax, ay, bx, by, ra, rb]) => [ax, -ay, bx, -by, ra, rb]); nuc[1] = -nuc[1]; }
  // clumps of Nissl substance in the cytoplasm, and of chromatin in a small nucleus
  const clumps = [], flecks = [];
  for (let i = 0; i < 16; i++) clumps.push([jit(-0.5, 0.5), jit(-0.5, 0.5), jit(0.045, 0.1)]);
  for (let i = 0; i < (kind === 'gran' || kind === 'glia' ? 9 : 4); i++) flecks.push([nuc[0] + jit(-0.7, 0.7) * nuc[2], nuc[1] + jit(-0.7, 0.7) * nuc[3], jit(0.04, 0.1)]);
  const nol = [nuc[0] + jit(-0.07, 0.07), nuc[1] + jit(-0.07, 0.07)];
  const v = new Float32Array(SPR * SPR), a = new Float32Array(SPR * SPR);
  const px = 2 / SPR;
  for (let j = 0; j < SPR; j++) for (let i = 0; i < SPR; i++) {
    const x = (i + 0.5) * px - 1, y = (j + 0.5) * px - 1, o = j * SPR + i;
    const d = body(x, y);
    let val = 0.36, alpha = smooth(px, -px * 1.6, d);
    for (const [ax, ay, bx, by, ra, rb] of stumps) {
      const s = taper(x, y, ax, ay, bx, by, ra, rb), cover = smooth(px, -px * 1.6, s.d) * (0.85 - 0.7 * s.s);   // the dendrite leaves the plane of the section
      if (cover > alpha) { alpha = cover; val = 0.46; }
    }
    if (d < 0) {
      for (const [cx, cy, r] of clumps) if (Math.hypot(x - cx, y - cy) < r) val = 0.14;
      const rn = Math.hypot((x - nuc[0]) / nuc[2], (y - nuc[1]) / nuc[3]);
      if (kind === 'glia') val = 0.2 + 0.2 * clamp01(rn);
      else if (rn < 1) val = kind === 'gran' ? 0.66 : 0.95 - 0.12 * rn * rn;
      else if (rn < (kind === 'gran' ? 1.12 : 1.2)) val = 0.3;   // the nuclear membrane
      if (rn < 0.95) for (const [cx, cy, r] of flecks) if (Math.hypot(x - cx, y - cy) < r) val = kind === 'gran' ? 0.2 : kind === 'glia' ? 0.05 : 0.6;
      if (nucleolus && Math.hypot(x - nol[0], y - nol[1]) < nucleolus) val = 0.03;
    }
    v[o] = clamp01(val); a[o] = alpha;
  }
  // the last shape lies out of the focal plane: a section is tens of micrometres thick, so some cells are soft and faint
  if (variant === ATLAS * ATLAS - 1) {
    for (const f of [v, a]) for (let pass = 0; pass < 2; pass++) {
      const src = f.slice();
      for (let j = 0; j < SPR; j++) for (let i = 0; i < SPR; i++) {
        let sum = 0;
        for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) sum += src[Math.min(SPR - 1, Math.max(0, j + q)) * SPR + Math.min(SPR - 1, Math.max(0, i + r))];
        f[j * SPR + i] = sum / 25;
      }
    }
    for (let o = 0; o < a.length; o++) a[o] *= 0.72;
  }
  for (let j = 0; j < SPR; j++) for (let i = 0; i < SPR; i++) {
    const o = j * SPR + i, q = ((ty * SPR + j) * W + tx * SPR + i) * 4;
    data[q] = data[q + 1] = data[q + 2] = Math.round(255 * v[o]);
    data[q + 3] = Math.round(255 * a[o]);
  }
}
export function cellSprite(kind, seed) {
  const data = new Uint8Array(SPR * ATLAS * SPR * ATLAS * 4);
  for (let k = 0; k < ATLAS * ATLAS; k++) drawShape(data, kind, k, `${seed}-${k}`, k % ATLAS, Math.floor(k / ATLAS));
  return data;
}
// the pale tone of each kind per look (the nucleus; the runtime darkens it for the cytoplasm)
const CELL_TONE = {
  nissl: { pyr: 0x9e89d4, gran: 0x7a64b6, big: 0xa593da, glia: 0x7c69b6, cort: 0x9a85d2 },
  natural: { pyr: 0xd9c2ba, gran: 0xcdb0a8, big: 0xdac4bc, glia: 0xc9aea7, cort: 0xd9c3ba },
};
const CELL_KINDS = ['pyr', 'gran', 'big', 'glia', 'cort'];

// ---------- the timeline ----------
const DURATION = 30;
const spot = (at, dist) => ({ at, r: dist / 9.2 });   // framing radius for a camera distance (the engine frames about 9.2 radii away)
const WHOLE_SPOT = spot([-1.2, 1.4, -0.5], 41);
const sec = (u, d) => [...at(CA, u, d), Z_OVER];
const dgp = (u, d) => [...at(DG, u, d), Z_OVER];
const shp = (s, d) => [...shAt(s, d), Z_OVER];
const deepP = (s, p) => shp(s, shTop(s) - p);   // at depth p below the pia

// the steps' sources are not written here: they come from src/knowledge/steps/hippocampus.json (attachKnowledge adds the ids)
const timeline = {
  duration: DURATION,
  title: 'The hippocampus',
  steps: attachKnowledge('hippocampus', [
    { id: 'where', t0: 0, t1: 6, title: 'A seahorse of cortex in the temporal lobe',
      text: 'The hippocampus (Greek for seahorse) is a curved fold of cortex, about 4 to 4.5 cm long, in the inner part of each temporal lobe. It runs along the floor of the lateral ventricle (a fluid-filled chamber): a head with finger-like bumps (the digitations), a body, and a tail that curls up behind the thalamus. White fibres gather on its edge as the fimbria and leave as the fornix. The gold ring is where the next step cuts it.',
      highlight: ['head', 'body', 'tail', 'fimbria'], focusOn: [WHOLE_SPOT],
      labels: [
        { part: 'head', text: 'head, with finger-like bumps\n(digitations)', side: 1, up: -1 },
        { part: 'body', text: 'body', side: -1, up: 1 },
        { part: 'tail', text: 'tail, curling up', side: -1, up: -1 },
        { part: 'fimbria', text: 'fimbria, then the fornix:\nthe main output cable', side: -1, up: 1 },
      ] },
    { id: 'layers', t0: 6, t1: 12, title: 'Cut across: layers folded into two C shapes',
      text: 'Cut across the body, the hippocampus is two sheets of cortex folded into interlocking C shapes: the cornu ammonis ("Ammon\'s horn", CA) and the dentate gyrus. Each sheet is layered. From the white matter (the alveus), a CA sheet has a thin stratum oriens, pyramidal cell bodies (broad and loose in CA1, about 1.1 mm in people), stratum radiatum, stratum lacunosum-moleculare and the hippocampal sulcus.',
      highlight: ['alveus', 'so', 'sr', 'slm', 'ca1', 'subiculum', 'sulcus'], focusOn: [spot([0.2, 0.5, 0], 26)],
      labels: [
        { at: sec(0.46, -0.69), text: 'alveus: white matter\n(a sheet of axons)', side: -1, up: 1 },
        { at: sec(0.40, -0.51), text: 'stratum oriens', side: -1, up: -1 },
        { at: sec(0.34, 0.0), text: 'stratum pyramidale:\ncell bodies, loose and broad', side: -1, up: -1 },
        { at: sec(0.27, 0.75), text: 'stratum radiatum', side: 1, up: 1 },
        { at: sec(0.20, 1.35), text: 'stratum lacunosum-moleculare', side: 1, up: -1 },
        { at: [...at(CA, 0.17, slmEnd(0.17) + 0.1), Z_OVER], text: 'hippocampal sulcus', side: -1, up: -1 },
      ] },
    { id: 'fields', t0: 12, t1: 18, title: 'CA1, CA3 and the dentate gyrus',
      text: 'Along the pyramidal band the cornu ammonis changes: the subiculum (under the dentate gyrus), then CA1, CA2 and CA3, which ends in the hilus inside the dentate gyrus. The dentate gyrus has a molecular layer, a very dense layer of granule cells, and the hilus. CA3 is where signals can reach many neighbours at once; CA1 is the main output, and is where the next level zooms in.',
      highlight: ['subiculum', 'ca1', 'ca2', 'ca3', 'dentate'], focusOn: [spot([0.2, 0.3, 0], 25.5)],
      labels: [
        { at: sec(0.3, 0.0), text: 'CA1 (zoom in here)', side: -1, up: -1 },
        { at: sec(0.545, 0), text: 'CA2', side: 1, up: 1 },
        { at: sec(0.8, 0.0), text: 'CA3', side: 1, up: -1 },
        { at: dgp(0.22, 0), text: 'dentate gyrus:\ngranule cells', side: 1, up: -1 },
        { at: [...at(DG, 0.5, -0.55), Z_OVER], text: 'hilus', side: 1, up: 1 },
        { at: shp(4.0, 0.0), text: 'subiculum', side: -1, up: 1 },
      ] },
    { id: 'circuit', t0: 18, t1: 24, title: 'A loop with one direction',
      text: 'Signals run round the hippocampus one way. The perforant path carries them from the entorhinal cortex into the dentate gyrus; mossy fibres link its granule cells to CA3; Schaffer collaterals link CA3 to CA1; and CA1 projects to the subiculum, which returns to the entorhinal cortex. The fibres are bundles of axons, drawn thin, with a signal running along each.',
      highlight: ['perforant', 'mossy', 'schaffer', 'ca1sub', 'entorhinal'], focusOn: [spot([0.3, 0.2, 0], 26)],
      labels: [
        { at: deepP(13.4, 0.36), text: 'entorhinal cortex (start)', side: 1, up: -1 },
        { at: [...at(DG, 0.15, 0.34), Z_FIBRE], text: 'perforant path\n→ dentate gyrus', side: 1, up: 1 },
        { at: [...at(CA, 0.9, 0.17), Z_FIBRE], text: 'mossy fibres\n→ CA3', side: 1, up: -1 },
        { at: [...at(CA, 0.44, 0.72), Z_FIBRE], text: 'Schaffer collaterals\nCA3 → CA1', side: 1, up: 1 },
        { at: [...at(CA, 0.16, -0.51), Z_FIBRE], text: 'CA1 → subiculum', side: -1, up: -1 },
      ] },
    { id: 'memory', t0: 24, t1: 30, title: 'Why it matters: memory, and Alzheimer\'s',
      text: 'New memories depend on this loop: after both hippocampi were removed, the patient H.M. could no longer form lasting new memories. In Alzheimer\'s disease the first tangles appear in the entorhinal cortex (Braak stages I and II), and CA1 neurons are among the first to be lost. By stages III and IV the tangles reach the hippocampus itself. Click a part for its card and the link to the Alzheimer\'s map.',
      highlight: ['entorhinal', 'ca1'], focusOn: [spot([0.0, 0.3, 0], 26)],
      labels: [
        { at: deepP(13.4, 0.36), text: 'entorhinal cortex:\nfirst tangles (Braak I–II)', side: 1, up: -1 },
        { at: sec(0.3, 0.0), text: 'CA1: neurons lost early', side: -1, up: 1 },
      ] },
  ]).map(s => ({ ...s, sources: sourceRefs(s.sourceIds) })),
};

// ---------- the place descriptor: what the registry and the engine need before the package is loaded ----------
function placeDescriptor() {
  return {
    id: 'hippocampus', name: 'Hippocampus', body: 'hippocampus', parent: 'brain',
    text: 'The hippocampus at life size (4 to 4.5 cm long), and one cut across its body. The two interlocking C shapes of the cornu ammonis and the dentate gyrus are layered like the pages of a book. Zoom into the marker in CA1 to see its neurons.',
    what: 'a curved fold of cortex about 4 to 4.5 cm long, and (from step 2) a slice cut across its body, seen as it looks under a microscope. In the slice, dark purple dots are cell bodies gathered into layers, loose and broad in CA1, packed in CA2 and the dentate gyrus; the paler layers between them are the fibres and dendrites that connect the cells. Below the folds the sheet runs on from CA1 as the subiculum, under the dentate gyrus, and rounds down at the inner edge of the parahippocampal gyrus. At the start of step 2 the cut face is shown fresh and unstained (grey matter pinkish grey, white matter cream), then stained.',
    legend: { title: 'Colours', items: [['#6c58b4', 'cell bodies (Nissl stain: dark purple dots)'], ['#dcd5ea', 'dendrites and fibres between the cell bodies (pale lilac)'], ['#f2efe9', 'white matter: axons wrapped in myelin (cream)'], ['#e8a838', 'gold ring: where the slice is cut'], ['#4f78c0', 'perforant path'], ['#2f9a7e', 'mossy fibres'], ['#d48a2a', 'Schaffer collaterals'], ['#b1509a', 'CA1 to subiculum']] },
    looksSteps: ['layers', 'fields', 'circuit', 'memory'],   // step 1 shows only the outside of the organ, which a stain does not change
    looks: [
      { id: 'nissl', label: 'Stained section', note: 'The classic microscope view. A Nissl stain (cresyl violet) dyes the RNA and DNA in cell bodies blue-violet, so neurons stand out as dark dots on a pale ground; white matter, which has few cell bodies, stays almost clear.' },
      { id: 'natural', label: 'Natural tissue', note: 'The slice as the fresh tissue looks, without any stain: grey matter (where the cell bodies are) pinkish grey, white matter (axons wrapped in fatty myelin) cream, with a moist sheen. The layers show only as faint changes in tone.' },
    ],
    labels: [],
    regions: [
      { at: [-0.3, 4.9, 0], text: 'side of the ventricle (above)', steps: ['layers'] },
      { at: [0.6, -4.8, 0], text: 'white matter of the gyrus', steps: ['layers'] },
    ],
    span: VIEWS.hippocampus.span,
    camera: { ...VIEWS.hippocampus.camera, minDist: 0.9, maxDist: 70 },
    nav: {
      // built extent from LENGTH (35.5 units = 42.6 mm), CRUS (14) and OUTLINE in kit/hippoOrgan.js, sphere covering step-1 rotation and 2x zoom-out
      // (the camera is held inside it, so it sets how far step 1 can stand back to show the organ with its gyrus)
      bounds: { radius: 41 },
    },
    anchor: anchorFor('brain', 'hippocampus', HIPPO.origin),   // the organ's origin in the brain: the brain's hippocampus is this organ, placed there (kit/brain.js HIPPO)
    fitWidth: 12.5,
    timeline,
    points: { ca1Anchor: CA1_ANCHOR },   // named points other levels hang things on (places/neurons.js)
  };
}

// ---------- the scene as buffers ----------
// a mesh record for bake.js: typed arrays by attribute name (uv only where a texture needs it)
function meshOf(name, geo, userData = null, keepUv = false) {
  const a = geo.attributes, m = { name, position: a.position.array };
  if (a.normal) m.normal = a.normal.array;
  if (a.color) m.color = a.color.array;
  if (keepUv && a.uv) m.uv = a.uv.array;
  if (geo.index) m.index = geo.index.array;
  if (userData) m.userData = userData;
  return m;
}

export function generate() {
  const meshes = [], textures = [], arrays = [];
  const mesh = (name, geo, userData, keepUv) => { meshes.push(meshOf(name, geo, userData, keepUv)); geo.dispose(); };

  // ----- the solid organ -----
  const dummy = new THREE.MeshBasicMaterial();
  const organ = buildOrgan(dummy);
  const fim = buildFimbria(organ, dummy);
  const pieceNames = Object.keys(organ.pieces);
  for (const key of pieceNames) mesh(`organ:${key}`, organ.pieces[key].geometry, organ.pieces[key].userData, true);
  mesh('fimbria:ant', fim.ant.geometry, null, true);
  mesh('fimbria:post', fim.post.geometry, null, true);
  textures.push({ name: 'skin', width: SKIN, height: SKIN, data: paintSkin(SKIN, SKIN), codec: 'webp', quality: 82 });
  // the vessels of the fissure, as thin tubes (they are removed by the cut with the hind part, so the slice does not see them)
  const tubes = fissureVessels(organ).map(v => tubeGeometry(v.points, v.radius, 5, false));
  mesh('vessels', mergeGeometries(tubes, false));
  for (const t of tubes) t.dispose();

  // ----- the cut face: the painted section (both looks painted in one pass) -----
  const r = paintSection(['nissl', 'natural'], PAINT_W);
  const ext = { x0: r.x0, y0: r.y0, W: r.W, H: r.H };
  // lossy WebP: colour within about 2/255, alpha exact (the stained face is drawn transparent over the natural one)
  textures.push({ name: 'face:natural', width: r.w, height: r.h, data: r.images.natural, codec: 'webp', quality: 86 });
  textures.push({ name: 'face:nissl', width: r.w, height: r.h, data: r.images.nissl, codec: 'webp', quality: 86 });
  const ovalPoly = ellipsePoly(FIMBRIA);
  mesh('face:nat', shapeGeo(OUTLINE, Z_FACE, ext), null, true);
  mesh('face:nis', shapeGeo(OUTLINE, Z_FACE + 0.0006, ext), null, true);
  mesh('oval:nat', shapeGeo(ovalPoly, Z_FACE + 0.001, ext), null, true);
  mesh('oval:nis', shapeGeo(ovalPoly, Z_FACE + 0.0016, ext), null, true);
  mesh('sheen', shapeGeo(OUTLINE, Z_FACE + 0.002));

  // ----- cell bodies: a sprite per kind, and [x, y, size, rotation, shade] per cell -----
  const cells = makeCells();
  for (const k of CELL_KINDS) {
    textures.push({ name: `sprite:${k}`, width: SPR * ATLAS, height: SPR * ATLAS, data: cellSprite(k, `cell-${k}`) });
    const list = cells[k], a = new Float32Array(list.length * 5);
    list.forEach((c, i) => { a[i * 5] = c.x; a[i * 5 + 1] = c.y; a[i * 5 + 2] = c.s; a[i * 5 + 3] = c.rot; a[i * 5 + 4] = c.shade; });
    arrays.push({ name: `cells:${k}`, data: a, itemSize: 5 });
  }

  // ----- highlight overlays (invisible until highlighted; they carry the parts' names and clicks) -----
  const U = FIELDS, J = U.ca1[0];
  const edge = (layer, side) => u => caEdges(u)[layer][side];
  // a band that ends inside the section ends rounded, not in a straight cut: its two edges close over the last `run` of the path
  const rounded = (lo, hi, from, to, run) => {
    const w = u => Math.sqrt(Math.max(0.04, 1 - Math.max(0, 1 - Math.min(u - from, to - u) / run) ** 2));
    const mid = u => (lo(u) + hi(u)) / 2;
    return [u => mid(u) + (lo(u) - mid(u)) * w(u), u => mid(u) + (hi(u) - mid(u)) * w(u)];
  };
  const band = (layer, u0, u1) => varBand(CA, u0, u1, ...rounded(edge(layer, 0), edge(layer, 1), u0, u1, 0.07));
  const cellBand = side => u => (u > STRATA_END ? side * hookHalf(u) : caEdges(u).sp[side < 0 ? 0 : 1]);
  // the subiculum's cells (with the dense layer II of the pre- and parasubiculum beyond it), and the alveus under its start
  const PRE = SH_FIELDS.pre[0], turn = s => { const t = clamp01((s - (PRE - 0.8)) / 1.6); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const subLo = s => lerp(subEdges(s).c0, shTop(s) - cortexEdges(s)[4], turn(s)), subHi = s => lerp(subEdges(s).c1, shTop(s) - cortexEdges(s)[0], turn(s));
  const alveusEnd = 3.4, caAlv = varBand(CA, J, 0.9, ...rounded(edge('alveus', 0), edge('alveus', 1), J - 1, 0.9, 0.07));
  const subAlv = sheetBand(0, alveusEnd, ...rounded(s => subEdges(s).alveus, s => subEdges(s).c0, -5, alveusEnd, 0.6));
  // the two stretches of the alveus as one outline: along the sheet towards CA1 on one edge, then CA, and back
  const half = a => a.length / 2;
  const alveusPoly = [...subAlv.slice(0, half(subAlv)).reverse(), ...caAlv.slice(0, half(caAlv)), ...caAlv.slice(half(caAlv)), ...subAlv.slice(half(subAlv)).reverse()];
  const overs = {
    alveus: alveusPoly,
    so: band('so', J, 0.9),
    sr: band('sr', J, STRATA_END),
    slm: band('slm', J, STRATA_END),
    sub: sheetBand(0, SH_FIELDS.ento[0], ...rounded(subLo, subHi, 0, SH_FIELDS.ento[0], 1.3)),
    ca1: varBand(CA, U.ca1[0], U.ca1[1], edge('sp', 0), edge('sp', 1)),
    ca2: varBand(CA, U.ca2[0], U.ca2[1], edge('sp', 0), edge('sp', 1)),
    ca3: varBand(CA, U.ca3[0], 1.0, cellBand(-1), cellBand(1)),
    dml: varBand(DG, 0.0, 1.0, gclHalf, mlEnd),
    gcl: varBand(DG, 0.0, 1.0, u => -gclHalf(u), gclHalf),
    hilus: varBand(DG, 0.1, 0.9, () => -1.15, u => -gclHalf(u)),
    entorhinal: sheetBand(SH_FIELDS.ento[0], SH_END - 0.4, ...rounded(s => shTop(s) - cortexEdges(s)[5], s => shTop(s) - 0.02, SH_FIELDS.ento[0], SH_END - 0.4, 1.5)),
    sulcus: fissurePolygon(),
  };
  for (const [key, poly] of Object.entries(overs)) mesh(`over:${key}`, shapeGeo(poly, Z_OVER));
  mesh('over:fimbria', shapeGeo(ovalPoly, Z_OVER + 0.002));

  // ----- fibre pathways: the package holds their centre lines, and the decoder sweeps the tubes along them (levels/sweep.js) -----
  const paths = pathways();
  const fibres = [];
  const jr = createRng('hippo-fibres');
  for (const pw of Object.values(paths)) {
    const samples = [];
    const routes = [...pw.routes, ...(pw.extra || [])];
    routes.forEach((route, ri) => {
      const n = ri < pw.routes.length ? pw.fibres : Math.max(4, Math.round(pw.fibres / 2));
      const base = smoothPoints(route.map(([x, y]) => [x, y, 0]), 90);
      for (let f = 0; f < n; f++) {
        const off = jr.gaussian(0, 1), ph = jr.range(0, 6.28), ph2 = jr.range(0, 6.28), amp = pw.spread * jr.range(0.5, 1.2);
        // each fibre starts and ends a little differently, so a bundle does not end in one cut
        const u0 = jr.range(0, 0.04), u1 = 1 - jr.range(0, 0.06);
        const pts = base.map((_, i) => {
          const u = i / (base.length - 1), q = (u0 + (u1 - u0) * u) * (base.length - 1), j = Math.min(base.length - 2, Math.floor(q)), w = q - j;
          const p = new THREE.Vector3().lerpVectors(base[j], base[j + 1], w);
          const a = base[Math.max(0, j - 1)], b = base[Math.min(base.length - 1, j + 2)];
          const tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1;
          const fan = 0.45 + 0.9 * (Math.abs(u - 0.5) * 2) ** 2;       // bundles are tight in the middle and fan out at the ends
          const o = (off * amp * fan) + Math.sin(u * 17 + ph) * 0.012 + Math.sin(u * 43 + ph2) * 0.007 + Math.sin(u * 89 + ph) * 0.0035;
          return new THREE.Vector3(p.x + (ty / l) * o, p.y - (tx / l) * o, Z_FIBRE + 0.002 * Math.sin(ph + u * 9));
        });
        samples.push(pts);
      }
    });
    const npts = samples[0].length, flat = new Float32Array(samples.length * npts * 3);
    samples.forEach((pts, f) => pts.forEach((p, i) => { const o = (f * npts + i) * 3; flat[o] = p.x; flat[o + 1] = p.y; flat[o + 2] = p.z; }));
    arrays.push({ name: `fibreSamples:${pw.id}`, data: flat, itemSize: 3 });
    meshes.push({ name: `fibre:${pw.id}`, tube: { line: `fibreSamples:${pw.id}`, points: npts, ...FIBRE_TUBE } });
    fibres.push({ id: pw.id, color: pw.color, count: samples.length, points: npts });
  }

  // ----- the slice marker (visible while the organ is whole) -----
  // (a little outside the surface, so it is one unbroken line)
  const ringPts = OUTLINE.concat([OUTLINE[0]]).map((p, i) => new THREE.Vector3(p[0] + organ.oi.nx[i % OUTLINE.length] * 0.07, p[1] + organ.oi.ny[i % OUTLINE.length] * 0.07, 0.0));
  mesh('ring', tubeGeometry(ringPts, 0.09, 6, false));

  // ----- parts: which objects each is (specific parts come after their umbrella parts, so a click picks the more specific one) -----
  const named = pred => pieceNames.filter(k => pred(organ.pieces[k].userData)).map(k => `organ:${k}`);
  const seg = names => named(u => names.includes(u.seg));
  const dg3 = named(u => u.arc === 'dg'), sub3 = named(u => u.arc === 'sub'), ph3 = named(u => u.arc === 'ph');
  const parts = [
    { id: 'head', objects: seg(['head']) },
    { id: 'body', objects: [...seg(['bodyA', 'bodyP']), 'vessels'] },
    { id: 'tail', objects: seg(['tail']) },
    { id: 'fimbria', objects: ['fimbria:post', 'fimbria:ant', 'oval:nat', 'oval:nis', 'over:fimbria'] },
    { id: 'section', noFade: true, objects: ['face:nat', 'face:nis'] },
    { id: 'alveus', objects: ['over:alveus'] },
    { id: 'so', objects: ['over:so'] },
    { id: 'sp', noFade: true, objects: ['cells:pyr'] },
    { id: 'sr', objects: ['over:sr'] },
    { id: 'slm', objects: ['over:slm'] },
    { id: 'sulcus', objects: ['over:sulcus'] },
    { id: 'subiculum', objects: ['over:sub', ...sub3] },
    { id: 'ca1', objects: ['over:ca1'] },
    { id: 'ca2', objects: ['over:ca2'] },
    { id: 'ca3', objects: ['over:ca3'] },
    { id: 'dentate', objects: ['over:dml', 'over:gcl', 'over:hilus', 'cells:gran', ...dg3] },
    { id: 'dml', objects: ['over:dml'] },
    { id: 'gcl', objects: ['over:gcl'] },
    { id: 'hilus', objects: ['over:hilus'] },
    { id: 'entorhinal', objects: ['over:entorhinal', 'cells:cort', ...ph3] },
    { id: 'perforant', noFade: true, objects: ['fibre:perforant'] },
    { id: 'mossy', noFade: true, objects: ['fibre:mossy'] },
    { id: 'schaffer', noFade: true, objects: ['fibre:schaffer'] },
    { id: 'ca1sub', noFade: true, objects: ['fibre:ca1sub'] },
  ];

  const extra = {
    z: { face: Z_FACE, cell: Z_CELL, over: Z_OVER, fibre: Z_FIBRE },
    ext, cellKinds: CELL_KINDS, cellTone: CELL_TONE, cellScale: CELL_SCALE, fibreTube: FIBRE_TUBE, fibres,
    pulseOrder: ['perforant', 'mossy', 'schaffer', 'ca1sub'],
  };
  return { place: placeDescriptor(), meshes, textures, arrays, parts, extra };
}
