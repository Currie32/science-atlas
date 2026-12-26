// The cell membrane as a level package (step perf-7, plans/performance/perf-7-membrane-ampa-packages.md): this file runs in Node,
// once, and returns the scene as buffers (levels/bake.js encodes them). The browser never runs this code; levels/membrane/runtime.js
// builds the three.js objects from the decoded package and moves them.
//
// Level 6 (beside the action potential): the cell membrane, about 25 nm across, at true scale. Scene units: 1 unit is 2.5 nm. A
// patch of the postsynaptic (dendritic spine) membrane cut open at z = 0, so the lipid bilayer shows edge-on like a textbook
// figure, with the extracellular side (the cleft) up.
//
// What is drawn, and how:
//  - Every phospholipid is its own molecule: a head sphere (0.84 nm) and two fatty-acid tails (one
//    kinked, where a cis double bond bends the chain), on a loose hexagonal lattice, 0.84 nm apart.
//    Cholesterol sits between them. The outer leaflet is mostly phosphatidylcholine and sphingomyelin;
//    the inner leaflet carries phosphatidylserine and phosphatidylethanolamine. All instanced.
//  - Motion is a pure function of the loop time (30 s, so the loop has no seam): lipids jiggle, tails
//    flex, whole lipids drift sideways slowly (a smooth, nearly incompressible flow, so neighbours move
//    together), and one lipid flips to the other leaflet and back. Real flip-flop takes hours; drawn once.
//  - Proteins are the organic blobs of kit/proteins.js at true size (AMPA receptor 16 nm tall), cut
//    through the middle by the cut-away so the pore shows. The glycocalyx is a few sugar chains on
//    lipids and proteins: every sugar is a six-membered ring about 0.5 nm across, coloured by the SNFG scheme.
//  - Not drawn: the sizes and numbers of lipids are those of a model patch, not a count of a real membrane.
//
// The random draws are those of the level as it was built in the page, from createRng('membrane') (the stream the engine handed to
// its build()): the lipid sites, the choice of lipid at each, the flipping lipid, the gangliosides, the phases of each lipid's motion,
// the places of the sugar chains on the proteins and the water. The runtime draws no random number. The meshes are welded (vertices
// that share a position, a normal and a colour are one), same triangles in the same order.
//
// Arrays (one row each; runtime.js reads them in this order):
//   sites    x, z (nm), leaflet (1 outer, -1 inner), kind (LIPIDS), psi, the four phases, kj, kt (whole cycles per loop), calm
//   glyco    the site of each ganglioside, in the order of the instances
//   protGly  protein (0 AMPA, 1 K+ channel), the point and normal of the sugar chain's root on the protein (nm)
//   water    x, y, z (nm), three phases, three whole cycle numbers, kr (whole tumbles per loop), ax, az
// Names, texts, sources and standard ids of the parts are in src/knowledge/parts/membrane.json; this file only says which objects
// each part is (the bake joins the two).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../../rng.js';
import { moleculeGeometry, moleculeNm } from '../../kit/proteins.js';
import { tailGeometry, cholesterolGeometry, waterGeometry, nGlycanGeometry, gangliosideGeometry } from '../../kit/lipids.js';
import { VIEWS, anchorFor } from '../../places/layout.js';
import { MEMBRANE_ANCHOR } from '../../places/synapseAnchors.js';

