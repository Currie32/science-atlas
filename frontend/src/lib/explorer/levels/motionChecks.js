// Shared by the tests of the two moving packaged levels (levels/membrane, levels/ampa): what moves in a built scene, sampled at a few
// times of the loop, and the place descriptor, in a form that is compared with a record made from the level as it was built in the page
// (__snapshots__/<id>.json). Never imported by the browser.
import { sceneOf } from './packageChecks.js';

const r6 = x => { const v = Math.round(x * 1e6) / 1e6; return Object.is(v, -0) ? 0 : v; };
// a few instances spread over a set (every kind of motion is in every set, so a handful is enough)
const spread = n => [...new Set([0, Math.floor(n * 0.21), Math.floor(n * 0.43), Math.floor(n * 0.69), n - 1])];
const meshesOf = built => { const out = []; built.root.updateMatrixWorld(true); built.root.traverse(o => { if (o.isMesh) out.push(o); }); return out; };

// one entry per mesh that moves (null for one that stays): sampled instance matrices, the matrix of a hand-placed mesh, or sampled
// vertices of a mesh that is redrawn every frame (frustumCulled off, its own matrix: the AMPA receptor's linkers)
export function motionAt(built, t) {
  built.update(t, 0, null);
  return meshesOf(built).map(o => {
    if (o.isInstancedMesh) return spread(o.count).flatMap(i => [...o.instanceMatrix.array.subarray(i * 16, i * 16 + 16)].map(r6));
    if (!o.matrixAutoUpdate) return o.matrix.elements.map(r6);
    if (o.frustumCulled === false) { const a = o.geometry.attributes.position.array, out = []; for (let i = 0; i < a.length; i += 3 * 29) out.push(r6(a[i]), r6(a[i + 1]), r6(a[i + 2])); return out; }
    return null;
  });
}
export const coloursOf = built => meshesOf(built).filter(o => o.instanceColor).map(o => spread(o.count).flatMap(i => [...o.instanceColor.array.subarray(i * 3, i * 3 + 3)].map(r6)));

// the scene's meshes (order, triangles, materials, places, instance counts) without the matrices, which `motionAt` compares with a tolerance
export function shapeOf(built) {
  built.update(0, 0, null);
  const s = sceneOf(built);
  for (const m of s.meshes) delete m.matrices;
  return s;
}

// the largest difference between two sampled motions; the shapes (which meshes move, how many numbers) must be equal
export function motionDiff(a, b) {
  if (a.length !== b.length) throw new Error(`${a.length} meshes against ${b.length}`);
  let worst = 0;
  a.forEach((x, i) => {
    if (x === null || b[i] === null) { if (x !== b[i]) throw new Error(`mesh ${i} moves in one only`); return; }
    if (x.length !== b[i].length) throw new Error(`mesh ${i}: ${x.length} numbers against ${b[i].length}`);
    x.forEach((v, j) => { worst = Math.max(worst, Math.abs(v - b[i][j])); });
  });
  return worst;
}

// everything the registry holds about a place but its functions
export const descriptorOf = p => JSON.parse(JSON.stringify({
  id: p.id, name: p.name, parent: p.parent, link: p.link, text: p.text, what: p.what, legend: p.legend, regions: p.regions, span: p.span,
  anchor: p.anchor, camera: p.camera, nav: p.nav, limits: p.limits, fitWidth: p.fitWidth, timeline: p.timeline,
}));
