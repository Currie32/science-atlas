// The dendrite as a level package (step perf-9, plans/performance/perf-9-dendrite-package.md): this file runs in Node, once, and returns
// the scene as buffers (levels/bake.js encodes them). The browser never runs this code; levels/dendrite/runtime.js builds the three.js
// objects from the decoded package.
//
// Level 4: about 10 micrometres of a dendrite (1 unit is 1 µm): a shaft with about 30 spines of three kinds (mushroom, thin, stubby) and
// axons whose boutons touch spine heads. The mushroom spine pointing straight up in the middle is the one the next level zooms into.
//
// The package holds the shaft, the three spine shapes, the axons and the bouton (a sphere) as welded meshes, and where the 39 copies
// (30 spines, 9 boutons) are as matrices of 12 numbers (the last row is 0 0 0 1). The random draws are those of the level as it was built
// in the page, from createRng('dendrite') (the stream the engine handed to build()): first the spines, then, kind by kind, the spines'
// directions, then the axons. Names, texts, sources and standard ids of the parts are in src/knowledge/parts/dendrite.json; this file only
// says which objects each part is (the bake joins the two).
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../../rng.js';
import { smooth } from '../../kit/membrane.js';
import { tubeGeometry, smoothPoints, mergeGeos } from '../../kit/tube.js';
import { VIEWS, anchorFor } from '../../places/layout.js';
import { R, SYNAPSE_ANCHOR } from '../../places/dendriteAnchors.js';
import { computePoints } from '../neuron/bake.js';

export { SYNAPSE_ANCHOR };
const SHAFT_Y = (x) => 0.18 * Math.sin(x * 0.35);
export const SPINE_KINDS = ['mushroom', 'thin', 'stubby'];

// spine shapes, drawn along +y from the shaft surface
function spineGeo(kind) {
  let prof;
  if (kind === 'mushroom') prof = smooth([[0.0, -0.1], [0.17, -0.1], [0.11, 0.1], [0.085, 0.4], [0.09, 0.7], [0.2, 0.78], [0.27, 0.9], [0.26, 1.08], [0.15, 1.19], [0.0, 1.2]], 40);
  else if (kind === 'thin') prof = smooth([[0.0, -0.1], [0.14, -0.1], [0.08, 0.15], [0.055, 0.6], [0.05, 1.0], [0.1, 1.1], [0.15, 1.2], [0.14, 1.32], [0.07, 1.4], [0.0, 1.4]], 40);
  else prof = smooth([[0.0, -0.1], [0.3, -0.1], [0.24, 0.1], [0.2, 0.3], [0.17, 0.5], [0.0, 0.55]], 30);
  return new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 18);
}

// everything the level draws: { geos: { name: BufferGeometry }, matrices: { name: [Matrix4] } }
export function sources() {
  const rng = createRng('dendrite');
  const geos = {}, matrices = {};

  // shaft with a gentle bend, and microtubule-like streaks drawn into its surface
  const axis = smoothPoints(Array.from({ length: 9 }, (_, i) => { const x = -10 + i * 2.5; return [x, SHAFT_Y(x), 0]; }), 60);
  geos.shaft = tubeGeometry(axis, R, 20, true);

  // spines: designated one first, then random ones with a minimum spacing
  const spines = [{ x: 0, th: Math.PI / 2, kind: 'mushroom', s: 1, designated: true }];
  const kinds = ['mushroom', 'thin', 'thin', 'stubby', 'mushroom', 'thin', 'stubby'];
  for (let tries = 0; spines.length < 30 && tries < 3000; tries++) {
    const x = rng.range(-9.2, 9.2), th = rng.range(0, Math.PI * 2);
    if (spines.some(p => Math.abs(p.x - x) < 0.5 && Math.abs(Math.sin((p.th - th) / 2)) < 0.5)) continue;
    spines.push({ x, th, kind: rng.pick(kinds), s: rng.range(0.85, 1.15) });
  }
  const by = { mushroom: [], thin: [], stubby: [] };
  spines.forEach(sp => by[sp.kind].push(sp));
  const d = new THREE.Object3D(), Y = new THREE.Vector3(0, 1, 0);
  for (const k of Object.keys(by)) {
    geos[k] = spineGeo(k);
    matrices[k] = by[k].map(sp => {
      const y0 = SHAFT_Y(sp.x), dy = Math.sin(sp.th), dz = Math.cos(sp.th);
      sp.base = new THREE.Vector3(sp.x, y0 + dy * R, dz * R);
      sp.dir = new THREE.Vector3(sp.designated ? 0 : rng.range(-0.15, 0.15), dy, dz).normalize();
      // as InstSet.setDir: the local +y axis along the spine's direction
      d.position.copy(sp.base); d.quaternion.setFromUnitVectors(Y, sp.dir.clone().normalize()); d.scale.setScalar(sp.s); d.updateMatrix();
      return d.matrix.clone();
    });
  }
  // head centre and radius of each spine, for placing boutons
  const headOf = sp => {
    const h = sp.kind === 'mushroom' ? 0.98 : sp.kind === 'thin' ? 1.2 : 0.3, r = (sp.kind === 'mushroom' ? 0.27 : sp.kind === 'thin' ? 0.15 : 0.2) * sp.s;
    return { c: sp.base.clone().addScaledVector(sp.dir, h * sp.s), r };
  };

  // axons: each runs along the dendrite on one side and bends through the boutons it touches
  const SECT = [Math.PI / 2, Math.PI * 1.5 + 0.2, Math.PI, 0.05];
  const axonGeos = [], boutons = [];
  SECT.forEach((th, k) => {
    const mine = spines.filter(p => p.kind !== 'stubby' && Math.abs(Math.atan2(Math.sin(p.th - th), Math.cos(p.th - th))) < 0.7)
      .sort((a, b) => a.x - b.x);
    const chosen = [];
    if (k === 0) chosen.push(spines[0]);
    for (const p of mine) if (chosen.length < (k === 3 ? 1 : 3) && !chosen.includes(p) && chosen.every(c => Math.abs(c.x - p.x) > 2.2)) chosen.push(p);
    chosen.sort((a, b) => a.x - b.x);
    const rad = 2.5 + k * 0.1, off = [Math.sin(th), Math.cos(th)];
    const pts = [new THREE.Vector3(-11, SHAFT_Y(-11) + off[0] * rad, off[1] * rad)];
    chosen.forEach(sp => {
      const h = headOf(sp), b = h.c.clone().addScaledVector(sp.dir, h.r + 0.3);
      boutons.push({ p: b, k });
      pts.push(new THREE.Vector3(b.x - 1.2, b.y + (b.y - SHAFT_Y(b.x)) * 0.05 + rng.range(-0.1, 0.1), b.z));
      pts.push(b.clone());
      pts.push(new THREE.Vector3(b.x + 1.2, b.y + rng.range(-0.1, 0.1), b.z));
    });
    pts.push(new THREE.Vector3(11, SHAFT_Y(11) + off[0] * rad, off[1] * rad));
    axonGeos.push(tubeGeometry(smoothPoints(pts, 90), 0.065, 8, true));
  });
  geos.axons = mergeGeos(axonGeos);
  geos.bouton = new THREE.SphereGeometry(1, 20, 14);
  matrices.bouton = boutons.map(b => {
    d.position.copy(b.p); d.quaternion.identity(); d.scale.set(0.46, 0.34, 0.34); d.updateMatrix();   // as InstSet.set
    return d.matrix.clone();
  });
  return { geos, matrices };
}

