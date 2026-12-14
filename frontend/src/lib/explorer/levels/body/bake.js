// Level "Body" (an adult at true size, with the brain and the spinal cord inside) as a level package: this file runs in Node, once, and
// returns the scene as buffers (levels/bake.js encodes them). The browser never runs this code; levels/body/runtime.js builds the three.js
// objects from the decoded package.
//
// 1 unit = 1 cm (VIEWS.body unit 0.01), the body's axes (y up, the front toward -x, the body's left toward +z, feet at y = 0, the
// midline at z = 0; kit/body.js). The level is detached: it has no parent and is not in the tree; it is reached by #body. Step 6c2 makes
// it the root and hangs the brain level under it.
//
// Three things are drawn:
//  - the skin: the outline of kit/body.js (the means of 4082 men, ANSUR II, `gordon-2014`), meshed (skin.js), translucent;
//  - the brain: the brain level's own generator (kit/brain.js brainGeometry, detail 'low': the cortex within 1 mm of the smooth
//    surface the high detail has), the left hemisphere once; the runtime draws the right one as a mirror. The brain level's origin is at
//    BRAIN_AT, one brain unit is 1.25 cm (anchor.js);
//  - the spinal cord (anchor.js): from the lower end of the brainstem to the tip of the conus medullaris, 42.3 cm along the curve.
//
// Names, texts, sources and standard ids of the parts are in src/knowledge/parts/body.json; this file only says which objects each part
// is (the bake joins the two).
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bodyFrame, headFrame, BRAIN_UNITS, brainAnchor } from '../../kit/body.js';
import { brainGeometry, CEREBELLUM_AT, ENTORHINAL_SCALE, ENTORHINAL_AT } from '../../kit/brain.js';
import { VIEWS } from '../../places/layout.js';
import { CM_PER_UNIT, CORD_LENGTH, cordLine, cordMesh } from './anchor.js';
import { skinMesh } from './skin.js';

// ---------- the pieces ----------
const meshOf = (name, a, userData) => {
  const m = { name, position: a.position, normal: a.normal };
  if (a.color) m.color = a.color;
  if (a.index) m.index = a.index;
  if (userData) m.userData = userData;
  return m;
};

// the lobes are non-indexed (the clip makes each triangle its own three vertices): weld them
function welded(l) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(l.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(l.normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(l.color, 3));
  const w = mergeVertices(g, 1e-5);
  const out = { position: w.attributes.position.array, normal: w.attributes.normal.array, color: w.attributes.color.array, index: w.index.array };
  g.dispose(); w.dispose();
  return out;
}

// a part's positions moved by `at` and scaled by `scale` per axis (the normals follow the inverse scale), as the brain level places it
function placed(d, scale, at) {
  const position = new Float32Array(d.position.length), normal = new Float32Array(d.normal.length);
  for (let i = 0; i < position.length; i += 3) {
    for (let k = 0; k < 3; k++) position[i + k] = d.position[i + k] * scale[k] + at[k];
    const nx = d.normal[i] / scale[0], ny = d.normal[i + 1] / scale[1], nz = d.normal[i + 2] / scale[2], l = Math.hypot(nx, ny, nz) || 1;
    normal[i] = nx / l; normal[i + 1] = ny / l; normal[i + 2] = nz / l;
  }
  return { position, normal, index: d.index };
}

// the lower end of the brainstem: the middle of its last cap (kit/tube.js puts the cap's middle vertex last), in brain units
export function stemEnd(D) {
  const p = D.brainstem.position, n = p.length;
  return [p[n - 3], p[n - 2], p[n - 1]];
}

