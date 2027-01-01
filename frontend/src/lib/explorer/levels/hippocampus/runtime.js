// The hippocampus level in the browser: builds the three.js objects from the decoded package (levels/hippocampus/bake.js
// made the buffers) and keeps the animation. build(ctx, pkg, place) has the same shape as every place's build():
// it returns { root, parts, update, setLook, look, info }. Nothing here generates geometry: it must not import the kit's
// hippocampus generators, tube.js or rng.js (the bundle check in the build looks for them).
//
// pkg = { manifest, buffers, geometry(name), texture(name), array(name) }; its typed arrays are shared by every build of
// the level, so nothing here may change them.
//
// The solid turns in step 1 (about a vertical axis through the CA1 anchor, which stays put) to show it from the side and
// above; steps 2 to 5 turn it back to face the camera, with the posterior half cut away.
import * as THREE from 'three';
import { phys } from '../../kit/materials.js';
import { InstSet } from '../../kit/instances.js';

// set a part's material opacity in a way the engine's own fading keeps (it rewrites opacity from userData._op0 every frame)
function setFade(mat, o) {
  const u = mat.userData; u._op0 = o; u._tr0 = o < 0.999; u._dw0 = o >= 0.999;
  if (u._f === undefined) u._f = 1;   // the engine starts its fade from 1; without this it would work from NaN
  mat.opacity = o; mat.transparent = o < 0.999; mat.depthWrite = o >= 0.999;
}

