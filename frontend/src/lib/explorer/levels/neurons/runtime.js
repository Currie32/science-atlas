// The CA1 neurons level in the browser: builds the three.js objects from the decoded package (levels/neurons/bake.js made the
// buffers). build(ctx, pkg) has the same shape as every place's build(): it returns { root, parts, update, ambient, setLayer }.
// Nothing here generates geometry (no kit/neuron.js, kit/tube.js or anything random): the red blood cells' path is the curve
// through the package's control points.
//
// pkg = { manifest, buffers, geometry(name), texture(name), array(name) }; its typed arrays are shared by every build of the
// level, so nothing here may change them.
import * as THREE from 'three';
import { phys } from '../../kit/materials.js';
import { InstSet } from '../../kit/instances.js';

const NEURON = 0xe0a3b8, DEND = 0xdb8fb0, OBL = 0xe9a7c3, BAS = 0xd48aac, AXON = 0xb8a0dc, ASTRO = 0x7fc4aa;
const NR = 7;   // red blood cells in the capillary

export function build(ctx, pkg) {
  const { somas, astrocytes, capPts } = pkg.manifest.extra;
  const root = new THREE.Group();
  const byName = new Map();   // the names the package's parts use -> three.js objects
  const mat = (c, o) => phys(c, { r: 0.5, cc: 0.3, sh: 0.3, ...o });
  const add = (name, mesh) => { byName.set(name, mesh); root.add(mesh); return mesh; };
  const mesh = (name, material, geometry = pkg.geometry(name)) => add(name, new THREE.Mesh(geometry, material));

  // the four cell bodies share one shape
  somas.forEach((p, i) => { add(`soma-${i}`, new THREE.Mesh(pkg.geometry('soma'), mat(NEURON))).position.set(...p); });
  mesh('apical', mat(DEND));
  mesh('oblique', mat(OBL));
  mesh('basal', mat(BAS));
  mesh('axon', mat(AXON));

  // astrocytes
  astrocytes.forEach((a, i) => {
    const m = add(`astrocyte-${i}`, new THREE.Mesh(new THREE.SphereGeometry(a.r, 24, 16), mat(ASTRO)));
    m.position.set(...a.at); m.scale.set(1, 0.9, 0.85);
  });
  mesh('astrocytes', mat(ASTRO));

  // capillary with red blood cells
  const capCurve = new THREE.CatmullRomCurve3(capPts.map(p => new THREE.Vector3(...p)));
  mesh('capillary', phys(0xf0a898, { op: 0.55, r: 0.35, cc: 0.6, sh: 0, side: THREE.DoubleSide }));
  const nucs = new InstSet(new THREE.SphereGeometry(0.2, 14, 10), phys(0xb88a9a, { r: 0.6, cc: 0.1, sh: 0 }), 2, 30);
  [0.28, 0.72].forEach((u, i) => { const p = capCurve.getPointAt(u); nucs.set(i, p.x, p.y + 0.12, p.z + 0.06, 1.5, 0.5, 0.8); });
  nucs.flush(); add('nuclei', nucs.mesh);
  const rbc = new InstSet(pkg.geometry('rbc'), phys(0xc23b32, { r: 0.4, cc: 0.4, sh: 0 }), NR, 30);
  add('rbc', rbc.mesh);
  let flow = 0;
  const q = new THREE.Quaternion(), up = new THREE.Vector3(1, 0, 0);
  function placeRbc() {
    for (let i = 0; i < NR; i++) {
      const u = (((i / NR + flow) % 1) + 1) % 1, p = capCurve.getPointAt(0.02 + 0.96 * u), tg = capCurve.getTangentAt(0.02 + 0.96 * u);
      q.setFromUnitVectors(up, tg);
      const e = new THREE.Euler().setFromQuaternion(q);
      rbc.set(i, p.x, p.y, p.z, 1, 1, 1, e.x, e.y, e.z);
    }
    rbc.flush();
  }
  placeRbc();

  // ----- parts: the package lists the objects of each, in the order a click must try them -----
  const parts = pkg.manifest.parts.map(p => {
    const part = { id: p.id, name: p.name };
    if (p.body) part.body = p.body;
    part.sources = p.sources; part.text = p.text;
    part.objects = p.objects.map(n => { const o = byName.get(n); if (!o) throw new Error(`level ${pkg.manifest.id}: part ${p.id} names an object ${n} that is not in the package`); return o; });
    return part;
  });
  const advance = dt => { flow = (flow + Math.max(0, dt || 0) * 0.03) % 1; placeRbc(); };
  // explore mode: the red blood cells keep flowing along the capillary
  return { root, parts, update(t, dt) { advance(dt); }, ambient(clock, dt) { advance(dt); }, setLayer() {} };
}
