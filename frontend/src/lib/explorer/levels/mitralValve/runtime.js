// "The mitral valve" in the browser: builds the three.js objects from the decoded package (levels/mitralValve/bake.js made the buffers).
// build(ctx, pkg, place) has the same shape as every place's build(): it returns { root, parts, update, info }. Nothing here makes geometry:
// it must not import kit/heart/ (the bundle check in the build looks for the generators). Moist, matte surfaces: a soft clearcoat (never a
// glassy one), and a fine grain and relief in the shading (value noise of the surface's own position, so it stays put as the camera moves),
// drawn out along the muscles' fibres. These are our own drawing choices; no source gives the look.
import * as THREE from 'three';
import { keepOff } from './keepOff.js';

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

// relief: heights in mm; scale: the grains per mm along each axis; colour: the swing of the colour; fine: how much of the finest grain (none
// on the thin cords: it would be finer than a pixel and show as hatching)
// The cut face of the muscle: its fibres, in bundles whose direction turns through the wall's depth (from one slant under the lining, round
// the axis in the middle, to the other slant outside). Where a bundle runs along the face it shows as short streaks, where it runs through it
// as dots; thin pale connective tissue between them. Our own drawing, from the look of cut heart muscle.
const FIBRES = `float fr = length(vMv.xz);
float depth = clamp((fr - 23.0) / 11.0, 0.0, 1.0);
float helix = mix(1.05, -1.05, depth) + 0.35 * (vn(vMv * 0.21) - 0.5);
vec3 around = vec3(-vMv.z, 0.0, vMv.x) / max(fr, 1.0);
vec3 fib = around * cos(helix) + vec3(0.0, sin(helix), 0.0);
vec3 wob = vMv + 0.6 * vec3(vn(vMv * 0.55), vn(vMv * 0.55 + 11.0), vn(vMv * 0.55 + 23.0));
vec3 q = wob - fib * dot(wob, fib) * 0.8;
float bundle = vn(q * 1.7) * 0.6 + vn(q * 3.9 + 5.0) * 0.4;
float gap = 1.0 - smoothstep(0.0, 0.05, abs(vn(q * 1.05 + 31.0) - 0.5));
gap *= smoothstep(0.35, 0.6, vn(vMv * 0.45 + 2.0));
diffuseColor.rgb *= 0.74 + 0.52 * bundle;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.23, 0.17), 0.28 * gap);`;

function textured(m, { scale, relief, colour, fine = 0.2, key, fibres = false }) {
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMv = position;');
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
  };
  m.customProgramCacheKey = () => 'mitral-' + key;
  return m;
}

// the meshes of the valve itself (the camera keeps farther from them than from the wall round them)
const VALVE = ['ring', 'anterior', 'posterior', 'cords', 'papillaryAL', 'papillaryPM'];

const moist = (o) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: o.r, metalness: 0, clearcoat: o.cc, clearcoatRoughness: o.ccr, sheen: o.sheen ?? 0, sheenColor: new THREE.Color(0xffd9c8), sheenRoughness: 0.5 });

export function build(ctx, pkg, place) {
  const root = new THREE.Group();
  const byName = new Map();
  const mats = {
    leaflet: textured(moist({ r: 0.44, cc: 0.48, ccr: 0.28 }), { scale: [1.3, 1.1, 1.3], relief: 0.07, colour: 0.05, key: 'leaflet' }),
    cord: textured(moist({ r: 0.43, cc: 0.48, ccr: 0.28 }), { scale: [1.6, 0.3, 1.6], relief: 0.012, colour: 0.07, fine: 0, key: 'cord' }),
    muscle: textured(moist({ r: 0.56, cc: 0.3, ccr: 0.45 }), { scale: [1.5, 0.62, 1.5], relief: 0.16, colour: 0.08, key: 'muscle' }),
    fibrous: textured(moist({ r: 0.5, cc: 0.45, ccr: 0.35 }), { scale: [1.2, 1.2, 1.2], relief: 0.25, colour: 0.12, key: 'fibrous' }),
    wall: textured(moist({ r: 0.6, cc: 0.2, ccr: 0.45 }), { scale: [1.1, 0.8, 1.1], relief: 0.2, colour: 0.1, key: 'wall' }),
    cut: textured(moist({ r: 0.5, cc: 0.3, ccr: 0.35 }), { scale: [1.0, 1.0, 1.0], relief: 0.1, colour: 0.05, key: 'cut', fibres: true }),
    sheet: textured(moist({ r: 0.46, cc: 0.45, ccr: 0.3 }), { scale: [0.8, 0.8, 0.8], relief: 0.12, colour: 0.08, key: 'sheet' }),
  };
  mats.leaflet.side = THREE.FrontSide;
  const add = (name, mat) => { const g = pkg.geometry(name); if (!g.attributes.normal) g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.name = name; byName.set(name, m); root.add(m); return m; };
  add('ring', mats.fibrous);
  add('anterior', mats.leaflet); add('posterior', mats.leaflet.clone());
  byName.get('posterior').material.onBeforeCompile = mats.leaflet.onBeforeCompile;
  byName.get('posterior').material.customProgramCacheKey = mats.leaflet.customProgramCacheKey;
  add('cords', mats.cord);
  add('papillaryAL', mats.muscle); add('papillaryPM', mats.muscle.clone());
  byName.get('papillaryPM').material.onBeforeCompile = mats.muscle.onBeforeCompile;
  byName.get('papillaryPM').material.customProgramCacheKey = mats.muscle.customProgramCacheKey;
  add('wall', mats.wall); add('meshwork', mats.wall); add('cutFaces', mats.cut);
  add('footAL', mats.muscle); add('footPM', mats.muscle);
  add('atrium', mats.sheet); add('curtain', mats.sheet); add('aorta', mats.sheet);

  const parts = [];
  for (const p of pkg.manifest.parts) {
    const part = { id: p.id, name: p.name };
    if (p.body) part.body = p.body;
    part.sources = p.sources; part.text = p.text;
    part.objects = p.objects.map(n => { const o = byName.get(n); if (!o) throw new Error(`level ${pkg.manifest.id}: part ${p.id} names an object ${n} that is not built`); return o; });
    parts.push(part);
  }
  // the camera is kept off the parts (keepOff.js): the engine reads nav.distance every frame
  if (place?.nav) {
    const at = names => names.map(n => byName.get(n).geometry.attributes.position.array);
    place.nav.distance = keepOff(at(VALVE), at([...byName.keys()].filter(n => !VALVE.includes(n))));
  }
  return { root, parts, update() {}, info: () => ({ open: pkg.manifest.extra.open }) };
}
