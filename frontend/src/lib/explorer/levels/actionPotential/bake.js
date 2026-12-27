// "Action potential" as a level package (step perf-11, plans/performance/perf-11-action-potential-package.md): this file runs in Node,
// once, and returns the scene as buffers (levels/bake.js encodes them). The browser never runs this code; levels/actionPotential/
// runtime.js builds the three.js objects from the decoded package and moves them; model.js is shared by the two and by the page's
// "How the model works" panel.
//
// Level 6: an action potential on the axon membrane, driven by the Hodgkin-Huxley model.
// Scene units: 1 unit is 100 nm. An unmyelinated axon 0.6 um across, seen side-on and cut open
// along its length (the front half, z > 0, is removed). The membrane is a lipid bilayer drawn as
// five bands (5 nm), with voltage-gated Na+ and K+ channels and a few Na+/K+ pumps embedded. The
// proteins are organic blobs (kit/proteins.js) in a low and a high detail version, switched by
// the pixel rule, per protein instance (InstancedLod, engine/detail.js).
//
// What is real and what is not:
//  - The voltage, m, h and n at every position and time come from the Hodgkin-Huxley cable in
//    ../models/hh.js (squid-axon parameters, 6.3 C), worked out once, here. Channels open with the
//    probabilities the model gives (m^3 h for Na+, n^4 for K+).
//  - Time is slowed thousands of times (the real spike lasts about 1 ms).
//  - Space is compressed: a real action potential is a wave about a millimetre long, so a 2 um
//    patch sees almost the same voltage everywhere. To make the wave visible, the 2 um patch stands
//    for 1 mm of axon. The trace panel is exact: it is the voltage at one point against real time.
//  - Everything is drawn at true size: channels and pumps about 10 nm, hydrated ions about 0.4 nm across.
//    Small things are seen by zooming in. Channel numbers are illustrative; their Na+:K+ ratio roughly
//    follows the maximum conductances (120 : 36 mS/cm2). A cluster of channels sits beside the electrode
//    so that a close-up there always shows each kind.
//
// The random draws are those of the level as it was built in the page, from createRng('actionPotential') (the stream the engine
// handed to its build()), in the same order: the clusters, the pumps, the Na+ and K+ channels with their rolls, then u1 and u2 of
// the Na+ channels and u1 of the K+ channels. The runtime draws no random number. The meshes are welded (vertices that share a
// position, a normal, a colour and a band column are one), same triangles in the same order.
//
// The package's exact numbers travel as "textures" one pixel wide (RGBA bytes, lossless; with one pixel a row the PNG filter does
// nothing, so they are the bytes as they are):
//   cable     the voltage and the gates of the cable at the places the scene reads, every sample (model.js, unpackCable)
//   channels  Float64 rows of [x, a, roll, u1, u2], the Na+ channels, then the K+ channels, then the pumps (0 where unused)
// Arrays: col-oh, col-ih (the column of every vertex of the two head bands, for the voltage colours).
// Names, texts, sources and standard ids of the parts are in src/knowledge/parts/actionPotential.json; this file only says which
// objects each part is (the bake joins the two). The sources of the steps are written in this file, their order and ids in
// src/knowledge/steps/actionPotential.json.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../../rng.js';
import { moleculeLods, moleculeFeature } from '../../kit/proteins.js';
import { VIEWS, anchorFor } from '../../places/layout.js';
import { cachedCable, crossingTime } from '../../models/hh.js';
import { attachKnowledge } from '../../../../knowledge/steps.js';
import { RO, RM, XL, XE, CABLE_FIELDS, xModel, siteOf, axonModel, heroSpots } from './model.js';

