// The browser half of the grown neuron's meshes: the materials, the palettes and looks, the layer bands, the per-view state, the spine
// levels of detail (from the spines' arrays), the distance to the nearest branch and the hit test on the branches' centre lines. It
// imports no generator (kit/pyramidal.js, sdf.js, noise.js, membrane.js), so a level package's runtime (levels/neuron/runtime.js) can
// use it. kit/neuronMesh.js holds the generators and re-exports all of this, so the other places, the bakes and the tests import from there.
//
// Material: a MeshStandardMaterial patched with three small things (so the engine's tints and fades still
// work): (1) the colour comes from the radius (thin branches paler, like thin glass; the soma deeper), from two
// palettes that switch between the "realistic" and the "stained" look; (2) a soft rim (a Fresnel term) that
// makes the membrane look translucent; (3) a minimum width on screen: a branch thinner than a screen pixel is
// drawn about one pixel wide (like the blur of a real microscope image) and a fade by dithering for the cut end of the axon.
import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ---------- material ----------
export function makeShared() {
  return { uMinR: { value: 0 }, uRim: { value: 0.4 }, uRimColor: { value: new THREE.Color(0xfff0f8) }, uFogC: { value: new THREE.Color(0xe4ded4) }, uFogN: { value: 1e9 }, uFogR: { value: 1 }, uFogK: { value: 0.5 }, uMot: { value: 0.2 } };
}
// pal: { real: [thin, thick], stain: [thin, thick] } as hex numbers
export function cellMaterial(shared, pal, o = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: o.rough ?? 0.62, metalness: 0,
    transparent: (o.opacity ?? 1) < 1 || (o.alpha ?? 1) < 1, opacity: o.opacity ?? 1, depthWrite: true, side: o.side ?? THREE.FrontSide,
  });
  mat.userData.pal = pal; mat.userData.rough = o.rough ?? 0.62;
  mat.userData.uAlpha = { value: o.alpha ?? 1 }; mat.userData.alpha = o.alpha ?? 1; mat.userData.uMinK = { value: o.minK ?? 1 };
  mat.userData.uThin = { value: new THREE.Color(pal.real[0]) };
  mat.userData.uThick = { value: new THREE.Color(pal.real[1]) };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uMinR = shared.uMinR; sh.uniforms.uRim = shared.uRim; sh.uniforms.uRimColor = shared.uRimColor;
    sh.uniforms.uFogC = shared.uFogC; sh.uniforms.uFogN = shared.uFogN; sh.uniforms.uFogR = shared.uFogR; sh.uniforms.uFogK = shared.uFogK; sh.uniforms.uMot = shared.uMot; sh.uniforms.uMinK = mat.userData.uMinK;
    sh.uniforms.uThin = mat.userData.uThin; sh.uniforms.uThick = mat.userData.uThick; sh.uniforms.uAlpha = mat.userData.uAlpha;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aR;\nattribute float aShade;\nattribute float aFade;\nuniform float uMinR;\nuniform float uMinK;\nvarying float vShade;\nvarying float vFade;\nvarying float vAF;\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * max(0.0, uMinR * uMinK - aR); vObj = position;\nvShade = aShade; vFade = aFade; vAF = aR > 99.5 ? aR - 100.0 : 1.0;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nfloat h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nfloat vnoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1.0, 0.0, 0.0)), f.x), mix(h31(i + vec3(0.0, 1.0, 0.0)), h31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y), mix(mix(h31(i + vec3(0.0, 0.0, 1.0)), h31(i + vec3(1.0, 0.0, 1.0)), f.x), mix(h31(i + vec3(0.0, 1.0, 1.0)), h31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }\nuniform vec3 uThin;\nuniform vec3 uThick;\nuniform float uAlpha;\nuniform float uRim;\nuniform vec3 uRimColor;\nuniform vec3 uFogC;\nuniform float uFogN;\nuniform float uFogR;\nuniform float uFogK;\nuniform float uMot;\nvarying vec3 vObj;\nvarying float vAF;\nvarying float vShade;\nvarying float vFade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(uThin, uThick, vShade) * (1.0 + uMot * (vnoise(vObj * 1.3) - 0.5) + uMot * 0.5 * (vnoise(vObj * 5.0 + 7.0) - 0.5));\ndiffuseColor.a *= 1.0 - (1.0 - uAlpha) * vAF;\nif (vFade < 0.999 && fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) > vFade) discard;')
      .replace('#include <opaque_fragment>', 'outgoingLight += uRimColor * (pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.4) * uRim);\noutgoingLight = mix(outgoingLight, uFogC, clamp((length(vViewPosition) - uFogN) / uFogR, 0.0, 1.0) * uFogK);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'neuron-cell-1';
  return mat;
}
export function setLookOn(mat, look) {
  const p = mat.userData.pal; if (!p) return;
  const [a, b] = look === 'stained' ? p.stain : p.real;
  mat.userData.uThin.value.set(a); mat.userData.uThick.value.set(b);
  mat.roughness = look === 'stained' ? 0.9 : (mat.userData.rough ?? 0.62);
  mat.userData.uAlpha.value = look === 'stained' ? 1 : mat.userData.alpha;
}

