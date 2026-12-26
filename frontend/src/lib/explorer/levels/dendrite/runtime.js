// The dendrite in the browser: builds the three.js objects from the decoded package (levels/dendrite/bake.js made the buffers).
// build(ctx, pkg) has the same shape as every place's build(): it returns { root, parts, update, setLayer }.
// Nothing here generates geometry and nothing is random: the shapes and where the copies stand are in the package.
//
// pkg = { manifest, buffers, geometry(name), texture(name), array(name) }; its typed arrays are shared by every build of the
// level, so nothing here may change them.
import * as THREE from 'three';
import { phys } from '../../kit/materials.js';
import { InstSet } from '../../kit/instances.js';

const LILAC = 0xd495c4;
const SPINE_COL = { mushroom: 0xe3a2cf, thin: 0xd69ac6, stubby: 0xc98bbb };

export function build(ctx, pkg) {
  const root = new THREE.Group();
  const byName = new Map();   // the names the package's parts use -> three.js objects
  const add = (name, mesh) => { byName.set(name, mesh); root.add(mesh); return mesh; };
  const mat = (c, o) => phys(c, { r: 0.5, cc: 0.3, sh: 0.3, ...o });

  // the copies of a shape, where the package's array of 12-number matrices says
  const copies = (name, material) => {
    const m = pkg.array(`${name}.m`), count = m.length / 12, set = new InstSet(pkg.geometry(name), material, count, 30), a = set.mesh.instanceMatrix.array;
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < 4; c++) a.set(m.subarray(i * 12 + c * 3, i * 12 + c * 3 + 3), i * 16 + c * 4);
      a[i * 16 + 3] = a[i * 16 + 7] = a[i * 16 + 11] = 0; a[i * 16 + 15] = 1;
    }
    set.flush();
    return add(name, set.mesh);
  };

  add('shaft', new THREE.Mesh(pkg.geometry('shaft'), mat(LILAC)));
  for (const k of ['mushroom', 'thin', 'stubby']) copies(k, mat(SPINE_COL[k], { side: THREE.DoubleSide }));
  add('axons', new THREE.Mesh(pkg.geometry('axons'), mat(0xb8a0dc)));
  copies('bouton', mat(0xc9b2ea));

  // parts: the package lists the objects of each, in the order a click must try them
  const parts = pkg.manifest.parts.map(p => {
    const part = { id: p.id, name: p.name };
    if (p.body) part.body = p.body;
    part.sources = p.sources; part.text = p.text;
    part.objects = p.objects.map(n => { const o = byName.get(n); if (!o) throw new Error(`level ${pkg.manifest.id}: part ${p.id} names an object ${n} that is not in the package`); return o; });
    return part;
  });
  return { root, parts, update() {}, setLayer() {} };
}
