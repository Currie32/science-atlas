// Fast ray tests. Picking and the label checks (a label's ring must sit on geometry that is drawn and visible) cast many
// rays per frame; three.js tests every triangle of every mesh, which froze the page for seconds on big places. Here a
// mesh with many triangles is tested through a bounding-volume tree (three-mesh-bvh, MIT), built the first time a ray
// reaches it (or ahead of time, prepareRaycast) and refitted when its vertices move (e.g. the AMPA receptor's moving parts). Results are the same hits.
// A package mesh's tree is made off the page (levels/treeWorker.js) and shared by every build of it (shareTree, step perf-14).
// An InstancedMesh with many copies (thousands of vesicles, bonds, beads) is tested through blocks of copies (kit/rayblocks.js): three.js
// multiplies every copy's matrix and tests its sphere, hit or miss; here only the copies near the ray get that test, and each of them
// gets exactly it, so the hits and their order are three's.
import * as THREE from 'three';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast, MeshBVH } from 'three-mesh-bvh';
import { createRayBlocks, fillRayBlocks, visitRayBlocks } from './rayblocks.js';

export const MIN_TRIS = 256;   // below this a plain triangle loop is as fast as the tree
const MIN_COPIES = 64;   // below this three's own loop over the copies is as fast as the blocks
const plainRaycast = THREE.Mesh.prototype.raycast;
const plainInstancedRaycast = THREE.InstancedMesh.prototype.raycast;
const _sphere = new THREE.Sphere();
let installed = false;

const triangles = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
// ---------- trees made off the page (levels/loader.js askTrees) ----------
// A package mesh has one slot for every build of it: { position, index (the package's own arrays; index null when there is none),
// coming (the tree is on its way), tree: { roots, indirect } or null }. A geometry takes the slot's tree while it still is the package's
// mesh, whole and never moved; any other geometry gets a tree of its own.
const slots = new WeakMap();   // geometry -> slot
const shared = new WeakSet();   // trees whose nodes the slot and other geometries use
export function shareTree(geometry, slot) { slots.set(geometry, slot); }
function slotOf(g) {
  const s = slots.get(g);
  if (!s) return null;
  const p = g.attributes.position, i = g.index;
  return p.array === s.position && p.version === 0 && (i ? i.array === s.index && i.version === 0 : !s.index)
    && !g.groups.length && g.drawRange.start === 0 && g.drawRange.count === Infinity ? s : null;
}
const treeFrom = (g, roots, indirect) => MeshBVH.deserialize({ version: 1, roots, indirectBuffer: indirect, index: null }, g, { setIndex: false });
const treeData = tree => MeshBVH.serialize(tree, { cloneBuffers: false });
const comingFor = g => { if (g.boundsTree) return false; const s = slotOf(g); return !!s && s.coming && !s.tree; };

// the geometry's tree, taken from its slot or made, or refitted when its vertices have moved (indirect: leaves the geometry's index untouched)
function treeOf(g) {
  const v = g.attributes.position.version;
  if (!g.boundsTree) {
    const s = slotOf(g);
    if (s && s.tree) g.boundsTree = treeFrom(g, s.tree.roots, s.tree.indirect);
    else {
      g.computeBoundsTree({ indirect: true });
      // made on the page before the worker's came (a click, a label): the slot's from now
      if (s) { const d = treeData(g.boundsTree); s.tree = { roots: d.roots, indirect: d.indirectBuffer }; }
    }
    if (s) shared.add(g.boundsTree);
    g.userData.bvhVersion = v;
  } else if (g.userData.bvhVersion !== v) {
    // shared nodes are other geometries' too: this one refits a copy of its own
    if (shared.has(g.boundsTree)) { const d = treeData(g.boundsTree); g.boundsTree = treeFrom(g, d.roots.map(r => r.slice(0)), d.indirectBuffer); }
    g.boundsTree.refit(); g.userData.bvhVersion = v;
  }
}

