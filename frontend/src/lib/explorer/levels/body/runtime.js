// The Body level in the browser: builds the three.js objects from the decoded package (levels/body/bake.js made the buffers).
// build(ctx, pkg, place) (place is not needed here) has the same shape as every place's build(): it returns { root, parts, update, info }. Nothing here generates
// geometry: it must not import kit/body.js, kit/brain.js or kit/sdf.js (the bundle check in the build looks for them).
//
// pkg = { manifest, buffers, geometry(name), texture(name), array(name) }; its typed arrays are shared by every build of the level, so
// nothing here may change them.
//
// 1 unit = 1 cm. The brain is the left hemisphere in the brain level's own units, put at `extra.brain.at` and scaled by 1.2196 (one brain unit, in cm);
// the right hemisphere is the same meshes mirrored in z, except the brainstem, which is one and lies on the midline (a negative scale: three.js flips the winding of a mirrored mesh by itself).
// The skin is drawn last (it is translucent), so the brain and the cord inside show through it. Only its nearest surface is blended: a depth
// pre-pass (the same geometry, no colour) is drawn just before it, and the skin passes the depth test only where it is that nearest surface.
import * as THREE from 'three';
import { phys } from '../../kit/materials.js';

// the brain's materials, as in places/brain.js and the constants of kit/brain.js (body.test.js checks they agree; this file may not import kit/brain.js). The cortex's colour is in the package as vertex colours.
const LOBES = ['frontal', 'parietal', 'temporal', 'occipital'];
const COL = { groove: 0x5a423c, cerebellum: 0xb39d90, brainstem: 0xe2d2bb, hippocampus: 0xd9482a, hippocampusEmissive: 0x7a2208, entorhinal: 0x2f9c8c, entorhinalEmissive: 0x0a3b34 };
export const CORD_COLOUR = 0xebdfc4;   // fresh spinal cord: white matter, a creamy white
export const SKIN = { colour: 0xa65a3c, opacity: 0.42, rim: 0x9c4a2a };

// the skin: a translucent shell that is clearest face-on and a little deeper in colour and denser at the edge (seen edge-on, a thin layer of skin reads darker)
function skinMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: SKIN.colour, roughness: 0.55, metalness: 0, transparent: true, opacity: SKIN.opacity, depthWrite: false, depthFunc: THREE.LessEqualDepth, side: THREE.FrontSide });
  const rim = new THREE.Color(SKIN.rim);
  m.onBeforeCompile = sh => {
    sh.uniforms.uRim = { value: rim };
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 uRim;\nvoid main() {').replace('#include <opaque_fragment>', `
      float rimK = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.6);
      outgoingLight = mix(outgoingLight, uRim, rimK * 0.75);
      diffuseColor.a = clamp(diffuseColor.a + rimK * 0.55, 0.0, 1.0);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'body-skin-rim';
  return m;
}