const HALF = Math.PI / 2;
const CS = 1;                            // true size
const NMU = 0.01;                        // scene units per nanometre
export const GS = NMU * CS;
export const CABLE = { length: 1500, N: 150, diameter: 0.6, dt: 0.0005, tEnd: 12, T: 6.3, sampleDt: 0.05, stimulus: { amp: 400, start: 0.3, dur: 0.5, nodes: 4 } };
export const WIN = [250, 1250];          // um of model axon shown across the patch
export const N_NA = 320, N_K = 110, N_PUMP = 26;
export const PROTEINS = ['nav', 'gate', 'ball', 'kv', 'gateSmall', 'pump'];
const NAMES = ['oh', 'ot', 'ml', 'it', 'ih'];   // the five membrane bands, outermost first
export const HEAD_BANDS = ['oh', 'ih'];         // the bands whose colour is the voltage, rewritten along the axon every frame
export const N_COL = 120;                       // the columns of a head band

// one mesh with equal vertices welded (same triangles, same order; uv dropped, no material has a map)
export function welded(name, g) {
  const c = g.clone();
  c.deleteAttribute('uv');
  const w = mergeVertices(c, 1e-5);
  const out = { name, position: w.attributes.position.array, normal: w.attributes.normal.array, index: w.index.array };
  if (w.attributes.color) out.color = w.attributes.color.array;
  if (w.attributes.col) out.col = w.attributes.col.array;
  c.dispose(); w.dispose();
  return out;
}

// ---------- sources of the steps ----------
const KANDEL = { cite: 'Kandel et al., Principles of Neural Science, 6th ed., McGraw-Hill, 2021', note: 'chapters on the action potential and on voltage-gated channels' };
const HH52 = { cite: 'Hodgkin & Huxley, J Physiol 1952;117:500-544', note: 'A quantitative description of membrane current and its application to conduction and excitation in nerve' };
const CATTERALL = { cite: 'Catterall, J Physiol 2012;590:2577-2589', note: 'Voltage-gated sodium channels at 60: structure, function and pathophysiology' };
const DOYLE = { cite: 'Doyle et al., Science 1998;280:69-77', note: 'The structure of the potassium channel' };
const MORTH = { cite: 'Morth et al., Nature 2007;450:1043-1049', note: 'Crystal structure of the sodium-potassium pump' };
const ARMSTRONG = { cite: 'Armstrong & Bezanilla, J Gen Physiol 1977;70:567-590', note: 'Inactivation of the sodium channel (the classic ball-and-chain model of fast inactivation)' };
const SINGER = { cite: 'Singer & Nicolson, Science 1972;175:720-731', note: 'The fluid mosaic model of the structure of cell membranes' };
const HH39 = { cite: 'Hodgkin & Huxley, Nature 1939;144:710-711', note: 'Action potentials recorded from inside a nerve fibre' };

// ---------- the steps (copied into the place descriptor: the registry needs them before the package loads) ----------
const SPOT = (x, y, z, r) => ({ at: [x, y, z], r });
const OVERVIEW = SPOT(0, 0.6, -1.4, 1.8);   // a little above the axon's middle, so the top edge sits low enough for a label above it
// close-ups on one channel of the cluster (about 18 nm across, so a 0.4 nm ion is about 20 px): generate() moves these onto a channel that is open during the step
const HERO_NA = SPOT(XE + 1, RM - 0.02, -0.1, 0.045), HERO_K = SPOT(XE + 1, RM - 0.02, -0.1, 0.06);
const CLOSE = SPOT(XE + 0.75, RM - 0.1, -0.3, 0.16);   // about 190 nm wide: the electrode on the left, a cluster of channels beside it, the membrane edge-on at the cut (channels span it, ions cross it)
const THRESH = SPOT(XE - 3.7, RM - 1.1, -1.0, 1.3);   // about 1.3 µm wide: the front of the wave on its way to the electrode, with channels 14 px across
const UNDER = SPOT(XE - 1.5, RM - 1.0, -1.0, 0.8);
const X_THRESH = [XE - 5.5, XE + 0.4], X_UNDER = [XE - 5.5, XE + 2.5];   // where the live marks may sit: inside the views above
// a spot on the inner wall (the curved face seen from inside), for a colour note
const wallAt = (x, y) => [x, y, -Math.sqrt(RM * RM - y * y)];