export function installFastRaycast() {
  if (installed) return;
  installed = true;
  THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
  THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
  THREE.Mesh.prototype.raycast = function (raycaster, hits) {
    const g = this.geometry, pos = g && g.attributes.position;
    if (!pos || this.isSkinnedMesh || this.morphTargetInfluences || pos.isInterleavedBufferAttribute) return plainRaycast.call(this, raycaster, hits);
    if (triangles(g) < MIN_TRIS) return plainRaycast.call(this, raycaster, hits);
    // the tree skips three's bounding-sphere test, which is what makes instanced copies cheap to miss
    if (g.boundingSphere === null) g.computeBoundingSphere();
    _sphere.copy(g.boundingSphere).applyMatrix4(this.matrixWorld);
    if (!raycaster.ray.intersectsSphere(_sphere)) return;
    // a caller that can wait (the camera's probe) does not make here a tree that is on its way: it is told its answer is not whole
    if (raycaster.deferTrees && comingFor(g)) { raycaster.deferred = true; return; }
    treeOf(g);
    acceleratedRaycast.call(this, raycaster, hits);
  };
  THREE.InstancedMesh.prototype.raycast = instancedRaycast;
}

// ---------- InstancedMesh ----------
// per mesh: the copies' bounding spheres (from the matrices as they are drawn) in blocks, remade at the first ray after they changed
const states = new WeakMap();
function copyBounds(mesh) {
  const m = mesh.instanceMatrix, g = mesh.geometry, n = mesh.count, bs = g.boundingSphere, c = bs.center, pv = g.attributes.position.version;
  let S = states.get(mesh);
  if (S && S.m === m && S.v === m.version && S.n === n && S.g === g && S.pv === pv && S.r === bs.radius && S.cx === c.x && S.cy === c.y && S.cz === c.z) return S;
  if (!S || S.blocks.cap < n) {
    const cap = Math.max(n, m.count);
    S = { pos: new Float64Array(cap * 3), rad: new Float64Array(cap), blocks: createRayBlocks(cap) };
    states.set(mesh, S);
  }
  const a = m.array, pos = S.pos, rad = S.rad, cx = c.x, cy = c.y, cz = c.z, R = bs.radius;
  for (let i = 0; i < n; i++) {
    const q = i * 16;
    pos[3 * i] = a[q] * cx + a[q + 4] * cy + a[q + 8] * cz + a[q + 12];
    pos[3 * i + 1] = a[q + 1] * cx + a[q + 5] * cy + a[q + 9] * cz + a[q + 13];
    pos[3 * i + 2] = a[q + 2] * cx + a[q + 6] * cy + a[q + 10] * cz + a[q + 14];
    // the radius three's own test gives the copy: the geometry's times the longest axis (0 = scaled away: never hit)
    const x = a[q] * a[q] + a[q + 1] * a[q + 1] + a[q + 2] * a[q + 2], y = a[q + 4] * a[q + 4] + a[q + 5] * a[q + 5] + a[q + 6] * a[q + 6], z = a[q + 8] * a[q + 8] + a[q + 9] * a[q + 9] + a[q + 10] * a[q + 10];
    rad[i] = R * Math.sqrt(x > y ? (x > z ? x : z) : (y > z ? y : z));
  }
  fillRayBlocks(S.blocks, n, pos, rad);
  S.m = m; S.v = m.version; S.n = n; S.g = g; S.pv = pv; S.r = R; S.cx = cx; S.cy = cy; S.cz = cz;
  return S;
}
// the blocks, with the geometry's sphere made first (made once, as three.js does)
function blocksOf(mesh) {
  if (mesh.geometry.boundingSphere === null) mesh.geometry.computeBoundingSphere();
  return copyBounds(mesh);
}

