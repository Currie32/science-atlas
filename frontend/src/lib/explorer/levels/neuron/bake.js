// The "A whole neuron" level as a level package: this file runs in Node, once, and returns the scene as buffers (levels/bake.js
// encodes them). The browser never runs this code; levels/neuron/runtime.js builds the three.js objects from the decoded package.
//
// One CA1 pyramidal cell at true size, from the tip of its apical tuft to the end of its basal dendrites (about half a millimetre),
// with its axon leaving towards the subiculum. Scene units are micrometres (1 unit = 1 µm), the origin is the middle of the cell
// body and +y points up the apical dendrite (towards the tuft).
//
// What is drawn, and how:
//  - The shape is grown by our own seeded generator (kit/pyramidal.js) from published proportions of rat CA1 pyramidal cells:
//    a soma about 17 µm tall, an apical trunk about 300 µm long that thins from about 4 to about 1 µm across, two dozen oblique
//    branches, a tuft, 6 basal dendrites in a skirt about 250 µm across, about 12 mm of dendrite, and an axon with a hillock, a 35 µm
//    initial segment and three collaterals with swellings (boutons). No reconstruction file is used or copied.
//  - About 25,000 spines (thin, mushroom, stubby) sit along the dendrites at 1 to 3 per µm (fewer on the trunk and the tuft). They are
//    instanced, in chunks with three levels of detail switched by distance, plus a far view of one point per spine.
//  - The surface is smooth and slightly translucent: colour from thickness, a soft rim, branches never thinner than about one screen
//    pixel (like the blur of a real microscope image). A "stained" look draws it as a Golgi stain: a dark silhouette on pale glass.
//  - Simplified: the nucleus is the only thing drawn inside; the axon is cut off (and fades) after about a millimetre of its several; the
//    layer bands are backdrop; the neighbouring cells of the layer are not drawn.
//
// The package holds the soma and nucleus (kit/neuronMesh.js, the same generators "Inside a neuron" runs in the page), the branch tubes as
// their recipe (the decoder sweeps them from the branches' points and radii, levels/branchSweep.js), the seven small
// spine shapes, the spines themselves (position, direction as the "normal" of a mesh, scale and kind) and the branches' points and
// radii (the hit test and `nearest`, kit/neuronView.js). The soma is see-through and the spines fill their detail caps in order, so
// triangles and spines keep their order. The extra attributes of the meshes (aR, aShade, aFade) are arrays, except where one is the
// same at every vertex: then it is a constant in `extra` and the runtime fills it in.
//
// Names, texts, sources and standard ids of the parts are in src/knowledge/parts/neuron.json; this file only says which objects
// each part is (the bake joins the two). The steps' sources are in src/knowledge/steps/neuron.json.
import { attachKnowledge } from '../../../../knowledge/steps.js';
import { VIEWS, anchorFor } from '../../places/layout.js';
import { ca1, DS } from '../../kit/pyramidal.js';
import {
  somaGeometry, nucleusGeometry, dendriteGeometries, axonGeometries, spineGeometries, spansOf,
} from '../../kit/neuronMesh.js';
import { NEURON_ANCHOR } from '../neurons/anchor.js';
import { sourceRefs } from '../refs.js';
import { LINE_GRID } from '../branchSweep.js';

const r2 = p => p.map(x => Math.round(x * 10) / 10);

// where the child places hang: the middle of the cell body, and a stretch of an oblique branch whose axis runs along x
export const SOMA_ANCHOR = [0, 0, 0];

