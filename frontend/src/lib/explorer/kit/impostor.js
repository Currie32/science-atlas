// Sphere impostors: many spheres (atoms, beads) drawn as ONE camera-facing quad each (2 triangles), with a fragment shader that
// ray-casts the exact sphere and writes its true depth. A sphere drawn this way is exact at any size, so it counts as full detail
// (plans/PLAN-complete-detail.md, S3), at 1/54 of the triangles of the low-detail SphereGeometry and 1/126 of the high one.
//
// How it matches a real sphere with `std` (kit/materials.js): the material IS a MeshStandardMaterial (same roughness 0.35, same
// lights, environment, tone mapping, colour space and fog code); only three things are replaced in its shader:
//   vertex:   the quad is placed facing the camera, sized to cover the sphere's silhouette exactly (see quadHalfSize);
//   fragment: the sphere is ray-cast; a miss is discarded; the normal and the view position used by the lights are those of the hit;
//             gl_FragDepth is the depth of the hit point (logarithmic-depth form too, if a renderer ever turns that on);
//             fog uses the depth of the hit point.
// Per sphere: position, radius (InstancedMesh matrix), colour (instanceColor), ambient occlusion (attribute aAo, 1 = open, 0 = dark).
// Limits: perspective cameras only; no clipping planes (the cut-away); a camera inside a sphere sees nothing of it.
//
// An optional sway (`sway: true`, step mob-5): each sphere then has an amplitude and a phase of its own (instanced attribute `aSway`) and the
// set has one time (`setTime`). The vertex shader adds the offset to the sphere's RESTING place, which stays in the instance matrix: the copy's
// rotation times the radius in the 3 x 3 part (so a column's length is still the radius), the offset in the copy's own axes turned by it. The
// writer writes a sphere once and never again for the motion; the offset is at most `SWAY_REACH` amplitudes long. Whatever reads the instance
// matrices or `positions` of a swaying set (labels, framing, tests) gets the resting place, at most that far from where the sphere is drawn.
import * as THREE from 'three';
import { createRayBlocks, fillRayBlocks, visitRayBlocks, BLOCK } from './rayblocks.js';

export const TRIANGLES_PER_SPHERE = 2;

// Half the side of the quad (in the sphere's own length unit) that covers a sphere of radius r seen from distance d (camera to centre).
// The quad stands perpendicular to the line to the centre, through the centre. Every ray that hits the sphere lies inside the cone
// whose half angle a has sin a = r / d, and the cone cuts that plane in a circle of radius d tan a = r d / sqrt(d^2 - r^2): the quad
// is that circle's bounding square. MARGIN adds a little, so rasterisation rounding never clips the edge. Inside the sphere: 0.
export const QUAD_MARGIN = 1.01;
export function quadHalfSize(r, d) {
  if (!(d > r)) return 0;
  return QUAD_MARGIN * r * d / Math.sqrt(d * d - r * r);
}

// the offset of a swaying sphere along the three axes of its own frame: amplitude times the sines of the time and the phase. This is the
// formula of the shader text below (SWAY_OFFSET), written out once in JavaScript; change both together (kit/impostor.test.js holds them).
export const SWAY_REACH = Math.sqrt(3);   // the longest the offset can be, in amplitudes (each axis is at most one)
export function swayOffset(amp, phase, t, out) {
  return out.set(amp * Math.sin(0.9 * t + phase), amp * Math.sin(0.7 * t + phase * 1.7 + 1), amp * Math.sin(0.8 * t + phase * 0.6 + 2));
}

// Where the sphere i of a swaying set is drawn at time t, in the mesh's frame (`matrices` = instanceMatrix.array, `sway` = aSway's array). As
// the shader: the offset divided by the length of the matrix's first column (the radius), then taken through the instance matrix.
export function swayedCentre(matrices, sway, i, t, out) {
  const q = i * 16, m = matrices, r = Math.hypot(m[q], m[q + 1], m[q + 2]);
  if (!(r > 0)) return out.set(m[q + 12], m[q + 13], m[q + 14]);
  swayOffset(sway[2 * i], sway[2 * i + 1], t, out);
  const x = out.x / r, y = out.y / r, z = out.z / r;
  return out.set(m[q] * x + m[q + 4] * y + m[q + 8] * z + m[q + 12], m[q + 1] * x + m[q + 5] * y + m[q + 9] * z + m[q + 13], m[q + 2] * x + m[q + 6] * y + m[q + 10] * z + m[q + 14]);
}

