// Many parts in one mesh, the page half (the bake half is kit/partMeshBake.js). A region (a skull, a ribcage, a left hand) is one
// mesh whose triangles are sorted by part, with no vertex shared between two parts. Each part's range is in the mesh's userData. A small
// float texture, one column a part, gives each part its tint, its fade and whether it is hidden, with no draw call of its own:
//   solid mesh   draws the parts at full strength (the others are collapsed in the vertex shader)
//   ghost mesh   the same geometry, see-through, no depth write, never hit by a ray: draws only the faded parts, and is invisible when none is
// So a region costs 1 draw call, 2 when parts of it are faded. A region has up to three forms (full, then simpler ones with their
// measured largest error); view() picks one each frame by the pixel rule of kit/lod.js from the camera's distance to the region's box.
// This module is also the default runtime of a system package (levels/<place>/systems/<name>/ needs no runtime.js): see build().
import * as THREE from 'three';
import { phys } from './materials.js';
import { lodFor, switchDistance } from './lod.js';

const EASE = 0.15, STILL = 0.005;   // the engine's easing of a fade (engine.js applyTints)
const WHOLE = 0.999;                // from here up a part is drawn by the solid mesh, below it by the ghost
const HIT_FROM = 0.5;               // a part fainter than this is not there for a ray (labels.js liveFaded)
const HIDDEN = -1;                  // in the texture's second row

// The form to draw at a distance: 0 is the full one. errors[k]: the largest error of form k (errors[0] is 0), in the distance's unit.
export const pickForm = (dist, errors, prev, { fov, viewPx, errorPx }, id = 0) =>
  lodFor(dist, errors.slice(1).map(e => switchDistance(e, errorPx, fov, viewPx)), prev, id);

// ---------- the shader ----------
const VERTEX_HEAD = `attribute float aPart;
uniform highp sampler2D uPartData;
varying vec4 vPartTint;
varying float vPartAlpha;
`;
const vertexEnd = ghost => `
  {
    int partN = int(aPart + 0.5);
    vPartTint = texelFetch(uPartData, ivec2(partN, 0), 0);
    vPartAlpha = texelFetch(uPartData, ivec2(partN, 1), 0).r;
    // not this mesh's: all three corners go to one point outside the view, so the triangle is nothing
    if (${ghost ? `vPartAlpha < 0.0 || vPartAlpha >= ${WHOLE}` : `vPartAlpha < ${WHOLE}`}) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }`;
function patch(shader, data, ghost) {
  const put = (src, chunk, before, after) => {
    const at = `#include <${chunk}>`;
    if (!src.includes(at)) throw new Error(`part mesh: the shader has no ${at}`);
    return src.replace(at, `${before}${at}${after}`);
  };
  shader.uniforms.uPartData = { value: data };
  shader.vertexShader = VERTEX_HEAD + put(shader.vertexShader, 'fog_vertex', '', vertexEnd(ghost));
  let f = shader.fragmentShader;
  f = put(f, 'emissivemap_fragment', '', '\n  if (vPartTint.a > 0.5) totalEmissiveRadiance = vPartTint.rgb;');
  if (ghost) f = put(f, 'color_fragment', '', '\n  diffuseColor.a *= vPartAlpha;');
  shader.fragmentShader = `varying vec4 vPartTint;\nvarying float vPartAlpha;\n${f}`;
}

