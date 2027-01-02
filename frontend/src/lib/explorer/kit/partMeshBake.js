// Many parts in one mesh, the bake half (Node only: a system's bake.js imports it; the page never does, so the simplifier and the
// trees used to measure stay out of it). The page half is kit/partMesh.js.
//
// A system's generator:
//   const { meshes, parts } = await partRegions([{ name: 'skull', material: { color: 0xe8dcc0, roughness: 0.6 }, parts: [
//     { id: 'frontal-bone', position, normal, index, color?, noFade? }, ...] }, ...]);
//   return { label, order, meshes, parts };
// Each part is an indexed mesh of its own with welded vertices (a part whose triangles share none cannot be simplified). A region's mesh
// holds its parts one after the other. Its simpler forms are meshes of their own ("<region>@1", "@2"), simplified part by part with the
// open borders locked and the normals weighed, and each carries the largest distance measured between it and the full form.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

export const FORM_ERRORS = [0.05, 0.2];   // what the simplifier aims at for the two simpler forms, in the place's units (the body: cm)
export const NORMAL_WEIGHT = 0.02;        // how much a turned normal counts beside a moved point
const KEEP = 0.8;                         // a form is kept only with at most this share of the triangles of the form before it
const FLAGS = ['ErrorAbsolute', 'LockBorder'];

// the used vertices of a triangle list, in the order of first use -> { index: Uint32Array, attrs: the arrays compacted }
function compact(index, attrs) {
  const re = new Int32Array(attrs[0].length / 3).fill(-1), keep = [], out = new Uint32Array(index.length);
  for (let i = 0; i < index.length; i++) {
    const v = index[i];
    if (re[v] < 0) { re[v] = keep.length; keep.push(v); }
    out[i] = re[v];
  }
  return {
    index: out,
    attrs: attrs.map(a => { const b = new Float32Array(keep.length * 3); keep.forEach((v, i) => b.set(a.subarray(v * 3, v * 3 + 3), i * 3)); return b; }),
  };
}

const treeOf = m => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.attrs[0], 3));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  return new MeshBVH(g, { indirect: true });
};
// the largest distance from points spread over the triangles of `m` (corners, and a grid no coarser than `step`) to the surface in `tree`
function farthest(m, tree, step) {
  const P = m.attrs[0], ix = m.index, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3(), near = {};
  let far = 0;
  for (let t = 0; t < ix.length; t += 3) {
    a.fromArray(P, ix[t] * 3); b.fromArray(P, ix[t + 1] * 3); c.fromArray(P, ix[t + 2] * 3);
    const edge = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)), n = Math.min(12, Math.max(2, Math.ceil(edge / step)));
    for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) {
      p.copy(a).multiplyScalar((n - i - j) / n).addScaledVector(b, i / n).addScaledVector(c, j / n);
      far = Math.max(far, tree.closestPointToPoint(p, near).distance);
    }
  }
  return far;
}
export const largestDistance = (full, simple, step) => Math.max(farthest(full, treeOf(simple), step), farthest(simple, treeOf(full), step));

function simplified(part, target, normalWeight) {
  const [P, N] = part.attrs;
  const [ix] = normalWeight
    ? MeshoptSimplifier.simplifyWithAttributes(part.index, P, 3, N, 3, [normalWeight, normalWeight, normalWeight], null, 0, target, FLAGS)
    : MeshoptSimplifier.simplify(part.index, P, 3, 0, target, FLAGS);
  // nothing left (the whole part is smaller than the error): it stays as it is, so that it can still be seen and picked
  return ix.length && ix.length < part.index.length ? compact(ix, part.attrs) : part;
}

// the parts one after the other -> the mesh's arrays and each part's ranges
function joined(parts, ids, coloured) {
  const verts = parts.reduce((n, p) => n + p.attrs[0].length / 3, 0), tris = parts.reduce((n, p) => n + p.index.length / 3, 0);
  const position = new Float32Array(verts * 3), normal = new Float32Array(verts * 3), color = coloured ? new Float32Array(verts * 3) : null;
  const index = new (verts < 65536 ? Uint16Array : Uint32Array)(tris * 3), ranges = [];
  let v = 0, t = 0;
  parts.forEach((p, k) => {
    const nv = p.attrs[0].length / 3, nt = p.index.length / 3;
    position.set(p.attrs[0], v * 3); normal.set(p.attrs[1], v * 3); if (color) color.set(p.attrs[2], v * 3);
    p.index.forEach((i, j) => { index[t * 3 + j] = i + v; });
    ranges.push({ id: ids[k], tri: [t, nt], vert: [v, nv] });
    v += nv; t += nt;
  });
  return { position, normal, ...(color ? { color } : {}), index, ranges, triangles: tris };
}

// regions: [{ name, material?: { color, roughness?, metalness?, emissive?, emissiveIntensity?, opacity? }, parts: [...] }]
// -> { meshes (for the package), parts (the system's bindings: { id, objects: the regions that hold it, noFade? }) }
export async function partRegions(regions, { errors = FORM_ERRORS, normalWeight = NORMAL_WEIGHT } = {}) {
  await MeshoptSimplifier.ready;
  const meshes = [], bindings = new Map(), names = new Set();
  for (const { name, material = {}, parts } of regions) {
    if (!name || name.includes('@') || names.has(name)) throw new Error(`region "${name}": a region needs a name of its own, without "@"`);
    names.add(name);
    if (!parts?.length) throw new Error(`region ${name}: no parts`);
    const ids = parts.map(p => p.id), coloured = parts.some(p => p.color);
    if (new Set(ids).size !== ids.length) throw new Error(`region ${name}: a part is listed twice`);
    const full = parts.map(p => {
      const count = p.position?.length / 3;
      if (!p.id || !p.index?.length || p.normal?.length !== p.position.length || !Number.isInteger(count)) throw new Error(`region ${name}: part "${p.id}" needs position, normal and index`);
      if (coloured && p.color?.length !== p.position.length) throw new Error(`region ${name}: part "${p.id}" has no colour and others of the region do`);
      const made = compact(p.index, [p.position, p.normal, ...(coloured ? [p.color] : [])]);
      const b = bindings.get(p.id) || { id: p.id, objects: [], ...(p.noFade ? { noFade: true } : {}) };
      b.objects.push(name); bindings.set(p.id, b);
      return made;
    });
    const forms = [{ ...joined(full, ids, coloured), error: 0 }];
    for (const target of errors) {
      const simple = full.map(p => simplified(p, target, normalWeight));
      const form = joined(simple, ids, coloured), last = forms.at(-1);
      if (form.triangles > KEEP * last.triangles) continue;
      form.error = Math.max(...full.map((p, i) => (simple[i] === p ? 0 : largestDistance(p, simple[i], 2 * target))));
      // no farther off than the form before and smaller: that one is not needed
      if (forms.length > 1 && form.error <= last.error) forms.pop();
      forms.push(form);
    }
    forms.forEach(({ ranges, error, triangles, ...arrays }, k) => meshes.push({   // eslint-disable-line no-unused-vars
      name: k ? `${name}@${k}` : name, ...arrays,
      userData: { region: name, form: k, error: Number(error.toPrecision(4)), parts: ranges, ...(k ? {} : { material }) },
    }));
  }
  return { meshes, parts: [...bindings.values()] };
}
