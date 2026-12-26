// The AMPA receptor as a level package (step perf-7, plans/performance/perf-7-membrane-ampa-packages.md): this file runs in Node,
// once, and returns the scene as buffers (levels/bake.js encodes them). The browser never runs this code; levels/ampa/runtime.js
// builds the three.js objects from the decoded package and moves them.
//
// Level 7 (beside the cell membrane): one AMPA receptor, about 25 nm across, at true scale. Scene units: 1 unit is 2 nm (K = 0.5
// units per nm); the receptor sits in a world group scaled by K, so everything is written in nanometres. The membrane of the
// dendritic spine is cut open at z = 0 (the front half is removed, as in the other close-ups), so the bilayer shows edge-on; the
// front two subunits of the receptor are drawn transparent ("ghosted") instead of removed, so the whole tetramer and the pore read.
//
// What is drawn, and how:
//  - The receptor is a tetramer of four GluA subunits built from organic blobs (kit/ampaParts.js), about
//    16 nm tall: amino-terminal domains (ATD) on top, ligand-binding domains (LBD, each a clamshell of
//    lobes D1 and D2) in the middle, and the transmembrane domain (helices M1, M3, M4 and the M2 loop)
//    in the bilayer, with short C-terminal tails inside the cell. Beside it: one TARP (stargazin-like).
//  - The cycle (models/ampa.js) is a pure function of timeline time, 24 s per loop: rest, glutamate
//    binds, the clamshells close, the linkers pull the M3 gate open, Na+ (and a little K+) flows,
//    then the dimer interface separates, the gate shuts with glutamate still bound, and it resets.
//  - Everything is true size, and the movements have their real amplitudes (the clamshell closes by about
//    20 degrees, the gate helices move about half a nanometre); glutamate is about 0.7 nm long and a
//    hydrated ion about 0.4 nm across. The motion is scripted from the published order of events, not simulated.
//  - Lipids are the same molecule shapes as the membrane place (kit/lipids.js), on a lattice.
//
// The random draws are those of the level as it was built in the page, from createRng('ampa') (the stream the engine handed to its
// build()): the lipid sites, the choice of lipid at each and the phases of each lipid's motion. The runtime draws no random number.
// The receptor parts are baked in both forms (`<name>.lo`, `<name>.hi`, the detail group picks one per mesh). The meshes are welded
// (vertices that share a position, a normal and a colour are one), same triangles in the same order.
//
// The array `sites` has one row per lipid: x, z (nm), leaflet (1 outer, -1 inner), kind (LIPIDS), psi, the four phases, kj, kt
// (whole cycles per loop), calm. The constants of kit/ampaParts.js that the motion needs go to the runtime in `extra`.
// Names, texts, sources and standard ids of the parts are in src/knowledge/parts/ampa.json; this file only says which objects
// each part is (the bake joins the two).
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../../rng.js';
import { AMPA_PARTS, ampaPartNm, ampaPartFeature, glutamateGeometry, HINGE, LINKER_FROM, M3_TOP, M3_BOTTOM, M3_TOP_OPEN, SITE, CLAM_PIVOT, TARP_AT, COL as PCOL } from '../../kit/ampaParts.js';
import { tailGeometry, cholesterolGeometry } from '../../kit/lipids.js';
import { AMPA_T as T } from '../../models/ampa.js';
import { VIEWS, anchorFor } from '../../places/layout.js';
import { AMPA_ANCHOR } from '../../places/synapseAnchors.js';

export const K = 0.5;                // scene units per nanometre
const SP = 0.84;                     // the lipid bilayer, as in the membrane place (5.0 nm edge to edge)
export const LIPIDS = ['CH', 'PC', 'SM', 'PS', 'PE'];
const LCOL = { PC: 0xf6bf9c, SM: 0xee9bb4, PS: 0xc7a0e6, PE: 0xa4d8c8 };

// one mesh with equal vertices welded (same triangles, same order; uv dropped, no material has a map)
export function welded(name, g) {
  const c = g.clone();
  c.deleteAttribute('uv');
  const w = mergeVertices(c, 1e-5);
  const out = { name, position: w.attributes.position.array, normal: w.attributes.normal.array, index: w.index.array };
  if (w.attributes.color) out.color = w.attributes.color.array;
  c.dispose(); w.dispose();
  return out;
}

