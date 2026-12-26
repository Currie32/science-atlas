// The synapse as a level package (step perf-10, plans/performance/perf-10-synapse-package.md): this file runs in Node, once, and
// returns the scene as buffers (levels/bake.js encodes them). The browser never runs this code; levels/synapse/runtime.js builds
// the three.js objects from the decoded package and moves them.
//
// Level 5: a glutamatergic synapse, cut open (3D cut-away) and animated.
// Scene units: 1 unit is 150 nm and sizes are true: cleft 20 nm, vesicle 40 nm, receptors about
// 15 nm. Particles are true size too (glutamate about 0.7 nm, a hydrated ion about 0.4 nm across): zoom in to see them.
// Layout: sending bouton above, cleft at y = 0, spine head below, dendrite shaft at the bottom,
// an astrocyte process collaring the cleft. The front half (z > 0) of every membrane is cut away.
//
// The package holds the meshes that need a generator (the two lathes of the membranes and their cut rims, the tubes, the astrocyte,
// the crista plates, the proteins in both forms of detail), welded (same triangles, same order), the matrices of the transporters
// (which never move), and the lists the motion starts from. The small primitives (cylinders, capsules, spheres, the pulse ring) and
// every material are made by the runtime, with the same numbers. Both layers ('healthy' and 'ad') share every mesh and list that
// does not differ; what does has the ':ad' ending, or sits under extra.ad.
//
// The random draws are those of the level as it was built in the page: each layer starts its own createRng('synapse') (the stream
// the engine handed to build() for each layer) and draws, in this order, the actin filaments (3 a filament), the places of the
// reserve vesicles (3 a try, with rejections), the molecules in the vesicles (3 each), the amyloid-β oligomers (Alzheimer's only)
// and the places of the glutamate in the cleft (3 a try).
//
// Names, texts, sources and standard ids of the parts are in src/knowledge/parts/synapse.json (adName and adText: the words of the
// Alzheimer's layer); this file only says which objects each part is (the bake joins the two).
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../../rng.js';
import { lathePair, smooth } from '../../kit/membrane.js';
import { at, mergeGeos, tubeGeometry, smoothPoints } from '../../kit/tube.js';
import { moleculeLods, moleculeGeometry, moleculeFeature, rodGeometry, camkiiLayout } from '../../kit/proteins.js';
import { CYCLE } from '../../kit/anim.js';
import { VIEWS, anchorFor } from '../../places/layout.js';
import { SYNAPSE_ANCHOR } from '../../places/dendriteAnchors.js';
import { TOP, MID } from '../../places/synapseAnchors.js';
import { attachKnowledge } from '../../../../knowledge/steps.js';
import GRAPH from '../../../../knowledge/parts/synapse.json';
import { BOT, DOTS, naPose, mgPose, vesiclePose, dotPose } from './motion.js';

const NM = 1 / 150;                // scene units per nanometre: proteins are drawn at true size (an AMPA receptor is about 16 nm tall)
const VR = 0.133;                  // vesicle radius (about 40 nm)
// the NMDA receptors in the spine membrane (x, z), for the healthy and the Alzheimer's scene
const NMDA_XZ = { healthy: [[0.0, -0.38], [-0.04, -0.06]], ad: [[0.06, -0.42]] };
// Where the first magnesium plug leaves its receptor, part way along the path in motion.js. The plug itself passes behind the
// receptor's own domains for a moment (no viewing side the camera can take sees it), so the label of step 7 marks this fixed spot.
const mgSpot = ([x, z]) => [x + 0.003, TOP + 0.021, z + 0.0175];
// a point on the head of a receptor: the Alzheimer's scene has one membrane NMDA receptor, so its two step-7 rings need two places
const nmdaHead = ([x, z]) => [x - 0.012, TOP + 0.06, z];

// close-ups for the steps about particles that are 0.4 to 0.7 nm across: about 30 nm wide. heroSpots() moves each onto particles that
// are in view at the times the step is checked, so the label can always ring one
const HERO_START = { fuse: { at: [0.2, BOT + 0.1, -0.15], r: 0.12 }, na: { at: [0, TOP - 0.05, -0.1], r: 0.06 }, mg: { at: [0, TOP, -0.38], r: 0.07 }, ves: { at: [0, BOT + 0.3, -0.18], r: 0.14 } };

