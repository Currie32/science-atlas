// Web Worker: makes the picking trees (three-mesh-bvh, MIT) of a level's package meshes off the page's thread and hands them back
// without copying (step perf-14). A script of its own, asked for after the level's files (loader.js askTrees): the trees need parts
// of three, which would make the decode worker three times as heavy.
// Message in: { job, meshes: [{ name, position, index }] } (copies of the package's arrays; index may be null).
// Out, one for each mesh as it is made: { job, name, roots, indirect } ({ job, name } when it failed), then { job, done: true }.
import { MeshBVH } from 'three-mesh-bvh';
import { BufferGeometry, BufferAttribute } from 'three';

// the tree kit/raycast.js would make for the same mesh on the page -> { roots, indirect }, what MeshBVH.deserialize reads
export function makeTree(position, index) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  if (index) g.setIndex(new BufferAttribute(index, 1));
  const { roots, indirectBuffer } = MeshBVH.serialize(new MeshBVH(g, { indirect: true }), { cloneBuffers: false });
  return { roots, indirect: indirectBuffer };
}

// post: (message, transfer list)
export function handle({ job, meshes }, post) {
  for (const { name, position, index } of meshes) {
    let tree = null;
    try { tree = makeTree(position, index); } catch (err) { console.warn(`no picking tree for ${name}:`, err); }
    if (tree) post({ job, name, ...tree }, [...tree.roots, tree.indirect.buffer]);
    else post({ job, name }, []);
  }
  post({ job, done: true }, []);
}

/* global WorkerGlobalScope */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => handle(e.data, (message, transfer) => self.postMessage(message, transfer));