// ---------- looks ----------
// The colours of every part of the neuron, shared by "A whole neuron" and "Inside a neuron" so the two cannot drift apart.
// { real: [thin, thick], stain: [thin, thick] } as hex numbers; the colour runs from the first to the second with thickness.
export const PAL = {
  soma: { real: [0xd98ab8, 0xa94f80], stain: [0x3b2614, 0x16100b] },
  apical: { real: [0xd890b9, 0xb05f8c], stain: [0x3b2614, 0x1b130d] },
  oblique: { real: [0xdf9cc3, 0xc274a1], stain: [0x4a2f18, 0x24180f] },
  tuft: { real: [0xdf9cc3, 0xc274a1], stain: [0x4a2f18, 0x24180f] },
  basal: { real: [0xdb94bc, 0xb86a97], stain: [0x45291a, 0x20150d] },
  spines: { real: [0xe3a3cb, 0xcb82ae], stain: [0x4a2f18, 0x2a1b10] },
  ais: { real: [0x8f6ce0, 0x6240c0], stain: [0x3b2614, 0x1b130d] },
  axon: { real: [0x8f78dc, 0x6c52c0], stain: [0x4a2f18, 0x24180f] },
  nucleus: { real: [0x8c80c0, 0x7468a8], stain: [0x3b2614, 0x16100b] },
};
export const LOOKS = {
  realistic: { bg: null, mot: 0.22, rim: 0.34, rimColor: 0xffe6f3, points: 0xe39ac5, fog: 0xe4ded4 },
  stained: { bg: 0xeee2c0, mot: 0.12, rim: 0.3, rimColor: 0xcf9d5a, points: 0x2a1a10, fog: 0xeee2c0 },
};

// The faint bands behind the cell (the layers of the hippocampus): a backdrop for the layer names, shared by the whole-neuron place and
// the cut-open cell so the background does not change when you zoom in.
export function layerBands() {
  const bands = new THREE.Group();
  const BAND = [[-215, -14, 0xd9cfe6, 0.0], [-14, 24, 0xe6d3dc, 0.55], [24, 312, 0xe9e1ea, 0.0], [312, 470, 0xddd6e8, 0.0]];
  BAND.forEach(([y0, y1, c, o], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1500, y1 - y0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o > 0 ? o : (i % 2 ? 0.22 : 0.14), depthWrite: false, fog: false }));
    m.position.set(180, (y0 + y1) / 2, -170); m.renderOrder = -5; m.raycast = () => {}; bands.add(m);
  });
  return bands;
}

