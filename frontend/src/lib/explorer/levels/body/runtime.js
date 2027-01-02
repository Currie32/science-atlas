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

// the brain's materials, as in levels/brain/runtime.js and the constants of kit/brain.js (body.test.js checks they agree; this file may not import kit/brain.js). The cortex's colour is in the package as vertex colours.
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
// the eyeball behind the lids, in linear RGB (6s56): between the sclera (kit/eye.js, about 0.9) and the skin's own tone round it
export const GLOBE_HIDDEN = [0.88, 0.73, 0.66];

// the skin: a translucent shell that is clearest face-on and a little deeper in colour and denser at the edge (seen edge-on, a thin layer of skin reads darker).
// 6s26: the face has its own colours, painted by position (FACE_COLOUR of kit/body.js, in the package as extra.faceColour): the vermilion of the lips (a darker red-brown with a soft border),
// the band of the brows (dark brown hair) and a little more colour on the cheeks. They change the colour only, not the opacity or the shape.
export const LIP_COLOUR = [0.30, 0.055, 0.045], BROW_COLOUR = [0.035, 0.016, 0.008], CHEEK_COLOUR = [0.47, 0.11, 0.07];   // (linear colour: the lips a darker red-brown than the skin, the brows dark brown)
// 6s50: the skin's own colours beyond the face, painted by position from extra.skinColours (kit/body.js skinColours: the places; the tints are shape, no source gives colours
// for this lit, see-through skin; linear colours). Opacity is unchanged.
export const AREOLA_COLOUR = [0.26, 0.040, 0.022], NIPPLE_COLOUR = [0.19, 0.028, 0.017];   // a muted red-brown, the nipple a little darker
export const NAIL_COLOUR = [0.58, 0.24, 0.22], LUNULA_COLOUR = [0.70, 0.45, 0.38], NAIL_EDGE_COLOUR = [0.66, 0.50, 0.40];   // a paler, pinker plate; the half moon; the free edge
// the soft patches by kind (0 knuckle, 1 elbow/knee/heel/toes, 2 palm/sole/fingertips, 3 inner arm): [colour, strength]
export const PATCH_TINTS = [[[0.30, 0.036, 0.022], 0.52], [[0.30, 0.040, 0.026], 0.45], [[0.54, 0.095, 0.065], 0.5], [[0.54, 0.21, 0.115], 0.42]];
const GROUPS = ['hand', 'arm', 'knee', 'foot'];

// the arrays of the shader: for each group a box (y from, y to, |z| from, |z| to) with its patches and nails, three vec4 each
function skinPlaces(sc) {
  const areola = sc ? sc.areola : [0, -1e4, 0, 1, 0, 0, 1, 1];
  const patch = [], nail = [], range = [], box = [];
  for (const g of GROUPS) {
    const p0 = patch.length / 3, n0 = nail.length / 3, lo = [1e4, 1e4], hi = [-1e4, -1e4];
    const grow = (p, r) => { for (let k = 0; k < 2; k++) { const v = k ? Math.abs(p[2]) : p[1]; lo[k] = Math.min(lo[k], v - r); hi[k] = Math.max(hi[k], v + r); } };
    for (const e of (sc && sc.patches[g]) || []) {
      const kind = e[0], [x, y, z, r] = e.slice(1, 5).map(v => v / 10), n = e.length > 5 ? e.slice(5, 8) : [0, 0, 0], q = e.length > 8 ? e.slice(8, 11).map(v => v / 10) : [x, y, z];   // (patches are in mm)
      patch.push(new THREE.Vector4(x, y, z, r), new THREE.Vector4(q[0], q[1], q[2], kind), new THREE.Vector4(n[0], n[1], n[2], 0));
      grow([x, y, z], 1.5 * r); grow(q, 1.5 * r);
    }
    for (const e of (sc && sc.nails[g]) || []) {
      const [x, y, z, dx, dy, dz, nx, ny, nz, hl, hw] = e;
      nail.push(new THREE.Vector4(x, y, z, hl), new THREE.Vector4(dx, dy, dz, hw), new THREE.Vector4(nx, ny, nz, 0));
      grow([x, y, z], hl + 0.6);
    }
    box.push(new THREE.Vector4(lo[0], hi[0], lo[1], hi[1]));
    range.push(new THREE.Vector4(p0, patch.length / 3, n0, nail.length / 3));
  }
  return { areola, patch, nail, range, box };
}