// ---------- one region ----------
// forms: [{ geometry, error, parts: [{ id, tri: [first, count], vert: [first, count] }] }], the full one first; every form lists the same
// parts in the same order, and its geometry holds only position, normal (and colour). material: this region's own (it is patched here).
// -> { mesh, ghost, ... }: mesh.userData.partMesh is the object returned. Both go into the scene as siblings.
export function createPartMesh(forms, material, region = 0) {
  const ids = forms[0].parts.map(p => p.id), n = ids.length, numberOf = new Map(ids.map((id, i) => [id, i]));
  if (!n || numberOf.size !== n) throw new Error(`part mesh: ${n ? 'a part is listed twice' : 'no parts'}`);
  for (const form of forms) {
    if (form.parts.length !== n || form.parts.some((p, i) => p.id !== ids[i])) throw new Error('part mesh: the forms do not list the same parts');
    const of = new Float32Array(form.geometry.attributes.position.count);
    form.parts.forEach((p, i) => of.fill(i, p.vert[0], p.vert[0] + p.vert[1]));
    form.geometry.setAttribute('aPart', new THREE.BufferAttribute(of, 1));
    form.triStart = Int32Array.from(form.parts, p => p.tri[0]);
  }
  const data = new Float32Array(n * 2 * 4);
  const texture = new THREE.DataTexture(data, n, 2, THREE.RGBAFormat, THREE.FloatType);
  const fade = new Float64Array(n).fill(1), hidden = new Uint8Array(n);
  let faded = 0;

  const op = material.opacity, seeThrough = material.transparent, depth = material.depthWrite;
  const ghostMaterial = material.clone();
  ghostMaterial.transparent = true; ghostMaterial.depthWrite = false;
  for (const [m, ghost] of [[material, false], [ghostMaterial, true]]) {
    m.onBeforeCompile = shader => patch(shader, texture, ghost);
    m.customProgramCacheKey = () => (ghost ? 'partMesh:ghost' : 'partMesh');
    m.partData = texture;   // so that kit/dispose.js frees the texture with the material
  }
  const mesh = new THREE.Mesh(forms[0].geometry, material), ghost = new THREE.Mesh(forms[0].geometry, ghostMaterial);
  ghost.raycast = () => {};
  ghost.visible = false;

  // the box and sphere of each part, and of the region, from the full form (mesh-local)
  const boxes = new Array(n), spheres = new Array(n), regionBox = new THREE.Box3(), v = new THREE.Vector3();
  const P = forms[0].geometry.attributes.position;
  forms[0].parts.forEach((p, i) => {
    const box = boxes[i] = new THREE.Box3(), [from, count] = p.vert;
    for (let k = from; k < from + count; k++) box.expandByPoint(v.fromBufferAttribute(P, k));
    const c = box.getCenter(new THREE.Vector3());
    let r = 0;
    for (let k = from; k < from + count; k++) r = Math.max(r, c.distanceToSquared(v.fromBufferAttribute(P, k)));
    spheres[i] = new THREE.Sphere(c, Math.sqrt(r));
    regionBox.union(box);
  });

  const errors = forms.map((f, k) => (k ? f.error : 0)), world = new THREE.Box3();
  let form = 0;
  const number = id => {
    const i = numberOf.get(id);
    if (i === undefined) throw new Error(`part mesh: there is no part "${id}" here`);
    return i;
  };
  // the part of a triangle of the form that is drawn now (the ranges are in order)
  function at(face) {
    const s = forms[form].triStart;
    let lo = 0, hi = n - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (s[mid] <= face) lo = mid; else hi = mid - 1; }
    return lo;
  }
  function write(i) {
    const was = data[(n + i) * 4], now = hidden[i] ? HIDDEN : fade[i];
    if (was === Math.fround(now)) return;
    data[(n + i) * 4] = now; texture.needsUpdate = true;
    faded = 0;
    for (let k = 0; k < n; k++) if (!hidden[k] && fade[k] < WHOLE) faded++;
    ghost.visible = faded > 0;
  }
  for (let i = 0; i < n; i++) data[(n + i) * 4] = 1;
  texture.needsUpdate = true;

  const api = {
    mesh, ghost, texture, ids,
    has: id => numberOf.has(id),
    partAt: face => ids[at(face)],
    drawn: face => { const i = at(face); return !hidden[i] && fade[i] >= HIT_FROM; },   // for labels' rays and the camera
    shown: face => !hidden[at(face)],                                                    // for a click: a faded part is clicked too
    box: id => boxes[number(id)],
    sphere: id => spheres[number(id)],
    vertices: id => forms[form].parts[number(id)].vert,   // [first, count] in the geometry drawn now
    get form() { return form; },
    forms: forms.length,
    // tint a part: its emissive colour lerped to `col` by k, as the engine tints a material (applyTints); k 0 = the material's own
    tint(id, k, col) {
      const o = number(id) * 4;
      let r = 0, g = 0, b = 0, a = 0;
      if (k > 0) {
        const e = material.emissive, ei = material.emissiveIntensity, s = ei + (0.9 - ei) * k;
        r = (e.r + (col.r - e.r) * k) * s; g = (e.g + (col.g - e.g) * k) * s; b = (e.b + (col.b - e.b) * k) * s; a = 1;
      }
      if (data[o] === Math.fround(r) && data[o + 1] === Math.fround(g) && data[o + 2] === Math.fround(b) && data[o + 3] === a) return;
      data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = a; texture.needsUpdate = true;
    },
    // move a part's fade towards `goal` (1 solid, labels.js FADE_OPACITY faded), or put it there; -> still moving
    ease(id, goal, snap = false) {
      const i = number(id);
      let f = snap ? goal : fade[i] + (goal - fade[i]) * EASE;
      const moving = Math.abs(f - goal) >= STILL;
      if (!moving) f = goal;
      fade[i] = f; write(i);
      return moving;
    },
    fadeOf: id => fade[number(id)],
    hide(id, on = true) { const i = number(id); hidden[i] = on ? 1 : 0; write(i); },
    // the whole region at strength a (a system fading in or out)
    setAlpha(a) {
      const through = seeThrough || a < 1;
      if (material.transparent !== through) { material.transparent = through; material.needsUpdate = true; }
      material.opacity = ghostMaterial.opacity = op * a;
      material.depthWrite = a < 1 ? false : depth;
    },
    setForm(k) { form = k; mesh.geometry = ghost.geometry = forms[k].geometry; },
    // per frame, before the scene is drawn (ctx: { fov, viewPx: rendered pixels, errorPx: allowed error in them })
    view(camera, ctx) {
      if (forms.length < 2) return;
      mesh.updateWorldMatrix(true, false);
      world.copy(regionBox).applyMatrix4(mesh.matrixWorld);
      const s = mesh.matrixWorld.getMaxScaleOnAxis();
      const k = pickForm(world.distanceToPoint(camera.position), s === 1 ? errors : errors.map(e => e * s), form, ctx, region);
      if (k !== form) api.setForm(k);
    },
    dispose() {
      for (const f of forms) f.geometry.dispose();
      material.dispose(); ghostMaterial.dispose(); texture.dispose();
    },
  };
  mesh.userData.partMesh = api;
  mesh.userData.altGeometries = forms.map(f => f.geometry);   // kit/dispose.js frees the forms that are not drawn now
  return api;
}

