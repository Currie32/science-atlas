// Level "Body" (an adult at true size, with the brain and the spinal cord inside) as a level package: this file runs in Node, once, and
// returns the scene as buffers (levels/bake.js encodes them). The browser never runs this code; levels/body/runtime.js builds the three.js
// objects from the decoded package.
//
// 1 unit = 1 cm (VIEWS.body unit 0.01), the body's axes (y up, the front toward -x, the body's left toward +z, feet at y = 0, the
// midline at z = 0; kit/body.js). It is the root of the tree (step 6c2); the brain level hangs under it.
//
// Four things are drawn:
//  - the skin: the outline of kit/body.js (the means of 4082 men, ANSUR II, `gordon-2014`), meshed (skin.js), translucent;
//  - the brain: the brain level's own generator (kit/brain.js brainGeometry, detail 'low': the cortex within 1 mm of the smooth
//    surface the high detail has, with the brain level's own folds), the left hemisphere once; the runtime draws the right one as a mirror. The brain level's origin is at
//    BRAIN_AT, one brain unit is 1.2196 cm (anchor.js). The temporal lobe's see-through alpha (kit/brain.js temporalAlpha, step 6s40) is the array `brain:temporalAlpha`;
//  - the eyes (kit/eye.js, step 6s26): the left eyeball once (sclera, iris, pupil and a clear cornea), at EYE.c; the runtime draws the right one as a mirror. The skin is cut open over them;
//  - the eyes (kit/eye.js, step 6s26): the left eyeball once (sclera, iris, pupil and a clear cornea) at EYE.c, with the skin cut open over it; the runtime draws the right one as a mirror;
//  - the spinal cord (anchor.js): from the lower end of the brainstem to the tip of the conus medullaris, 42.3 cm along the curve.
//
// Names, texts, sources and standard ids of the parts are in src/knowledge/parts/body.json; this file only says which objects each part
// is (the bake joins the two).
import * as THREE from 'three';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bodyFrame, headFrame, BRAIN_UNITS, brainAnchor, EYE, EYE_OPEN, FACE_COLOUR, skinFrontX, skinColours } from '../../kit/body.js';
import { eyeGeometry, lidGeometry } from '../../kit/eye.js';
import { brainGeometry, temporalAlphas, CEREBELLUM_AT, CORTEX_COLOUR } from '../../kit/brain.js';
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

// The cortex's numbers, rounded so that the package stays small (step 6s46: about 17,000 triangles a hemisphere would not fit otherwise):
// positions to 1/64 of a brain unit (at most 0.1 mm off), colours to 1/64, normals to steps of about a degree (on the octahedron the
// encoder stores them on, so that its low bits are zero).
const STEP_AT = 64, STEP_COLOUR = 64, STEP_NORMAL = 128 / 4095;
const round = (a, n) => { for (let i = 0; i < a.length; i++) a[i] = Math.round(a[i] * n) / n; };
// the colours stay between the cortex's two ends (kit/brain.js), each rounded end inward
function roundColours(a) {
  const ends = [CORTEX_COLOUR.sulcus, CORTEX_COLOUR.crown].map(c => new THREE.Color(c).toArray());
  round(a, STEP_COLOUR);
  for (let i = 0; i < a.length; i++) a[i] = Math.min(Math.floor(ends[1][i % 3] * STEP_COLOUR) / STEP_COLOUR, Math.max(Math.ceil(ends[0][i % 3] * STEP_COLOUR) / STEP_COLOUR, a[i]));
}
function roundNormals(a) {
  const sign = v => (v >= 0 ? 1 : -1);
  for (let i = 0; i < a.length; i += 3) {
    const l = Math.abs(a[i]) + Math.abs(a[i + 1]) + Math.abs(a[i + 2]) || 1;
    let u = a[i] / l, v = a[i + 1] / l;
    if (a[i + 2] < 0) [u, v] = [(1 - Math.abs(v)) * sign(u), (1 - Math.abs(u)) * sign(v)];
    u = Math.max(-1, Math.min(1, Math.round(u / STEP_NORMAL) * STEP_NORMAL)); v = Math.max(-1, Math.min(1, Math.round(v / STEP_NORMAL) * STEP_NORMAL));
    let x = u, y = v;
    const z = 1 - Math.abs(u) - Math.abs(v);
    if (z < 0) { x = (1 - Math.abs(v)) * sign(u); y = (1 - Math.abs(u)) * sign(v); }
    const n = Math.hypot(x, y, z);
    a[i] = x / n; a[i + 1] = y / n; a[i + 2] = z / n;
  }
}

// the triangles (and with them the vertices) in an order that compresses well (meshoptimizer's own)
await MeshoptEncoder.ready;
function ordered(m) {
  const index = Uint32Array.from(m.index), [remap, count] = MeshoptEncoder.reorderMesh(index, true, true);
  const move = a => { const out = new Float32Array(count * 3); for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) out.set(a.subarray(i * 3, i * 3 + 3), remap[i] * 3); return out; };
  return { position: move(m.position), normal: move(m.normal), color: move(m.color), index: count < 65536 ? Uint16Array.from(index) : index };
}