const KANDEL = { cite: 'Kandel et al., Principles of Neural Science, 6th ed., McGraw-Hill, 2021', note: 'chapters on synaptic transmission and plasticity' };
// prev / next / models / status come from src/knowledge/steps/synapse.json
const timeline = HERO => ({
  duration: CYCLE,
  title: 'One signal, step by step',
  steps: attachKnowledge('synapse', [
    { id: 'ap', t0: 0, t1: 1.2, title: 'An action potential arrives',
      text: 'The glowing ring is a brief electrical pulse. For about 1 ms the inside of the membrane swings from about −70 mV to +30 mV as it runs down the axon into the bouton.',
      ad: 'The pulse itself is drawn the same in Alzheimer\'s.',
      goTo: 'actionPotential',
      highlight: ['ap', 'bouton'], focusOn: ['bouton'], labels: [{ part: 'ap', text: 'electrical pulse (action potential)\ntravelling down into the bouton ↓' }, { part: 'bouton', text: 'bouton: the tip of the sending neuron', side: 1, up: -1 }] },
    { id: 'ca-in', t0: 1.2, t1: 2.2, title: 'Calcium channels open',
      text: 'The voltage change opens voltage-gated calcium channels at the active zone. There is about 10,000 times more calcium outside the cell than inside, so calcium ions rush in.',
      ad: 'Calcium entry is drawn the same here. In models amyloid-β can change it, but that is uncertain.',
      highlight: ['vgcc', 'ca'], focusOn: ['vgcc'], labels: [{ part: 'vgcc', text: 'Ca²⁺ channel (opens)' }, { part: 'ca', text: 'Ca²⁺ (gold) flowing in ↓', side: 1, up: 1 }] },
    { id: 'fuse', t0: 2.2, t1: 3.2, title: 'A vesicle fuses',
      text: 'Calcium binds a sensor protein (synaptotagmin, not drawn) on a docked vesicle. The SNARE proteins then zip up and pull the vesicle membrane into the cell membrane, which opens like a pore.',
      ad: 'Fewer vesicles are docked and ready.',
      // the SNARE label is healthy only: the Alzheimer's scene has one docked vesicle, and its SNAREs are inside it as it flattens
      highlight: ['snare', 'vesicles', 'glu'], focusOn: [HERO.fuse], labels: [{ part: 'snare', text: 'SNARE proteins zip up', layer: 'healthy' }, { part: 'vesicles', text: 'vesicle merging with the membrane', side: 1, up: -1 }, { part: 'glu', text: 'glutamate (green) escaping ↓', side: -1, up: 1 }], sources: [{ cite: 'Südhof, Annual Review of Neuroscience, 2004' }] },
    { id: 'cross', t0: 3.2, t1: 4.6, title: 'Glutamate crosses the cleft',
      text: 'Thousands of glutamate molecules spill out and spread across the 20 nm gap. In life this takes about a microsecond; here it is slowed down enormously.',
      ad: 'Less glutamate is released, and amyloid-β oligomers (red) sit in the cleft.',
      highlight: ['glu', 'cleft'], focusOn: ['ampa', 'snare'], labels: [{ part: 'glu', text: 'glutamate (green) crossing ↓' }, { part: 'ampa', text: 'receptors waiting on the dendritic spine', side: -1, up: 1 }] },
    { id: 'ampa-open', t0: 4.6, t1: 5.6, title: 'AMPA receptors open',
      text: 'Each AMPA receptor is an ion channel. Binding glutamate twists its four parts apart, which opens the pore (zoom in to see how).',
      ad: 'A smaller dendritic spine head carries fewer AMPA receptors.',
      goTo: 'ampa',
      highlight: ['ampa', 'glu'], focusOn: ['ampa'], labels: [{ part: 'ampa', text: 'AMPA receptor: twists open (turns lighter)' }, { part: 'glu', text: 'glutamate bound to it', side: 1, up: -1 }], sources: [KANDEL] },
    { id: 'depol', t0: 5.6, t1: 6.6, title: 'Sodium flows in',
      text: 'The open AMPA receptors let sodium in. Sodium is positive, so the inside of the dendritic spine becomes less negative (depolarised), by a few tens of millivolts. Zoom in to see the membrane the channel sits in.',
      ad: 'Less sodium enters, so the dendritic spine depolarises less.',
      goTo: 'membrane',
      highlight: ['na', 'ampa', 'spine'], focusOn: [HERO.na], labels: [{ part: 'na', text: 'Na⁺ (grey-blue) flowing in ↓' }, { part: 'spine', text: 'dendritic spine glows orange as the inside\nturns less negative', side: 1, up: 1 }], sources: [KANDEL] },
    { id: 'mg-out', t0: 6.6, t1: 7.6, title: 'The magnesium block lifts',
      text: 'At rest a magnesium ion plugs each NMDA receptor, even with glutamate bound. The depolarisation (positive charge arriving in the dendritic spine) pushes the plug out of the pore.',
      ad: 'Some NMDA receptors have been pulled inside the dendritic spine.',
      highlight: ['mg', 'nmda'], focusOn: [HERO.mg], labels: [{ at: mgSpot(NMDA_XZ.healthy[0]), text: 'Mg²⁺ plug pushed out ↑', layer: 'healthy' }, { part: 'nmda', text: 'NMDA receptor (was blocked)', side: 1, up: 1, layer: 'healthy' },
        { at: mgSpot(NMDA_XZ.ad[0]), text: 'Mg²⁺ plug pushed out ↑', layer: 'alzheimers' }, { part: 'nmda', at: nmdaHead(NMDA_XZ.ad[0]), text: 'NMDA receptor (was blocked)', layer: 'alzheimers' }], sources: [{ cite: 'Nowak et al., Nature, 1984' }] },
    { id: 'nmda-ca', t0: 7.6, t1: 8.6, title: 'Calcium enters the dendritic spine',
      text: 'The NMDA receptor opens only when both things happen: glutamate bound and the dendritic spine depolarised. That makes it a detector for the two cells being active together.',
      ad: 'Less calcium enters.',
      highlight: ['nmda', 'caSp'], focusOn: ['nmda'], labels: [{ part: 'nmda', text: 'NMDA receptor (open)' }, { part: 'caSp', text: 'Ca²⁺ (gold) entering the dendritic spine ↓', side: 1, up: 1 }], sources: [{ cite: 'Nowak et al., Nature, 1984' }] },
    { id: 'camkii', t0: 8.6, t1: 9.4, title: 'CaMKII switches on',
      text: 'Calcium (with the protein calmodulin) switches on CaMKII, a ring of 12 enzyme units. Once on, it can keep itself on after the calcium has gone.',
      ad: 'CaMKII stays inactive (a simplification; uncertain).',
      highlight: ['camkii', 'caSp'], focusOn: [{ at: [-0.05, TOP - 0.6, -0.2], r: 0.28 }], labels: [{ part: 'camkii', text: 'CaMKII: grey when off,\ngreen when switched on' }, { part: 'caSp', text: 'Ca²⁺ inside the dendritic spine', side: 1, up: -1 }], sources: [{ cite: 'Lisman, Schulman & Cline, Nature Reviews Neuroscience, 2002' }] },
    { id: 'insert', t0: 9.4, t1: 10.5, title: 'New AMPA receptors are added',
      text: 'Active CaMKII triggers the endosome to deliver spare receptors into the membrane, so the next signal will be stronger (long-term potentiation, LTP). Real added receptors stay; the loop removes them so it can replay.',
      ad: 'No receptors are added, so there is no strengthening.',
      // the delivered-receptor label is healthy only: in the Alzheimer's scene none is delivered
      highlight: ['endo', 'ampaNew'], focusOn: [{ at: [0.05, TOP - 0.35, -0.2], r: 0.3 }], labels: [{ part: 'endo', text: 'recycling endosome:\na store of spare receptors' }, { part: 'ampaNew', text: 'new AMPA receptor delivered ↑', side: 1, up: 1, layer: 'healthy' }], sources: [{ cite: 'Malenka & Bear, Neuron, 2004', note: 'LTP and LTD: an embarrassment of riches' }] },
    { id: 'uptake', t0: 10.5, t1: 11.3, title: 'The astrocyte clears glutamate',
      text: 'Ending the signal matters: left alone, glutamate would keep the receptors firing and spill over to neighbouring synapses. Transporters on the astrocyte pull it in.',
      ad: 'Amyloid-β is thought to slow glutamate uptake (uncertain; drawn the same here).',
      highlight: ['eaat', 'astro', 'glu'], focusOn: [{ at: [1.7, 0, 0], r: 0.6 }], labels: [{ part: 'eaat', text: 'EAAT transporter:\npulls glutamate (green) in' }, { part: 'astro', text: 'astrocyte process', side: 1, up: 1 }], sources: [{ cite: 'Danbolt, Progress in Neurobiology, 2001' }] },
    { id: 'recycle', t0: 11.3, t1: 12.0, title: 'The vesicle is recycled',
      text: 'The empty vesicle is pinched back off the membrane (endocytosis) and refilled with glutamate by pumps, ready for another signal.',
      ad: 'Drawn the same.',
      highlight: ['vesicles', 'gluVes'], focusOn: [HERO.ves], labels: [{ part: 'vesicles', text: 'vesicle pulled back into the bouton ↑,\nthen refilled with glutamate (green dots)' }] },
  ]),
});