function makeGeometry(count, sway) {
  // one quad: 4 corners (-1..1), 2 triangles; the instance matrix and attributes do the rest
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aAo', new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1));
  if (sway) g.setAttribute('aSway', new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2).setUsage(THREE.DynamicDrawUsage));
  return g;
}

const VERT_PARS = `
varying vec3 vImpP; varying vec3 vImpC; varying float vImpR;
attribute float aAo; varying float vAo;
`;
// replaces <project_vertex>: places the quad and sets gl_Position / mvPosition
const VERT_PROJECT = `
vec3 impC = (modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
float impR = length(instanceMatrix[0].xyz) * length(modelViewMatrix[0].xyz);
float impD = length(impC);
float impH = impD > impR ? ${QUAD_MARGIN.toFixed(4)} * impR * impD / sqrt(impD * impD - impR * impR) : 0.0;
vec3 impF = impC / impD;
vec3 impUp = abs(impF.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
vec3 impRt = normalize(cross(impF, impUp));
vec3 impUv = cross(impRt, impF);
vec3 impCorner = impC + (impRt * position.x + impUv * position.y) * impH;
vec4 mvPosition = vec4(impCorner, 1.0);
gl_Position = projectionMatrix * mvPosition;
vImpP = impCorner; vImpC = impC; vImpR = impR; vAo = aAo;
`;
// the sway (see swayOffset): the centre is the instance matrix applied to the offset in the sphere's own frame. impS is the radius (the length of a column).
const SWAY_PARS = `attribute vec2 aSway; uniform float uSwayT;
`;
const CENTRE = 'vec3 impC = (modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;';
const SWAY_OFFSET = `float impS = length(instanceMatrix[0].xyz);
vec3 impOff = impS > 0.0 ? aSway.x / impS * vec3(sin(0.9 * uSwayT + aSway.y), sin(0.7 * uSwayT + aSway.y * 1.7 + 1.0), sin(0.8 * uSwayT + aSway.y * 0.6 + 2.0)) : vec3(0.0);
vec3 impC = (modelViewMatrix * instanceMatrix * vec4(impOff, 1.0)).xyz;`;
const VERT_PROJECT_SWAY = VERT_PROJECT.replace(CENTRE, SWAY_OFFSET);
const FRAG_PARS = `
varying vec3 vImpP; varying vec3 vImpC; varying float vImpR; varying float vAo;
uniform mat4 projectionMatrix;
vec3 impVP; float impFD;
#define vViewPosition impVP
`;
// first thing in main(): the ray-sphere hit (the ray starts at the camera, the origin of view space)
const FRAG_MAIN = `
vec3 impDir = normalize(vImpP);
float impB = dot(impDir, vImpC);
float impDisc = impB * impB - (dot(vImpC, vImpC) - vImpR * vImpR);
if (impDisc < 0.0) discard;
float impT = impB - sqrt(impDisc);
if (impT <= 0.0) discard;
vec3 impHit = impDir * impT;
vec3 impN = normalize(impHit - vImpC);
impVP = -impHit;
impFD = impT * impDir.z * -1.0;
vec4 impClip = projectionMatrix * vec4(impHit, 1.0);
`;
const FRAG_NORMAL = `
float faceDirection = 1.0;
vec3 normal = impN;
vec3 nonPerturbedNormal = normal;
`;
const FRAG_DEPTH = `
#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
gl_FragDepth = log2(1.0 + impClip.w) * logDepthBufFC * 0.5;
#else
gl_FragDepth = (impClip.z / impClip.w) * 0.5 + 0.5;
#endif
`;
// the ambient occlusion darkens the light that comes from everywhere (indirect), and half as much the direct light
const FRAG_AO = `
reflectedLight.indirectDiffuse *= vAo;
reflectedLight.indirectSpecular *= vAo;
reflectedLight.directDiffuse *= mix(1.0, vAo, 0.5);
`;
const FRAG_FOG = `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * impFD * impFD );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, impFD );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`;

