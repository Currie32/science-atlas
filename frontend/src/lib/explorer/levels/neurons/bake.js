// Level 3 (CA1 neurons) as a level package: this file runs in Node, once, and returns the scene as buffers (levels/bake.js
// encodes them). The browser never runs this code; levels/neurons/runtime.js builds the three.js objects from the decoded package.
//
// A patch of tissue about 300 micrometres across (1 unit is about 30 µm): four CA1 pyramidal neurons, two astrocytes and a
// capillary. The picture is rotated so the apical dendrites point up. Neurons are shortened to fit the view.
//
// The random draws are those of the level as it was built in the page: the neurons from createRng('neurons-grown')
// (levels/neurons/anchor.js), the astrocytes from createRng('neurons'), the stream the engine handed to its build().
// The meshes are welded (vertices that share a position and a normal are one), same triangles in the same order.
//
// Names, texts, sources and standard ids of the parts are in src/knowledge/parts/neurons.json; this file only says which
// objects each part is (the bake joins the two).
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../../rng.js';
import { growAstrocyte, branchesGeometry, somaGeometry } from '../../kit/neuron.js';
import { tubeGeometry } from '../../kit/tube.js';
import { VIEWS, anchorFor } from '../../places/layout.js';
import { CA1_ANCHOR } from '../hippocampus/bake.js';
import { CELLS, NEURON_ANCHOR } from './anchor.js';

// one mesh with equal vertices welded (same triangles, same order; uv dropped, no material has a map)
export function welded(name, g) {
  const c = g.clone();
  c.deleteAttribute('uv');
  const w = mergeVertices(c, 1e-5);
  const out = { name, position: w.attributes.position.array, normal: w.attributes.normal.array, index: w.index.array };
  c.dispose(); w.dispose();
  return out;
}

// the capillary's centre line (the runtime makes the curve again, for the red blood cells that flow along it)
export const CAP_PTS = [[-8, -1.8, -2.3], [-4, -0.5, -2.5], [0, 1.2, -2.6], [4, 2.1, -2.4], [8, 2.5, -2.2]];
// a red blood cell: a biconcave disc, about 7.5 um across and 2 um thick at the rim (1 unit = 30 um)
export function rbcGeometry() {
  const profile = [];
  for (let k = 0; k <= 12; k++) { const rho = k / 12, h = Math.sqrt(1 - rho * rho) * (0.4 + 2.2 * rho * rho) / 30; profile.push(new THREE.Vector2(rho * 3.75 / 30, h)); }
  for (let k = 11; k >= 0; k--) { const rho = k / 12, h = Math.sqrt(1 - rho * rho) * (0.4 + 2.2 * rho * rho) / 30; profile.push(new THREE.Vector2(rho * 3.75 / 30, -h)); }
  return new THREE.LatheGeometry(profile, 18);
}
export const capillaryGeometry = () => tubeGeometry(new THREE.CatmullRomCurve3(CAP_PTS.map(p => new THREE.Vector3(...p))).getPoints(80), 0.13, 14, false);

// the generator's geometry of every mesh of the package, by name (the tests compare the package with it)
export function sources() {
  const all = CELLS;
  const rng = createRng('neurons');   // what the engine handed to build(): only the astrocytes drew from it
  const astros = [growAstrocyte(rng, new THREE.Vector3(-2.9, 0.3, -1.3)), growAstrocyte(rng, new THREE.Vector3(3.0, -0.9, -1.4), { somaR: 0.3, processes: 8 })];
  if (all.some(c => c.somaR !== all[0].somaR)) throw new Error('the four cell bodies share one mesh: their radii must be equal');
  return {
    cells: all, astros,
    meshes: {
      soma: somaGeometry(all[0].somaR),
      apical: branchesGeometry(all.flatMap(c => c.apical), 8),
      oblique: branchesGeometry(all.flatMap(c => c.oblique), 6),
      basal: branchesGeometry(all.flatMap(c => c.basal), 6),
      axon: branchesGeometry(all.flatMap(c => c.axon), 6),
      astrocytes: branchesGeometry(astros.flatMap(a => a.branches), 6),
      capillary: capillaryGeometry(),
      rbc: rbcGeometry(),
    },
  };
}

// ---------- the place descriptor: what the registry and the engine need before the package is loaded ----------
function placeDescriptor() {
  return {
    id: 'neurons', name: 'CA1 neurons', parent: 'hippocampus',
    text: 'About 300 micrometres of CA1 tissue: four pyramidal neurons, two astrocytes and a capillary. The picture is turned so the apical dendrites point up, and the neurons are shortened to fit. Zoom into the marker on a cell body to see one whole neuron.',
    what: 'about 300 µm of CA1 tissue: four pyramidal neurons (their cell bodies at the bottom, apical dendrites reaching up), two star-shaped astrocytes and a blood vessel. The thin axons (blue-purple) carry each neuron\'s output away.',
    legend: { title: 'Colours', items: [['#d495c4', 'neuron: cell body and dendrites'], ['#b8a0dc', 'axon'], ['#7fc4aa', 'astrocyte'], ['#f0a898', 'capillary (blood vessel)']] },
    labels: [
      { part: 'neuron', text: 'pyramidal neuron: cell body', side: 1, up: 1 }, { part: 'apical', text: 'apical dendrite (input)', side: -1, up: -1 },
      { part: 'axon', text: 'axon (output)', side: 1, up: 1 }, { part: 'astrocyte', text: 'astrocyte', side: -1, up: 1 }, { part: 'capillary', text: 'capillary', side: 1, up: -1 },
    ],
    span: VIEWS.neurons.span,
    camera: { ...VIEWS.neurons.camera, minDist: 1.5, maxDist: 44 },
    nav: {
      // built extent from the cells' positions, apicalLength and the capillary (~16.1 x 20.3 x 6.4 units = 484 x 609 x 192 µm), +z extended to 1.7x zoom-out
      bounds: { min: [-9.5, -14.7, -4.0], max: [9.5, 8.8, 44] },
    },
    anchor: anchorFor('hippocampus', 'neurons', CA1_ANCHOR),
    points: { neuronAnchor: NEURON_ANCHOR },   // the second neuron's cell body: "A whole neuron" hangs here
    fitWidth: 16,
  };
}

// ---------- the scene as buffers ----------
export function generate() {
  const S = sources();
  const meshes = Object.entries(S.meshes).map(([name, g]) => welded(name, g));
  const parts = [
    { id: 'neuron', objects: S.cells.map((c, i) => `soma-${i}`) },
    { id: 'apical', objects: ['apical'] },
    { id: 'oblique', objects: ['oblique'] },
    { id: 'basal', objects: ['basal'] },
    { id: 'axon', objects: ['axon'] },
    { id: 'astrocyte', objects: [...S.astros.map((a, i) => `astrocyte-${i}`), 'astrocytes'] },
    { id: 'capillary', objects: ['capillary', 'nuclei'] },
    { id: 'rbc', objects: ['rbc'] },
  ];
  const extra = {
    somas: S.cells.map(c => c.soma.toArray()),
    astrocytes: S.astros.map(a => ({ at: a.soma.toArray(), r: a.somaR })),
    capPts: CAP_PTS,
  };
  return { place: placeDescriptor(), meshes, textures: [], arrays: [], parts, extra };
}