// radius of the bouton profile at a given y (upper, monotone part), for the travelling pulse
function buildBouton() {
  return smooth([[0.001, 0], [0.7, 0.01], [1.25, 0.12], [1.55, 0.55], [1.6, 0.73], [1.45, 1.38], [1.0, 1.83], [0.55, 2.13], [0.32, 2.58], [0.3, 2.98]])
    .map(([r, dy]) => [r, BOT + dy]);
}

// a closed polyline made smooth (profile of the astrocyte skirt)
function smoothClosed(pts) {
  const c = new THREE.SplineCurve([...pts, pts[0]]);
  return c.getPoints(60);
}

const PINK = 0xe5a0a6, PINKIN = 0xf7d6d6;       // sending side
const LILAC = 0xd495c4, LILACIN = 0xf2d3ea;     // receiving side

// One layer as it is generated: { geos: { name: BufferGeometry }, data } (data: the numbers the motion starts from)
export function layer(ad) {
  const rng = createRng('synapse');
  const HS = ad ? 0.74 : 1;                       // spine head size
  const geos = {};

  // ---- sending bouton ----
  const boutonProfile = buildBouton();
  const bouton = lathePair(boutonProfile, { color: PINK, inside: PINKIN, rim: 0xb8606a });
  geos['bouton-outer'] = bouton.outer.geometry; geos['bouton-inner'] = bouton.inner.geometry; geos['bouton-rim'] = bouton.rim.geometry;

  // ---- spine head, neck and dendrite shaft ----
  const spineProfile = smooth([[0.001, 0], [0.55 * HS, -0.01], [0.92 * HS, -0.2 * HS], [1.0 * HS, -0.55 * HS], [0.78 * HS, -0.95 * HS], [0.26, -1.25 * HS],
    [0.2, -1.85], [0.24, -2.1], [0.42, -2.26], [0.8, -2.3]]).map(([r, dy]) => [r, TOP + dy]);
  const spine = lathePair(spineProfile, { color: LILAC, inside: LILACIN, rim: 0x9a5a8c, phase: 1 });
  geos['spine-outer'] = spine.outer.geometry; geos['spine-inner'] = spine.inner.geometry; geos['spine-rim'] = spine.rim.geometry;

  const SHAFT_R = 0.8, shaftTop = TOP - 2.3, shaftY = shaftTop - SHAFT_R;
  const L = (x0, y0, x1, y1) => tubeGeometry([new THREE.Vector3(x0, y0, 0), new THREE.Vector3(x1, y1, 0)], 0.03, 8, false);
  geos['shaft-rim'] = mergeGeos([L(-4.5, shaftTop, -0.8, shaftTop), L(0.8, shaftTop, 4.5, shaftTop), L(-4.5, shaftY - SHAFT_R, 4.5, shaftY - SHAFT_R)]);

  // microtubules inside the shaft
  const mtGeos = [[0.0, -0.25], [-0.3, -0.35], [0.28, -0.05]].map(([dy, z]) =>
    tubeGeometry([new THREE.Vector3(-4.4, shaftY + dy, z), new THREE.Vector3(4.4, shaftY + dy, z)], 0.035, 8, true));
  geos.mts = mergeGeos(mtGeos);

  // actin filaments in the neck and head
  const actinGeos = [];
  for (let i = 0; i < 9; i++) {
    const a = rng.next() * Math.PI, x = (rng.next() - 0.5) * 0.5 * HS, z = -rng.next() * 0.5 * HS;
    actinGeos.push(tubeGeometry(smoothPoints([
      [x * 0.3, TOP - 2.2, z * 0.3], [x * 0.5, TOP - 1.5, z * 0.6], [x * 0.8, TOP - 0.9 * HS, z * 0.9], [x + Math.cos(a) * 0.3 * HS, TOP - 0.5 * HS, z], [x + Math.cos(a) * 0.45 * HS, TOP - 0.2, z * 0.8],
    ], 28), 0.014, 6, true));
  }
  geos.actin = mergeGeos(actinGeos);

  // ---- astrocyte process: a skirt around the cleft, open at the front ----
  const astroProfile = [[1.7, 0], [1.9, 0.2], [2.3, 0.38], [3.0, 0.55], [3.9, 0.6], [4.8, 0.55], [4.8, -0.55], [3.9, -0.6], [3.0, -0.55], [2.3, -0.38], [1.9, -0.2]];
  const astroPts = astroProfile.map(([r, y]) => new THREE.Vector2(r, y));
  const aG = new THREE.LatheGeometry(smoothClosed(astroPts), 72, 0.7, Math.PI * 2 - 1.4);
  aG.computeVertexNormals();
  geos.astro = aG;
  const cx = 3.2, shrink = 0.93;
  const aGi = new THREE.LatheGeometry(smoothClosed(astroPts.map(p => new THREE.Vector2(cx + (p.x - cx) * shrink, p.y * shrink))), 72, 0.7, Math.PI * 2 - 1.4);
  aGi.computeVertexNormals();
  geos['astro-in'] = aGi;
  geos['astro-rim'] = mergeGeos([-1, 1].map(sg => tubeGeometry(
    [...smoothClosed(astroPts).map(p => new THREE.Vector3(sg * (p.x - 0.022 * Math.sign(p.x - cx)), p.y, 0)), new THREE.Vector3(sg * smoothClosed(astroPts)[0].x, smoothClosed(astroPts)[0].y, 0)], 0.028, 8, false)));

  // EAAT transporters on the tip of the astrocyte process
  const eaatSites = [[90, 0], [270, 0], [90, 0.11], [270, -0.11], [120, 0.05], [240, -0.05], [150, 0], [210, 0.1], [180, -0.1], [60, 0.0]]
    .map(([deg, y]) => { const a = deg * Math.PI / 180; return { x: Math.sin(a) * (1.7 + MID), y, z: Math.cos(a) * (1.7 + MID), dx: -Math.sin(a), dz: -Math.cos(a), mx: Math.sin(a) * 1.7, mz: Math.cos(a) * 1.7 }; });
  const nEaat = eaatSites.length;

  // ---- vesicles ----
  const docked = ad ? [[-0.15, -0.2]] : [[-0.55, -0.15], [-0.18, -0.28], [0.2, -0.15], [0.55, -0.3]];
  const fi = ad ? 0 : 2;                         // the docked vesicle that fuses
  const dockedY = BOT + 0.07 + 0.05 + VR;
  const nVes = ad ? 13 : 30;
  const vesPos = docked.map(([x, z]) => [x, dockedY, z]);
  const reserve = [];
  for (let tries = 0; reserve.length < nVes && tries < 5000; tries++) {
    const x = (rng.next() - 0.5) * 2.2, yr = 0.45 + rng.next() * 1.2, z = -0.1 - rng.next() * 0.9;
    if (Math.hypot(x, (yr - 0.88) * 0.9) > 1.25) continue;
    if (x > 0.35 && yr > 0.83) continue;       // room for the mitochondrion
    if ([...vesPos, ...reserve].some(v => Math.hypot(v[0] - x, v[1] - (BOT + yr), v[2] - z) < 0.3)) continue;
    reserve.push([x, BOT + yr, z]);
  }
  const ves = [...vesPos, ...reserve];           // 0..docked - 1 docked, then reserve
  const dots = Array.from({ length: ves.length * DOTS }, () => [(rng.next() - 0.5) * VR * 1.1, (rng.next() - 0.5) * VR * 1.1, (rng.next() - 0.5) * VR * 1.1]);

  // ---- calcium channels ----
  const chan = [[-0.85, -0.3], [0.82, -0.22], [-0.38, -0.12], [0.42, -0.34]];

  // ---- mitochondrion with cristae ----
  const cristaeG = [];
  for (let k = 0; k < 7; k++) cristaeG.push(at(new THREE.BoxGeometry(0.035, 0.34, 0.46, 1, 4, 4), -0.48 + k * 0.16, k % 2 ? 0.07 : -0.07, -0.05));
  geos.cristae = mergeGeos(cristaeG);

  // ---- receptors ----
  const ampaXZ = ad ? [[-0.36, -0.12], [-0.14, -0.1], [0.18, -0.12], [0.3, -0.25]] : [[-0.48, -0.08], [-0.3, -0.3], [-0.14, -0.1], [0.18, -0.12], [0.34, -0.32], [0.5, -0.1]];
  const nAmpa = ampaXZ.length;
  const ampaPos = ampaXZ.map(([x, z]) => [x * HS, z]);
  const nmdaXZ = ad ? NMDA_XZ.ad : NMDA_XZ.healthy;
  const nNmda = nmdaXZ.length;

  // ---- inside the spine: endosome with a stored AMPA receptor, CaMKII ----
  const ES = [0.55 * HS, TOP - 0.62 * (ad ? 0.8 : 1), -0.25];
  const EM = [0.0, TOP - 0.3, -0.2];
  const CK = [-0.25 * HS, TOP - 0.76 * HS, -0.22];

  // ---- amyloid-β oligomers (Alzheimer's) ----
  const abBase = [];
  if (ad) {
    const oligo = [[-0.7, 0.0, -0.25], [-0.25, -0.02, -0.5], [0.25, 0.02, -0.2], [0.62, -0.01, -0.45], [1.05, 0.02, -0.3], [-1.05, -0.02, -0.3], [0.0, -0.03, -0.75]];
    for (const [x, y, z] of oligo) for (let k = 0; k < 7; k++) abBase.push([x + (rng.next() - 0.5) * 0.14, y + (rng.next() - 0.5) * 0.04, z + (rng.next() - 0.5) * 0.1]);
  }

  // ---- what the particles start from ----
  const nGlu = ad ? 24 : 90;
  const cleftPos = [];
  while (cleftPos.length < nGlu) {
    const x = (rng.next() - 0.5) * 2.2, z = -0.1 - rng.next() * 0.9, y = TOP + 0.02 + rng.next() * (BOT - TOP - 0.04);
    if (Math.hypot(x, z) < 1.25) cleftPos.push([x, y, z]);
  }
  // glutamate binds in the clamshell of a ligand-binding domain: a point just above subunit A's domain, turned with the receptor
  const bindSite = (x, z, yaw, [lx, ly, lz]) => [x + (lx * Math.cos(yaw) + lz * Math.sin(yaw)) * NM, TOP - MID + ly * NM, z + (-lx * Math.sin(yaw) + lz * Math.cos(yaw)) * NM];
  const aSites = ampaPos.map(([x, z], i) => bindSite(x, z, i * 0.9, [2.3, 8.2, 1.0]));
  const nSites = nmdaXZ.map(([x, z], i) => bindSite(x, z, i * 1.3, [2.5, 8.6, 1.1]));
  const eaatMouth = eaatSites.map(s => [s.mx + s.dx * 0.06, s.y + 0.03, s.mz + s.dz * 0.06]);
  const glu = Array.from({ length: nGlu }, (_, j) => {
    const g = { tRel: 2.5 + 0.6 * (j / nGlu), site: null, tb: 0, E: eaatMouth[j % nEaat], tUp: 10.5 + 0.3 * (j / nGlu) };
    if (j < nAmpa) { g.site = aSites[j]; g.tb = 4.55 + 0.05 * j; } else if (j < nAmpa + nNmda) { g.site = nSites[j - nAmpa]; g.tb = 6.55 + 0.1 * (j - nAmpa); }
    return g;
  });
  const naIons = [];
  ampaPos.forEach(([x, z], r) => { for (let m = 0; m < 2; m++) naIons.push({ x, z, t0: 5.2 + 0.12 * m + 0.06 * r, end: [x + (m ? 0.14 : -0.12), TOP - 0.5 - 0.1 * m, z - 0.1 - 0.05 * r] }); });
  const caIons = [];
  chan.forEach(([x, z], c) => { for (let k = 0; k < 3; k++) caIons.push({ x, z, k, t0: 1.55 + 0.35 * k + 0.08 * c, end: [x * 0.9 + (k - 1) * 0.07, BOT + 0.36 + 0.02 * k, z + (k - 1) * 0.05] }); });
  const caIn = [];
  nmdaXZ.forEach(([x, z], n) => { for (let m = 0; m < (ad ? 2 : 5); m++) caIn.push({ x, z, t0: 7.7 + 0.15 * m + 0.1 * n, end: [x + (m - 2) * 0.07, TOP - 0.45 - 0.07 * m, z - 0.1 - 0.04 * m] }); });

  const data = {
    HS, boutonProfile, eaatSites, docked, fi, ves, dots, chan, ampaPos, nmdaXZ, ES, EM, CK, abBase, cleftPos, glu, naIons, caIons, caIn,
  };
  return { geos, data };
}