// o: r (roughness, as std), metal, em / ei (emissive), op not supported (opaque only: the depth write needs it); sway: the time uniform
// ({ value }) of a swaying set, which gives the material its own shader text and program key (a set without sway keeps both)
export function impostorMaterial(o = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: o.r ?? 0.35, metalness: o.metal ?? 0, side: THREE.DoubleSide,
    emissive: o.em ?? 0x000000, emissiveIntensity: o.ei ?? 0,
  });
  m.onBeforeCompile = sh => {
    if (o.sway) sh.uniforms.uSwayT = o.sway;
    sh.vertexShader = sh.vertexShader.replace('void main() {', VERT_PARS + (o.sway ? SWAY_PARS : '') + 'void main() {').replace('#include <project_vertex>', o.sway ? VERT_PROJECT_SWAY : VERT_PROJECT);
    sh.fragmentShader = sh.fragmentShader
      .replace('varying vec3 vViewPosition;', FRAG_PARS)
      .replace('void main() {', 'void main() {' + FRAG_MAIN)
      .replace('#include <logdepthbuf_fragment>', FRAG_DEPTH)
      .replace('#include <normal_fragment_begin>', FRAG_NORMAL)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>' + FRAG_AO)
      .replace('#include <fog_fragment>', FRAG_FOG);
  };
  m.customProgramCacheKey = () => (o.sway ? 'impostor-sphere-sway' : 'impostor-sphere');
  return m;
}

// The instance matrices of a set of spheres, which note the blocks of spheres a writer names (addUpdateRange) for the picking. The setter
// sits on the class and closes over nothing: as an own property of one attribute, V8 keeps its closure (the mesh, so the whole level) in
// the hidden class it shares with every other InstancedBufferAttribute of the page, and the level is never freed (mob-8).
class SphereMatrices extends THREE.InstancedBufferAttribute {
  constructor(n) {
    super(new Float32Array(n * 16), 16);
    this.stale = new Uint8Array(Math.ceil(n / BLOCK));
    this.all = true; this.named = 0;   // all: everything is to be made again; named: ranges named since the last needsUpdate
  }
  addUpdateRange(start, n) {
    super.addUpdateRange(start, n);
    this.named++;
    for (let k = Math.floor(start / 16 / BLOCK), end = Math.min(this.stale.length, Math.ceil((start + n) / 16 / BLOCK)); k < end; k++) this.stale[k] = 1;
  }
  set needsUpdate(v) { if (v !== true) return; this.version++; if (!this.named) this.all = true; this.named = 0; }
}