// a smooth value noise (no pattern, no freckles); the broad unevenness of tone is taken at the vertices, where it is nearly free
const NOISE_GLSL = `float skinHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float skinNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(skinHash(i), skinHash(i + vec3(1, 0, 0)), f.x), mix(skinHash(i + vec3(0, 1, 0)), skinHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(skinHash(i + vec3(0, 0, 1)), skinHash(i + vec3(1, 0, 1)), f.x), mix(skinHash(i + vec3(0, 1, 1)), skinHash(i + vec3(1)), f.x), f.y), f.z);
}`;
// the broad, very soft unevenness of tone (a few percent) and of redness, at a vertex
const TONE_GLSL = `vTone = vec2(0.16 * (skinNoise(position * 0.13) - 0.5) + 0.07 * (skinNoise(position * 0.32 + 17.0) - 0.5), 0.08 * (skinNoise(position * 0.21 + 41.0) - 0.5));`;

// the shader's part: skinNail is the weight of a nail here (it also makes the skin glossier there)
const PLACES_GLSL = (np, nn) => `
uniform vec4 uAreolaC, uAreolaN; uniform vec4 uPatch[${3 * np}]; uniform vec4 uNail[${3 * nn}]; uniform vec4 uRange[4], uBox[4];
uniform vec3 uAreola, uNipple, uNailCol, uLunula, uNailEdge; uniform vec4 uTint[4];
${NOISE_GLSL}
// the colours of the skin at a point pos (body cm); px is about the size of a pixel there
vec3 skinPaint(vec3 base, vec3 pos, float px, out float nailW) {
  nailW = 0.0;
  vec3 c = base * (1.0 + vTone.x);
  c.r *= 1.0 + vTone.y;
  vec3 p = vec3(pos.xy, abs(pos.z));   // the places are for the left side
  vec4 w = vec4(0.0);
  float plate = 0.0, lunula = 0.0, edge = 0.0;
  for (int g = 0; g < 4; g++) {
    vec4 b = uBox[g];
    if (p.y < b.x || p.y > b.y || p.z < b.z || p.z > b.w) continue;
    ivec4 r = ivec4(uRange[g] + 0.5);
    for (int i = r.x; i < r.y; i++) {
      vec4 a = uPatch[3 * i], e = uPatch[3 * i + 1]; vec3 n = uPatch[3 * i + 2].xyz;
      vec3 ab = e.xyz - a.xyz, q = p - a.xyz;
      float t = clamp(dot(q, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
      q -= ab * t;
      float k = 1.0 - smoothstep(0.3, 1.4, length(q) / a.w);   // (a soft fade over more than the radius: no outline)
      if (dot(n, n) > 0.5) k *= smoothstep(-0.7 * a.w, 0.15 * a.w, dot(q, n));
      int kind = int(e.w + 0.5);
      if (kind == 0) w.x = max(w.x, k); else if (kind == 1) w.y = max(w.y, k); else if (kind == 2) w.z = max(w.z, k); else w.w = max(w.w, k);
    }
    for (int i = r.z; i < r.w; i++) {
      vec4 o = uNail[3 * i], d = uNail[3 * i + 1]; vec3 n = uNail[3 * i + 2].xyz, q = p - o.xyz;
      float u = dot(q, d.xyz), h = dot(q, n), v = dot(q, cross(n, d.xyz)), hl = o.w, hw = d.w;
      if (abs(u) > hl + 0.3 || abs(v) > hw + 0.3 || h < -0.6 || h > 0.5) continue;   // the back of the digit only: the pad is far below
      float au = abs(u / hl), av = abs(v / hw), sd = (pow(au * au * au + av * av * av, 1.0 / 3.0) - 1.0) * min(hl, hw), aa = clamp(px, 0.015, 0.12);
      float k = (1.0 - smoothstep(-aa, aa, sd)) * smoothstep(-0.6, -0.45, h);
      if (k > plate) {
        plate = k;
        lunula = 1.0 - smoothstep(0.8, 1.15, length(vec2((u + hl) / (0.55 * hl), v / (0.7 * hw))));
        edge = smoothstep(-aa, aa, sd + 0.11) * smoothstep(0.35 * hl, 0.55 * hl, u);   // the thin pale free edge at the far end
      }
    }
  }
  c = mix(c, uTint[3].rgb, uTint[3].a * w.w);
  c = mix(c, uTint[1].rgb, uTint[1].a * w.y);
  c = mix(c, uTint[0].rgb, uTint[0].a * w.x);
  c = mix(c, uTint[2].rgb, uTint[2].a * w.z);
  if (plate > 0.0) {
    vec3 nc = mix(mix(uNailCol, uLunula, 0.7 * lunula), uNailEdge, 0.8 * edge);
    c = mix(c, nc, 0.9 * plate);
    nailW = plate;
  }
  // the areolae: an ellipse on the chest's own tangent plane, its border soft and irregular; the nipple darker
  vec3 q = p - uAreolaC.xyz;
  if (abs(q.y) < 2.5 && abs(q.z) < 3.0 && abs(q.x) < 3.0) {
    vec3 n = normalize(uAreolaN.xyz), e1 = normalize(cross(n, vec3(0.0, 1.0, 0.0))), e2 = cross(e1, n);
    vec2 a = vec2(dot(q, e1) / uAreolaC.w, dot(q, e2) / uAreolaN.w);
    float ragged = 0.22 * (skinNoise(pos * 3.1) - 0.5) + 0.12 * (skinNoise(pos * 8.0 + 5.0) - 0.5);
    float k = (1.0 - smoothstep(0.75, 1.15, length(a) + ragged)) * (1.0 - smoothstep(1.2, 2.0, abs(dot(q, n))));
    c = mix(c, uAreola, 0.92 * k);
    float nip = 1.0 - smoothstep(0.22, 0.42, length(vec2(dot(q, e1), dot(q, e2))));
    c = mix(c, uNipple, 0.85 * nip * k);
    c *= 1.0 + 0.3 * k * (skinNoise(pos * 6.0 + 9.0) - 0.5);   // the small bumps of the areola
  }
  return c;
}
`;