// the transporters stand still: their matrices, made as InstSet.setDir makes them (their +y axis towards the astrocyte's middle)
export function eaatMatrices(sites) {
  const d = new THREE.Object3D(), out = new Float32Array(sites.length * 16);
  sites.forEach((s, i) => {
    d.position.set(s.x, s.y, s.z);
    d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(s.dx, 0.0001, s.dz).normalize());
    d.scale.set(1, 1, 1);
    d.updateMatrix();
    d.matrix.toArray(out, i * 16);
  });
  return out;
}

// the close-ups of the steps about particles, moved onto particles drawn at the times the step is checked (healthy layer): of
// all particles drawn at those times, the one with most of them within half the close-up's radius
export function heroSpots(data) {
  const HERO = JSON.parse(JSON.stringify(HERO_START));
  const stepList = timeline(HERO).steps;
  const fr = Math.fround, P = {};   // the places as a mesh's 32-bit matrices hold them
  const drawn = (out, o) => { if (Math.abs(fr(o.s)) > 0.5) out.push(new THREE.Vector3(fr(o.x), fr(o.y), fr(o.z))); };
  const at = {
    na: tm => { const out = []; data.naIons.forEach((p, i) => drawn(out, naPose(p, i, tm, P))); return out; },
    mg: tm => { const out = []; data.nmdaXZ.forEach((p, i) => drawn(out, mgPose(p, i, tm, P))); return out; },
    ves: tm => {
      const out = [], q = {};
      data.ves.forEach((_, v) => {
        vesiclePose(data, v, tm, q);
        for (let d = 0; d < DOTS; d++) drawn(out, dotPose(q, data.dots[v * DOTS + d], v * DOTS + d, tm, P));
      });
      return out;
    },
  };
  for (const [key, stepId] of [['na', 'depol'], ['mg', 'mg-out'], ['ves', 'recycle']]) {
    const st = stepList.find(x => x.id === stepId), H = HERO[key];
    const lists = [0.5, 0.8].map(u => st.t0 + (st.t1 - st.t0) * u).map(at[key]);
    let best = null, bs = -1;
    for (const c of lists[0].concat(lists[1])) {
      const sc = lists.reduce((n, list) => n + (list.some(v => v.distanceTo(c) < 0.5 * H.r) ? 1 : 0), 0) * 100 + lists.reduce((n, list) => n + list.filter(v => v.distanceTo(c) < 0.5 * H.r).length, 0);
      if (sc > bs) { bs = sc; best = c; }
    }
    if (best) H.at = best.toArray();
  }
  return HERO;
}

