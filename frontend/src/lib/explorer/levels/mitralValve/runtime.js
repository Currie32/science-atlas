// "The mitral valve" in the browser: builds the three.js objects from the decoded package (levels/mitralValve/bake.js made the buffers).
// build(ctx, pkg, place) has the same shape as every place's build(): it returns { root, parts, update, info }. Nothing here makes geometry:
// it must not import the generators (the bundle check in the build looks for them; of
// kit/heart/ it uses only the beat's clock and the warp, which are plain arithmetic and its text for the shaders). The beat: every vertex
// moves in its vertex shader, the leaflets and cords by moveShader.js (each frame motion.js fills one small texture for it), everything
// else by the warp. Moist, matte surfaces: a soft clearcoat (never a
// glassy one), and a fine grain and relief in the shading (value noise of the surface's own position, so it stays put as the camera moves),
// drawn out along the muscles' fibres. These are our own drawing choices; no source gives the look.
import * as THREE from 'three';
import { keepOff, FINE } from './keepOff.js';
import { MovedMesh, ProxyMesh, leafletRays, cordRays } from './pick.js';
import { createMotion, textureLayout, TEXELS } from './motion.js';
import { moveGlsl } from './moveShader.js';
import { beat, beatTime, STILL } from '../../kit/heart/beat.js';
import { warpValues, WARP_GLSL, WARP_NORMAL_GLSL } from '../../kit/heart/warp.js';