// one mesh with equal vertices welded by position and normal (same triangles, same order; uv dropped, no material has a map): the seams of
// the lathes and of the sphere have equal normals on both sides, so they do not show
function welded(name, g) {
  const c = g.clone();
  c.deleteAttribute('uv');
  const w = mergeVertices(c, 1e-5);
  const out = { name, position: w.attributes.position.array, normal: w.attributes.normal.array, index: w.index.array };
  c.dispose(); w.dispose();
  return out;
}

// the 12 numbers of each matrix: its columns without the last row (0 0 0 1)
export const matrixRows = list => Float32Array.from(list.flatMap(m => { const e = m.elements; return [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10], e[12], e[13], e[14]]; }));

function placeDescriptor() {
  return {
    id: 'dendrite', name: 'Dendrite', parent: 'neuron',
    text: 'About 10 micrometres of dendrite with about 30 dendritic spines of three kinds (a dendritic spine is a tiny bump on a dendrite where one synapse sits; nothing to do with the spinal column). Axons pass by and touch dendritic spine heads at synapses. The mushroom dendritic spine that points straight up is the one to zoom into: press “Synapse ›”.',
    what: 'about 10 µm of dendrite (the thick lilac shaft) covered in tiny bumps called dendritic spines, where signals arrive (nothing to do with the spinal column). Thin axons (blue-purple) from other neurons pass along it and touch dendritic spine heads at synapses.',
    legend: { title: 'Colours', items: [['#d495c4', 'dendrite shaft'], ['#e3a2cf', 'dendritic spines'], ['#b8a0dc', 'passing axons'], ['#c9b2ea', 'presynaptic boutons (axon terminals)']] },
    labels: [
      { part: 'dendrite', text: 'dendrite shaft', side: -1, up: 1 }, { part: 'mushroom', text: 'dendritic spine (mushroom type)', side: 1, up: -1 },
      { part: 'axon', text: 'axon from another neuron', side: -1, up: -1 }, { part: 'bouton', text: 'presynaptic bouton (sending neuron\'s\nterminal): touches a dendritic spine', side: 1, up: 1 },
    ],
    span: VIEWS.dendrite.span,
    camera: { ...VIEWS.dendrite.camera, minDist: 1.2, maxDist: 34 },
    nav: {
      // built extent from shaft axis (-10..10 µm), passing axons (-11..11 µm, rad 2.5..2.8) and spines (~22 x 5.4 x 5.6 µm), +z extended to 1.7x zoom-out
      bounds: { min: [-12.7, -3.2, -3.3], max: [12.7, 3.2, 28] },
    },
    // hung on the neuron's marked stretch of oblique branch (from the neuron's generator, not from levels.json, which this bake writes)
    anchor: anchorFor('neuron', 'dendrite', computePoints().oblique),
    fitWidth: 16,
  };
}

export function generate() {
  const { geos, matrices } = sources();
  const meshes = Object.entries(geos).map(([name, g]) => welded(name, g));
  const arrays = Object.entries(matrices).map(([name, list]) => ({ name: `${name}.m`, itemSize: 12, data: matrixRows(list) }));
  const parts = [
    { id: 'dendrite', objects: ['shaft'] },
    { id: 'mushroom', objects: ['mushroom'] },
    { id: 'thin', objects: ['thin'] },
    { id: 'stubby', objects: ['stubby'] },
    { id: 'axon', objects: ['axons'] },
    { id: 'bouton', objects: ['bouton'] },
  ];
  return { place: placeDescriptor(), meshes, textures: [], arrays, parts, extra: {} };
}
