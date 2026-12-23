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
const COL = { groove: 0x7d6256, cerebellum: 0xb39d90, brainstem: 0xe2d2bb };
// the temporal lobe's colours with the package's alpha as a fourth value (new arrays: the package's are shared)
function rgba(geometry, alpha) {
  const c = geometry.attributes.color, out = new Float32Array(c.count * 4);
  for (let i = 0; i < c.count; i++) out.set([c.getX(i), c.getY(i), c.getZ(i), alpha[i]], i * 4);
  geometry.setAttribute('color', new THREE.BufferAttribute(out, 4));
}

export const CORD_COLOUR = 0xebdfc4;   // fresh spinal cord: white matter, a creamy white
export const SKIN = { colour: 0xa65a3c, opacity: 0.42, rim: 0x9c4a2a };

// the skin: a translucent shell that is clearest face-on and a little deeper in colour and denser at the edge (seen edge-on, a thin layer of skin reads darker).
// 6s26: the face has its own colours, painted by position (FACE_COLOUR of kit/body.js, in the package as extra.faceColour): the vermilion of the lips (a darker red-brown with a soft border),
// the band of the brows (dark brown hair) and a little more colour on the cheeks. They change the colour only, not the opacity or the shape.
export const LIP_COLOUR = [0.30, 0.055, 0.045], BROW_COLOUR = [0.035, 0.016, 0.008], CHEEK_COLOUR = [0.47, 0.11, 0.07];   // (linear colour: the lips a darker red-brown than the skin, the brows dark brown)
function skinMaterial(face) {
  const m = new THREE.MeshStandardMaterial({ color: SKIN.colour, roughness: 0.55, metalness: 0, transparent: true, opacity: SKIN.opacity, depthWrite: false, depthFunc: THREE.LessEqualDepth, side: THREE.FrontSide });
  const rim = new THREE.Color(SKIN.rim);
  const fc = face || { mouth: { y: 0, half: 1, up: 0, down: 0 }, brow: { P: [[0, 0], [0, 1], [0, 2], [0, 3]], half: 0 }, cheek: [0, 0, 1, 1] };
  m.onBeforeCompile = sh => {
    sh.uniforms.uRim = { value: rim };
    sh.uniforms.uMouth = { value: new THREE.Vector4(fc.mouth.y, fc.mouth.half, fc.mouth.up, fc.mouth.down) };
    sh.uniforms.uBrow = { value: fc.brow.P.map(q => new THREE.Vector2(q[0], q[1])) };
    sh.uniforms.uBrowHalf = { value: fc.brow.half };
    sh.uniforms.uCheek = { value: new THREE.Vector4(...fc.cheek) };
    sh.uniforms.uLip = { value: new THREE.Color().setRGB(...LIP_COLOUR) };
    sh.uniforms.uBrowCol = { value: new THREE.Color().setRGB(...BROW_COLOUR) };
    sh.uniforms.uCheekCol = { value: new THREE.Color().setRGB(...CHEEK_COLOUR) };
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vObj;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n      vObj = position;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform vec3 uRim; uniform vec4 uMouth, uCheek; uniform vec2 uBrow[4]; uniform float uBrowHalf; uniform vec3 uLip, uBrowCol, uCheekCol;
      varying vec3 vObj;
      void main() {`).replace('#include <color_fragment>', `#include <color_fragment>
      if (vObj.x < -5.0 && vObj.y > 150.0 && vObj.y < 168.0) {
        float az = abs(vObj.z), front = smoothstep(-5.0, -7.5, vObj.x);
        // the lips: a band round the line of the mouth, thinner toward the corners, with a soft border
        float tz = clamp(az / uMouth.y, 0.0, 1.0), taper = sqrt(max(0.0, 1.0 - tz * tz));
        float dy = vObj.y - uMouth.x, hh = dy > 0.0 ? uMouth.z : uMouth.w;
        float lip = (1.0 - smoothstep(0.55, 1.0, abs(dy) / max(0.02, hh * taper))) * (1.0 - smoothstep(0.8, 1.0, tz));
        diffuseColor.rgb = mix(diffuseColor.rgb, uLip, 0.8 * lip * front);
        // the brows: a band along a line from the inner end to the tail, narrower toward the tail
        float yc = az < uBrow[1].y ? mix(uBrow[0].x, uBrow[1].x, clamp((az - uBrow[0].y) / (uBrow[1].y - uBrow[0].y), 0.0, 1.0)) : az < uBrow[2].y ? mix(uBrow[1].x, uBrow[2].x, (az - uBrow[1].y) / (uBrow[2].y - uBrow[1].y)) : mix(uBrow[2].x, uBrow[3].x, clamp((az - uBrow[2].y) / (uBrow[3].y - uBrow[2].y), 0.0, 1.0));
        float along = smoothstep(uBrow[0].y - 0.3, uBrow[0].y + 0.5, az) * (1.0 - smoothstep(uBrow[3].y - 0.9, uBrow[3].y + 0.1, az));
        float hb = uBrowHalf * (1.0 - 0.45 * clamp((az - uBrow[0].y) / (uBrow[3].y - uBrow[0].y), 0.0, 1.0));
        float brow = (1.0 - smoothstep(0.25, 1.0, abs(vObj.y - yc) / hb)) * along;
        diffuseColor.rgb = mix(diffuseColor.rgb, uBrowCol, 0.7 * brow * front);
        // the cheeks: a faint flush
        vec2 q = vec2((vObj.y - uCheek.x) / uCheek.z, (az - uCheek.y) / uCheek.w);
        diffuseColor.rgb = mix(diffuseColor.rgb, uCheekCol, 0.22 * (1.0 - smoothstep(0.0, 1.0, length(q))) * front);
      }`).replace('#include <opaque_fragment>', `
      float rimK = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.6);
      outgoingLight = mix(outgoingLight, uRim, rimK * 0.75);
      diffuseColor.a = clamp(diffuseColor.a + rimK * 0.55, 0.0, 1.0);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'body-skin-rim-face';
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
    const translucent = l === 'temporal';   // as in the brain level: the hippocampus shows through a soft see-through part of the temporal lobe
    const mat = phys(0xffffff, { r: 0.62, cc: 0.15, sh: 0.2, side: THREE.DoubleSide });   // both sides: the window looks onto the inside of the medial face
    mat.vertexColors = true; mats.set(l, mat);
    const m = mesh(`brain:${l}`, mat, translucent ? 2 : 0);
    if (translucent) { mat.transparent = true; rgba(m.geometry, pkg.array('brain:temporalAlpha')); }
    half.add(m);
  }
  half.add(mesh('brain:lateral', phys(COL.groove, { r: 0.6, cc: 0, sh: 0 })), mesh('brain:central', phys(COL.groove, { r: 0.6, cc: 0, sh: 0 })));
  half.add(mesh('brain:cerebellum', phys(COL.cerebellum, { r: 0.65, cc: 0.1, sh: 0.2, side: THREE.DoubleSide })));
  const stemMat = phys(COL.brainstem, { r: 0.6, cc: 0.1, sh: 0.2 });
  stemMat.vertexColors = true;   // the grooves of the brainstem are darker (kit/brain.js), as at the brain level
  half.add(mesh('brain:brainstem', stemMat));
  // the hippocampus (the hippocampus level's own solid) and the entorhinal cortex: their colours are in the package as vertex colours
  for (const [name, r] of [['hippocampus', 0.46], ['entorhinal', 0.55]]) { const mat = phys(0xffffff, { r }); mat.vertexColors = true; half.add(mesh(`brain:${name}`, mat)); }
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
  const { eye } = pkg.manifest.extra, mirroredEye = [];   // (a package of before 6s26 has no eyes: the level is then drawn without them)
  if (eye) {
    const eyeRoot = new THREE.Group(); eyeRoot.position.set(...eye.at); root.add(eyeRoot);
    const globeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.42, metalness: 0 });
    // the part of the globe behind the lids is tinted and muted (as the brain is by the skin): only what shows in the opening (the almond of kit/body.js EYE_OPEN, tested here by the same two
    // circles) keeps the white of the sclera. The skin is translucent over the rest, which would otherwise read as a bright white ball.
    const o = eye.open;
    globeMat.onBeforeCompile = sh => {
      sh.uniforms.uOpenA = { value: new THREE.Vector4(o.y, o.z, o.a, o.tilt) };
      sh.uniforms.uOpenB = { value: new THREE.Vector3(o.hu, o.hl, o.scale) };
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vLoc;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n      vLoc = position;');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec4 uOpenA; uniform vec3 uOpenB;\nvarying vec3 vLoc;\nvoid main() {').replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 q = vLoc / uOpenB.z;
        float dy = q.y - uOpenA.x, dz = q.z - uOpenA.y, ct = cos(uOpenA.w), st = sin(uOpenA.w);
        float u = dz * ct + dy * st, v = -dz * st + dy * ct;
        float Ru = (uOpenA.z * uOpenA.z + uOpenB.x * uOpenB.x) / (2.0 * uOpenB.x), Rl = (uOpenA.z * uOpenA.z + uOpenB.y * uOpenB.y) / (2.0 * uOpenB.y);
        float d = max(length(vec2(u, v - uOpenB.x + Ru)) - Ru, length(vec2(u, v + uOpenB.y - Rl)) - Rl);
        float seen = (1.0 - smoothstep(-0.15, 0.1, d)) * smoothstep(-0.2, -0.6, q.x);
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.5, 0.34, 0.3), diffuseColor.rgb, seen);
      }`);
    };
    globeMat.customProgramCacheKey = () => 'body-eye-globe';
    const corneaMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.FrontSide });
    const lidMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: 0 });   // (moist: the margins, the tear lake and the caruncle, 6s47)
    const globe = mesh('eye:globe', globeMat, 1), cornea = mesh('eye:cornea', corneaMat, 5), lids = mesh('eye:lids', lidMat, 1);
    eyeRoot.add(globe, cornea, lids);
    const eyeMirror = new THREE.Group(); eyeMirror.scale.set(1, 1, -1); root.add(eyeMirror);   // the right eye: the mirror in z about the midline (a negative scale: three.js flips the winding itself)
    const eyeOther = new THREE.Group(); eyeOther.position.set(...eye.at); eyeMirror.add(eyeOther);
    mirroredEye.push(...['eye:globe', 'eye:cornea', 'eye:lids'].map(n => { const m = byName.get(n), c = new THREE.Mesh(m.geometry, m.material); c.name = n; c.renderOrder = m.renderOrder; eyeOther.add(c); return c; }));
  }

  // ----- the spinal cord -----
  const cord = mesh('cord', phys(CORD_COLOUR, { r: 0.55, cc: 0, sh: 0 }));
  root.add(cord);

  // ----- the skin: last -----
  // the depth pre-pass: a second mesh on the skin's geometry that writes depth and no colour (transparent: true only puts it in the transparent
  // list, after the opaque brain and cord, at renderOrder 9, just before the skin). It is not in any part: it is never picked, never tinted and
  // not faded. It is pushed a little back so the skin (LessEqual) always passes on the nearest surface, whatever the two shaders do to depth.
  // The skin's own opacity fades with the focus fade, but a depth-only mesh draws nothing, so it can never hide the brain.
  const skin = mesh('skin', skinMaterial(pkg.manifest.extra.faceColour), 10);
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