// one mesh with equal vertices welded by position, normal and colour (same triangles, same order; uv dropped, no material has a map).
// The seam of a lathe and the cut rims of a tube keep their two vertices wherever their normals differ.
function welded(name, g) {
  const c = g.clone();
  c.deleteAttribute('uv');
  const w = mergeVertices(c, 1e-5);
  const out = { name, position: w.attributes.position.array, normal: w.attributes.normal.array, index: w.index.array };
  if (w.attributes.color) out.color = w.attributes.color.array;
  c.dispose(); w.dispose();
  return out;
}

// the proteins: their geometry in both forms (and the rod of CaMKII's linkers), in scene units. Each has a low and a high level
// of detail, chosen per instance in the runtime (kit/instancedLod.js)
export const PROTEINS = ['eaat', 'snare', 'vgcc', 'ampa', 'nmda', 'hub', 'kinase'];
export function proteinGeos() {
  const out = {};
  for (const name of PROTEINS) { const { lo, hi } = moleculeLods(name, { scale: NM }); out[`${name}.lo`] = lo; out[`${name}.hi`] = hi; }
  out.gateSmall = moleculeGeometry('gateSmall', 'hi', { scale: NM });
  const rod = rodGeometry(0.42); rod.scale(NM, NM, NM); out.rod = rod;
  return out;
}

