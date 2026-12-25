// The "A whole neuron" level in the browser: builds the three.js objects from the decoded package (levels/neuron/bake.js made
// the buffers). build(ctx, pkg, place) has the same shape as every place's build(): it returns { root, parts, stats, view,
// nearest, setLook, getLook, update, setLayer }. Nothing here generates geometry: it must import no generator (kit/pyramidal.js,
// sdf.js, noise.js, membrane.js, neuronMesh.js; levels/neuron/neuron.test.js walks the imports).
//
// pkg = { manifest, buffers, geometry(name), texture(name), array(name) }; its typed arrays are shared by every build of the
// level, so nothing here may change them.
import * as THREE from 'three';
import {
  makeShared, cellMaterial, setLookOn, spineSet, attachTubePick, PAL, LOOKS, layerBands, cellView, nearestBranch,
} from '../../kit/neuronView.js';

const ATTRS = ['aR', 'aShade', 'aFade'];

export function build(ctx, pkg, place) {
  const { constants, branchN, picks } = pkg.manifest.extra;
  const root = new THREE.Group();
  const byName = new Map();   // the names the package's parts use -> three.js objects
  const shared = makeShared();
  const mats = {};
  const mat = (id, o) => (mats[id] = cellMaterial(shared, PAL[id], o));
  // a package mesh with the material's three attributes: from the package's array, or the one value of a constant one
  const geometry = name => {
    const g = pkg.geometry(name), n = g.attributes.position.count;
    for (const a of ATTRS) g.setAttribute(a, new THREE.BufferAttribute(a in constants[name] ? new Float32Array(n).fill(constants[name][a]) : pkg.array(`${name}.${a}`), 1));
    return g;
  };
  const add = (name, material) => { const m = new THREE.Mesh(geometry(name), material); byName.set(name, m); return m; };

  // the branches the cell was grown from (points and radii), for the hit test and the camera's near plane
  const P = pkg.array('branch.P'), R = pkg.array('branch.R');
  let at = 0;
  const branches = branchN.map(n => { const b = { P: P.subarray(at * 3, (at + n) * 3), R: R.subarray(at, at + n), n }; at += n; return b; });
  const pick = (mesh, name) => attachTubePick(mesh, picks[name].map(([i, i0, i1]) => ({ b: branches[i], i0, i1 })), shared);

  // soma and nucleus
  const somaMesh = add('soma', mat('soma', { alpha: 0.82 }));
  somaMesh.renderOrder = 2;
  const nuc = add('nucleus', mat('nucleus', { rough: 0.55 }));
  root.add(nuc, somaMesh);
  // dendrites
  for (const k of ['apical', 'oblique', 'tuft', 'basal']) { const m = add(k, mat(k)); pick(m, k); root.add(m); }
  // axon
  const aisMesh = add('ais', mat('ais', { minK: 1.3 }));
  const axonMesh = add('axon', mat('axon', { minK: 1.3 }));
  pick(aisMesh, 'ais');
  pick(axonMesh, 'axon');
  root.add(aisMesh, axonMesh);
  // spines: the package's places, directions, sizes and kinds, drawn from seven instanced meshes of the small shapes
  const spineMat = mat('spines', { rough: 0.6, side: THREE.DoubleSide });
  const at2 = pkg.geometry('spines').attributes;
  const S = { n: at2.position.count, pos: at2.position.array, dir: at2.normal.array, scale: pkg.array('spines.scale'), kind: pkg.array('spines.kind') };
  const shapes = level => [0, 1, 2].map(k => geometry(`spine-${level}-${k}`));
  const sp = spineSet(S, { high: shapes('high'), mid: shapes('mid'), low: geometry('spine-low') }, spineMat);
  sp.meshes.forEach((m, i) => byName.set(`spines-${i}`, m));
  root.add(sp.group);
  // layer bands behind the cell (a backdrop for the layer names)
  const bands = layerBands();
  root.add(bands);

  // ----- parts: the package lists the objects of each, in the order a click must try them -----
  const parts = pkg.manifest.parts.map(p => {
    const part = { id: p.id, name: p.name };
    if (p.body) part.body = p.body;
    part.sources = p.sources; part.text = p.text;
    part.objects = p.objects.map(n => { const o = byName.get(n); if (!o) throw new Error(`level ${pkg.manifest.id}: part ${p.id} names an object ${n} that is not in the package`); return o; });
    return part;
  });

  // ---- per-view state: minimum line width, spine levels of detail, far-view dots ----
  const stats = { hi: 0, mid: 0, low: 0 };
  function view(camera) { const r = cellView(shared, sp, spineMat, camera); if (r) Object.assign(stats, r); }
  // start in the default view (so a cross-fade into this place already shows the thin branches)
  { const c = new THREE.PerspectiveCamera(35, 1.6, 1, 1e5); c.position.set(...place.camera.pos); c.lookAt(...place.camera.target); c.updateMatrixWorld(); view(c); }

  // ---- looks ----
  let look = 'realistic';
  function setLook(id) {
    if (!LOOKS[id]) return;
    look = id;
    const L = LOOKS[id];
    for (const m of Object.values(mats)) setLookOn(m, id);
    shared.uMot.value = L.mot; shared.uRim.value = L.rim; shared.uRimColor.value.set(L.rimColor); shared.uFogC.value.set(L.fog);
    sp.pmat.color.set(L.points);
    nuc.visible = id === 'realistic';
    bands.visible = id === 'realistic';
    const scene = root.parent;
    if (scene) {
      if (!scene.userData.bg0) scene.userData.bg0 = { bg: scene.background };
      scene.background = L.bg === null ? scene.userData.bg0.bg : new THREE.Color(L.bg);
    }
  }

  return {
    root, parts, stats, view, nearest: nearestBranch({ branches }), setLook, getLook: () => look,
    update(t, dt, state, camera) { view(camera); const scene = root.parent; if (scene && look !== 'realistic' && !(scene.background && scene.background.isColor)) setLook(look); },
    setLayer() {},
  };
}