// ---------- sources of the steps ----------
const SOBOLEVSKY = { cite: 'Sobolevsky, Rosconi & Gouaux, Nature 2009;462:745-756', note: 'X-ray structure, symmetry and mechanism of an AMPA-subtype glutamate receptor' };
const ARMSTRONG = { cite: 'Armstrong & Gouaux, Neuron 2000;28:165-181', note: 'Mechanisms for activation and antagonism of an AMPA-sensitive glutamate receptor: crystal structures of the GluR2 ligand binding core' };
const TRAYNELIS = { cite: 'Traynelis et al., Pharmacological Reviews 2010;62:405-496', note: 'Glutamate receptor ion channels: structure, regulation, and function' };
const SUN = { cite: 'Sun et al., Nature 2002;417:245-253', note: 'Mechanism of glutamate receptor desensitization' };
const DURR = { cite: 'Durr et al., Cell 2014;158:778-792', note: 'Structure and dynamics of AMPA receptor GluA2 in resting, pre-open, and desensitized states' };

// ---------- the steps (copied into the place descriptor: the registry needs them before the package loads) ----------
const SP_OVERVIEW = { at: [0, 4.3 * K, -0.3 * K], r: 2.2 };
const ampaTimeline = {
  duration: T,
  title: 'How the receptor opens',
  steps: [
    { id: 'rest', t0: 0, t1: 3.5, title: 'Resting: the gate is shut',
      text: 'With no glutamate around, the receptor is shut: the four M3 helices are bundled tightly at the top of the pore, so no ions can pass. It is drawn at true size (about 16 nm tall); the two front subunits are transparent so you can see inside.',
      highlight: ['atd', 'lbd', 'm3', 'tmd', 'm2'], focusOn: [SP_OVERVIEW],
      labels: [{ part: 'atd', text: 'amino-terminal domains (top layer)', up: -1 }, { part: 'lbd', text: 'ligand-binding domains\n(where glutamate will bind)', side: 1, up: -1 }, { part: 'm3', text: 'M3 gate: shut, bundled\n(orange)', side: -1, up: 1 }, { part: 'tmd', text: 'helices crossing the membrane', side: 1, up: 1 }],
      sources: [SOBOLEVSKY, DURR] },
    { id: 'bind', t0: 3.5, t1: 8, title: 'Glutamate binds',
      text: 'A pulse of glutamate crosses the cleft above. Each molecule wanders by random thermal motion until it finds a pocket between the two lobes of a clamshell. Drawn at life size.',
      highlight: ['glu', 'site', 'lbd'], focusOn: [{ at: [0, 6.6 * K, -0.3 * K], r: 1.9 }],
      labels: [{ part: 'glu', text: 'glutamate drifting in', up: -1, side: 1 }, { part: 'site', text: 'binding pocket (glowing)', side: -1, up: 1 }],
      sources: [ARMSTRONG, TRAYNELIS] },
    { id: 'close', t0: 8, t1: 11, title: 'The clamshells close',
      text: 'Glutamate acts like a bridge between the two lobes. As the lower lobes swing up, the lower lobes of a pair move apart from each other. The two lobes close by about 20 degrees, drawn at their true size.',
      highlight: ['lbd', 'site', 'glu'], focusOn: [{ at: [1.4 * K, 6.0 * K, -2.3 * K], r: 1.1 }],
      labels: [{ part: 'lbd', text: 'clamshell closing\naround the glutamate', up: -1, side: 1 }, { part: 'site', text: 'glutamate held in the pocket\n(glowing)', up: 1, side: 1 }],
      sources: [ARMSTRONG, SOBOLEVSKY] },
    { id: 'open', t0: 11, t1: 14, title: 'The gate opens',
      text: 'The lower lobes pull on the linkers, which pull the four M3 helices apart: the bundle splays open like an iris. Watch the cord go from slack to taut.',
      highlight: ['linker', 'm3', 'lbd'], focusOn: [{ at: [0.4 * K, 2.6 * K, -0.4 * K], r: 1.7 }],
      labels: [{ part: 'linker', text: 'linker (cord) pulled taut', up: -1, side: 1 }, { part: 'm3', text: 'M3 gate splaying open', up: 1, side: -1 }],
      sources: [SOBOLEVSKY, DURR] },
    { id: 'flow', t0: 14, t1: 19, title: 'Ions flow',
      text: 'With the gate open, Na⁺ flows in one ion at a time, down between the pairs and past the gate. A little K⁺ flows out the other way: the pore passes both, and more Na⁺ comes in than K⁺ goes out. Ions are drawn at life size (hydrated ions, about 0.4 nm across).',
      highlight: ['na', 'k', 'm2', 'm3'], focusOn: [{ at: [0, 2.2 * K, -0.3 * K], r: 2.0 }],
      labels: [{ part: 'na', text: 'Na⁺ (blue) flowing in ↓', up: -1, side: 1 }, { part: 'm2', text: 'narrowest part of the pore\n(selectivity filter)', up: 1, side: -1 }, { part: 'k', text: 'K⁺ (purple) flowing out ↑', up: 1, side: 1 }],
      sources: [TRAYNELIS, SOBOLEVSKY] },
    { id: 'desens', t0: 19, t1: 24, title: 'Desensitisation: shut again, then reset',
      text: 'If glutamate stays, the receptor shuts again on its own: the linkers go slack, so the gate closes even though glutamate is still bound. When the glutamate leaves, the clamshells reopen and the receptor resets, ready for another pulse.',
      highlight: ['lbd', 'm3', 'linker', 'glu'], focusOn: [{ at: [0, 5.0 * K, -0.3 * K], r: 2.0 }],
      labels: [{ part: 'lbd', text: 'two lobes letting go of each other\n(dimer interface separating)', up: -1, side: 1 }, { part: 'm3', text: 'gate shut again (glutamate still bound)', up: 1, side: -1 }],
      sources: [SUN, DURR, TRAYNELIS] },
  ],
};