// Per-view state of the cell materials and the spines, the same for both places: the minimum line width (a screen pixel), the depth
// fog, and the spine levels of detail. Returns what the spine detail drew.
const _fwd = new THREE.Vector3(), _cen = new THREE.Vector3(10, 140, 0), _tmp = new THREE.Vector3();
export function cellView(shared, sp, spineMat, camera) {
  if (!camera || !camera.getWorldDirection) return null;
  camera.getWorldDirection(_fwd);
  const depth = Math.max(4, Math.abs(_tmp.copy(_cen).sub(camera.position).dot(_fwd)));
  const px = 2 * depth * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / 900;   // µm per screen pixel (a 900 px tall view)
  shared.uMinR.value = 0.8 * px;
  const half = Math.min(170, 0.35 * depth);   // a little depth cue: what is farther behind the cell's middle fades into the background
  shared.uFogN.value = depth; shared.uFogR.value = 2 * half;
  return updateSpineLod(sp, camera, depth, spineMat.userData._f ?? 1);
}

// Spines are drawn from seven dynamic instanced meshes (three kinds at high and at middle detail, plus one low-detail spine for all),
// refilled whenever the camera moves: only the spines inside the view are kept, each at the level of detail its distance deserves
// (the nearest ones get the full shape, and a cap on the counts keeps the triangle budget fixed).
export const SPINE_LOD = { high: 38, mid: 125, low: 330, capHigh: 1500, capMid: 6000, points: [110, 260] };
const LOW = { 0: 1.2, 1: 1.4, 2: 0.55 };   // heights of the one low-detail spine
// S: { n, pos, dir, scale, kind } (kit/pyramidal.js's spines, or the arrays of a level package); geos: spineGeometries()
export function spineSet(S, geos, material) {
  const n = S.n;
  const mHi = new Float32Array(n * 16), mLo = new Float32Array(n * 16);
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), v = new THREE.Vector3(), d = new THREE.Vector3(), sc = new THREE.Vector3(), m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    v.set(S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]); d.set(S.dir[i * 3], S.dir[i * 3 + 1], S.dir[i * 3 + 2]); q.setFromUnitVectors(up, d);
    const s = S.scale[i], k = S.kind[i], w = k === 2 ? 1.3 : 1, h = LOW[k] / 1.2 * s;
    m.compose(v, q, sc.set(s, s, s)); m.toArray(mHi, i * 16);
    m.compose(v, q, sc.set(s * w, h, s * w)); m.toArray(mLo, i * 16);
  }
  const group = new THREE.Group(), big = new THREE.Sphere(new THREE.Vector3(10, 150, 0), 1500);
  const mk = (geo, cap) => {
    const mesh = new THREE.InstancedMesh(geo, material, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.frustumCulled = false; mesh.boundingSphere = big.clone(); mesh.matrixAutoUpdate = false;
    group.add(mesh); return mesh;
  };
  const hi = [0, 1, 2].map(k => mk(geos.high[k], SPINE_LOD.capHigh)), mid = [0, 1, 2].map(k => mk(geos.mid[k], SPINE_LOD.capMid)), low = mk(geos.low, n);
  const meshes = [...hi, ...mid, low];
  // the far view: one point per spine
  const pp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const h = 0.55 * S.scale[i]; for (let a = 0; a < 3; a++) pp[i * 3 + a] = S.pos[i * 3 + a] + S.dir[i * 3 + a] * h; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.computeBoundingSphere();
  const pmat = new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, color: 0xe9a9cd, transparent: true, opacity: 0.0, depthWrite: false });
  const points = new THREE.Points(pg, pmat); points.raycast = () => {}; points.visible = false; points.frustumCulled = false;
  group.add(points);
  return { group, meshes, hi, mid, low, points, pmat, mHi, mLo, n, S, dist: new Float32Array(n), last: new Float64Array(9).fill(NaN), bins: new Int32Array(200), frus: new THREE.Frustum(), pm: new THREE.Matrix4() };
}