const NOISE = `float vh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(vh(i), vh(i + vec3(1,0,0)), f.x), mix(vh(i + vec3(0,1,0)), vh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(vh(i + vec3(0,0,1)), vh(i + vec3(1,0,1)), f.x), mix(vh(i + vec3(0,1,1)), vh(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

// The engine's back light is bluish; at a grazing angle it paints thin blue-white slivers on the edges of these pale, rough surfaces. So the
// lit colour keeps its brightness but takes the surface's own hue, most of all at grazing angles. (The light itself is shared by every level.)
const OWN_HUE = `{ float nv = saturate(dot(normal, normalize(vViewPosition)));
  float gz = 1.0 - smoothstep(0.15, 0.7, nv);
  vec3 lw = vec3(0.2126, 0.7152, 0.0722);
  float l = dot(outgoingLight, lw);
  vec3 own = diffuseColor.rgb * (l / max(dot(diffuseColor.rgb, lw), 0.02));
  outgoingLight = mix(outgoingLight, own, 0.55 + 0.4 * gz);
  // a soft fill from above and to one side of the eye, so that the faces turned away from the lights (the leaflets' undersides) still show
  // their ridges and bumps
  float fill = saturate(dot(normal, normalize(normalize(vViewPosition) + vec3(-0.75, 0.6, 0.0))));
  outgoingLight = outgoingLight * 0.93 + diffuseColor.rgb * (0.02 + 0.24 * fill * fill * fill);
}`;

// The gloss at a grazing angle. A clear coat (and any smooth surface) mirrors the bright room almost fully where it is seen edge-on; with the
// wall, muscles and sheets round the valve that drew bright hairlines along every edge where one of them lies over another (the ring over the
// front leaflet, the atrium's floor over the ring), which read as slits with the backdrop behind them, and red and pale specks along the
// ridges at the cut and beside the muscles. Neither is a hole or a broken triangle. So their gloss fades out where the surface is turned far
// from the eye; faces turned toward it stay moist. The leaflets and cords keep theirs.
const NO_RIM = `#include <lights_physical_fragment>
{ float face = smoothstep(0.2, 0.7, saturate(dot(nonPerturbedNormal, normalize(vViewPosition))));
  material.specularF90 *= face;
#ifdef USE_CLEARCOAT
  material.clearcoat *= face;
#endif
}`;

// relief: heights in mm; scale: the grains per mm along each axis; colour: the swing of the colour; fine: how much of the finest grain (none
// on the thin cords: it would be finer than a pixel and show as hatching)
// The cut face of the muscle: its fibres, in bundles whose direction turns through the wall's depth. Under the lining they run aslant one way
// and show as streaks; in the middle they run round the chamber, through the cut, and show as end-on dots; toward the outside they run aslant
// the other way. Thin pale connective tissue lies between the bundles. Our own drawing, from the look of cut heart muscle.
// (the chamber's rounded cone, to know how deep in the wall a point is: the same numbers as the wall's shape)
const FIBRES = `float fr = length(vMv.xz);
float cone = 26.5 * pow(max(0.0, 1.0 - pow(clamp((-vMv.y - 28.0) / 69.0, 0.0, 1.0), 1.8)), 0.7);
float depth = clamp((fr - cone) / 8.0 + 0.3 * (vn(vMv * 0.23) - 0.5), 0.0, 1.0);
vec2 at = vec2(fr, vMv.y) + 0.8 * vec2(vn(vMv * 0.4), vn(vMv * 0.4 + 17.0));
vec3 streak;
for (int k = 0; k < 2; k++) {
  float a = k == 0 ? 0.55 : -0.55;
  vec2 q = vec2(at.x * cos(a) - at.y * sin(a), at.x * sin(a) + at.y * cos(a));
  float b = vn(vec3(q.x * 1.9, q.y * 0.32, vMv.z * 0.3)) * 0.65 + vn(vec3(q.x * 4.3, q.y * 0.8, 5.0)) * 0.35;
  if (k == 0) streak.x = b; else streak.y = b;
}
streak.z = vn(vMv * 2.3) * 0.6 + vn(vMv * 4.6 + 9.0) * 0.4;
float wi = 1.0 - smoothstep(0.22, 0.45, depth), wo = smoothstep(0.55, 0.8, depth), wm = max(0.0, 1.0 - wi - wo);
float bundle = streak.x * wi + streak.y * wo + streak.z * wm;
diffuseColor.rgb *= (0.55 + 0.9 * bundle) * (1.0 - 0.14 * wm);
float thread = 1.0 - smoothstep(0.0, 0.07, abs(bundle - 0.66));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.23, 0.17), 0.22 * thread * smoothstep(0.35, 0.65, vn(vMv * 0.45 + 2.0)));`;

// beat: the uniforms of the beat. move: GLSL that moves a leaflet or the cords (moveShader.js); without it the warp moves the mesh. The
// surface's pattern is read at the still place, so that it stays on the tissue.
function textured(m, { scale, relief, colour, fine = 0.2, key, fibres = false, rim = true, beat: uniforms, move = null }) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    const [before, normal, position] = move
      ? [`${WARP_GLSL}${move}`, 'moveSheet();\nobjectNormal = mvNormal;', 'transformed = mvPos;']
      : [`${WARP_GLSL}${WARP_NORMAL_GLSL}`, 'vec3 beatAt = beatWarp(position);\nobjectNormal = beatNormal(position, objectNormal, beatAt);', 'transformed = beatAt;'];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vMv;\n${before}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${normal}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvMv = position;\n${position}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vMv;
${NOISE}
float surfaceHeight(vec3 p) { vec3 q = p * vec3(${scale.map(v => v.toFixed(3)).join(',')}); return vn(q) + 0.45 * vn(q * 2.6 + 7.0) + ${fine.toFixed(3)} * vn(q * 6.3 + 3.0) + ${(0.5 * (0.2 - fine)).toFixed(3)}; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= 1.0 + ${colour.toFixed(3)} * (surfaceHeight(vMv) - 0.82);
{ ${fibres ? FIBRES : ''} }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ // the relief as a height on the surface, turned into a normal (screen derivatives)
  float h = surfaceHeight(vMv) * ${relief.toFixed(4)};
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  normal = normalize(abs(det) * normal - g);
}`)
      .replace('#include <opaque_fragment>', OWN_HUE + '\n#include <opaque_fragment>');
    if (!rim) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', NO_RIM);
  };
  m.customProgramCacheKey = () => 'mitral-' + key;
  return m;
}