export const K = 0.4;                  // scene units per nanometre
export const T = 30;                   // seconds in one loop
export const HEAD_Y = 2.05, HEAD_R = 0.42;   // head sphere centre and radius (nm): the bilayer is 5.0 nm from edge to edge
const SP = 0.84;                       // lipid spacing (nm)
const X_MIN = -17, X_MAX = 17, ROWS = 15;
export const LIPIDS = ['CH', 'PC', 'SM', 'PS', 'PE'];
const COL = { PC: 0xf6bf9c, SM: 0xee9bb4, PS: 0xc7a0e6, PE: 0xa4d8c8 };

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
const SINGER = { cite: 'Singer & Nicolson, Science 1972;175:720-731', note: 'The fluid mosaic model of the structure of cell membranes' };
const ALBERTS = { cite: 'Alberts et al., Molecular Biology of the Cell, 6th ed., Garland Science, 2014', note: 'chapter 10, Membrane structure' };
const GORTER = { cite: 'Gorter & Grendel, Journal of Experimental Medicine 1925;41:439-443', note: 'On bimolecular layers of lipoids on the chromocytes of the blood' };
const VANMEER = { cite: 'van Meer, Voelker & Feigenson, Nature Reviews Molecular Cell Biology 2008;9:112-124', note: 'Membrane lipids: where they are and how they behave' };
const OHVO = { cite: 'Ohvo-Rekila et al., Progress in Lipid Research 2002;41:66-97', note: 'Cholesterol interactions with phospholipids in membranes' };
const BRETSCHER = { cite: 'Bretscher, Nature New Biology 1972;236:11-12', note: 'Asymmetrical lipid bilayer structure for biological membranes' };
const KORNBERG = { cite: 'Kornberg & McConnell, Biochemistry 1971;10:1111-1120', note: 'Inside-outside transitions of phospholipids in vesicle membranes' };
const VARKI = { cite: 'Varki et al., Essentials of Glycobiology, 4th ed., Cold Spring Harbor Laboratory Press, 2022', note: 'the glycocalyx; sugar symbols follow the SNFG standard (Varki et al., Glycobiology 2015;25:1323-1324)' };
const SOBOLEVSKY = { cite: 'Sobolevsky, Rosconi & Gouaux, Nature 2009;462:745-756', note: 'X-ray structure, symmetry and mechanism of an AMPA-subtype glutamate receptor' };
const MILLER = { cite: 'Miller & Long, Science 2012;335:432-436', note: 'Crystal structure of the human two-pore domain potassium ion channel K2P1' };

// ---------- the steps (copied into the place descriptor: the registry needs them before the package loads) ----------
const BRACKET_AT = [(X_MIN - 0.9) * K, 0, 0.25 * K];   // the thickness bracket, left of the patch
const OVERVIEW = { at: [0, 1.0, -0.8], r: 1.7 };   // spot radii are half-widths of a box to frame: the camera ends up about 9 radii away
const membraneTimeline = {
  duration: T,
  title: 'What a membrane is made of',
  steps: [
    { id: 'sea', t0: 0, t1: 6, title: 'A sea of lipids',
      text: 'Zoom far enough in and the boundary of a cell is a sea of molecules, in a view only 25 nm across. Animal cells have a membrane, not a cell wall (plants, fungi and bacteria have walls); it is their only barrier, and every molecule in it keeps moving.',
      goTo: 'neuronCell', goToLabel: 'See the whole cell \u203a',
      highlight: ['pc', 'sm', 'ps', 'pe', 'tails', 'chol', 'bilayer'], focusOn: [OVERVIEW],
      labels: [{ part: 'pc', text: 'outer leaflet (faces the cleft):\nphosphatidylcholine (peach) and\nsphingomyelin (rose) head groups' }, { part: 'ps', text: 'inner leaflet (faces the cytoplasm):\nphosphatidylserine (violet) and\nphosphatidylethanolamine (mint)' }, { part: 'bilayer', at: BRACKET_AT, text: 'about 5 nm thick' }, { part: 'tails', text: 'each phospholipid: a polar head group\nwith two fatty-acid tails' }],
      sources: [ALBERTS, GORTER] },
    { id: 'why', t0: 6, t1: 12, title: 'Why it forms',
      text: 'In water the tails hide from it by pairing up with other tails, with the heads facing outwards: two layers, tails between them. The bilayer assembles by itself and seals itself when torn.',
      highlight: ['pc', 'sm', 'ps', 'pe', 'tails', 'water'], focusOn: [{ at: [1.6, 0, -0.9], r: 0.7 }],
      labels: [{ part: 'pc', text: 'polar head group (water-loving,\nfaces the water)' }, { part: 'tails', text: 'water-fearing tails\nhide in the middle', up: 1 }, { part: 'water', text: 'water (red and white)', side: 1, up: -1 }],
      sources: [ALBERTS, GORTER] },
    { id: 'chol', t0: 12, t1: 18, title: 'Cholesterol stiffens it',
      text: 'Its rigid rings hold the neighbouring tails straighter, so the membrane becomes thicker, stiffer and less leaky, yet stays fluid. In animal cells it can be 20 to 40 percent of the lipid molecules.',
      highlight: ['chol', 'tails'], focusOn: [{ at: [2.4, 0.2, -0.9], r: 0.7 }],
      labels: [{ part: 'chol', text: 'cholesterol (yellow): rigid rings\nwedged between the lipids' }, { part: 'tails', text: 'neighbouring tails held straighter', up: 1 }],
      sources: [OHVO, VANMEER] },
    { id: 'mosaic', t0: 18, t1: 24, title: 'Proteins float in it',
      text: 'Proteins drift in the membrane like icebergs in a sea: the fluid mosaic. The pores of the two channels show where they are cut open. Proteins make up about half of a typical membrane by mass.',
      highlight: ['ampa', 'k2p', 'peripheral'], focusOn: [{ at: [0.4, 1.0, -0.8], r: 1.6 }],
      labels: [{ part: 'ampa', text: 'AMPA receptor: a channel\nacross the membrane (cut open)' }, { part: 'k2p', text: 'K⁺ leak channel', up: -1 }, { part: 'peripheral', text: 'peripheral protein:\nclings to the inner leaflet', up: 1 }],
      sources: [SINGER, SOBOLEVSKY, MILLER] },
    { id: 'coat', t0: 24, t1: 30, title: 'The glycocalyx and the two leaflets (outer vs inner)',
      text: 'The bilayer is two layers of lipids, called leaflets, and each has a different mix of lipids. The outer leaflet faces outside the cell; the inner leaflet faces the cytoplasm, the cell\'s inside. Sugar chains (the glycocalyx) are attached only to the outer leaflet, while phosphatidylserine is kept on the inner one. Lipids almost never swap sides on their own, and enzymes called flippases keep it that way. Phosphatidylserine appearing on the outer leaflet is a signal that a cell is dying.',
      highlight: ['glyco', 'gang', 'pc', 'sm', 'ps', 'pe', 'flip'], focusOn: [{ at: [0.1, 1.5, -0.5], r: 1.3 }],
      labels: [{ part: 'gang', text: 'glycocalyx: sugar chains on the\nouter surface only' }, { part: 'sm', text: 'outer leaflet: faces outside the cell' }, { part: 'pe', text: 'inner leaflet: faces the cytoplasm' }, { part: 'ps', text: 'phosphatidylserine:\nkept on the inner leaflet' }, { part: 'glyco', text: 'glycan chain: GlcNAc, mannose,\ngalactose, sialic acid' }, { part: 'flip', text: 'one lipid flipping sides\n(very rare; slowed enormously)' }],
      sources: [BRETSCHER, KORNBERG, VARKI] },
  ],
};