// the whole place: what the registry and the engine need before the package is loaded
export function placeDescriptor(healthyData) {
  const HERO = heroSpots(healthyData);
  return {
    id: 'synapse', name: 'Synapse', body: 'synapse', parent: 'dendrite',
    text: 'A glutamatergic synapse, cut open. The presynaptic bouton (the sending neuron\'s terminal) is above and the dendritic spine below: a tiny bump on a dendrite where one synapse sits, nothing to do with the spinal column. An astrocyte process wraps the cleft. Press play, or step through the six stages of one signal. Everything is drawn at true size, ions and glutamate included, so zoom right in to see the cleft, the receptors and the ions.',
    span: VIEWS.synapse.span,
    anchor: anchorFor('dendrite', 'synapse', SYNAPSE_ANCHOR),
    camera: { ...VIEWS.synapse.camera, minDist: 0.04, maxDist: 24 },
    nav: {
      // built extent from astroProfile (r 4.8), shaft (9 units), SHAFT_R (0.8) and bouton (~9.8 x 7.0 x 8.7 units = 1.48 x 1.06 x 1.30 µm), +z extended to 1.7x zoom-out
      bounds: { min: [-5.7, -4.6, -5.7], max: [5.7, 3.6, 22] },
    },
    limits: { minAzimuth: -1.15, maxAzimuth: 1.15, minPolar: 1.22, maxPolar: 1.92 },   // stay near side-on: the 20 nm cleft only shows edge-on
    what: 'a glutamatergic synapse sliced open. The sending neuron\'s bouton is above, the receiving neuron\'s dendritic spine below, and the narrow gap between them is the cleft. An astrocyte (a support cell) wraps around the gap. Each step highlights one stage of a single signal. A dendritic spine is a tiny bump on a dendrite where one synapse sits (nothing to do with the spinal column).',
    legend: { title: 'What the colours are', items: [['#e5a0a6', 'sending neuron'], ['#d495c4', 'receiving neuron'], ['#86c2b0', 'astrocyte'], ['#2fa36a', 'glutamate'], ['#f0b429', 'Ca²⁺'], ['#8aa4bd', 'Na⁺'], ['#93a9ee', 'AMPA receptor'], ['#b494e4', 'NMDA receptor'], ['#b7c2cf', 'Mg²⁺ plug']] },
    regions: [
      { at: [-1.15, BOT + 0.8, 0], text: 'sending neuron', steps: ['ap', 'ca-in', 'fuse', 'cross', 'uptake', 'recycle'] },
      { at: [-1.1, TOP - 0.8, 0], text: 'receiving neuron (dendritic spine)', steps: ['ap', 'ca-in', 'cross', 'ampa-open', 'depol', 'mg-out', 'uptake'] },
      { at: [0.45, 0.0, -0.25], text: 'synaptic cleft: the 20 nm gap between the two cells', steps: ['cross'] },
      { at: [1.55, 0, 0.05], text: 'cleft', steps: ['ca-in', 'fuse', 'cross', 'ampa-open'] },
      { at: [3.4, 0.75, 0], text: 'astrocyte', steps: ['uptake', 'recycle'] },
      { at: [-0.9, TOP - 0.95, -0.2], text: 'inside the dendritic spine', steps: ['depol', 'mg-out', 'nmda-ca', 'camkii', 'insert'] },
      { at: [0.9, TOP + 0.35, 0], text: 'cleft (outside the cells)', steps: ['mg-out', 'nmda-ca'] },
    ],
    layers: ['alzheimers'],
    fitWidth: 7,
    timeline: timeline(HERO),
  };
}