const apTimeline = {
  duration: 27.4,
  title: 'How the pulse travels',
  // prev / next / models / status come from src/knowledge/steps/actionPotential.json
  steps: attachKnowledge('actionPotential', [
    { id: 'rest', t0: 0, t1: 3.4, title: 'Resting membrane (−65 mV)',
      text: 'At rest the inside of the axon is about 65 mV more negative than the outside, which is why the membrane is blue. The Na⁺/K⁺ pump keeps Na⁺ low and K⁺ high inside, and almost all the voltage-gated channels are shut. The real spike lasts about 1 ms; here it is slowed down thousands of times.',
      highlight: ['pump', 'bilayer', 'naPump', 'electrode'], focusOn: [CLOSE],
      labels: [{ part: 'pump', text: 'Na⁺/K⁺ pump', side: -1, up: -1 }, { part: 'nav', text: 'Na⁺ channel (closed)', side: 1, up: -1 }, { part: 'bilayer', at: wallAt(XE + 1.3, RM - 0.55), text: 'membrane: blue = resting voltage (−65 mV)', note: true }, { part: 'electrode', at: [XE, RO + 0.2, -0.28], text: 'recording electrode (a lab probe,\nnot part of the axon)\nmeasures the voltage graph →', side: 1, up: -1, above: [XE, RO + 0.05, 0] }],
      sources: [HH52, KANDEL] },
    { id: 'threshold', t0: 3.4, t1: 6.8, title: 'Threshold is reached',
      text: 'Current from the part of the axon that has already fired flows ahead and depolarises the membrane. A few Na⁺ channels open. Once the inside passes about −55 mV (the threshold) so many open that the voltage runs away upwards.',
      highlight: ['nav', 'electrode'], focusOn: [THRESH],
      labels: [{ part: 'nav', text: 'Na⁺ channels: almost all still shut,\na few starting to open', side: 1, up: 1 }, { part: 'bilayer', at: wallAt(XE - 4.5, RM - 1.4), text: 'orange = has fired, blue = not yet', note: true }, { part: 'electrode', at: [XE, RO + 0.2, -0.28], text: 'recording electrode (a lab probe,\nnot part of the axon)\nmeasures the voltage graph →', side: 1, up: -1, above: [XE, RO + 0.05, 0] }],
      sources: [HH52, KANDEL] },
    { id: 'rise', t0: 6.8, t1: 11, title: 'Na⁺ channels open: the rising phase',
      text: 'There is far more sodium outside, so it rushes in. This pushes the inside from −55 mV up to about +40 mV in under half a millisecond, close to the Na⁺ equilibrium voltage of +50 mV. Ions queue at the outer mouth of each open channel, cross the pore, and build up on the inside.',
      highlight: ['nav', 'na'], focusOn: [HERO_NA], viewDir: [0, 0.3, 1],
      labels: [{ part: 'nav', text: 'open Na⁺ channel:\nNa⁺ flows in ↓' }],   // the ring sits on the channel the ions stream through (a single ion soon passes behind the membrane)
      sources: [HH52, CATTERALL] },
    { id: 'fall', t0: 11, t1: 16, title: 'Na⁺ channels inactivate, K⁺ channels open',
      text: 'Within about a millisecond each Na⁺ channel is plugged by its inactivation gate (the III–IV linker\'s IFM motif, orange, which swings in and blocks the pore), and the slower K⁺ channels open. Potassium is concentrated inside, so it flows out, carrying positive charge away, and the voltage falls back towards −65 mV.',
      highlight: ['ball', 'kv', 'k'], focusOn: [HERO_K], viewDir: [0, 0.3, 1],
      labels: [{ part: 'ball', text: 'inactivation gate plugs the pore' }, { part: 'kv', text: 'open K⁺ channel:\nK⁺ flows out ↑', side: 1, up: 1 }],
      sources: [HH52, ARMSTRONG, DOYLE] },
    { id: 'undershoot', t0: 16, t1: 21.4, title: 'Undershoot and the refractory period',
      text: 'The K⁺ channels close slowly, so for a few milliseconds the voltage dips below rest, to about −76 mV (the membrane turns a deeper blue). The Na⁺ channels are still plugged, so a second spike is hard or impossible for a short time: the refractory period.',
      highlight: ['ball', 'kv'], focusOn: [UNDER],
      labels: [{ part: 'ball', text: 'Na⁺ channels still inactivated' }, { part: 'kv', text: 'K⁺ channels: shut again', side: 1, up: 1 }, { part: 'bilayer', text: 'deeper blue = below rest', note: true }],
      sources: [HH52, KANDEL] },
    { id: 'travel', t0: 21.4, t1: 27.4, title: 'The wave travels on; the pump restores the balance',
      text: 'The gates reset and the membrane is ready again, while the wave has moved on along the axon. One spike moves only a tiny fraction of the ions; the Na⁺/K⁺ pump slowly restores the balance over seconds (it is drawn working throughout, and is not part of the model).',
      highlight: ['pump', 'naPump', 'kPump'], focusOn: [CLOSE],
      labels: [{ part: 'pump', text: 'Na⁺/K⁺ pump: 3 Na⁺ out, 2 K⁺ in' }],
      sources: [HH52, MORTH] },
  ]),
};