// per frame: keep the spines inside the view, at the detail that suits their distance; returns what is drawn
export function updateSpineLod(sp, camera, zoomDist, fade = 1) {
  const { S, n, dist, bins } = sp, L = SPINE_LOD, cp = camera.position, qa = camera.quaternion;
  const [a, b] = L.points, o = clamp((zoomDist - a) / (b - a));
  sp.points.visible = o * fade > 0.01; sp.pmat.opacity = 0.85 * o * fade;
  const sig = [cp.x, cp.y, cp.z, qa.x, qa.y, qa.z, qa.w, camera.projectionMatrix.elements[5], camera.near];   // the near plane too: spines in front of it are left out below
  if (sig.every((x, i) => x === sp.last[i])) return sp.counts || { hi: 0, mid: 0, low: 0 };
  sig.forEach((x, i) => { sp.last[i] = x; });
  camera.updateMatrixWorld();
  sp.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert());
  sp.frus.setFromProjectionMatrix(sp.pm);
  const pl = sp.frus.planes;
  bins.fill(0);
  const BW = 1;   // histogram bin width (µm) up to L.mid
  for (let i = 0; i < n; i++) {
    const x = S.pos[i * 3], y = S.pos[i * 3 + 1], z = S.pos[i * 3 + 2], dx = x - cp.x, dy = y - cp.y, dz = z - cp.z, dd = dx * dx + dy * dy + dz * dz;
    if (dd > L.low * L.low) { dist[i] = -1; continue; }
    let out = false;
    for (let k = 0; k < 6; k++) if (pl[k].normal.x * x + pl[k].normal.y * y + pl[k].normal.z * z + pl[k].constant < -1.6) { out = true; break; }
    if (out) { dist[i] = -1; continue; }
    const dm = Math.sqrt(dd); dist[i] = dm;
    if (dm < L.mid) bins[Math.floor(dm / BW)]++;
  }
  // the radii at which the caps are reached
  let hiR = L.high, midR = L.mid, cum = 0;
  for (let r = 0; r < L.mid; r++) { cum += bins[r]; if (cum > L.capHigh && r < hiR) { hiR = r; break; } }
  cum = 0;
  for (let r = 0; r < L.mid; r++) { cum += bins[r]; if (cum > L.capHigh + L.capMid) { midR = r; break; } }
  midR = Math.max(midR, hiR);
  const cnt = { hi: [0, 0, 0], mid: [0, 0, 0], low: 0 };
  const lowA = sp.low.instanceMatrix.array;
  for (let i = 0; i < n; i++) {
    const dm = dist[i]; if (dm < 0) continue;
    const k = S.kind[i];
    if (dm < hiR) { const c = cnt.hi[k]++; if (c < L.capHigh) sp.hi[k].instanceMatrix.array.set(sp.mHi.subarray(i * 16, i * 16 + 16), c * 16); else cnt.hi[k]--; }
    else if (dm < midR) { const c = cnt.mid[k]++; if (c < L.capMid) sp.mid[k].instanceMatrix.array.set(sp.mHi.subarray(i * 16, i * 16 + 16), c * 16); else cnt.mid[k]--; }
    else { lowA.set(sp.mLo.subarray(i * 16, i * 16 + 16), cnt.low * 16); cnt.low++; }
  }
  for (let k = 0; k < 3; k++) {
    sp.hi[k].count = cnt.hi[k]; sp.hi[k].instanceMatrix.needsUpdate = true;
    sp.mid[k].count = cnt.mid[k]; sp.mid[k].instanceMatrix.needsUpdate = true;
  }
  sp.low.count = cnt.low; sp.low.instanceMatrix.needsUpdate = true;
  sp.counts = { hi: cnt.hi[0] + cnt.hi[1] + cnt.hi[2], mid: cnt.mid[0] + cnt.mid[1] + cnt.mid[2], low: cnt.low };
  return sp.counts;
}