// where the proteins sit (nm), and how much room lipids leave around their transmembrane part
export const AMPA_AT = { x: -5.2, z: 0, yaw: 0.6, r: 4.15 };
export const K2P_AT = { x: 7.6, z: 0, yaw: 0, rx: 4.6, rz: 2.9 };
export const PERI_AT = { x: 1.0, z: -2.7, yaw: 0.8 };
const inProtein = (x, z, pad = 0) => ((x - AMPA_AT.x) ** 2 + (z - AMPA_AT.z) ** 2 < (AMPA_AT.r + pad) ** 2)
  || (((x - K2P_AT.x) / (K2P_AT.rx + pad)) ** 2 + ((z - K2P_AT.z) / (K2P_AT.rz + pad)) ** 2 < 1);
// 0 right at a protein's edge, 1 well clear: lipids next to a protein jiggle but do not drift into it
const calmness = (x, z) => {
  const dA = Math.hypot(x - AMPA_AT.x, z - AMPA_AT.z) - AMPA_AT.r;
  const dK = Math.hypot((x - K2P_AT.x) / K2P_AT.rx, (z - K2P_AT.z) / K2P_AT.rz) * 2.9 - 2.9;
  return Math.min(1, Math.max(0, Math.min(dA, dK) / 1.3));
};