// the heart at a moment of the screen's clock (seconds): over the first 1.5 s it goes from the still picture into the beat
const BLEND = 1.5, KEYS = ['open', 'travel', 'ap', 'side', 'squeeze', 'heads'];
export function stateAt(clock) {
  if (!(clock > 0)) return STILL;
  const to = beat(beatTime(clock)), t = Math.min(1, clock / BLEND), k = t * t * (3 - 2 * t);
  return { ...Object.fromEntries(KEYS.map(n => [n, STILL[n] + (to[n] - STILL[n]) * k])), ms: to.ms, blend: k };
}

const moist = (o) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: o.r, metalness: 0, clearcoat: o.cc, clearcoatRoughness: o.ccr, sheen: o.sheen ?? 0, sheenColor: new THREE.Color(0xffd9c8), sheenRoughness: 0.5 });

// what the shaders read of the moment (the texture is given by build(); the shaders are compiled without it)
const beatUniforms = texture => ({ uRing: { value: new THREE.Vector3(0, 1, 1) }, uEmpty: { value: new THREE.Vector2(0, 0) }, uMove: { value: texture }, uStill: { value: 1 }, uBlend: { value: 0 } });

// Every material of the level. `shape`: { layout, table: { nu, nv } } as createMotion() has them; uniforms: beatUniforms()
function materials(shape, uniforms) {
  const leaflet = moveGlsl(shape, 'leaflet');
  const mats = {
    leaflet: textured(moist({ r: 0.44, cc: 0.48, ccr: 0.28 }), { scale: [1.3, 1.1, 1.3], relief: 0.07, colour: 0.05, key: 'leaflet', beat: uniforms, move: leaflet }),
    cord: textured(moist({ r: 0.43, cc: 0.48, ccr: 0.28 }), { scale: [1.6, 0.3, 1.6], relief: 0.012, colour: 0.07, fine: 0, key: 'cord', beat: uniforms, move: moveGlsl(shape, 'cord') }),
    muscle: textured(moist({ r: 0.56, cc: 0.3, ccr: 0.45 }), { scale: [1.5, 0.62, 1.5], relief: 0.16, colour: 0.08, key: 'muscle', beat: uniforms, rim: false }),
    wall: textured(moist({ r: 0.6, cc: 0.2, ccr: 0.45 }), { scale: [1.1, 0.8, 1.1], relief: 0.2, colour: 0.1, key: 'wall', beat: uniforms, rim: false }),
    cut: textured(moist({ r: 0.5, cc: 0.3, ccr: 0.35 }), { scale: [1.0, 1.0, 1.0], relief: 0.1, colour: 0.05, key: 'cut', beat: uniforms, fibres: true, rim: false }),
    sheet: textured(moist({ r: 0.46, cc: 0.45, ccr: 0.3 }), { scale: [0.8, 0.8, 0.8], relief: 0.12, colour: 0.08, key: 'sheet', beat: uniforms, rim: false }),
  };
  mats.leaflet.side = THREE.FrontSide;
  return mats;
}

// One tiny mesh for each kind of compiled shader the level draws, so that they are compiled while the package's data is on its way
// (engine/stage.js, prewarm); the numbers written into the shaders are in the manifest.
export function standIns(manifest) {
  const X = manifest.extra.motion, points = manifest.buffers.find(b => b.name === manifest.arrays.cordRest).count;
  const mats = materials({ layout: textureLayout(X.nu, X.nv, X.leaves.length, points), table: { nu: X.nu, nv: X.nv } }, beatUniforms(null));
  const root = new THREE.Group();
  for (const m of Object.values(mats)) {
    const g = new THREE.PlaneGeometry(0.01, 0.01);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false; mesh.position.z = -1;
    root.add(mesh);
  }
  return root;
}