// ---------- the lipids: the random draws, in the order the page made them ----------
export function sources() {
  const rng = createRng('ampa');
  // two hexagonal lattices (the front half is cut away); the lipids keep off the receptor and the TARP
  const TARP_XZ = TARP_AT, R_TM = 4.25, R_TARP = 2.0;
  const dProt = (x, z) => Math.min(Math.hypot(x, z) - R_TM, Math.hypot(x - TARP_XZ[0], z - TARP_XZ[1]) - R_TARP);
  const sites = [];
  for (const leaf of [1, -1]) {
    for (let row = 0; row < 11; row++) {
      const z = -0.55 - row * SP * 0.866, off = (row % 2) * SP / 2 + (leaf < 0 ? SP / 4 : 0);
      for (let x = -12.9 + off; x <= 12.9; x += SP) {
        const px = x + rng.range(-0.1, 0.1), pz = z + rng.range(-0.08, 0.08);
        if (dProt(px, pz) < 0) continue;
        sites.push({ x: px, z: pz, leaf });
      }
    }
  }
  const LCOL = { PC: 0xf6bf9c, SM: 0xee9bb4, PS: 0xc7a0e6, PE: 0xa4d8c8 };
  for (const s of sites) {
    if (rng.next() < (s.leaf > 0 ? 0.3 : 0.26)) { s.type = 'CH'; continue; }
    const q = rng.next();
    s.type = s.leaf > 0 ? (q < 0.66 ? 'PC' : 'SM') : (q < 0.34 ? 'PS' : q < 0.8 ? 'PE' : 'PC');
  }
  const phos = sites.filter(s => s.type !== 'CH'), chol = sites.filter(s => s.type === 'CH');
  sites.forEach((s, k) => { s.k = k; s.psi = rng.range(0, 6.283); s.ph = [rng.range(0, 6.283), rng.range(0, 6.283), rng.range(0, 6.283), rng.range(0, 6.283)]; s.kj = rng.int(16, 44); s.kt = rng.int(9, 26); s.calm = Math.min(1, Math.max(0, dProt(s.x, s.z) / 1.3)); });
  return { sites };
}

// the generator's geometry of every mesh of the package, by name (the tests compare the package with it)
export function meshSources() {
  const out = {};
  for (const n of AMPA_PARTS) for (const lod of ['lo', 'hi']) out[`${n}.${lod}`] = ampaPartNm(n, lod);
  out.glu = glutamateGeometry();
  out['tail-sat'] = tailGeometry('sat'); out['tail-unsat'] = tailGeometry('unsat');
  const chol = cholesterolGeometry(); chol.scale(0.85, 0.85, 0.85);
  out.chol = chol;
  // a bracket beside the patch marking the bilayer's thickness (5 nm)
  const rod = (x0, y0, x1, y1, r = 0.07) => { const g = new THREE.CylinderGeometry(r, r, Math.hypot(x1 - x0, y1 - y0), 6); g.rotateZ(Math.atan2(-(x1 - x0), y1 - y0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0); return g; };
  const bx = -11.6, hy = 2.52;
  const bracketGeos = [rod(bx, -hy, bx, hy), rod(bx - 0.5, hy, bx + 0.5, hy), rod(bx - 0.5, -hy, bx + 0.5, -hy)].map(g => g.toNonIndexed());
  const bracketG = new THREE.BufferGeometry();
  { const pos = [], nor = []; for (const g of bracketGeos) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
    bracketG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bracketG.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); }
  out.bracket = bracketG;
  return out;
}