// ---------- the points the labels and the camera use ----------
export function computePoints() {
  const cell = ca1();
  const pt = (b, s) => { const i = Math.min(b.n - 1, Math.max(0, Math.round(s / DS))); return [b.P[i * 3], b.P[i * 3 + 1], b.P[i * 3 + 2]]; };
  const oblique = r2(cell.anchors.designated);
  const basals = cell.branches.filter(b => b.kind === 'basal' && b.parent === null);
  const tuftKids = cell.branches.filter(b => b.kind === 'tuft' && b.parent === cell.trunk.id);
  const coll = cell.branches.filter(b => b.kind === 'collateral');
  const labels = {
    trunk: r2(pt(cell.trunk, 190)),
    tuft: r2(pt(tuftKids.slice().sort((a, b) => Math.abs(pt(a, 40)[2]) - Math.abs(pt(b, 40)[2]))[0], 45)),
    basal: r2(pt(basals.slice().sort((a, b) => pt(a, 30)[0] - pt(b, 30)[0])[0], 30)),
    basalNear: r2(pt(basals.slice().sort((a, b) => pt(a, 14)[0] - pt(b, 14)[0])[0], 12)),
    hillock: r2([1.7, -11, 0]),
    ais: r2(pt(cell.axon, 30)),
    axon: r2(pt(cell.axon, 330)),
    collateral: r2(pt(coll[2], 100)),   // the one that climbs alone to the right of the cell, clear of the page's controls
  };
  const bouton = (() => { const bt = cell.boutonsAt.find(q => q.branch === coll[0].id && q.s > 90) || cell.boutonsAt[0]; return r2(pt(cell.branches[bt.branch], bt.s)); })();
  // spines beside the designated oblique branch, facing the viewer: one mushroom, one thin
  const spines = (() => {
    const S = cell.spines, a = cell.anchors.designated, out = {};
    for (let i = 0; i < S.n; i++) {
      if (S.branch[i] !== cell.anchors.oblique.branch) continue;
      const x = S.pos[i * 3], y = S.pos[i * 3 + 1], z = S.pos[i * 3 + 2];
      if (Math.abs(x - a[0]) > 9 || S.dir[i * 3 + 2] < 0.6 || z < a[2]) continue;
      const k = S.kind[i], h = [0.98, 1.2, 0.3][k] * S.scale[i];
      if (k < 2 && (!out[k] || (x > a[0] + (k ? 1 : -3) && Math.abs(x - a[0] - (k ? 1 : -3)) < Math.abs(out[k].at[0] - a[0] - (k ? 1 : -3))))) out[k] = { at: r2([x + S.dir[i * 3] * h, y + S.dir[i * 3 + 1] * h, z + S.dir[i * 3 + 2] * h]) };
    }
    return out;
  })();
  return { oblique, labels, bouton, spines };
}

// ---------- the timeline ----------
const spot = (at, dist) => ({ at, r: dist / 9.2 });   // framing radius for a camera distance (the engine frames about 9.2 radii away)
function timelineOf(POINTS) {
  const P = POINTS.labels, boutonSample = POINTS.bouton, nearSpines = POINTS.spines, A = POINTS.oblique;
  const SPINE_ON_SHAFT = r2([A[0] + 5, A[1] - 0.3, A[2] + 0.45]);
  return {
    duration: 30,
    title: 'From the dendrites to the axon',
    // prev / next / models / status come from src/knowledge/steps/neuron.json
    steps: attachKnowledge('neuron', [
      { id: 'whole', t0: 0, t1: 6, title: 'One neuron, about half a millimetre tall',
        text: 'One CA1 pyramidal neuron at true size, generated by our own code from published measurements. The cell body is only about 17 µm across; the two dendrite trees reach about 0.5 mm: the apical tree above it and the basal tree below it. About 12 mm of dendrite in all.',
        highlight: ['soma', 'apical', 'oblique', 'tuft', 'basal'], focusOn: [spot([10, 185, 0], 1310)],
        labels: [
          { part: 'soma', at: [0, -2, 0], text: 'cell body (soma)', side: -1, up: -1 },
          { part: 'apical', at: P.trunk, text: 'apical dendrite', side: 1, up: 1 },
          { part: 'tuft', at: P.tuft, text: 'apical tuft', side: -1, up: 1 },
          { part: 'basal', at: P.basal, text: 'basal dendrites', side: -1, up: -1 },
        ] },
      { id: 'dendrites', t0: 6, t1: 12, title: 'Dendrites receive: about 30,000 inputs',
        text: 'Close up, a dendrite is covered in dendritic spines, tiny protrusions about 1 µm long. Each spine receives one excitatory synapse from another neuron, so one cell receives of the order of 30,000 inputs. About 25,000 spines are drawn here, in three shapes: thin, mushroom and stubby.',
        goTo: 'dendrite', goToLabel: 'Zoom into this stretch of dendrite ›',
        highlight: ['oblique', 'spines'], focusOn: [spot([A[0] + 3, A[1] + 1, A[2]], 24)],
        labels: [
          { part: 'spines', at: nearSpines[0] ? nearSpines[0].at : [A[0] + 2, A[1] + 1.2, A[2] + 0.6], text: 'mushroom spine: one input', side: 1, up: 1 },
          { part: 'spines', at: nearSpines[1] ? nearSpines[1].at : [A[0] - 2, A[1] + 1.2, A[2] + 0.6], text: 'thin spine', side: -1, up: 1 },
          { part: 'oblique', at: SPINE_ON_SHAFT, text: 'dendrite branch\n(about 1 µm wide)', side: 1, up: -1 },
        ] },
      { id: 'soma', t0: 12, t1: 18, title: 'The cell body combines the inputs',
        text: 'Signals from every dendrite flow towards the cell body and add up there: excitatory inputs push the cell\'s voltage up and inhibitory ones pull it down. The nucleus (about 10 µm across) shows faintly through the membrane.',
        goTo: 'neuronCell', goToLabel: 'See inside the cell body ›',
        highlight: ['soma', 'nucleus'], focusOn: [spot([0, 1, 0], 70)],
        labels: [
          { part: 'soma', at: [-6, -2, 0], text: 'cell body (soma)', side: -1, up: -1 },
          { at: [0, 0.5, 0], text: 'nucleus (seen through\nthe membrane)', side: 1, up: 1 },
          { part: 'apical', at: [0.3, 16, 0], text: 'apical dendrite:\ninput from above', side: -1, up: 1 },
          { part: 'basal', at: P.basalNear, text: 'basal dendrite:\ninput from below', side: 1, up: -1 },
        ] },
      { id: 'ais', t0: 18, t1: 24, title: 'The axon initial segment is where the action potential starts',
        text: 'The axon leaves the base of the cell body at a cone, the axon hillock. Its first 30 to 40 µm, the axon initial segment, has the most sodium channels, so this is where the summed input first reaches threshold and an action potential starts.',
        goTo: 'actionPotential', goToLabel: 'See an action potential ›',
        highlight: ['ais', 'soma'], focusOn: [spot([2.5, -20, 0], 64)],
        labels: [
          { at: P.hillock, text: 'axon hillock', side: -1, up: 1 },
          { part: 'ais', at: P.ais, text: 'axon initial segment (about 35 µm):\nthe spike starts here', side: 1, up: -1 },
        ] },
      { id: 'axon', t0: 24, t1: 30, title: 'The axon carries the signal away',
        text: 'The axon is far thinner than the dendrites, 0.5 to 1 µm. A few collaterals stay in CA1 and contact other CA1 cells; the main axon runs on, over several millimetres, towards the subiculum. The small swellings are boutons, where it makes synapses.',
        highlight: ['axon', 'ais'], focusOn: [spot([200, -140, 0], 800)],
        labels: [
          { part: 'axon', at: P.axon, text: 'axon (0.5 to 1 µm wide)', side: -1, up: -1 },
          { part: 'axon', at: P.collateral, text: 'collateral:\nto other CA1 cells', side: 1, up: 1 },
          { part: 'axon', at: boutonSample, text: 'bouton: where the axon\nmakes a synapse', side: 1, up: -1 },
        ] },
    ]).map(s => ({ ...s, sources: sourceRefs(s.sourceIds) })),
  };
}