export function build(ctx, pkg, place) {
  const root = new THREE.Group();
  const byName = new Map();
  const MOVING = ['anterior', 'posterior', 'cords'];
  const geometry = name => { const g = pkg.geometry(name); if (!g.attributes.normal) g.computeVertexNormals(); return g; };
  const geometries = Object.fromEntries(MOVING.map(n => [n, geometry(n)]));
  const rest = Object.fromEntries(MOVING.map(n => { const a = geometries[n].attributes; return [n, { position: a.position.array, normal: a.normal.array, uv: a.uv.array }]; }));
  const motion = createMotion({ motion: pkg.manifest.extra.motion, leafTable: pkg.array('leafTable'), cordRest: pkg.array('cordRest'), cordTable: pkg.array('cordTable') }, rest);
  for (const [n, attributes] of Object.entries(motion.attributes())) for (const [name, [array, size]] of Object.entries(attributes)) geometries[n].setAttribute(name, new THREE.BufferAttribute(array, size));
  // what the shaders read of the moment
  const texture = new THREE.DataTexture(motion.texels, TEXELS, motion.layout.rows, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  const uniforms = beatUniforms(texture);
  const mats = materials(motion, uniforms);
  // every mesh stays as baked; the shaders move it, and the ray tests follow (pick.js)
  let now = STILL;
  const put = (name, m) => { m.name = name; byName.set(name, m); root.add(m); };
  const rays = { anterior: leafletRays(motion, rest.anterior.uv), posterior: leafletRays(motion, rest.posterior.uv), cords: cordRays(motion) };
  const posterior = mats.leaflet.clone();
  posterior.onBeforeCompile = mats.leaflet.onBeforeCompile;
  posterior.customProgramCacheKey = mats.leaflet.customProgramCacheKey;
  for (const [name, mat] of [['anterior', mats.leaflet], ['posterior', posterior], ['cords', mats.cord]]) put(name, new ProxyMesh(geometries[name], mat, () => now, rays[name]));
  const add = (name, mat) => put(name, new MovedMesh(geometry(name), mat, () => now));
  add('papillaryAL', mats.muscle); add('papillaryPM', mats.muscle.clone());
  byName.get('papillaryPM').material.onBeforeCompile = mats.muscle.onBeforeCompile;
  byName.get('papillaryPM').material.customProgramCacheKey = mats.muscle.customProgramCacheKey;
  add('wall', mats.wall); add('meshwork', mats.wall); add('cutFaces', mats.cut);
  add('footAL', mats.muscle); add('footPM', mats.muscle);
  add('ring', mats.sheet); add('atrium', mats.sheet); add('curtain', mats.sheet); add('aorta', mats.sheet);

  const parts = [];
  for (const p of pkg.manifest.parts) {
    const part = { id: p.id, name: p.name };
    if (p.body) part.body = p.body;
    part.sources = p.sources; part.text = p.text;
    part.objects = p.objects.map(n => { const o = byName.get(n); if (!o) throw new Error(`level ${pkg.manifest.id}: part ${p.id} names an object ${n} that is not built`); return o; });
    parts.push(part);
  }
  // the beat (mv-3a): the heart moves on the free-running clock (ambient), slowed down; "Pause motion" holds it where it is, and with
  // reduced motion (the clock stands at 0) it is as baked.
  for (const m of byName.values()) m.frustumCulled = false;   // (their bounds are those of the still pose)
  let at = 0;
  const ambient = clock => {
    if (clock === at) return;
    at = clock;
    now = stateAt(clock);
    const u = warpValues(now);
    uniforms.uRing.value.set(...u.ring); uniforms.uEmpty.value.set(...u.empty);
    uniforms.uStill.value = now === STILL ? 1 : 0;
    if (now === STILL) return;
    uniforms.uBlend.value = motion.frame(now);
    texture.needsUpdate = true;
  };
  // the camera is kept off the parts over the whole beat (keepOff.js, with the places the bake found they come to): the engine reads
  // nav.distance every frame
  if (place?.nav) {
    const position = fine => [...byName].filter(([n]) => FINE.includes(n) === fine).map(([, m]) => m.geometry.attributes.position.array);
    place.nav.distance = keepOff(position(true), position(false), { ...pkg.manifest.extra.swept, bits: pkg.array('swept') });
  }
  if (typeof window !== 'undefined' && import.meta.env && import.meta.env.DEV) window.__mitral = { meshes: byName, now: () => now, ambient, motion };   // a hook for the browser checks
  // (the texture is in no material's own field, so the engine's disposing does not find it)
  return { root, parts, update() {}, ambient, dispose: () => texture.dispose(), info: () => ({ open: now.open }) };
}