// ---------- the place descriptor: what the registry and the engine need before the package is loaded ----------
function placeDescriptor() {
  return {
    id: 'ampa', name: 'AMPA receptor', parent: 'synapse',
    text: 'One AMPA receptor, 25 nm across, at true size and cut open: four subunits, each with an amino-terminal domain, a clamshell that binds glutamate, and helices in the membrane around a central pore. Press play, or step through the six stages: glutamate binds, the clamshells close, the gate opens, ions flow, and the receptor desensitises. The two front subunits are drawn transparent; movements, glutamate and ions are enlarged so they show.',
    what: 'one AMPA receptor cut open through the middle. The cell membrane runs across the middle: the outside of the cell (the cleft, where glutamate arrives) is above and the inside of the dendritic spine below. The two front subunits are drawn transparent so the whole receptor and its pore show.',
    legend: { title: 'Colours', items: [['#b9cdf6', 'amino-terminal domains'], ['#c9bff2', 'clamshell, upper lobe'], ['#e3b9ee', 'clamshell, lower lobe'], ['#f0a95a', 'M3 gate helices'], ['#e77d93', 'M2 pore loop'], ['#8fb9ea', 'M1 and M4 helices'], ['#d9c9a2', 'linkers'], ['#b5dba9', 'TARP'], ['#8fb2e0', 'Na⁺'], ['#9b59d0', 'K⁺']] },
    regions: [
      { at: [-6, 5.2, 0], text: 'outside the cell (the cleft)', steps: ['rest', 'bind', 'open', 'flow', 'desens'] },
      { at: [-6, -3.4, 0], text: 'inside the dendritic spine', steps: ['rest', 'open', 'flow', 'desens'] },
      { at: [-3, 4.6, 0], text: 'outside the cell', steps: ['close'] },
    ],
    span: VIEWS.ampa.span,
    anchor: anchorFor('synapse', 'ampa', AMPA_ANCHOR),
    camera: { ...VIEWS.ampa.camera, minDist: 1.0, maxDist: 40 },
    nav: {
      // built extent from lipid lattice (-12.9..12.9 nm, 11 rows) and AMPA receptor (~13.6 x 8.9 x 6.9 units = 27.2 x 17.8 x 13.7 nm), +x/+z extended to 1.7x zoom-out
      bounds: { min: [-8.0, -2.6, -5.2], max: [14.5, 8.0, 34.0] },
    },
    limits: { minAzimuth: -1.15, maxAzimuth: 1.15, minPolar: 0.95, maxPolar: 1.95 },
    fitWidth: 12,
    timeline: ampaTimeline,
  };
}

// ---------- the scene as buffers ----------
export function generate() {
  const S = sources();
  const meshes = Object.entries(meshSources()).map(([name, g]) => welded(name, g));
  const data = new Float32Array(S.sites.length * 12);
  S.sites.forEach((s, i) => data.set([s.x, s.z, s.leaf, LIPIDS.indexOf(s.type), s.psi, ...s.ph, s.kj, s.kt, s.calm], i * 12));
  const parts = [
    { id: 'atd', objects: ['atd-back', 'atd-front'] },
    { id: 'lbd', objects: ['d1A-back', 'd1B-back', 'd1A-front', 'd1B-front', 'd2A-back', 'd2B-back', 'd2A-front', 'd2B-front'] },
    { id: 'site', objects: ['sites'] },
    { id: 'linker', objects: ['linker-back', 'linker-front'] },
    { id: 'm3', objects: ['m3A-back', 'm3B-back', 'm3A-front', 'm3B-front'] },
    { id: 'm2', objects: ['m2-back', 'm2-front'] },
    { id: 'tmd', objects: ['tmd-back', 'tmd-front'] },
    { id: 'ctail', objects: ['ctail-back', 'ctail-front'] },
    { id: 'tarp', objects: ['tarp'] },
    { id: 'glu', objects: ['glutamate'] },
    { id: 'na', objects: ['na'] },
    { id: 'k', objects: ['k'] },
    { id: 'bilayer', objects: ['heads', 'tail-sat', 'tail-unsat', 'chol', 'bracket'] },
  ];
  const extra = {
    k: K, lipids: LIPIDS, lipidColours: LCOL, partFeature: ampaPartFeature(),
    receptor: { HINGE, LINKER_FROM, M3_TOP, M3_BOTTOM, M3_TOP_OPEN, SITE, CLAM_PIVOT, TARP_AT, linkerColour: PCOL.linker },
  };
  return { place: placeDescriptor(), meshes, textures: [], arrays: [{ name: 'sites', data, itemSize: 12 }], parts, extra };
}