// ---------- the place descriptor: what the registry and the engine need before the package is loaded ----------
function placeDescriptor(POINTS) {
  return {
    id: 'neuron', name: 'A whole neuron', parent: 'neurons',
    text: 'One CA1 pyramidal neuron at true size, about half a millimetre from the tip of its tuft to the ends of its basal dendrites, generated from published measurements by our own code. Zoom into the cell body, or into the marked stretch of dendrite to see its spines. Try the Golgi-stain look.',
    what: 'one neuron, with its small pyramid-shaped cell body in the middle and its two dendrite trees: the apical tree climbing above it and the basal tree spreading below. The thin axon leaves the bottom and runs off to the right. The faint bands behind are the layers of the hippocampus.',
    legend: { title: 'Colours', items: [['#c88fb5', 'cell body and thick dendrites'], ['#f3cce3', 'thin dendrites'], ['#e3accf', 'dendritic spines (tiny protrusions that each receive one synapse; only seen when zoomed in)'], ['#9a7fdc', 'axon initial segment'], ['#b9a2e0', 'axon'], ['#8279b0', 'nucleus (faint, inside the cell body)']] },
    regions: [
      { at: [-290, -85, 0], text: 'stratum oriens', steps: ['whole'] },
      { at: [-290, 5, 0], text: 'stratum pyramidale', steps: ['whole'] },
      { at: [-290, 165, 0], text: 'stratum radiatum', steps: ['whole'] },
      { at: [-290, 385, 0], text: 'stratum lacunosum-moleculare', steps: ['whole'] },
      { at: [330, -118, 0], text: 'continues several mm to the subiculum →', steps: ['axon'] },
    ],
    looks: [
      { id: 'realistic', label: 'Realistic' },
      { id: 'stained', label: 'Stained (Golgi)', note: 'A Golgi stain, the classic way to see a neuron under a light microscope: silver chromate fills a few cells completely, so each stands out as a dark silhouette on pale glass.', sources: sourceRefs(['pasternak-woolsey-1975']) },
    ],
    span: VIEWS.neuron.span,
    camera: { ...VIEWS.neuron.camera, minDist: 3, maxDist: 1500 },
    nav: {
      // built extent from growCA1 (trunkTop, tuft, basal, axon) and layerBands (~1533 x 685 x 356 µm), +z extended to 1.7x zoom-out
      bounds: { min: [-655, -260, -250], max: [1110, 540, 2250] },
    },
    anchor: { ...anchorFor('neurons', 'neuron', NEURON_ANCHOR), zoomK: 0.25 },
    points: { somaAnchor: SOMA_ANCHOR, obliqueAnchor: POINTS.oblique },   // the points the child places hang on (levels/neuronCell/, places/dendriteAnchors.js)
    fitWidth: 520,
    timeline: timelineOf(POINTS),
  };
}