// ---------- the lipids, sugar chains and water: the random draws, in the order the page made them ----------
export function sources() {
  const rng = createRng('membrane');
  // ---- lipid sites: two hexagonal lattices, one per leaflet ----
  const sites = [];
  for (const leaf of [1, -1]) {
    for (let row = 0; row < ROWS; row++) {
      const z = -0.55 - row * SP * 0.866, off = (row % 2) * SP / 2 + (leaf < 0 ? SP / 4 : 0);
      for (let x = X_MIN + off; x <= X_MAX; x += SP) {
        const px = x + rng.range(-0.1, 0.1), pz = z + rng.range(-0.08, 0.08);
        if (inProtein(px, pz)) continue;
        // the inner leaflet's two lipid anchors of the peripheral protein take the place of lipids
        if (leaf < 0 && [[-1.4, 0.2], [0.5, -0.3]].some(([ax, az]) => {
          const c = Math.cos(PERI_AT.yaw), s = Math.sin(PERI_AT.yaw);
          return Math.hypot(px - (PERI_AT.x + ax * c + az * s), pz - (PERI_AT.z - ax * s + az * c)) < 0.75;
        })) continue;
        sites.push({ x: px, z: pz, leaf });
      }
    }
  }
  // what sits on each site
  for (const s of sites) {
    const r = rng.next();
    if (r < (s.leaf > 0 ? 0.3 : 0.26)) { s.type = 'CH'; continue; }
    const q = rng.next();
    s.type = s.leaf > 0 ? (q < 0.66 ? 'PC' : 'SM') : (q < 0.34 ? 'PS' : q < 0.8 ? 'PE' : 'PC');
  }
  // one lipid flips: a phosphatidylcholine of the outer leaflet near the front, where it shows
  let flip = null, best = 1e9;
  for (const s of sites) if (s.leaf > 0 && s.type === 'PC') { const d = Math.hypot(s.x - 2.4, s.z + 0.6); if (d < best) { best = d; flip = s; } }
  flip.flip = true;
  // glycolipids: gangliosides (a sphingolipid with a sugar chain) on a few outer sphingomyelin sites, away from the proteins
  const glyco = [];
  for (const s of rng.shuffle(sites)) {
    if (glyco.length >= 11) break;
    if (s.leaf < 0 || s.type !== 'SM' || s.z < -7.5) continue;
    if (Math.hypot(s.x - AMPA_AT.x, s.z - AMPA_AT.z) < 7 || Math.hypot((s.x - K2P_AT.x) / 5.6, (s.z - K2P_AT.z) / 4) < 1) continue;
    if (glyco.some(g => Math.hypot(g.x - s.x, g.z - s.z) < 3.4)) continue;
    s.glyco = true; glyco.push(s);
  }
  const phos = sites.filter(s => s.type !== 'CH' && !s.flip), chol = sites.filter(s => s.type === 'CH');
  for (const [k, s] of sites.entries()) { s.k = k; s.psi = rng.range(0, 6.283); s.ph = [rng.range(0, 6.283), rng.range(0, 6.283), rng.range(0, 6.283), rng.range(0, 6.283)]; s.kj = rng.int(16, 44); s.kt = rng.int(9, 26); s.calm = calmness(s.x, s.z); }

  const pick = (name, at, test, count, sep) => {
    const g = moleculeNm(name, 'hi'), P = g.attributes.position, N = g.attributes.normal, c = Math.cos(at.yaw), s = Math.sin(at.yaw);
    const cand = [];
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ny = N.getY(i);
      const wz = at.z + (-x * s + z * c);
      if (test(x, y, z, ny) && wz < -0.5 && wz > -3.2) cand.push(i);
    }
    const out = [];
    for (const i of rng.shuffle(cand)) {
      if (out.length >= count) break;
      const v = [P.getX(i), P.getY(i), P.getZ(i)];
      if (out.some(o => Math.hypot(o.v[0] - v[0], o.v[1] - v[1], o.v[2] - v[2]) < sep)) continue;
      out.push({ v, n: [N.getX(i), N.getY(i), N.getZ(i)], at });
    }
    return out;
  };
  const protGly = [
    ...pick('ampa', AMPA_AT, (x, y, z, ny) => y > 5.5 && ny > 0.3, 5, 3.4),
    ...pick('k2p', K2P_AT, (x, y, z, ny) => y > 4.8 && ny > 0.35, 2, 3),
  ];
  const water = [];
  for (const side of [1, -1]) {
    let tries = 0;
    while (water.filter(w => w.side === side).length < 80 && tries++ < 4000) {
      const x = rng.range(-16, 16), z = rng.range(-11, -0.8), y = side * rng.range(3.3, 10);
      if (side > 0 && (Math.hypot(x - AMPA_AT.x, z - AMPA_AT.z) < 6.4 || (Math.abs(x - K2P_AT.x) < 5 && Math.abs(z - K2P_AT.z) < 3.2))) continue;
      if (side < 0 && Math.hypot(x - PERI_AT.x, z - PERI_AT.z) < 4.2) continue;
      water.push({ x, y, z, side, ph: [rng.range(0, 6.283), rng.range(0, 6.283), rng.range(0, 6.283)], k: [rng.int(5, 13), rng.int(5, 13), rng.int(5, 13)], kr: rng.int(2, 7), ax: rng.range(0, 6.283), az: rng.range(0, 6.283) });
    }
  }
  return { sites, glyco, flip, protGly, water };
}