// the lobes are non-indexed (the clip makes each triangle its own three vertices): weld them, then round and order them
function welded(l) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(l.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(l.normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(l.color, 3));
  const w = mergeVertices(g, 1e-5);
  const out = { position: w.attributes.position.array, normal: w.attributes.normal.array, color: w.attributes.color.array, index: w.index.array };
  g.dispose(); w.dispose();
  round(out.position, STEP_AT); roundColours(out.color); roundNormals(out.normal);
  return ordered(out);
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
    id: 'body', name: 'Body',
    text: 'The body of an average adult man, 1.76 m tall: the means of 4082 US Army men. His brain fills the head, and his spinal cord runs down his back, from the brain to the level of the first and second lumbar vertebrae.',
    what: 'an adult man of average size. In his head are the two halves of the brain: the cortex in four lobes (frontal, parietal, temporal and occipital), the cerebellum behind and below it, and the brainstem on the midline. Down his back runs the spinal cord, about 42 cm long and about 1 cm thick, which ends level with the first and second lumbar vertebrae.',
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

  // ----- the eyes: the left eyeball, in cm about the middle of the globe (the runtime puts it at extra.eye.at and mirrors it for the right eye) -----
  const eye = eyeGeometry(EYE, { scale: frame.scale });
  meshes.push({ name: 'eye:globe', position: eye.globe.position, normal: eye.globe.normal, color: eye.globe.color, index: eye.globe.index });
  meshes.push({ name: 'eye:cornea', position: eye.cornea.position, normal: eye.cornea.normal, index: eye.cornea.index });
  const lids = lidGeometry(EYE, EYE_OPEN, { scale: frame.scale, surface: (y, z) => skinFrontX(y, z, frame) });   // (the rims, and the tear lake with the caruncle and the fold, 6s47)
  meshes.push({ name: 'eye:lids', position: lids.position, normal: lids.normal, color: lids.color, index: lids.index });

  // ----- the brain: the left hemisphere, in the brain level's own units and origin -----
  const names = [];
  const add = (name, a) => { meshes.push(meshOf(`brain:${name}`, a)); names.push(`brain:${name}`); };
  const lobes = Object.fromEntries(['frontal', 'parietal', 'temporal', 'occipital'].map(lobe => [lobe, welded(D.lobes[lobe])]));
  for (const [lobe, l] of Object.entries(lobes)) add(lobe, l);
  const alphas = temporalAlphas(lobes.temporal.position);
  add('lateral', D.lateral); add('central', D.central);
  add('cerebellum', placed(D.cerebellum, [1, 1, 1], CEREBELLUM_AT));
  add('brainstem', D.brainstem);
  add('hippocampus', D.hippocampus);
  add('entorhinal', D.entorhinal);

  // ----- the spinal cord: from the lower end of the brainstem to the conus -----
  const e = stemEnd(D), top = [at[0] + e[0] * CM_PER_UNIT, at[1] + e[1] * CM_PER_UNIT, 0];   // the stem's middle line is on the midline (z 0), as is the cord's top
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
    { id: 'eyes', objects: ['eye:globe', 'eye:cornea', 'eye:lids'] },   // (the skin's hollows over them are the skin's own)
    { id: 'skin', objects: ['skin'] },   // last: it covers the others, and a click tries the parts in this order
  ];

  const extra = {
    brain: { at, cmPerUnit: CM_PER_UNIT, box: { center: box.center, size: box.size, min: box.min, max: box.max }, units: BRAIN_BOX, stemEnd: e, hemisphere: 'left (+z); the right one is its mirror in z' },
    faceColour: FACE_COLOUR,   // where the skin has its own colour (the lips, the brows, the cheeks): the runtime paints them by position
    skinColours: skinColours(frame),   // the areolae, the nails and the soft patches of colour (6s50): the runtime paints them by position
    eye: { at: EYE.c.map(v => v * frame.scale), open: { y: EYE_OPEN.y - EYE.c[1], z: EYE_OPEN.z - EYE.c[2], a: EYE_OPEN.a, hu: EYE_OPEN.hu, hl: EYE_OPEN.hl, tilt: EYE_OPEN.tilt, scale: frame.scale }, mirrored: 'right (-z): the same meshes mirrored in z', ...eye.stats },
    cord: { top, tip: line.tip, length: CORD_LENGTH, points: line.points.length },
    skin: { ...skin.stats, stature: frame.stature },
    cmPerUnit: 1,
  };
  return { place: placeDescriptor(), meshes, textures: [], arrays: [{ name: 'brain:temporalAlpha', data: alphas, itemSize: 1 }], parts, extra };
}