// ---------- the scene as buffers ----------
// the generator's meshes, by name, in the order the scene draws them (the parts' names too), and its spines and branches
export function sources() {
  const cell = ca1();
  const dg = dendriteGeometries(cell), ag = axonGeometries(cell), sg = spineGeometries();
  const meshes = {
    soma: somaGeometry(cell), nucleus: nucleusGeometry(),
    apical: dg.apical, oblique: dg.oblique, tuft: dg.tuft, basal: dg.basal,
    ais: ag.ais, axon: ag.axon,
  };
  const shapes = {};
  for (const k of [0, 1, 2]) shapes[`spine-high-${k}`] = sg.high[k];
  for (const k of [0, 1, 2]) shapes[`spine-mid-${k}`] = sg.mid[k];
  shapes['spine-low'] = sg.low;
  return { cell, meshes, shapes };
}

// the ring ranges the hit test uses, as [branch, first ring, last ring]
function picksOf(cell) {
  const spans = kinds => spansOf(cell, kinds).map(({ b, i0, i1 }) => [b.id, i0, i1]);
  const ax = cell.axon, a1 = Math.round(cell.AIS.s1 / DS), a0 = Math.max(0, Math.round(11 / DS) - 2);
  return {
    apical: spans(['apical']), oblique: spans(['oblique']), tuft: spans(['tuft']), basal: spans(['basal']),
    ais: [[ax.id, a0, a1]], axon: [[ax.id, a1, ax.n - 1], ...spans(['collateral'])],
  };
}

export const ATTRS = ['aR', 'aShade', 'aFade'];   // the material's own attributes

export function generate() {
  const { cell, meshes: geos, shapes } = sources();
  const meshes = [], arrays = [], constants = {};
  for (const [name, g] of Object.entries({ ...geos, ...shapes })) {
    const pieces = g.userData.pieces;   // a branch tube: the decoder sweeps it from branch.P and branch.R (levels/branchSweep.js)
    constants[name] = {};
    const made = [];   // the attributes that vary, which the decoder makes with the tube
    for (const a of ATTRS) {
      const data = g.attributes[a].array;
      if (data.every(v => v === data[0])) constants[name][a] = data[0];
      else if (pieces) made.push(a);
      else arrays.push({ name: `${name}.${a}`, data, itemSize: 1 });
    }
    meshes.push(pieces ? { name, branches: { line: 'branch.P', radius: 'branch.R', counts: 'branchN', pieces }, attrs: made }
      : { name, position: g.attributes.position.array, normal: g.attributes.normal.array, index: g.index.array });
  }
  const S = cell.spines;
  // the spines' places and directions, the direction as a normal (the octahedral codec takes half the room of an array)
  meshes.push({ name: 'spines', position: S.pos, normal: S.dir });
  arrays.push({ name: 'spines.scale', data: S.scale, itemSize: 1 }, { name: 'spines.kind', data: Float32Array.from(S.kind), itemSize: 1 });
  // the branches' points and radii, one branch after the other (cell.branches[i].id is i)
  const total = cell.branches.reduce((n, b) => n + b.n, 0), P = new Float32Array(total * 3), R = new Float32Array(total);
  let at = 0;
  for (const b of cell.branches) { P.set(b.P.subarray(0, b.n * 3), at * 3); R.set(b.R.subarray(0, b.n), at); at += b.n; }
  arrays.push({ name: 'branch.P', data: P, itemSize: 3, grid: LINE_GRID }, { name: 'branch.R', data: R, itemSize: 1 });

  const spineNames = Array.from({ length: 7 }, (_, i) => `spines-${i}`);   // the seven instanced meshes the runtime makes (kit/neuronView.js spineSet)
  const parts = ['soma', 'nucleus', 'apical', 'oblique', 'tuft', 'basal', 'spines', 'ais', 'axon'].map(id => ({ id, objects: id === 'spines' ? spineNames : [id] }));
  const extra = { constants, branchN: cell.branches.map(b => b.n), picks: picksOf(cell) };
  return { place: placeDescriptor(computePoints()), meshes, textures: [], arrays, parts, extra };
}