// the meshes and lists that differ between the layers (the rest are the same in both and are stored once)
const PER_LAYER_MESHES = ['spine-outer', 'spine-inner', 'spine-rim', 'actin'];
const PER_LAYER_ARRAYS = ['ves', 'dots', 'cleftPos'];
const ARRAY_NAMES = { ves: 'vesicles', dots: 'dots', cleftPos: 'cleft' };

export function generate() {
  const H = layer(false), A = layer(true);
  const geos = { ...H.geos };
  for (const name of PER_LAYER_MESHES) geos[`${name}:ad`] = A.geos[name];
  const meshes = Object.entries({ ...geos, ...proteinGeos() }).map(([name, g]) => welded(name, g));

  const flat = list => Float32Array.from(list.flat());
  const arrays = [{ name: 'eaat', itemSize: 16, data: eaatMatrices(H.data.eaatSites) }];
  for (const key of PER_LAYER_ARRAYS) {
    arrays.push({ name: ARRAY_NAMES[key], itemSize: 3, data: flat(H.data[key]) });
    arrays.push({ name: `${ARRAY_NAMES[key]}:ad`, itemSize: 3, data: flat(A.data[key]) });
  }

  const parts = [
    { id: 'bouton', objects: ['bouton-outer', 'bouton-inner', 'bouton-rim'] },
    { id: 'azone', objects: ['azone'] },
    { id: 'spine', objects: ['spine-outer', 'spine-inner', 'spine-rim'] },
    { id: 'dend', objects: ['shaft', 'shaft-in', 'shaft-rim'] },
    { id: 'mt', objects: ['mts'] },
    { id: 'actin', objects: ['actin'] },
    { id: 'psd', objects: ['psd'] },
    { id: 'cleft', objects: ['cleft'] },
    { id: 'astro', objects: ['astro', 'astro-in', 'astro-rim'] },
    { id: 'eaat', objects: ['eaat'] },
    { id: 'vesicles', objects: ['vesicles'] },
    { id: 'snare', objects: ['snares'] },
    { id: 'vgcc', objects: ['vgcc', 'gates'] },
    { id: 'mito', objects: ['mito-outer', 'mito-in', 'mito-crista'] },
    { id: 'ampa', objects: ['ampa'] },
    { id: 'ampaNew', objects: ['ampaNew'] },
    { id: 'nmda', objects: ['nmda'] },
    { id: 'mg', objects: ['mg'] },
    { id: 'endo', objects: ['endo'] },
    { id: 'nmdaIn', objects: ['nmdaIn'] },
    { id: 'camkii', objects: ['ck-hub', 'ck-kin', 'ck-stalk'] },
    { id: 'glu', objects: ['glu'] },
    { id: 'gluVes', objects: ['dots'] },
    { id: 'ca', objects: ['ca'] },
    { id: 'caSp', objects: ['caSp'] },
    { id: 'na', objects: ['na'] },
    { id: 'ap', objects: ['pulse'] },
    { id: 'abeta', objects: ['abeta'] },
  ];

  // the lists the motion starts from that are short enough to say exactly (the longer ones are arrays above)
  const lists = d => ({
    hs: d.HS, docked: d.docked, fi: d.fi, chan: d.chan, ampaPos: d.ampaPos, nmdaXZ: d.nmdaXZ, es: d.ES, em: d.EM, ck: d.CK,
    abBase: d.abBase, glu: d.glu, naIons: d.naIons, caIons: d.caIons, caIn: d.caIn,
  });
  const said = key => Object.fromEntries(GRAPH.parts.filter(n => n[key] !== undefined).map(n => [n.id, n[key]]));
  const extra = {
    // the words of the Alzheimer's layer that differ, and the parts that are drawn in one layer only
    ad: { name: said('adName'), text: said('adText') }, adOnly: ['nmdaIn', 'abeta'],
    healthy: lists(H.data), alzheimers: lists(A.data),
    bouton: H.data.boutonProfile,
    camkii: camkiiLayout(6.4).map(k => k.dir),
    feature: Object.fromEntries(PROTEINS.map(n => [n, moleculeFeature(n) * NM])),
  };
  return { place: placeDescriptor(H.data), meshes, textures: [], arrays, parts, extra };
}