// What the first ray would make for one object, made ahead of time (engine/instances.js, one object an idle moment): the tree of a mesh's
// geometry and the blocks of an instanced mesh's copies. -> whether there was anything to make. Left to the ray: a mesh with a test of its
// own (it does not read its triangles; an instanced one, kit/instancedLod.js, still ends in the test of each copy), and a geometry drawn
// only in part or with an index that is rewritten (a tree made now would be of the wrong triangles). A tree that is on its way from the
// worker, or there, is left alone: the first ray takes it (at no cost).
export function prepareRaycast(mesh) {
  installFastRaycast();
  if (!mesh.isMesh) return false;
  const copies = !!mesh.isInstancedMesh, own = Object.hasOwn(mesh, 'raycast');
  if (own && !copies) return false;
  const g = mesh.geometry, pos = g && g.attributes.position;
  if (!pos) return false;
  let made = false;
  const s = slotOf(g), had = !!g.boundsTree || !!s && (s.coming || !!s.tree);
  const whole = g.drawRange.start === 0 && g.drawRange.count === Infinity && (!g.index || g.index.usage === THREE.StaticDrawUsage);
  if (!had && whole && !mesh.isSkinnedMesh && !pos.isInterleavedBufferAttribute && (copies || !mesh.morphTargetInfluences) && triangles(g) >= MIN_TRIS) { treeOf(g); made = true; }
  if (copies && !own && mesh.count >= MIN_COPIES && !states.has(mesh)) { blocksOf(mesh); made = true; }
  return made;
}
// how much farther than in its own frame a copy's test sphere reaches when the mesh is scaled by different amounts along its axes
// (three scales the sphere by the longest); -1 = sheared or flat: no short cut
function stretch(m) {
  const e = m.elements;
  const x = Math.hypot(e[0], e[1], e[2]), y = Math.hypot(e[4], e[5], e[6]), z = Math.hypot(e[8], e[9], e[10]);
  const lo = Math.min(x, y, z), hi = Math.max(x, y, z), tol = 1e-5;
  if (!(lo > 0)) return -1;
  if (Math.abs(e[0] * e[4] + e[1] * e[5] + e[2] * e[6]) > tol * x * y || Math.abs(e[0] * e[8] + e[1] * e[9] + e[2] * e[10]) > tol * x * z
    || Math.abs(e[4] * e[8] + e[5] * e[9] + e[6] * e[10]) > tol * y * z) return -1;
  return hi / lo - 1;
}
const _copy = new THREE.Mesh(), _local = new THREE.Matrix4(), _world = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _ray = new THREE.Ray(), _found = [];
_copy.matrixAutoUpdate = false;
function instancedRaycast(raycaster, hits) {
  const g = this.geometry;
  if (this.count < MIN_COPIES || this.material === undefined || !g.attributes.position) return plainInstancedRaycast.call(this, raycaster, hits);
  // three's own first test: the mesh's sphere (made once, never refreshed)
  if (this.boundingSphere === null) this.computeBoundingSphere();
  _sphere.copy(this.boundingSphere).applyMatrix4(this.matrixWorld);
  if (!raycaster.ray.intersectsSphere(_sphere)) return;
  const grow = stretch(this.matrixWorld);
  if (grow < 0) return plainInstancedRaycast.call(this, raycaster, hits);
  const S = blocksOf(this), { pos, rad } = S;
  _ray.copy(raycaster.ray);
  if (raycaster.near < 0) _ray.recast(raycaster.near);
  _ray.applyMatrix4(_inv.copy(this.matrixWorld).invert());
  const o = _ray.origin, d = _ray.direction, wide = 1 + grow + 1e-6, pad = 1e-7 * (Math.abs(o.x) + Math.abs(o.y) + Math.abs(o.z)) + 1e-9;
  _copy.geometry = g; _copy.material = this.material;
  visitRayBlocks(S.blocks, this.count, _ray, grow, (first, end) => {
    for (let i = first; i < end; i++) {
      if (!(rad[i] > 0)) continue;
      // the copy's sphere against the ray, in the mesh's frame: a miss here is a miss of three's test below
      const x = pos[3 * i] - o.x, y = pos[3 * i + 1] - o.y, z = pos[3 * i + 2] - o.z, R = rad[i] * wide + pad;
      const b = x * d.x + y * d.y + z * d.z, far = x * x + y * y + z * z - R * R;
      if (far > 0 && (b < 0 || b * b < far)) continue;
      // from here on as three.js: the copy as a mesh of its own
      this.getMatrixAt(i, _local);
      _copy.matrixWorld = _world.multiplyMatrices(this.matrixWorld, _local);
      _copy.raycast(raycaster, _found);
      for (const hit of _found) { hit.instanceId = i; hit.object = this; hits.push(hit); }
      _found.length = 0;
    }
  });
}