// the generator's geometry of every mesh of the package, by name (the tests compare the package with it)
export function meshSources() {
  const scaled = g => { g.scale(K, K, K); return g; };
  const chol = cholesterolGeometry(); chol.scale(0.85 * K, 0.85 * K, 0.85 * K);
  const bx = X_MIN - 0.9, bz = 0.25, hy = 2.5 + 0.02;
  const rod = (x0, y0, x1, y1, r = 0.07) => { const g = new THREE.CylinderGeometry(r * K, r * K, Math.hypot(x1 - x0, y1 - y0) * K, 6); g.rotateZ(Math.atan2(-(x1 - x0), y1 - y0)); g.translate((x0 + x1) / 2 * K, (y0 + y1) / 2 * K, 0); return g; };
  const bracketG = mergeGeometries([rod(bx, -hy, bx, hy), rod(bx - 0.5, hy, bx + 0.5, hy), rod(bx - 0.5, -hy, bx + 0.5, -hy)].map(g => g.toNonIndexed()));
  return {
    'tail-sat': scaled(tailGeometry('sat')), 'tail-unsat': scaled(tailGeometry('unsat')), chol,
    ampa: moleculeGeometry('ampa', 'hi', { scale: K }), k2p: moleculeGeometry('k2p', 'hi', { scale: K }), peripheral: moleculeGeometry('peripheral', 'hi', { scale: K }),
    nglycan: scaled(nGlycanGeometry()), ganglioside: scaled(gangliosideGeometry()), water: scaled(waterGeometry()), bracket: bracketG,
  };
}

// ---------- the place descriptor: what the registry and the engine need before the package is loaded ----------
function placeDescriptor() {
  return {
    id: 'membrane', name: 'Cell membrane', parent: 'synapse',
    link: { id: 'neuronCell', label: 'See the whole cell \u203a' },   // shown in the place card: this patch is one 25 nm piece of the membrane that wraps the whole neuron
    text: 'The cell membrane of a dendritic spine (a tiny bump on a dendrite where one synapse sits; nothing to do with the spinal column), 25 nm across, at true scale and cut open so the two layers of lipid show edge-on. Every phospholipid and cholesterol is drawn as a molecule, with two kinds of protein floating among them and a coat of sugar chains on the outside. Animal cells have a membrane, not a cell wall. Press play, or step through the five stages.',
    what: 'the cell membrane of a dendritic spine (a tiny bump on a dendrite where one synapse sits; nothing to do with the spinal column), sliced open so you see its two leaflets (layers of lipid) edge-on, like a textbook figure. The outside of the cell (the cleft) is above and the cytoplasm below. Each phospholipid is a polar head group with two fatty-acid tails.',
    legend: { title: 'Colours', items: [['#f6bf9c', 'phosphatidylcholine'], ['#ee9bb4', 'sphingomyelin'], ['#c7a0e6', 'phosphatidylserine'], ['#a4d8c8', 'phosphatidylethanolamine'], ['#f4dc62', 'cholesterol'], ['#f6e6bb', 'fatty-acid tails'], ['#93a9ee', 'AMPA receptor'], ['#f3a0b0', 'K⁺ leak channel'], ['#6f9cf0', 'sugar: N-acetylglucosamine (GlcNAc)'], ['#5fc27e', 'sugar: mannose'], ['#f2cf45', 'sugar: galactose'], ['#a97ae0', 'sugar: sialic acid'], ['#e96a6a', 'sugar: fucose']] },
    regions: [
      { at: [-3.5, 4.0, -0.9], text: 'outside the cell (the cleft)', steps: ['sea'] }, { at: [-3.5, -4.0, -0.9], text: 'inside the dendritic spine', steps: ['sea'] },
      { at: [-3.5, 3.0, -0.9], text: 'outside the cell (the cleft)', steps: ['mosaic'] }, { at: [-3.5, -3.0, -0.9], text: 'inside the dendritic spine', steps: ['mosaic'] },
      { at: [-3.0, 1.95, -0.9], text: 'outside the cell', steps: ['why'] }, { at: [-3.0, -1.95, -0.9], text: 'inside the cell', steps: ['why'] },
      { at: [-0.5, 1.45, -0.9], text: 'outside the cell', steps: ['chol'] }, { at: [-0.5, -1.45, -0.9], text: 'inside the cell', steps: ['chol'] },
      { at: [-3.2, 3.0, -0.9], text: 'outside the cell', steps: ['coat'] }, { at: [-3.2, -3.0, -0.9], text: 'inside the cell', steps: ['coat'] },
    ],
    span: VIEWS.membrane.span,
    anchor: anchorFor('synapse', 'membrane', MEMBRANE_ANCHOR),
    camera: { ...VIEWS.membrane.camera, minDist: 1.3, maxDist: 34 },
    nav: {
      // built extent from X_MIN, X_MAX, ROWS, SP, K and proteins/water (~14.6 x 11.6 x 7.3 units = 36.5 x 28.9 x 18.2 nm), +z extended to 1.7x zoom-out
      bounds: { min: [-8.5, -4.8, -5.6], max: [8.4, 8.5, 27] },
    },
    limits: { minAzimuth: -1.15, maxAzimuth: 1.15, minPolar: 1.05, maxPolar: 1.85 },
    fitWidth: 11,
    timeline: membraneTimeline,
  };
}