// ---------- the place descriptor ----------
const BRAIN_BOX = BRAIN_UNITS;
function placeDescriptor() {
  return {
    id: 'body', name: 'Body', detached: true,
    text: 'An adult man of average size (1.76 m), seen through a translucent skin: both halves of the brain in the head, and the spinal cord down the back to the level of the first and second lumbar vertebrae. The body is the average of 4082 soldiers, drawn by our code; the brain is the same one as the next level down, at the same size.',
    what: 'a man of average size, standing with his arms a little away from his sides, seen from his left and a little from the front. The skin is drawn almost clear. Inside the head are the two halves of the brain (colours as in the brain level, the cerebellum pink, the brainstem tan), and down the back the spinal cord (cream), which ends about 42 cm below the brain, level with the first and second lumbar vertebrae. The bones, the muscles and the other organs are not drawn yet.',
    legend: { title: 'Colours', items: [['#d9b9a4', 'skin (translucent)'], ['#eab3a0', 'frontal lobe'], ['#e6cb96', 'parietal lobe'], ['#6fa9d0', 'temporal lobe'], ['#b9cfa2', 'occipital lobe'], ['#cfa9c0', 'cerebellum'], ['#d9c3a6', 'brainstem'], ['#ebdfc4', 'spinal cord']] },
    labels: [
      { at: [-0.5, 170.4, 7.0], text: 'brain: both halves, about 14 cm wide', side: -1, up: -1 },
      { at: [5.6, 138, 0.5], text: 'spinal cord: 42 cm, ends at L1 and L2', side: 1, up: 1 },
      { part: 'skin', text: 'skin, drawn almost clear', side: 1, up: -1 },
    ],
    span: VIEWS.body.span,
    camera: { ...VIEWS.body.camera, minDist: 1.5, maxDist: 600 },
    nav: {
      // the camera's reach (6 m round the middle of the body): the built extent is x -22 to 14, y 0 to 176, z -39 to 39 cm (the bounds are wider, as the other places'; bounds.test.js)
      bounds: { center: [0, 88, 0], radius: 600 },
    },
    fitWidth: 90,
  };
}

export function generate() {
  const frame = bodyFrame();
  const at = brainAnchor(frame), box = headFrame(frame);
  const D = brainGeometry({ detail: 'low' });
  const meshes = [];

  // ----- the skin -----
  const skin = skinMesh(frame);
  meshes.push({ name: 'skin', position: skin.position, normal: skin.normal, index: skin.index });

  // ----- the brain: the left hemisphere, in the brain level's own units and origin -----
  const names = [];
  const add = (name, a) => { meshes.push(meshOf(`brain:${name}`, a)); names.push(`brain:${name}`); };
  for (const lobe of ['frontal', 'parietal', 'temporal', 'occipital']) add(lobe, welded(D.lobes[lobe]));
  add('lateral', D.lateral); add('central', D.central);
  add('cerebellum', placed(D.cerebellum, [1, 1, 1], CEREBELLUM_AT));
  add('brainstem', D.brainstem);
  add('hippocampus', D.hippocampus);
  add('entorhinal', placed(D.entorhinal, ENTORHINAL_SCALE, ENTORHINAL_AT));

  // ----- the spinal cord: from the lower end of the brainstem to the conus -----
  const e = stemEnd(D), top = [at[0] + e[0] * CM_PER_UNIT, at[1] + e[1] * CM_PER_UNIT, 0];   // the stem's middle line is 0.5 cm off the midline; the cord's top is on it
  const line = cordLine(frame, top), cord = cordMesh(line);
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(cord.position, 3));
  cg.setIndex(new THREE.BufferAttribute(cord.index, 1));
  cg.computeVertexNormals();
  meshes.push({ name: 'cord', position: cord.position, normal: cg.attributes.normal.array, index: cord.index });
  cg.dispose();

  const parts = [
    { id: 'brain', objects: names },
    { id: 'spinal-cord', objects: ['cord'] },
    { id: 'skin', objects: ['skin'] },   // last: it covers the others, and a click tries the parts in this order
  ];

  const extra = {
    brain: { at, cmPerUnit: CM_PER_UNIT, box: { center: box.center, size: box.size, min: box.min, max: box.max }, units: BRAIN_BOX, stemEnd: e, hemisphere: 'left (+z); the right one is its mirror in z' },
    cord: { top, tip: line.tip, length: CORD_LENGTH, points: line.points.length },
    skin: { ...skin.stats, stature: frame.stature },
    cmPerUnit: 1,
  };
  return { place: placeDescriptor(), meshes, textures: [], arrays: [], parts, extra };
}
