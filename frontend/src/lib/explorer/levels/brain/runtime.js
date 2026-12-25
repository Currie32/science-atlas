// The brain level in the browser: builds the three.js objects from the decoded package (levels/brain/bake.js made the buffers).
// build(ctx, pkg, place) has the same shape as every place's build(): it returns { root, parts, update, setLayer }. Nothing here
// generates geometry: it must not import kit/brain.js or kit/body.js (the bundle check in the build looks for them).
//
// pkg = { manifest, buffers, geometry(name), texture(name), array(name) }; its typed arrays are shared by every build of the
// level, so nothing here may change them.
import * as THREE from 'three';
import { phys } from '../../kit/materials.js';

// the temporal lobe's colours with the package's alpha as a fourth value (three.js blends vertex alphas; new arrays: the package's are shared)
function withAlpha(geometry, alpha) {
  const c = geometry.attributes.color, out = new Float32Array(c.count * 4);
  for (let i = 0; i < c.count; i++) out.set([c.getX(i), c.getY(i), c.getZ(i), alpha[i]], i * 4);
  geometry.setAttribute('color', new THREE.BufferAttribute(out, 4));
  return geometry;
}

export function build(ctx, pkg) {
  const { cerebellumAt, colours } = pkg.manifest.extra;
  const root = new THREE.Group();
  const byName = new Map();   // package mesh name -> three.js mesh (the parts' `objects` are resolved from here)
  const add = (name, mat, geometry = pkg.geometry(name)) => { const m = new THREE.Mesh(geometry, mat); byName.set(name, m); root.add(m); return m; };

  // ---- cortex: four lobes (the temporal one see-through, softly, over the hippocampus: kit/brain.js temporalAlpha) ----
  for (const name of ['frontal', 'parietal', 'temporal', 'occipital']) {
    const translucent = name === 'temporal';
    const mat = phys(0xffffff, { r: 0.62, cc: 0.15, sh: 0.2, side: THREE.DoubleSide });   // both sides: the window looks onto the inside of the medial face
    mat.vertexColors = true;
    if (translucent) mat.transparent = true;   // the alpha is in the vertex colours: 1 at its borders with the other lobes, and on the medial face
    const m = add(name, mat, translucent ? withAlpha(pkg.geometry(name), pkg.array('temporalAlpha')) : pkg.geometry(name));
    if (translucent) m.renderOrder = 2;
  }

  // ---- the floors of the lateral and central sulci (parts, so that they can be picked) ----
  for (const name of ['lateral-sulcus', 'central-sulcus']) add(name, phys(colours.groove, { r: 0.6, cc: 0, sh: 0 }));

  add('cerebellum', phys(colours.cerebellum, { r: 0.65, cc: 0.1, sh: 0.2, side: THREE.DoubleSide })).position.set(...cerebellumAt);

  const stemMat = phys(colours.brainstem, { r: 0.6, cc: 0.1, sh: 0.2 });
  stemMat.vertexColors = true;   // they only darken the colour in the grooves and fibres (kit/brain.js brainstemData)
  add('brainstem', stemMat);

  // the hippocampus level's own colours (in the vertex colours) and its moist sheen
  const hipMat = phys(0xffffff, { r: 0.46, cc: 0.62 });
  hipMat.vertexColors = true; hipMat.clearcoatRoughness = 0.28;
  add('hippocampus', hipMat);

  const entoMat = phys(0xffffff, { r: 0.55, cc: 0.2 });
  entoMat.vertexColors = true;
  add('entorhinal', entoMat);

  // ----- parts: the package lists the objects of each, in the order a click must try them -----
  const parts = pkg.manifest.parts.map(p => {
    const part = { id: p.id, name: p.name };
    if (p.body) part.body = p.body;
    part.sources = p.sources; part.text = p.text;
    part.objects = p.objects.map(n => { const o = byName.get(n); if (!o) throw new Error(`level ${pkg.manifest.id}: part ${p.id} names an object ${n} that is not in the package`); return o; });
    return part;
  });
  return { root, parts, update() {}, setLayer() {} };
}