// (position) -> the distance to the nearest branch of the cell, for the camera's near plane: the points the branches are grown from (one every DS = 2 µm).
export function nearestBranch(cell) {
  const pts = [];
  for (const b of cell.branches) for (let i = 0; i < b.n; i++) pts.push(b.P[i * 3], b.P[i * 3 + 1], b.P[i * 3 + 2]);
  const A = new Float32Array(pts);
  return p => {
    let best = Infinity;
    for (let i = 0; i < A.length; i += 3) { const x = A[i] - p.x, y = A[i + 1] - p.y, z = A[i + 2] - p.z, d = x * x + y * y + z * z; if (d < best) best = d; }
    return Math.sqrt(best);
  };
}

// ---------- picking ----------
// Branches can be thinner than a screen pixel and are drawn at least about one pixel wide (see the material), so the
// mesh's own triangles are the wrong thing to hit-test. This replaces mesh.raycast with a test against the branch
// centre lines, with the same minimum width, so hovering, clicking and label rings behave like the picture.
// list: [{ b, i0, i1 }]
// plane (optional): a cut-away plane that removes part of the tube. A ray whose closest approach to the centre line is cut away then
// answers with the point where it leaves the tube on the far side (the inner face of the membrane), if that is not cut away too.
const _pp = new THREE.Vector3();
export function attachTubePick(mesh, list, shared, plane = null) {
  const A = [], Bv = [], Rv = [];
  for (const { b, i0, i1 } of list) {
    for (let i = i0; i < i1; i++) {
      A.push(b.P[i * 3], b.P[i * 3 + 1], b.P[i * 3 + 2]); Bv.push(b.P[i * 3 + 3], b.P[i * 3 + 4], b.P[i * 3 + 5]); Rv.push(b.R[i], b.R[i + 1]);
    }
  }
  const m = Rv.length / 2;
  mesh.raycast = function (rc, hits) {
    if (!this.visible) return;
    const o = rc.ray.origin, d = rc.ray.direction, minR = shared.uMinR.value;
    let best = null;
    for (let k = 0; k < m; k++) {
      const ax = A[k * 3], ay = A[k * 3 + 1], az = A[k * 3 + 2], ex = Bv[k * 3] - ax, ey = Bv[k * 3 + 1] - ay, ez = Bv[k * 3 + 2] - az;
      const wx = o.x - ax, wy = o.y - ay, wz = o.z - az;
      const Bd = d.x * ex + d.y * ey + d.z * ez, C = ex * ex + ey * ey + ez * ez || 1e-12, D = d.x * wx + d.y * wy + d.z * wz, E = ex * wx + ey * wy + ez * wz;
      const den = C - Bd * Bd;
      let u = den > 1e-9 ? (E - D * Bd) / den : E / C;
      u = u < 0 ? 0 : u > 1 ? 1 : u;
      const t = u * Bd - D;
      if (t < rc.near || t > rc.far || (best && t >= best.t)) continue;
      const px = o.x + d.x * t, py = o.y + d.y * t, pz = o.z + d.z * t;
      const qx = ax + ex * u, qy = ay + ey * u, qz = az + ez * u;
      const dist = Math.hypot(px - qx, py - qy, pz - qz), r = Math.max(Rv[k * 2] + (Rv[k * 2 + 1] - Rv[k * 2]) * u, minR);
      if (dist <= r) best = { t, p: [px, py, pz], r, dist };
    }
    if (best && plane && plane.distanceToPoint(_pp.set(...best.p)) < 0) {
      const t2 = best.t + Math.sqrt(Math.max(0, best.r * best.r - best.dist * best.dist));
      best = { t: t2, p: [o.x + d.x * t2, o.y + d.y * t2, o.z + d.z * t2] };
      if (t2 > rc.far || plane.distanceToPoint(_pp.set(...best.p)) < 0) best = null;
    }
    if (best) hits.push({ distance: best.t, point: new THREE.Vector3(...best.p), object: this, face: null, faceIndex: 0 });
  };
}