// positions: Float32Array (x, y, z per sphere); radii: Float32Array or one number; colors: array of hex / THREE.Color, or one hex
// (read like std(color): sRGB hex), or a flat Float32Array of linear rgb (three per sphere, as the baked packages hold them);
// ao: Float32Array or one number (1 = open, 0 = fully occluded), optional.
//
// `blank: true` makes an empty store for a writer to fill later, without a loop over its spheres (radii, colors and ao are ignored):
// nothing is drawn or picked (radius 0, matrix all zeros), white, open (ao 1). A writer must write a sphere's whole matrix, its last number
// (element 15 = 1) included, with its position, radius and colour, before the sphere is inside mesh.count.
// Returns { mesh, material, count, triangles, positions, radii, setSphere, setColor, update, dispose }. Change positions / radii in
// place (or with setSphere), then call update() once. A writer of the arrays and the matrices itself says that they changed as it says it to
// the GPU: `mesh.instanceMatrix.needsUpdate = true`, after `addUpdateRange` for each part it changed if it names parts (picking then makes
// only those blocks again). A sphere that only shrinks or is hidden (radius 0) needs no word.
//
// `sway: true` (no `material` then): the set also has `sway` (the Float32Array of amplitude, phase per sphere; its attribute is `swayAttr`),
// `setTime(t)`, `getTime()` and `centre(i, t, out)` (where sphere i is drawn). Its writer writes the matrix itself (rotation times radius), `positions` with
// the resting place, and the amplitude and phase of the spheres it wrote with them (picking makes their blocks from both; update() and
// setSphere() write no rotation and are for sets without sway).
export function createImpostorSpheres({ count, positions, radii, colors, ao, material, roughness, metal, sway, blank } = {}) {
  const geometry = makeGeometry(count, sway);
  const time = sway ? { value: 0 } : null;
  const mat = material || impostorMaterial({ r: roughness, metal, sway: time });
  const mesh = new THREE.InstancedMesh(geometry, mat, 0);
  mesh.instanceMatrix = new SphereMatrices(Math.max(1, count));
  mesh.count = count;
  mesh.frustumCulled = false;   // the quad is placed in the shader; its own bounds mean nothing
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const pos = positions instanceof Float32Array ? positions : new Float32Array(positions || count * 3);
  const rad = new Float32Array(count);
  if (!blank) {
    if (typeof radii === 'number') rad.fill(radii);
    else for (let i = 0; i < count; i++) rad[i] = radii[i];
  }
  const C = new THREE.Color();
  let moved = 0;   // setSphere calls, so that the picking blocks know even before update()
  const out = {
    mesh, material: mat, count, triangles: count * TRIANGLES_PER_SPHERE, positions: pos, radii: rad,
    setSphere(i, x, y, z, r) { pos[3 * i] = x; pos[3 * i + 1] = y; pos[3 * i + 2] = z; if (r !== undefined) rad[i] = r; moved++; },
    setColor(i, c) { mesh.setColorAt(i, C.set(c)); if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; },
    update() {
      // written straight into the array (no Matrix4 per sphere): a scale of the radius and the place
      const a = mesh.instanceMatrix.array;
      for (let i = 0, q = 0; i < count; i++, q += 16) {
        const r = rad[i];
        a[q] = r; a[q + 1] = 0; a[q + 2] = 0; a[q + 3] = 0;
        a[q + 4] = 0; a[q + 5] = r; a[q + 6] = 0; a[q + 7] = 0;
        a[q + 8] = 0; a[q + 9] = 0; a[q + 10] = r; a[q + 11] = 0;
        a[q + 12] = pos[3 * i]; a[q + 13] = pos[3 * i + 1]; a[q + 14] = pos[3 * i + 2]; a[q + 15] = 1;
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { geometry.dispose(); if (!material) mat.dispose(); mesh.dispose?.(); },
  };
  const swayAttr = sway ? geometry.getAttribute('aSway') : null, swayA = sway ? swayAttr.array : null;
  if (sway) Object.assign(out, {
    swayAttr, sway: swayA,
    setTime(t) { time.value = t; }, getTime: () => time.value,
    centre: (i, t, v) => swayedCentre(mesh.instanceMatrix.array, swayA, i, t, v),
  });
  // the colours, all white at first (as three's setColorAt makes them)
  const tints = new Float32Array(Math.max(1, count) * 3).fill(1);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(tints, 3);
  if (!blank) {
    if (colors instanceof Float32Array) tints.set(colors.subarray(0, count * 3));
    else if (Array.isArray(colors)) for (let i = 0; i < count; i++) C.set(colors[i]).toArray(tints, i * 3);
    else if (colors !== undefined && colors !== null) {
      C.set(colors);
      for (let i = 0; i < count; i++) C.toArray(tints, i * 3);
    }
    const aoAttr = geometry.getAttribute('aAo');   // (made full of 1)
    if (typeof ao === 'number') aoAttr.array.fill(ao);
    else if (ao) for (let i = 0; i < count; i++) aoAttr.array[i] = ao[i];
    out.update();
  }

  // picking: the engine casts rays at mesh.raycast. The default tests the quad at the origin; this tests the real spheres
  // (exact ray-sphere, the same test the shader makes). The hit carries instanceId, as InstancedMesh hits do. The spheres are
  // grouped in blocks with a box each (kit/rayblocks.js), so that a ray tests only those near it; the blocks are made at the first
  // ray after the data changed (never in update(), which runs every frame for the swaying tails).
  const inv = new THREE.Matrix4(), ray = new THREE.Ray(), P = new THREE.Vector3(), L = new THREE.Vector3();
  const blocks = createRayBlocks(count);
  // an empty store has no box anywhere: only the parts its writer names are made, at the first ray after (a writer that names none
  // makes everything again)
  if (blank) {
    for (const boxes of [blocks.box, blocks.grp]) for (let q = 6; q < boxes.length; q += 7) boxes[q] = -1;
    mesh.instanceMatrix.all = false;
  }
  // a swaying set's blocks are made from the resting places with each sphere's reach added, so they never go stale from the motion; only the
  // spheres of the blocks a ray meets are worked out at the set's time
  const reach = sway ? new Float32Array(count) : null, C3 = new THREE.Vector3();
  const widen = (first, end) => { for (let i = first; i < end; i++) reach[i] = rad[i] > 0 ? rad[i] + SWAY_REACH * Math.abs(swayA[2 * i]) : 0; };
  // what changed since the blocks were made: the blocks of the parts the writer names (the GPU is sent only those), else everything
  const matrices = mesh.instanceMatrix, stale = matrices.stale;
  let version = -1, seen = 0;
  const fill = (first, end) => {
    if (reach) widen(first, Math.min(count, end));
    fillRayBlocks(blocks, count, pos, reach || rad, first, end);
  };
  const refresh = () => {
    if (matrices.all || seen !== moved) fill(0, count);
    else {
      for (let k = stale.indexOf(1), end; k >= 0; k = stale.indexOf(1, end)) {
        end = stale.indexOf(0, k); if (end < 0) end = stale.length;
        fill(k * BLOCK, end * BLOCK);
      }
    }
    stale.fill(0); version = matrices.version; seen = moved; matrices.all = false;
  };
  mesh.raycast = function (raycaster, hits) {
    this.updateWorldMatrix(true, false);
    inv.copy(this.matrixWorld).invert();
    ray.copy(raycaster.ray).applyMatrix4(inv);   // direction stays unit length
    const s = this.matrixWorld.getMaxScaleOnAxis();
    if (version !== matrices.version || seen !== moved) refresh();
    visitRayBlocks(blocks, count, ray, 0, (first, end) => {
      for (let i = first; i < end; i++) {
        const r = rad[i];
        if (r <= 0) continue;
        L.set(pos[3 * i] - ray.origin.x, pos[3 * i + 1] - ray.origin.y, pos[3 * i + 2] - ray.origin.z);
        if (reach) {   // the sphere at this time lies inside its reach round the resting place
          const b0 = L.dot(ray.direction);
          if (b0 * b0 - (L.lengthSq() - reach[i] * reach[i]) < 0) continue;
          swayedCentre(matrices.array, swayA, i, time.value, C3);
          L.subVectors(C3, ray.origin);
        }
        const b = L.dot(ray.direction), disc = b * b - (L.lengthSq() - r * r);
        if (disc < 0) continue;
        let t = b - Math.sqrt(disc);
        if (t < 0) t = b + Math.sqrt(disc);   // the ray starts inside this sphere: the far side
        if (t < 0) continue;
        const dist = t * s;
        if (dist < raycaster.near || dist > raycaster.far) continue;
        P.copy(ray.direction).multiplyScalar(t).add(ray.origin).applyMatrix4(this.matrixWorld);
        hits.push({ distance: dist, point: P.clone(), object: this, instanceId: i, face: null });
      }
    });
    hits.sort((a, b2) => a.distance - b2.distance);
  };
  return out;
}