// ---------- the scene as buffers ----------
export function generate() {
  const S = sources();
  const meshes = Object.entries(meshSources()).map(([name, g]) => welded(name, g));
  const rows = (list, width, row) => { const a = new Float32Array(list.length * width); list.forEach((x, i) => a.set(row(x), i * width)); return a; };
  const arrays = [
    { name: 'sites', itemSize: 12, data: rows(S.sites, 12, s => [s.x, s.z, s.leaf, LIPIDS.indexOf(s.type), s.psi, ...s.ph, s.kj, s.kt, s.calm]) },
    { name: 'glyco', itemSize: 1, data: Float32Array.from(S.glyco, s => s.k) },
    { name: 'protGly', itemSize: 7, data: rows(S.protGly, 7, g => [g.at === AMPA_AT ? 0 : 1, ...g.v, ...g.n]) },
    { name: 'water', itemSize: 12, data: rows(S.water, 12, w => [w.x, w.y, w.z, ...w.ph, ...w.k, w.kr, w.ax, w.az]) },
  ];
  const headKeys = [...new Set(S.sites.filter(s => s.type !== 'CH' && !s.flip).map(s => (s.type === 'PC' ? (s.leaf > 0 ? 'PC_out' : 'PC_in') : s.type)))];
  const parts = [
    { id: 'pc', objects: ['PC_out', 'PC_in'].filter(k => headKeys.includes(k)).map(k => `heads-${k}`) },
    { id: 'sm', objects: ['heads-SM'] },
    { id: 'ps', objects: ['heads-PS'] },
    { id: 'pe', objects: ['heads-PE'] },
    { id: 'tails', objects: ['tail-sat', 'tail-unsat'] },
    { id: 'chol', objects: ['chol'] },
    { id: 'flip', objects: ['flip-head', 'flip-tail-a', 'flip-tail-b'] },
    { id: 'ampa', objects: ['ampa', 'ampa-cut'] },
    { id: 'k2p', objects: ['k2p', 'k2p-cut'] },
    { id: 'peripheral', objects: ['peripheral'] },
    { id: 'glyco', objects: ['nglycans'] },
    { id: 'gang', objects: ['gangliosides'] },
    { id: 'bilayer', objects: ['bracket'] },
    { id: 'water', objects: ['water'] },
  ];
  const extra = {
    k: K, duration: T, headY: HEAD_Y, headR: HEAD_R, lipids: LIPIDS, colours: COL, flip: S.flip.k,
    proteins: { ampa: AMPA_AT, k2p: K2P_AT, peripheral: PERI_AT },
  };
  return { place: placeDescriptor(), meshes, textures: [], arrays, parts, extra };
}