// highlight overlay material: invisible until the engine tints it (hover, selection, step highlight), then it lightly tints the
// tissue between the cells, which are drawn over it, and fades out towards the shape's edges (its softMask)
export const GLOW_MAX = 0.3;
function glow(color, mask, k = 1) {
  const m = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1, metalness: 0, transparent: true, opacity: 0, depthWrite: false, envMapIntensity: 0 });
  const tint = new THREE.Color(color);
  const map = new THREE.DataTexture(mask.data, mask.width, mask.height, THREE.RedFormat);
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true;
  const box = new THREE.Vector4(mask.x0, mask.y0, mask.width * mask.step, mask.height * mask.step);
  m.onBeforeCompile = sh => {
    sh.uniforms.uTint = { value: tint }; sh.uniforms.uMask = { value: map }; sh.uniforms.uBox = { value: box };
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform vec4 uBox;\nvarying vec2 vMask;\nvoid main() {\n  vMask = (position.xy - uBox.xy) / uBox.zw;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 uTint;\nuniform sampler2D uMask;\nvarying vec2 vMask;\nvoid main() {').replace('#include <opaque_fragment>', `
      float glw = dot(totalEmissiveRadiance, vec3(0.3333)) * ${(k * 4.5).toFixed(2)};
      vec3 gc_ = totalEmissiveRadiance / max(1e-4, max(max(totalEmissiveRadiance.r, totalEmissiveRadiance.g), totalEmissiveRadiance.b));
      gl_FragColor = vec4(mix(gc_, uTint, 0.6), clamp(glw, 0.0, ${GLOW_MAX.toFixed(2)}) * smoothstep(0.0, 1.0, texture2D(uMask, vMask).r));`);
  };
  return m;
}

// The overlay shapes in the package are flat polygons. For each, a small picture of how far inside the shape every point is (0 at
// the edge and outside, 255 at SOFT inside, or at 0.6 of the shape's own half width where it is thinner), which the highlight reads,
// so that it fades in from the edge and has no ruled line. Pure: the package's arrays are only read.
const SOFT = 0.14;   // units, about 170 µm
export function softMask(geo, soft = SOFT) {
  const pos = geo.attributes.position.array, idx = geo.index.array;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, area = 0;
  for (let i = 0; i < pos.length; i += 3) { x0 = Math.min(x0, pos[i]); x1 = Math.max(x1, pos[i]); y0 = Math.min(y0, pos[i + 1]); y1 = Math.max(y1, pos[i + 1]); }
  // the outline: the edges that belong to one triangle only
  const seen = new Map();
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
    area += Math.abs((pos[b * 3] - pos[a * 3]) * (pos[c * 3 + 1] - pos[a * 3 + 1]) - (pos[c * 3] - pos[a * 3]) * (pos[b * 3 + 1] - pos[a * 3 + 1])) / 2;
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const key = u < v ? u * 65536 + v : v * 65536 + u;
      if (seen.has(key)) seen.delete(key); else seen.set(key, [u, v]);
    }
  }
  const edges = [...seen.values()];
  let length = 0;
  for (const [a, b] of edges) length += Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1]);
  const fade = Math.max(0.012, Math.min(soft, 0.6 * 2 * area / length));
  const step = Math.max(0.008, Math.min(0.04, fade * 0.35), (x1 - x0) / 1000, (y1 - y0) / 1000);
  const width = Math.ceil((x1 - x0) / step) + 2, height = Math.ceil((y1 - y0) / step) + 2;
  x0 -= step; y0 -= step;
  // the pixel centres inside the outline (crossings along each row), and their distance to it
  const inside = new Uint8Array(width * height), dist = new Float32Array(width * height).fill(1e9);
  const X = i => x0 + (i + 0.5) * step, Y = j => y0 + (j + 0.5) * step;
  for (let j = 0; j < height; j++) {
    const y = Y(j) + 1e-6, xs = [];
    for (const [a, b] of edges) {
      const ya = pos[a * 3 + 1], yb = pos[b * 3 + 1];
      if ((ya > y) !== (yb > y)) xs.push(pos[a * 3] + (pos[b * 3] - pos[a * 3]) * (y - ya) / (yb - ya));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - x0) / step - 0.5)); i < width && X(i) < xs[k + 1]; i++) inside[j * width + i] = 1;
  }
  for (const [a, b] of edges) {   // exact distances in a band of a few pixels round every edge
    const ax = pos[a * 3], ay = pos[a * 3 + 1], dx = pos[b * 3] - ax, dy = pos[b * 3 + 1] - ay, l2 = dx * dx + dy * dy || 1, reach = fade + step;
    for (let j = Math.max(0, Math.floor((Math.min(ay, ay + dy) - reach - y0) / step)); j < height && Y(j) <= Math.max(ay, ay + dy) + reach; j++) {
      for (let i = Math.max(0, Math.floor((Math.min(ax, ax + dx) - reach - x0) / step)); i < width && X(i) <= Math.max(ax, ax + dx) + reach; i++) {
        const px = X(i) - ax, py = Y(j) - ay, t = Math.min(1, Math.max(0, (px * dx + py * dy) / l2));
        dist[j * width + i] = Math.min(dist[j * width + i], Math.hypot(px - dx * t, py - dy * t));
      }
    }
  }
  const data = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i++) data[i] = inside[i] ? Math.round(255 * Math.min(1, dist[i] / fade)) : 0;
  return { data, width, height, x0, y0, step, fade };
}

// ---------- the grain of the tissue, in the shaders ----------
// smooth value noise on the cut face (object space, so it turns with the organ); `fine` fades a scale out when it is smaller
// than about two pixels, so it never shimmers
const NOISE_GLSL = `
float hpHash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float hpNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hpHash(i), hpHash(i + vec2(1.0, 0.0)), f.x), mix(hpHash(i + vec2(0.0, 1.0)), hpHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float hpGrain(vec2 p, float per) {   // noise of \`per\` cells per unit, centred on 0, or nothing when too small to see
  float px = length(fwidth(p)) * per;
  vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * p * per;   // turned, so that the grid of the noise does not show as squares
  return (0.6 * hpNoise(q) + 0.4 * hpNoise(mat2(0.54, 0.84, -0.84, 0.54) * q * 1.37 + 7.1) - 0.5) * 1.25 * (1.0 - smoothstep(0.35, 0.9, px));
}`;
const withPlace = sh => {
  sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec2 vCut;\nvoid main() {\n  vCut = position.xy;');
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying vec2 vCut;\n${NOISE_GLSL}\nvoid main() {`);
};
// close to, the painted cut face shows the grain of its neuropil (dendrites, small vessels, glia), about 10 to 30 µm across
function grainy(mat) {
  mat.onBeforeCompile = sh => {
    withPlace(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb *= 1.0 + 0.2 * hpGrain(vCut, 34.0) + 0.14 * hpGrain(vCut + 3.1, 80.0) + 0.1 * hpGrain(vCut + 7.7, 12.0);`);
  };
  return mat;
}

// The moist surface of the fresh tissue. A wet cut face is uneven, so it shows small broken glints, not one white field: a soft
// sheen whose strength wanders with the tissue's grain, and specks where a tilted spot of the surface catches the light. It is added
// as a screen blend (s + d (1 - s)), which can never turn a pixel of the face white.
export const SHEEN_MAX = 0.3;
function moist() {
  const uOpacity = { value: 1 };
  const m = new THREE.ShaderMaterial({
    uniforms: { uOpacity },
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor,
    vertexShader: `
      varying vec2 vCut; varying vec3 vAx, vAy, vN, vView;
      void main() {
        vCut = position.xy;
        vAx = normalize(normalMatrix * vec3(1.0, 0.0, 0.0)); vAy = normalize(normalMatrix * vec3(0.0, 1.0, 0.0)); vN = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
        vec4 mv = modelViewMatrix * vec4(position, 1.0); vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vCut; varying vec3 vAx, vAy, vN, vView;
      ${NOISE_GLSL}
      float hump(vec2 p) { return hpNoise(p) + 0.5 * hpNoise(p * 2.3 + 17.0); }
      void main() {
        float px = length(fwidth(vCut)), e = 0.25;
        vec2 slope = vec2(0.0);
        for (int k = 0; k < 2; k++) {   // bumps about 60 and 25 µm across
          float per = k == 0 ? 17.0 : 45.0, keep = 1.0 - smoothstep(0.3, 0.8, px * per * 2.3);
          vec2 q = vCut * per + float(k) * 11.3;
          float h = hump(q);
          slope += keep * 0.42 * vec2(hump(q + vec2(e, 0.0)) - h, hump(q + vec2(0.0, e)) - h) / e;
        }
        vec3 n = normalize(vN + vAx * slope.x + vAy * slope.y);
        vec3 half_ = normalize(normalize(vec3(-0.35, 0.55, 0.75)) + normalize(vView));
        float glint = pow(max(dot(n, half_), 0.0), 220.0);
        // the broad part of the light: a soft patch, uneven over a few tenths of a millimetre
        float wet = 0.55 + 0.9 * hpNoise(vCut * 1.4 + 4.0);
        float soft = pow(max(dot(vN, half_), 0.0), 6.0);
        float cluster = smoothstep(0.38, 0.72, hpNoise(vCut * 3.1 + 9.0));
        // break each glint into small specks, where they are big enough to see
        float fine = 1.0 - smoothstep(0.3, 0.8, px * 110.0);
        glint *= mix(0.5, smoothstep(0.42, 0.72, hpNoise(vCut * 110.0 + 2.0)) * 1.6, fine);
        float s = min(0.45 * glint * cluster * wet + 0.09 * soft * wet, ${SHEEN_MAX.toFixed(2)});
        gl_FragColor = vec4(vec3(1.0, 0.99, 0.97) * s * uOpacity, uOpacity);
      }`,
  });
  m.onBeforeRender = () => { uOpacity.value = m.opacity; };
  return m;
}

// ---------- the solid organ's surface ----------
// The painted skin (the package's `skin` picture: the white sheet of fibres with the grey showing through, the vessels, the teeth)
// is laid on by the meshes' uv. A wet organ shows many small broken glints, not one hard one: the surface's normals follow the
// skin's own relief and a finer grain in the organ's space, and its roughness wanders, so that the light breaks up.
const NOISE3_GLSL = `
float hoHash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.7, 0.4)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hoNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hoHash(i), hoHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hoHash(i + vec3(0.0, 1.0, 0.0)), hoHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hoHash(i + vec3(0.0, 0.0, 1.0)), hoHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hoHash(i + vec3(0.0, 1.0, 1.0)), hoHash(i + vec3(1.0)), f.x), f.y), f.z);
}`;
const BUMP = -0.09;
function skinMaterial(map) {
  const mat = phys(0xffffff, { r: 0.44 });
  mat.map = map; mat.bumpMap = map; mat.bumpScale = BUMP;
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vOrg;\nvoid main() {\n  vOrg = position;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying vec3 vOrg;\n${NOISE3_GLSL}\nvoid main() {`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {   // the grain of the wet surface, about 0.3 mm and 80 µm across, left out where it is smaller than a few pixels
        float px = length(fwidth(vOrg));
        float h = hoNoise(vOrg * 4.0) * (1.0 - smoothstep(0.08, 0.2, px)) * 0.045 + hoNoise(vOrg * 13.0) * (1.0 - smoothstep(0.02, 0.06, px)) * 0.012;
        normal = perturbNormalArb(-vViewPosition, normal, vec2(dFdx(h), dFdy(h)), faceDirection);
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor + 0.3 * (hoNoise(vOrg * 1.3 + 5.0) - 0.5), 0.3, 1.0);');
  };
  return mat;
}
// the fimbria's fibres run along it: fine streaks from the uv (along the band in units, round it 0 to 1)
function bandMaterial() {
  const mat = phys(0xebe2d0, { r: 0.42 });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec2 vBand;\nvoid main() {\n  vBand = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying vec2 vBand;\n${NOISE_GLSL}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float c_ = cos(vBand.y * 6.28318), s_ = sin(vBand.y * 6.28318), a_ = vBand.x;
        float k_ = 1.0 - smoothstep(0.25, 0.8, fwidth(vBand.y) * 60.0);
        float n_ = hpNoise(vec2(a_ * 0.55 + c_ * 0.4, s_ * 9.0 + c_ * 4.0)) - 0.5 + k_ * 0.8 * (hpNoise(vec2(a_ * 1.1, c_ * 23.0 + s_ * 7.0)) - 0.5);
        diffuseColor.rgb *= 1.0 + 0.3 * n_ - 0.1 * (hpNoise(vec2(a_ * 0.3, s_ * 2.0)) - 0.3);
        diffuseColor.gb *= 1.0 - 0.05 * max(0.0, -n_);
      }`);
  };
  return mat;
}

// ---------- the cell bodies ----------
const SPR_TEXELS = 64;   // the width in texels of one shape of the atlas
// One quad per cell, with its picture out of a 2 x 2 atlas of four shapes, mirrored or not (eight looks). The picture's red channel is
// how pale the spot is (1 the nucleus, 0 the nucleolus): the cell's colour runs from its pale tone to that tone times uDark (cytoplasm,
// chromatin). uDark is shared by all kinds and follows the stain.
function cellMaterial(map, uDark) {
  const mat = new THREE.MeshBasicMaterial({ map, alphaTest: 0.02, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: 0xffffff });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uDark = uDark;
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying float vShape;\nvoid main() {\n  vShape = float(gl_InstanceID % 8);');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 uDark;\nvarying float vShape;\nvoid main() {')
      .replace('#include <map_fragment>', `
      {
        float v_ = floor(vShape + 0.5), tile = mod(v_, 4.0);
        vec2 at_ = vMapUv;
        if (v_ > 3.5) at_.x = 1.0 - at_.x;
        vec4 tex_ = texture2D(map, (at_ + vec2(mod(tile, 2.0), floor(tile / 2.0))) * 0.5);
        // from far off a cell is a pixel or less: keep it a crisp dark dot, as a stained section shows, not a faint smear
        float far_ = smoothstep(1.5, 8.0, length(fwidth(vMapUv)) * ${(SPR_TEXELS).toFixed(1)});
        diffuseColor.rgb *= mix(uDark, vec3(1.0), tex_.r * (1.0 - 0.3 * far_));
        diffuseColor.a *= mix(tex_.a, min(1.0, tex_.a * 1.7), far_);
      }`);
  };
  return mat;
}
// the cytoplasm and chromatin of each look, as a multiplier of the cell's tone
const CELL_DARK = { nissl: 0x62509a, natural: 0xd5c4c0 };

// ---------- the fibre bundles ----------
// The package holds each fibre as a tube of one radius. Here each is made uneven (swellings along it, thicker and thinner
// fibres) and thinned and faded at both ends, so a bundle ends as fibres that fade into the layer, not as a cut. The positions stay
// the package's (its picking trees hold for them): the thickness is a factor per vertex (aThick), applied by the vertex shader.
const ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function unevenFibres(geo, { count, points, sides }) {
  const ring = sides + 1, thickness = new Float32Array(count * points * ring), col = new Float32Array(count * points * ring * 4);
  for (let f = 0; f < count; f++) {
    const thick = 0.65 + 0.8 * ((f * 0.618) % 1), p1 = f * 2.399, p2 = f * 5.17;
    for (let i = 0; i < points; i++) {
      const u = i / (points - 1), end = ramp(0, 0.06, u) * ramp(0, 0.09, 1 - u);
      const bead = 1 + 0.34 * Math.sin(u * 61 + p1) * Math.sin(u * 23 + p2) + 0.18 * Math.sin(u * 137 + p2);
      for (let j = 0; j < ring; j++) {
        const v = (f * points + i) * ring + j;
        thickness[v] = thick * bead * (0.45 + 0.55 * end);
        col.set([1, 1, 1, 0.17 + 0.83 * end], v * 4);
      }
    }
  }
  geo.setAttribute('aThick', new THREE.BufferAttribute(thickness, 1));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  return geo;
}
function fibreMaterial(color, radius) {
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.6, transparent: true, opacity: 0.8, depthWrite: false, vertexColors: true });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uRadius = { value: radius };
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute float aThick;\nuniform float uRadius;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normal * uRadius * (aThick - 1.0);');
  };
  return mat;
}

// the colour of each highlight overlay (the shapes are in the package)
const OVER_COLOURS = {
  alveus: 0xb8ae92, so: 0x9d7fd0, sr: 0xe6b84a, slm: 0x4aa8c8, sub: 0xf0a24a, ca1: 0xe8606a, ca2: 0xe0904a, ca3: 0xc84a96,
  dml: 0x4aa88a, gcl: 0x2f8a6c, hilus: 0x7ec8a8, entorhinal: 0x2f9c8c, sulcus: 0xe0a0b0, fimbria: 0xb8ae92,
};

// step 1 turns the solid: yaw about the vertical (head to the left), then pitch (top towards the camera)
const YAW = -1.5, PITCH = 0.55;

// (clone() leaves the shader hook behind)
const sameShader = mat => { const m = mat.clone(); m.onBeforeCompile = mat.onBeforeCompile; return m; };

export function build(ctx, pkg, place) {
  const { z: Z, cellKinds, cellTone, cellScale, fibreTube, fibres, pulseOrder } = pkg.manifest.extra;
  const root = new THREE.Group();
  const S = new THREE.Group();       // everything that turns in step 1
  root.add(S);
  const byName = new Map();          // package object name -> three.js object (the parts' `objects` are resolved from here)
  const mesh = (name, geo, mat) => { const m = new THREE.Mesh(geo, mat); byName.set(name, m); return m; };
  const tex = (name, aniso) => {
    const t = pkg.texture(name);
    const x = new THREE.DataTexture(t.data, t.width, t.height, THREE.RGBAFormat);
    x.colorSpace = THREE.SRGBColorSpace; x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true;
    if (aniso) x.anisotropy = aniso;
    x.needsUpdate = true;
    return x;
  };

  // ----- the solid organ -----
  const skin = tex('skin', 8);
  skin.wrapT = THREE.RepeatWrapping;   // round the outline
  const organMat = skinMaterial(skin), fimMat = bandMaterial();
  const ant = new THREE.Group(), post = new THREE.Group();
  for (const rec of pkg.manifest.meshes) {
    if (!rec.name.startsWith('organ:')) continue;
    const m = mesh(rec.name, pkg.geometry(rec.name), sameShader(organMat));
    m.userData = { ...rec.userData };
    ((m.userData.seg === 'bodyP' || m.userData.seg === 'tail') ? post : ant).add(m);
  }
  const fimAnt = mesh('fimbria:ant', pkg.geometry('fimbria:ant'), sameShader(fimMat)), fimPost = mesh('fimbria:post', pkg.geometry('fimbria:post'), sameShader(fimMat));
  ant.add(fimAnt); post.add(fimPost);
  const vesselMat = phys(0x7d302f, { r: 0.35 });
  post.add(mesh('vessels', pkg.geometry('vessels'), vesselMat));
  S.add(ant, post);
  // the gyrus's and the dentate gyrus's stretches are parts of their own too, and the engine's tint of a part not named by the step
  // would take away the step's tint of the head, body or tail they also belong to, leaving a step of brightness with a ruled edge
  // along the white sheet. So a stretch with no tint of its own takes that of the white sheet beside it.
  for (const [name, m] of byName) {
    if (!name.startsWith('organ:') || m.userData.arc === 'alveus') continue;
    const lead = byName.get(`organ:${m.userData.seg}:alveus`).material;
    m.onBeforeRender = () => {
      if (m.material.emissiveIntensity > 0) return;
      m.material.emissive.copy(lead.emissive); m.material.emissiveIntensity = lead.emissiveIntensity;
    };
  }
  const postMats = [];
  post.traverse(o => { if (o.isMesh) postMats.push(o.material); });

  // ----- the cut face: the painted section, unlit like a slide under a microscope. The natural look is the base;
  // the stained look lies over it and fades in. -----
  const matNat = grainy(new THREE.MeshBasicMaterial({ map: tex('face:natural', 4), side: THREE.DoubleSide }));
  const matNis = grainy(new THREE.MeshBasicMaterial({ map: tex('face:nissl', 4), side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false }));
  S.add(mesh('face:nat', pkg.geometry('face:nat'), matNat), mesh('face:nis', pkg.geometry('face:nis'), matNis), mesh('oval:nat', pkg.geometry('oval:nat'), matNat), mesh('oval:nis', pkg.geometry('oval:nis'), matNis));
  for (const k of ['face:nis', 'oval:nis']) byName.get(k).renderOrder = -4;   // under the highlights while it fades in
  // the moist sheen of the natural look: a black layer that adds only its specular reflection
  const sheenMat = moist();
  S.add(mesh('sheen', pkg.geometry('sheen'), sheenMat));
  byName.get('sheen').renderOrder = -1;

  // ----- cell bodies (instanced sprites): the package holds [x, y, size, rotation, shade] per cell -----
  const quad = new THREE.PlaneGeometry(1, 1);
  const cellSets = {};
  const uDark = { value: new THREE.Color(CELL_DARK.nissl) };
  for (const k of cellKinds) {
    const a = pkg.array(`cells:${k}`), n = a.length / 5;
    const t = tex(`sprite:${k}`);
    t.colorSpace = THREE.NoColorSpace;   // the picture holds how pale each spot is, not a colour
    const set = new InstSet(quad, cellMaterial(t, uDark), n, 14);
    for (let i = 0; i < n; i++) { const s = a[i * 5 + 2] * cellScale[k]; set.set(i, a[i * 5], a[i * 5 + 1], Z.cell + (k === 'glia' ? -0.001 : 0), s, s, 1, 0, 0, a[i * 5 + 3]); }
    set.flush(); S.add(set.mesh);
    set.mesh.raycast = () => {};   // tens of thousands of instances: ray tests (hover, labels) would cost far too much; the overlays and the cut face take the clicks
    cellSets[k] = { set, a, n };
    byName.set(`cells:${k}`, set.mesh);
  }
  const cA = new THREE.Color(), cB = new THREE.Color(), cC = new THREE.Color();
  let toned = -1;
  function toneCells(mix) {   // 0 natural .. 1 stained (quantised, so a fade does not rewrite every cell on every frame)
    const q = Math.round(mix * 12) / 12;
    if (q === toned) return;
    toned = q;
    uDark.value.set(CELL_DARK.natural).lerp(cC.set(CELL_DARK.nissl), q);
    for (const [k, { set, a, n }] of Object.entries(cellSets)) {
      cA.set(cellTone.natural[k]); cB.set(cellTone.nissl[k]); cC.copy(cA).lerp(cB, q);
      for (let i = 0; i < n; i++) set.mesh.setColorAt(i, cA.copy(cC).multiplyScalar(a[i * 5 + 4]));
      set.flush();
    }
  }
  toneCells(1);

  // ----- highlight overlays (invisible until highlighted; they carry the parts' names and clicks) -----
  for (const [key, color] of Object.entries(OVER_COLOURS)) {
    const geo = pkg.geometry(`over:${key}`);
    const m = mesh(`over:${key}`, geo, glow(color, softMask(geo)));
    if (key !== 'fimbria') m.renderOrder = -2;   // drawn before the cells, so the tint lies between them
    S.add(m);
  }

  // ----- fibre pathways -----
  const fibreData = {}, color = {};
  for (const f of fibres) {
    const m = mesh(`fibre:${f.id}`, unevenFibres(pkg.geometry(`fibre:${f.id}`), { ...fibreTube, count: f.count, points: f.points }), fibreMaterial(f.color, fibreTube.radius)); m.visible = false; S.add(m);
    const a = pkg.array(`fibreSamples:${f.id}`), list = [];
    for (let i = 0; i < f.count; i++) { const pts = []; for (let j = 0; j < f.points; j++) { const o = (i * f.points + j) * 3; pts.push({ x: a[o], y: a[o + 1] }); } list.push(pts); }
    fibreData[f.id] = list; color[f.id] = f.color;
  }
  // signals running along the fibres (instanced beads)
  const NP = 22;
  const beads = new InstSet(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }), NP * pulseOrder.length, 14);
  pulseOrder.forEach((id, k) => { for (let j = 0; j < NP; j++) beads.color(k * NP + j, new THREE.Color(color[id]).lerp(new THREE.Color(0xffffff), 0.55).getHex()); });
  beads.flush(); S.add(beads.mesh);
  const beadPick = pulseOrder.map(id => Array.from({ length: NP }, (_, j) => ({ f: (j * 5 + 3) % fibreData[id].length, d: (j / NP) * 1.1 })));

  // ----- the slice marker (visible while the organ is whole) -----
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xe8a838, transparent: true, opacity: 0, depthTest: true });
  const ring = mesh('ring', pkg.geometry('ring'), ringMat); ring.visible = false; S.add(ring);

  // ----- parts: the package lists the objects of each, in the order a click must try them -----
  const parts = pkg.manifest.parts.map(p => {
    const part = { id: p.id, name: p.name };
    if (p.body) part.body = p.body;
    part.sources = p.sources; part.text = p.text;
    part.objects = p.objects.map(n => { const o = byName.get(n); if (!o) throw new Error(`level ${pkg.manifest.id}: part ${p.id} names an object ${n} that is not in the package`); return o; });
    if (p.noFade) part.noFade = true;
    return part;
  });

  // ----- the look: stained or natural -----
  // In the first moments of step 2 the cut face is shown as it looks fresh, then it is stained (a fade). A place that
  // offers `looks` can be set by hand; that overrides the sequence.
  let stain = 1, stainGoal = 1, manualLook = false;
  function setLook(name) {
    if (name !== 'nissl' && name !== 'natural') return;
    manualLook = true; stainGoal = stain = name === 'nissl' ? 1 : 0; applyStain();
  }
  function applyStain() {
    setFade(matNis, stain);
    sheenMat.opacity = 1 - stain;
    sheenMat.visible = stain < 0.99;
    toneCells(stain);
  }
  applyStain();

  // ----- animation -----
  let po = 0, fibreOp = 0, turn = 0, born = -1, stepSeen = -1, stepAt = 0, wall = 0, lastClock = -1;
  const approach = (v, goal, d) => (v < goal ? Math.min(goal, v + d) : Math.max(goal, v - d));
  const qTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(PITCH, YAW, 0, 'XYZ')), qId = new THREE.Quaternion();
  const pivot = new THREE.Vector3(place.points.ca1Anchor[0], place.points.ca1Anchor[1], 0);
  const ease = x => x * x * (3 - 2 * x);
  function update(t, dt, state) {
    const si = state ? state.stepIndex : 0;
    // animations follow the real clock (not the frame time), so they take the same time on a slow screen
    const clock = typeof performance !== 'undefined' ? performance.now() / 1000 : wall;
    const d = lastClock < 0 ? 0 : Math.min(0.5, Math.max(0, clock - lastClock));
    lastClock = clock;
    wall += d;
    if (si !== stepSeen) { stepSeen = si; stepAt = wall; }
    // the first moments in the place show the slice head-on (as the zoom in from the brain arrives); then the solid turns and is whole
    const live = wall - (born < 0 ? (born = wall, 0) : born) > 1.4 || si !== 0;
    const whole = si === 0 && live;
    po = approach(po, whole ? 1 : 0, d * 0.9);
    turn = approach(turn, whole ? 1 : 0, d * 0.9);
    S.quaternion.copy(qId).slerp(qTurn, ease(turn));
    S.position.copy(pivot).sub(pivot.clone().applyQuaternion(S.quaternion));
    S.updateMatrixWorld(true);
    post.visible = po > 0.01;
    for (const m of postMats) setFade(m, po);
    ring.visible = po > 0.4 && si === 0; ringMat.opacity = ring.visible ? Math.min(1, (po - 0.4) * 2) : 0;
    // staining: in step 2 the fresh cut face first, then the stain; every other step shows the stained section
    if (!manualLook) {
      stainGoal = si === 1 ? (wall - stepAt > 2.2 ? 1 : 0) : 1;
      const was = stain;
      stain = approach(stain, stainGoal, d * 0.7);
      if (stain !== was) applyStain();
    }
    // the fibres appear in the circuit step (and stay faint in the last one)
    const fGoal = si === 3 ? 1 : si === 4 ? 0.4 : 0;
    fibreOp = approach(fibreOp, fGoal, d * 1.2);
    for (const id of pulseOrder) { const m = byName.get(`fibre:${id}`); m.visible = fibreOp > 0.01; setFade(m.material, 0.82 * fibreOp); }
    // beads: four waves in turn (perforant, mossy, Schaffer, CA1 to subiculum) in an 8 s loop, only in the circuit step
    const running = si === 3 && fibreOp > 0.5;
    const cyc = (wall * 0.8) % 8;
    pulseOrder.forEach((id, k) => {
      const smp = fibreData[id];
      for (let j = 0; j < NP; j++) {
        const i = k * NP + j;
        if (!running) { beads.hide(i); continue; }
        const b = beadPick[k][j], pr = (cyc - 2 * k - b.d * 0.6) / 1.7;
        if (pr < 0 || pr > 1) { beads.hide(i); continue; }
        const pts = smp[b.f], q = pr * (pts.length - 1), a = Math.floor(q), c = Math.min(pts.length - 1, a + 1), w = q - a;
        const s = 0.8 + 0.5 * Math.sin(Math.PI * pr);
        beads.set(i, pts[a].x + (pts[c].x - pts[a].x) * w, pts[a].y + (pts[c].y - pts[a].y) * w, Z.fibre + 0.01, s, s, s);
      }
    });
    beads.flush();
    // keep drawing while something moves or is about to
    const settling = Math.abs(po - (whole ? 1 : 0)) > 0.004 || Math.abs(fibreOp - fGoal) > 0.004 || (!manualLook && Math.abs(stain - stainGoal) > 0.004) || (si === 0 && !live) || (si === 1 && wall - stepAt < 2.4 && !manualLook);
    if (place) { place.animated = settling || running; place.pausable = running && !settling; }   // pausable: only the signals along the fibres move, and "Pause motion" may stop them
  }
  const api = { root, parts, update, setLook, get look() { return stain > 0.5 ? 'nissl' : 'natural'; }, info: { manifest: pkg.manifest } };
  if (typeof window !== 'undefined' && import.meta.env && import.meta.env.DEV) window.__hippocampus = api;   // a hook for the browser checks
  return api;
}