// ---------- the default runtime of a system ----------
// The package's meshes are the forms of its regions (userData { region, form, error, parts, material }: kit/partMeshBake.js); a part's
// `objects` in the package name the regions that hold it. -> { root, parts, view, dispose } in the place's own units.
export function build(ctx, pkg) {
  const regions = new Map();
  for (const m of pkg.manifest.meshes) {
    const u = m.userData;
    if (!u?.region) throw new Error(`system ${pkg.manifest.id}: mesh "${m.name}" is not a region of parts (it needs a runtime.js of its own)`);
    if (!regions.has(u.region)) regions.set(u.region, []);
    regions.get(u.region)[u.form] = m;
  }
  const root = new THREE.Group(), made = new Map();
  for (const [name, meshes] of regions) {
    const { color = 0xffffff, roughness, metalness, emissive, emissiveIntensity, opacity } = meshes[0].userData.material || {};
    const material = phys(color, { r: roughness, metal: metalness, em: emissive, ei: emissiveIntensity, op: opacity });
    if (meshes[0].attributes.color) material.vertexColors = true;
    const pm = createPartMesh(meshes.map(m => ({ geometry: pkg.geometry(m.name), error: m.userData.error || 0, parts: m.userData.parts })), material, made.size);
    pm.mesh.name = name;
    root.add(pm.mesh, pm.ghost);
    made.set(name, pm);
  }
  const parts = pkg.manifest.parts.map(p => ({ ...p, objects: p.objects.map(name => {
    const pm = made.get(name);
    if (!pm?.has(p.id)) throw new Error(`system ${pkg.manifest.id}: part "${p.id}" is not in region "${name}"`);
    return pm.mesh;
  }) }));
  return {
    root, parts,
    view(camera, viewCtx) { for (const pm of made.values()) pm.view(camera, viewCtx); },
    setAlpha(a) { for (const pm of made.values()) pm.setAlpha(a); },   // the whole system at strength a (engine/systems.js)
    dispose() { for (const pm of made.values()) pm.dispose(); },
  };
}