export function build(ctx, pkg) {
  const { brain } = pkg.manifest.extra;
  const root = new THREE.Group();
  const byName = new Map();
  const mesh = (name, mat, order = 0) => { const m = new THREE.Mesh(pkg.geometry(name), mat); m.name = name; m.renderOrder = order; byName.set(name, m); return m; };

  // ----- the brain: one hemisphere, then its mirror -----
  const brainRoot = new THREE.Group();
  brainRoot.position.set(...brain.at);
  brainRoot.scale.setScalar(brain.cmPerUnit);
  root.add(brainRoot);
  const half = new THREE.Group();
  brainRoot.add(half);
  const mats = new Map();
  for (const l of LOBES) {
    const translucent = l === 'temporal';   // as in the brain level: the hippocampus shows through the temporal lobe
    const mat = phys(0xffffff, { r: 0.62, cc: 0.15, sh: 0.2, op: translucent ? 0.36 : 1, side: THREE.FrontSide });
    mat.vertexColors = true; mats.set(l, mat);
    half.add(mesh(`brain:${l}`, mat, translucent ? 2 : 0));
  }
  half.add(mesh('brain:lateral', phys(COL.groove, { r: 0.6, cc: 0, sh: 0 })), mesh('brain:central', phys(COL.groove, { r: 0.6, cc: 0, sh: 0 })));
  half.add(mesh('brain:cerebellum', phys(COL.cerebellum, { r: 0.65, cc: 0.1, sh: 0.2, side: THREE.DoubleSide })));
  half.add(mesh('brain:brainstem', phys(COL.brainstem, { r: 0.6, cc: 0.1, sh: 0.2 })));
  half.add(mesh('brain:hippocampus', phys(0xd9482a, { r: 0.45, cc: 0.3, sh: 0, em: COL.hippocampusEmissive, ei: 0.5 })));
  half.add(mesh('brain:entorhinal', phys(COL.entorhinal, { r: 0.45, cc: 0.4, sh: 0, em: COL.entorhinalEmissive, ei: 0.25 })));
  // the right hemisphere: the same geometry and materials, mirrored in z. The brainstem is one, on the midline (z 0): it is not mirrored.
  const other = new THREE.Group();
  other.scale.set(1, 1, -1);
  brainRoot.add(other);
  const mirrored = [];
  half.children.filter(m => m.name !== 'brain:brainstem').forEach(m => {
    const c = new THREE.Mesh(m.geometry, m.material); c.renderOrder = m.renderOrder; c.name = m.name;
    other.add(c); mirrored.push(c);
  });

  // ----- the eyes (6s26): the left eyeball and its mirror, at the middle of the globe. The globe is opaque (the skin is cut open over it, so it shows in the opening and, through the
  // translucent lids, behind them); the cornea is a clear, glossy dome in front of the iris. -----
  const { eye } = pkg.manifest.extra;
  const eyeRoot = new THREE.Group(); eyeRoot.position.set(...eye.at); root.add(eyeRoot);
  const globeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.42, metalness: 0 });
  const corneaMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.FrontSide });
  const globe = mesh('eye:globe', globeMat, 1), cornea = mesh('eye:cornea', corneaMat, 5);
  eyeRoot.add(globe, cornea);
  const eyeMirror = new THREE.Group(); eyeMirror.scale.set(1, 1, -1); root.add(eyeMirror);   // the right eye: the mirror in z about the midline (a negative scale: three.js flips the winding itself)
  const eyeOther = new THREE.Group(); eyeOther.position.set(...eye.at); eyeMirror.add(eyeOther);
  const mirroredEye = ['eye:globe', 'eye:cornea'].map(n => { const m = byName.get(n), c = new THREE.Mesh(m.geometry, m.material); c.name = n; c.renderOrder = m.renderOrder; eyeOther.add(c); return c; });

  // ----- the spinal cord -----
  const cord = mesh('cord', phys(CORD_COLOUR, { r: 0.55, cc: 0, sh: 0 }));
  root.add(cord);

  // ----- the skin: last -----
  // the depth pre-pass: a second mesh on the skin's geometry that writes depth and no colour (transparent: true only puts it in the transparent
  // list, after the opaque brain and cord, at renderOrder 9, just before the skin). It is not in any part: it is never picked, never tinted and
  // not faded. It is pushed a little back so the skin (LessEqual) always passes on the nearest surface, whatever the two shaders do to depth.
  // The skin's own opacity fades with the focus fade, but a depth-only mesh draws nothing, so it can never hide the brain.
  const skin = mesh('skin', skinMaterial(), 10);
  const depth = new THREE.Mesh(skin.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  depth.name = 'skin:depth'; depth.renderOrder = 9; depth.raycast = () => {};
  root.add(depth, skin);

  // ----- parts: the package lists the objects of each, in the order a click must try them -----
  const parts = pkg.manifest.parts.map(p => {
    const part = { id: p.id, name: p.name };
    if (p.body) part.body = p.body;
    part.sources = p.sources; part.text = p.text;
    part.objects = p.objects.map(n => { const o = byName.get(n); if (!o) throw new Error(`level ${pkg.manifest.id}: part ${p.id} names an object ${n} that is not in the package`); return o; });
    if (p.id === 'brain') part.objects.push(...mirrored);   // the other half is part of the brain too
    if (p.id === 'eyes') part.objects.push(...mirroredEye);   // and the other eye
    if (p.noFade) part.noFade = true;
    return part;
  });

  const api = { root, parts, update() {}, info: { manifest: pkg.manifest } };
  if (typeof window !== 'undefined' && import.meta.env && import.meta.env.DEV) window.__body = api;   // a hook for the browser checks
  return api;
}