function skinMaterial(face, colours) {
  const m = new THREE.MeshStandardMaterial({ color: SKIN.colour, roughness: 0.55, metalness: 0, transparent: true, opacity: SKIN.opacity, depthWrite: false, depthFunc: THREE.LessEqualDepth, side: THREE.FrontSide });
  const rim = new THREE.Color(SKIN.rim);
  const fc = face || { mouth: { y: 0, half: 1, up: 0, down: 0 }, brow: { P: [[0, 0], [0, 1], [0, 2], [0, 3]], half: 0 }, cheek: [0, 0, 1, 1] };
  const places = skinPlaces(colours), np = Math.max(1, places.patch.length / 3), nn = Math.max(1, places.nail.length / 3);
  const linear = c => new THREE.Color().setRGB(...c), pad = (list, n) => list.length ? list : Array.from({ length: n }, () => new THREE.Vector4());
  m.onBeforeCompile = sh => {
    const a = places.areola;
    Object.assign(sh.uniforms, {
      uAreolaC: { value: new THREE.Vector4(a[0], a[1], a[2], a[6]) }, uAreolaN: { value: new THREE.Vector4(a[3], a[4], a[5], a[7]) },
      uPatch: { value: pad(places.patch, 3) }, uNail: { value: pad(places.nail, 3) }, uRange: { value: places.range }, uBox: { value: places.box },
      uAreola: { value: linear(AREOLA_COLOUR) }, uNipple: { value: linear(NIPPLE_COLOUR) }, uNailCol: { value: linear(NAIL_COLOUR) }, uLunula: { value: linear(LUNULA_COLOUR) }, uNailEdge: { value: linear(NAIL_EDGE_COLOUR) },
      uTint: { value: PATCH_TINTS.map(([c, s]) => { const l = linear(c); return new THREE.Vector4(l.r, l.g, l.b, s); }) },
    });
    sh.uniforms.uRim = { value: rim };
    sh.uniforms.uMouth = { value: new THREE.Vector4(fc.mouth.y, fc.mouth.half, fc.mouth.up, fc.mouth.down) };
    sh.uniforms.uBrow = { value: fc.brow.P.map(q => new THREE.Vector2(q[0], q[1])) };
    sh.uniforms.uBrowHalf = { value: fc.brow.half };
    sh.uniforms.uCheek = { value: new THREE.Vector4(...fc.cheek) };
    sh.uniforms.uLip = { value: new THREE.Color().setRGB(...LIP_COLOUR) };
    sh.uniforms.uBrowCol = { value: new THREE.Color().setRGB(...BROW_COLOUR) };
    sh.uniforms.uCheekCol = { value: new THREE.Color().setRGB(...CHEEK_COLOUR) };
    sh.vertexShader = sh.vertexShader.replace('void main() {', `varying vec3 vObj; varying vec2 vTone;\n${NOISE_GLSL}\nvoid main() {`).replace('#include <begin_vertex>', `#include <begin_vertex>\n      vObj = position;\n      ${TONE_GLSL}`);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform vec3 uRim; uniform vec4 uMouth, uCheek; uniform vec2 uBrow[4]; uniform float uBrowHalf; uniform vec3 uLip, uBrowCol, uCheekCol;
      varying vec3 vObj; varying vec2 vTone;
      ${PLACES_GLSL(np, nn)}
      void main() {
      float skinNail = 0.0;`).replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = skinPaint(diffuseColor.rgb, vObj, length(fwidth(vObj)), skinNail);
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
      }`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.24, skinNail);   // a nail is glossier than skin
      `).replace('#include <opaque_fragment>', `
      float rimK = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.6);
      outgoingLight = mix(outgoingLight, uRim, rimK * 0.75);
      diffuseColor.a = clamp(diffuseColor.a + rimK * 0.55, 0.0, 1.0);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `body-skin-rim-face-places-${np}-${nn}`;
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
    // What shows in the opening (the almond of kit/body.js EYE_OPEN, tested here by the same two circles) is the eye as it is, shaded by the lids toward its margins. Behind the lids (seen
    // only through the translucent skin) the globe is a pale ball, GLOBE_HIDDEN: a sclera reddened and dimmed by the tissue in front of it (6s56: the brown tint before it read as two brown
    // balls, the darkest thing in the face; untinted it is a bright white ball). The iris under a lid does not show through either: the hidden part has one colour and the softened shading
    // of a plain ball. The change is made under the rim of the lids (d from -0.03 to 0.05 cm), so the opening is as it was and there is no ring round it.
    const o = eye.open;
    globeMat.userData.hidden = { value: new THREE.Color().setRGB(...GLOBE_HIDDEN) };
    globeMat.onBeforeCompile = sh => {
      sh.uniforms.uOpenA = { value: new THREE.Vector4(o.y, o.z, o.a, o.tilt) };
      sh.uniforms.uOpenB = { value: new THREE.Vector3(o.hu, o.hl, o.scale) };
      sh.uniforms.uHidden = globeMat.userData.hidden;
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vLoc, vBall;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n      vLoc = position; vBall = normalMatrix * position;');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec4 uOpenA; uniform vec3 uOpenB, uHidden;\nvarying vec3 vLoc, vBall;\nvoid main() {\nfloat shows;').replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 q = vLoc / uOpenB.z;
        float dy = q.y - uOpenA.x, dz = q.z - uOpenA.y, ct = cos(uOpenA.w), st = sin(uOpenA.w);
        float u = dz * ct + dy * st, v = -dz * st + dy * ct;
        float Ru = (uOpenA.z * uOpenA.z + uOpenB.x * uOpenB.x) / (2.0 * uOpenB.x), Rl = (uOpenA.z * uOpenA.z + uOpenB.y * uOpenB.y) / (2.0 * uOpenB.y);
        float d = max(length(vec2(u, v - uOpenB.x + Ru)) - Ru, length(vec2(u, v + uOpenB.y - Rl)) - Rl);
        float front = smoothstep(-0.2, -0.6, q.x);
        float seen = (1.0 - smoothstep(-0.15, 0.1, d)) * front;
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.5, 0.34, 0.3), diffuseColor.rgb, seen);
        shows = (1.0 - smoothstep(-0.03, 0.05, d)) * front;
        diffuseColor.rgb = mix(uHidden, diffuseColor.rgb, shows);
      }`).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      normal = normalize(mix(normalize(mix(normalize(vBall), vec3(0.0, 0.0, 1.0), 0.55)), normal, shows));   // behind the lids a plain ball, turned part of the way to the eye of the viewer (the tissue scatters the light: no dark lower half, no line at the limbus)
      `);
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
  const skin = mesh('skin', skinMaterial(pkg.manifest.extra.faceColour, pkg.manifest.extra.skinColours), 10);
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

  // the skin (and its depth pass) can be switched off, so that what is inside is seen plain (the bar of the systems: engine/systems.js)
  const skinSwitch = { part: 'skin', show(on) { skin.visible = depth.visible = !!on; } };
  const api = { root, parts, skin: skinSwitch, update() {}, info: { manifest: pkg.manifest } };
  if (typeof window !== 'undefined' && import.meta.env && import.meta.env.DEV) window.__body = api;   // a hook for the browser checks
  return api;
}