// ---------- geometry ----------
// A half-tube band between radii r0 and r1 (the back half, z <= 0), cut open along z = 0.
// Each vertex remembers its column (ix), so the heads can be coloured along the axon.
function band(r0, r1, nx = 120, na = 20) {
  const pos = [], nor = [], idx = [], col = [];
  const surf = (r, sg) => {
    const base = pos.length / 3;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) {
      const x = -XL + 2 * XL * i / nx, a = -HALF + Math.PI * j / na, uy = Math.sin(a), uz = -Math.cos(a);
      pos.push(x, r * uy, r * uz); nor.push(0, sg * uy, sg * uz); col.push(i);
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) {
      const a = base + i * (na + 1) + j, b = a + 1, c = a + na + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  };
  surf(r1, 1); surf(r0, -1);
  for (const sg of [1, -1]) {   // the cut faces at y = +r and y = -r (normal +z)
    const base = pos.length / 3;
    for (let i = 0; i <= nx; i++) { const x = -XL + 2 * XL * i / nx; pos.push(x, sg * r0, 0, x, sg * r1, 0); nor.push(0, 0, 1, 0, 0, 1); col.push(i, i); }
    for (let i = 0; i < nx; i++) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  for (const [i, nrm] of [[0, -1], [nx, 1]]) {   // the open ends of the patch
    const base = pos.length / 3, x = -XL + 2 * XL * i / nx;
    for (let j = 0; j <= na; j++) { const a = -HALF + Math.PI * j / na, uy = Math.sin(a), uz = -Math.cos(a); pos.push(x, r0 * uy, r0 * uz, x, r1 * uy, r1 * uz); nor.push(nrm, 0, 0, nrm, 0, 0); col.push(i, i); }
    for (let j = 0; j < na; j++) { const a = base + j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('col', new THREE.Float32BufferAttribute(col, 1));   // welding keeps it: two vertices of different columns stay two
  g.setIndex(idx);
  return g;
}


// the generator's geometry of every mesh of the package, by name (the tests compare the package with it)
export function meshSources() {
  const out = {};
  const bands = [[RO - 0.01, RO, true], [RO - 0.0235, RO - 0.01, false], [RO - 0.0265, RO - 0.0235, false], [RO - 0.04, RO - 0.0265, false], [RO - 0.05, RO - 0.04, true]];
  bands.forEach(([r0, r1, heads], i) => { out[`band-${NAMES[i]}`] = heads ? band(r0, r1) : band(r0, r1, 8, 20); });
  // the axoplasm: a faint blue wash just inside the membrane, so the axon has an inside to point at
  const washG = new THREE.CylinderGeometry(RO - 0.09, RO - 0.09, 2 * XL, 40, 1, true, HALF, Math.PI);   // the half with z <= 0
  washG.rotateZ(HALF);                                                                                   // axis along x
  out.wash = washG;
  // the electrode: a lab glass micropipette (clear, with a thin silver wire inside), so it never reads as anatomy
  const tipY = RM - 0.9, topY = RM + 3.8;
  out.pip = new THREE.CylinderGeometry(0.2, 0.045, topY - tipY, 16, 1, true);
  out.wire = new THREE.CylinderGeometry(0.012, 0.012, topY - tipY + 0.6, 6);
  out.tipDot = new THREE.SphereGeometry(0.03, 10, 8);
  // proteins: organic blobs, two levels of detail each, drawn CS times life size
  for (const name of PROTEINS) { const g = moleculeLods(name, { scale: GS }); out[`${name}.lo`] = g.lo; out[`${name}.hi`] = g.hi; }
  return out;
}

// ---------- where the proteins go, and their fixed draws: the random draws, in the order the page made them ----------
export function sources() {
  const rng = createRng('actionPotential');
  // scattered with a minimum spacing
  const placed = [];
  const spot = (minD, aMin = -HALF + 0.03, aMax = HALF - 0.03, xMin = -XL + 0.4, xMax = XL - 0.4) => {
    for (let tries = 0; tries < 400; tries++) {
      const x = rng.range(xMin, xMax), a = rng.range(aMin, aMax), s = a * RM;
      if (placed.every(p => (p[0] - x) ** 2 + (p[1] - s) ** 2 > minD * minD)) { placed.push([x, s, minD]); return { x, a }; }
    }
    const x = rng.range(-XL, XL), a = rng.range(aMin, aMax); placed.push([x, a * RM]); return { x, a };
  };
  const frame = (x, a, roll) => ({ ...siteOf(x, a), roll });
  // a cluster on the lower wall, facing the camera, so the close-ups always have each kind of channel in view and ions can be seen coming through the pores
  const cl = n => Array.from({ length: n }, () => spot(0.11, 0.1, 0.5, XE + 0.1, XE + 1.4));
  const clNa = cl(60), clK = cl(16);
  // the pumps sit in the strip along the cut edge that the first and last steps look at
  const clP = Array.from({ length: 4 }, () => spot(0.2, HALF - 0.5, HALF - 0.2, XE + 0.1, XE + 1.4));
  const pumps = Array.from({ length: N_PUMP }, (_, i) => { const s = i < clP.length ? clP[i] : spot(0.2); return frame(s.x, s.a, rng.range(0, 6.28)); });
  const nas = Array.from({ length: N_NA }, (_, i) => { const s = i < clNa.length ? clNa[i] : spot(0.19); return frame(s.x, s.a, rng.range(0, 6.28)); });
  const ks = Array.from({ length: N_K }, (_, i) => { const s = i < clK.length ? clK[i] : spot(0.17); return frame(s.x, s.a, rng.range(0, 6.28)); });
  nas.forEach((c, i) => { c.id = i; c.u1 = rng.next(); c.u2 = rng.next(); });
  ks.forEach((c, i) => { c.id = 10000 + i; c.u1 = rng.next(); });
  return { nas, ks, pumps, nCluster: clK.length };
}

// ---------- the cable ----------
// The events of the spike at the electrode, which the timeline's steps are built round.
function events(res) {
  const dx = CABLE.length / CABLE.N, nx = res.nx;
  const ie = Math.round(xModel(XE, WIN) / dx - 0.5);
  const V = it => res.V[it * nx + ie];
  let ipk = 0;
  for (let it = 0; it < res.nt; it++) if (V(it) > V(ipk)) ipk = it;
  let imin = ipk;
  for (let it = ipk; it < res.nt; it++) if (V(it) < V(imin)) imin = it;
  const tThr = crossingTime(res, ie, -55);
  let tRest = null, tRec = null;
  for (let it = ipk; it < res.nt && tRest === null; it++) if (V(it) <= -65) tRest = res.t[it];
  for (let it = imin; it < res.nt && tRec === null; it++) if (V(it) >= -64.5) tRec = res.t[it];
  const iw = Math.round(WIN[0] / dx - 0.5), tEnter = crossingTime(res, iw, -55) ?? 1;
  return { enter: Math.max(0.3, tEnter - 0.15), thr: tThr, peak: res.t[ipk], rest: tRest, min: res.t[imin], rec: tRec ?? CABLE.tEnd - 1.5, end: CABLE.tEnd };
}

// the places of the cable the scene reads: the window, and one more at its far end for the interpolation between two places
export function placesKept() {
  const dx = CABLE.length / CABLE.N, at = xs => Math.floor(xModel(xs, WIN) / dx - 0.5);
  const first = at(-XL), last = at(XL) + 1;
  return { first, places: last - first + 1 };
}

// the inverse of model.js's unpackCable
export function packCable(res, first, places) {
  const nt = res.nt, count = places * nt, out = new Uint8Array(CABLE_FIELDS.length * count * 4);
  CABLE_FIELDS.forEach((name, f) => {
    const bits = new Uint32Array(res[name].buffer, res[name].byteOffset, res[name].length), base = f * count * 4;
    for (let p = 0, i = 0; p < places; p++) {
      let v1 = 0, d1 = 0, d2 = 0;
      for (let it = 0; it < nt; it++, i++) {
        const v = bits[it * res.nx + first + p] | 0, nd1 = (v - v1) | 0, nd2 = (nd1 - d1) | 0, d3 = (nd2 - d2) | 0;
        v1 = v; d1 = nd1; d2 = nd2;
        const z = ((d3 << 1) ^ (d3 >> 31)) >>> 0;
        for (let b = 0; b < 4; b++) out[base + b * count + i] = (z >>> (8 * b)) & 255;
      }
    }
  });
  return out;
}

// the cable's part of the package: { meta, bytes, fields } (meta goes to the runtime in extra.cable)
export function cable() {
  const res = cachedCable(CABLE), { first, places } = placesKept();
  const meta = { places, nt: res.nt, first, nx: res.nx, dx: CABLE.length / CABLE.N, sd: CABLE.sampleDt, dt: CABLE.dt, win: WIN, ev: events(res), tEnd: CABLE.tEnd };
  const fields = Object.fromEntries(CABLE_FIELDS.map(name => {
    const a = new Float32Array(places * res.nt);
    for (let it = 0; it < res.nt; it++) a.set(res[name].subarray(it * res.nx + first, it * res.nx + first + places), it * places);
    return [name, a];
  }));
  return { res, meta, fields, bytes: packCable(res, first, places) };
}

// ---------- the place descriptor: what the registry and the engine need before the package is loaded ----------
function placeDescriptor() {
  return {
      id: 'actionPotential', name: 'Action potential', body: 'axon', parent: 'synapse',
      text: 'An action potential on the axon membrane, cut open and seen side-on, driven by the Hodgkin-Huxley model. Channels open with the model\'s probabilities, and the membrane is coloured by voltage. The real spike lasts about 1 ms, so time is slowed thousands of times, and the 2 µm patch stands for 1 mm of axon (length is squeezed about 500 times) so that the travelling wave is visible.',
      what: 'an axon sliced open along its length. The curved wall is its membrane, seen from inside the axon, studded with ion channels. The wall is coloured by the voltage across the membrane (key below), not by what is inside or outside. Along the top edge you see the membrane side-on, with the outside of the axon above it. The pulse sweeps from left to right. A recording electrode (lab probe) is shown measuring the voltage at one point.',
      legend: { title: 'Membrane voltage (inside vs outside)', gradient: ['#2a62c9', '#7fb2e8', '#efe9dd', '#f3b25f', '#e0502a'], ticks: ['−70 mV (rest)', '−20', '+30 mV (peak)'],
        items: [['#00f5c8', 'Na⁺ channel, open'], ['#6f8f8a', 'Na⁺ channel, shut'], ['#e020ff', 'K⁺ channel, open'], ['#8fb2e0', 'Na⁺ ion'], ['#9b59d0', 'K⁺ ion']] },
      regions: [
        { at: [1.9, RO + 0.45, -0.15], text: 'outside', steps: ['rest'] }, { at: [1.9, RO - 0.55, -0.15], text: 'inside', steps: ['rest'] },
        { at: [1.9, RO + 0.45, -0.15], text: 'outside: lots of Na⁺', steps: ['rise'] }, { at: [1.9, RO - 0.55, -0.15], text: 'inside: little Na⁺', steps: ['rise'] },
        { at: [1.9, RO + 0.45, -0.15], text: 'outside: little K⁺', steps: ['fall'] }, { at: [1.9, RO - 0.55, -0.15], text: 'inside: lots of K⁺', steps: ['fall'] },
        { at: [-7.5, RO + 0.55, -0.2], text: 'outside the axon' },
        { at: [-6.5, -0.6, -1.6], text: 'membrane, seen from inside' },
        { at: [7.2, RO - 0.25, 0], text: 'membrane (cut edge)' },
        { at: [5.5, -RO - 0.55, -0.2], text: 'pulse travels →' },
      ],
      span: VIEWS.actionPotential.span,
      anchor: anchorFor('synapse', 'actionPotential', [0, 2.7, 0]),
      camera: { ...VIEWS.actionPotential.camera, minDist: 0.05, maxDist: 40 },
      nav: {
        // built extent from XL (10), RO (3.0) and electrode topY (~20 x 10.4 x 3.0 units = 2.0 x 1.04 x 0.30 µm), +z extended to 1.7x zoom-out
        bounds: { min: [-11.5, -3.5, -3.5], max: [11.5, 8.5, 12] },
      },
      limits: { minAzimuth: -0.9, maxAzimuth: 0.9, minPolar: 0.95, maxPolar: 2.0 },
      fitWidth: 5.5, fills: true,   // a patch: on a phone it fills the view (labels.js defaultPose)
    timeline: apTimeline,
  };
}

// ---------- the scene as buffers ----------
const bytesOf = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const bytesTexture = (name, data) => ({ name, width: 1, height: data.length / 4, data });

export function generate() {
  const S = sources(), C = cable();
  const M = axonModel(C.meta, C.fields);
  // the close-ups of the steps "rise" and "fall" sit on the cluster channel that is open for most of the step
  for (const c of [...S.nas, ...S.ks]) c.L = M.loc(c.x);
  const hero = heroSpots(M, S.nas, S.ks, S.nCluster);
  HERO_NA.at = hero.na; HERO_K.at = hero.k;

  const meshes = Object.entries(meshSources()).map(([name, g]) => welded(name, g));
  const arrays = HEAD_BANDS.map(id => ({ name: `col-${id}`, itemSize: 1, data: meshes.find(m => m.name === `band-${id}`).col }));
  for (const m of meshes) delete m.col;

  const rows = new Float64Array((S.nas.length + S.ks.length + S.pumps.length) * 5);
  [...S.nas, ...S.ks, ...S.pumps].forEach((c, i) => rows.set([c.x, c.a, c.roll, c.u1 ?? 0, c.u2 ?? 0], i * 5));
  const textures = [bytesTexture('cable', C.bytes), bytesTexture('channels', bytesOf(rows))];

  const parts = [
    { id: 'bilayer', objects: NAMES, noFade: true },   // the membrane is the voltage display: never fade it
    { id: 'axon', objects: ['wash'], noFade: true },
    { id: 'electrode', objects: ['tipDot', 'pip', 'wire'] },   // the label rings the tip, where the voltage is read
    { id: 'nav', objects: ['nav', 'gate'] },
    { id: 'ball', objects: ['ball'] },
    { id: 'kv', objects: ['kv', 'gateSmall'] },
    { id: 'pump', objects: ['pump'] },
    { id: 'na', objects: ['ionNa'] },
    { id: 'k', objects: ['ionK'] },
    { id: 'naPump', objects: ['ionNaP'] },
    { id: 'kPump', objects: ['ionKP'] },
  ];
  const extra = {
    cable: C.meta,
    counts: { na: S.nas.length, k: S.ks.length, pump: S.pumps.length },
    features: Object.fromEntries(PROTEINS.map(name => [name, moleculeFeature(name) * GS])),
  };
  return { place: placeDescriptor(), meshes, textures, arrays, parts, extra };
}
