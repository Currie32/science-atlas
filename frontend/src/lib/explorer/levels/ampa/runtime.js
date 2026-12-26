// The AMPA receptor in the browser: builds the three.js objects from the decoded package (levels/ampa/bake.js made the buffers) and
// moves them. build(ctx, pkg) has the same shape as every place's build(): it returns { root, parts, update, panel, lodGroups,
// setLayer, dispose }. Nothing here generates geometry (no kit/ampaParts.js, kit/lipids.js, kit/proteins.js) and nothing is random:
// the lipids are an array of the package and the receptor's few constants are in `extra`. The cycle (models/ampa.js) is a pure
// function of the loop time; the linkers are tubes redrawn every frame and the glutamate and ions are plain spheres made here.
//
// Detail is chosen per protein by the pixel rule (engine/detail.js): every receptor mesh is one instance of one detail group; the
// engine calls detail.view each frame with the real camera, and `apply` gives each mesh its high or low geometry.
//
// pkg = { manifest, buffers, geometry(name), texture(name), array(name) }; its typed arrays are shared by every build of the
// level, so nothing here may change them.
import * as THREE from 'three';
import { std, setEmissive } from '../../kit/materials.js';
import { InstSet } from '../../kit/instances.js';
import { detail } from '../../engine/detail.js';
import { switchDistance, ERROR_PX } from '../../kit/lod.js';
import { pastelMaterial } from '../../kit/pastel.js';
import { seg, wobble, TAU } from '../../kit/anim.js';
import { ampaState, openCurve, AMPA_T, EV } from '../../models/ampa.js';

const T = AMPA_T;                    // seconds in one loop
const W = TAU / T;                   // lipid motion uses whole numbers of cycles per loop
let built_n = 0;                     // makes each built scene's detail group name unique
const THETA = 0.35;                  // how far the lower lobe swings (rad): about 20 degrees, the closure reported for the GluA2 ligand-binding core
const BETA = 0.06;                   // how far a clamshell leans when its dimer interface lets go (a few degrees)
const GLU_SCALE = 1;                 // glutamate at true size (about 0.7 nm long)
const ION_R = 0.2;                   // hydrated ion radius (nm): a hydrated Na+ or K+ is about 0.4 nm across
const HEAD_Y = 2.05, HEAD_R = 0.42;   // the lipid bilayer, as in the membrane place (5.0 nm edge to edge)

// ---------- small helpers ----------
const hash01 = n => { n = Math.imul((n ^ 61) ^ (n >>> 16), 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
const wrap = t => ((t % T) + T) % T;
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const rotAbout = (out, p, axis, ang) => {              // out = T(p) * R(axis, ang) * T(-p)
  _m.makeTranslation(p[0], p[1], p[2]);
  _m2.makeRotationAxis(axis, ang); _m.multiply(_m2);
  _m2.makeTranslation(-p[0], -p[1], -p[2]); out.copy(_m.multiply(_m2));
  return out;
};
const AX_Z = new THREE.Vector3(0, 0, 1);
const flipX = (p, f) => [f * p[0], p[1], p[2]];

// A tube that changes shape every frame: n tubes of `rings` rings, `radial` sides each, radius r.
class TubeSet {
  constructor(n, r, rings = 18, radial = 8) {
    this.n = n; this.r = r; this.rings = rings; this.radial = radial;
    const per = rings * (radial + 1);
    this.pos = new Float32Array(n * per * 3); this.nor = new Float32Array(n * per * 3);
    const idx = [];
    for (let k = 0; k < n; k++) for (let i = 0; i < rings - 1; i++) for (let j = 0; j < radial; j++) {
      const a = k * per + i * (radial + 1) + j, b = a + 1, c = a + radial + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    this.geo.setIndex(idx);
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 12);
  }
  // pts: array of `rings` Vector3
  set(k, pts) {
    const { rings, radial, r, pos, nor } = this, per = rings * (radial + 1);
    const t = new THREE.Vector3(), nm = new THREE.Vector3(0, 0, 1), bn = new THREE.Vector3();
    for (let i = 0; i < rings; i++) {
      t.subVectors(pts[Math.min(i + 1, rings - 1)], pts[Math.max(i - 1, 0)]).normalize();
      if (i === 0 && Math.abs(t.dot(nm)) > 0.9) nm.set(1, 0, 0);
      nm.addScaledVector(t, -nm.dot(t)).normalize(); bn.crossVectors(t, nm);
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * TAU, c = Math.cos(a), s = Math.sin(a), o = (k * per + i * (radial + 1) + j) * 3;
        const x = nm.x * c + bn.x * s, y = nm.y * c + bn.y * s, z = nm.z * c + bn.z * s;
        const rr = r;
        pos[o] = pts[i].x + x * rr; pos[o + 1] = pts[i].y + y * rr; pos[o + 2] = pts[i].z + z * rr;
        nor[o] = x; nor[o + 1] = y; nor[o + 2] = z;
      }
    }
  }
  flush() { this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true; }
}

// the paths the ions take (nm): in through the cleft between the two dimers, down the pore, out into the cell
const NA_PATH = sgn => [[sgn * 6.4, 7.4, 0.15], [sgn * 3.6, 6.7, 0.1], [sgn * 1.2, 5.4, 0], [0, 4.0, 0], [0, 2.6, 0], [0, 1.0, 0], [0, -1.05, 0], [0, -3.0, 0], [sgn * 0.4, -5.0, 0.2], [sgn * 0.9, -7.2, 0.4]];
function pathSampler(pts) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.4);
  // fraction of the path (by length) at which it passes height y (descending)
  let uGate = 0.5;
  for (let i = 0; i <= 400; i++) { const p = c.getPointAt(i / 400); if (p.y <= 2.6) { uGate = i / 400; break; } }
  return { curve: c, uGate };
}

export function build(ctx, pkg) {
  const { k: K, lipids, lipidColours: LCOL, partFeature, receptor } = pkg.manifest.extra;
  const { HINGE, LINKER_FROM, M3_TOP, M3_BOTTOM, M3_TOP_OPEN, SITE, CLAM_PIVOT, linkerColour } = receptor;
  const root = new THREE.Group();
  const world = new THREE.Group(); world.scale.setScalar(K); root.add(world);
  const front = new THREE.Group(), back = new THREE.Group(); back.rotation.y = Math.PI;
  world.add(front, back);
  const byName = new Map();   // the names the package's parts use -> three.js objects
  const named = (name, o) => { byName.set(name, o); return o; };
  const solid = () => pastelMaterial(0xffffff, { vertexColors: true });
  const ghost = () => pastelMaterial(0xffffff, { vertexColors: true, op: 0.2, rim: 0.8 });
  const lods = [];

  // ---- the receptor: static parts (one mesh per dimer) and moving parts (one per subunit) ----
  const geoOf = {};
  const lodOf = name => (geoOf[name] ||= { lo: pkg.geometry(`${name}.lo`), hi: pkg.geometry(`${name}.hi`) });
  const place = (g, name, mat) => { const m = new THREE.Mesh(lodOf(name).lo, mat); g.add(m); m.userData.altGeometries = [lodOf(name).lo, lodOf(name).hi]; m.geometry = lodOf(name).hi; lods.push(m); return m; };
  const mat = {}; // one material per part and side
  for (const id of ['atd', 'lbd', 'm3', 'm2', 'tmd', 'ctail']) mat[id] = { back: solid(), front: ghost() };
  for (const id of ['atd', 'tmd', 'm2', 'ctail']) {
    named(`${id}-back`, place(back, id, mat[id].back));
    named(`${id}-front`, place(front, id, mat[id].front));
  }
  // the moving parts: D1 and D2 lobes of the clamshells (the LBD) and M3 helices (the gate), subunits A and B
  const mov = { d1: { back: [], front: [] }, d2: { back: [], front: [] }, m3: { back: [], front: [] } };
  const lbdMat = { back: [solid(), solid()], front: [ghost(), ghost()] };   // [D1, D2]
  for (const sub of ['A', 'B']) {
    for (const [side, grp] of [['back', back], ['front', front]]) {
      const d1 = place(grp, `d1${sub}`, lbdMat[side][0]), d2 = place(grp, `d2${sub}`, lbdMat[side][1]), m3 = place(grp, `m3${sub}`, mat.m3[side]);
      for (const m of [d1, d2, m3]) m.matrixAutoUpdate = false;
      mov.d1[side].push(d1); mov.d2[side].push(d2); mov.m3[side].push(m3);
      named(`d1${sub}-${side}`, d1); named(`d2${sub}-${side}`, d2); named(`m3${sub}-${side}`, m3);
    }
  }
  // the linkers (S2-M3 strands): the lower lobe's nub to the top of M3, redrawn every frame
  const linkMat = { back: pastelMaterial(linkerColour, { r: 0.6 }), front: pastelMaterial(linkerColour, { r: 0.6, op: 0.25, rim: 0.8 }) };
  const links = { back: new TubeSet(2, 0.24), front: new TubeSet(2, 0.24) };
  const linkMesh = {};
  for (const [side, grp] of [['back', back], ['front', front]]) {
    const m = new THREE.Mesh(links[side].geo, linkMat[side]); m.frustumCulled = false; grp.add(m); linkMesh[side] = m;
  }
  named('linker-back', linkMesh.back); named('linker-front', linkMesh.front);
  // the TARP, beside the receptor on the right, behind the cut
  named('tarp', place(world, 'tarp', solid()));

  // ---- the glutamate pockets (four glowing marks) and the glutamate itself ----
  const siteSet = new InstSet(new THREE.SphereGeometry(0.85, 14, 10), std(0xffe9a8, { op: 0.32, em: 0xffd36b, ei: 0.55, r: 0.4 }), 4, 16);
  const gluSet = new InstSet(pkg.geometry('glu'), pastelMaterial(0xffffff, { vertexColors: true, r: 0.45, em: 0x6fcf7f, ei: 0.0 }), 4, 16);
  const ionMat = (c, e) => std(c, { r: 0.3, em: e, ei: 0.6 });
  const N_NA = 4, N_K = 2, P_NA = 2.0, P_K = 2.4;
  const naSet = new InstSet(new THREE.SphereGeometry(ION_R, 12, 8), ionMat(0x8fb2e0, 0x6f98d0), N_NA, 16);
  const kSet = new InstSet(new THREE.SphereGeometry(ION_R, 12, 8), ionMat(0x9b59d0, 0x8a3fc8), N_K, 16);
  world.add(siteSet.mesh, gluSet.mesh, naSet.mesh, kSet.mesh);
  named('sites', siteSet.mesh); named('glutamate', gluSet.mesh); named('na', naSet.mesh); named('k', kSet.mesh);
  const naP = [pathSampler(NA_PATH(1)), pathSampler(NA_PATH(-1))];
  const kP = [pathSampler(NA_PATH(-1).slice().reverse()), pathSampler(NA_PATH(1).slice().reverse())];

  // ---- the lipid bilayer: heads, tails, cholesterol on two hexagonal lattices (the front half is cut away) ----
  const S = pkg.array('sites');
  const sites = [];
  for (let k = 0; k * 12 < S.length; k++) {
    const [x, z, leaf, kind, psi, p0, p1, p2, p3, kj, kt, calm] = S.subarray(k * 12, k * 12 + 12);
    sites.push({ k, x, z, leaf, type: lipids[kind], psi, ph: [p0, p1, p2, p3], kj, kt, calm });
  }
  const phos = sites.filter(s => s.type !== 'CH'), chol = sites.filter(s => s.type === 'CH');
  const lipidBounds = 20;
  const heads = new InstSet(new THREE.SphereGeometry(HEAD_R, 10, 7), pastelMaterial(0xffffff, { r: 0.5 }), phos.length, lipidBounds);
  const tint = new THREE.Color();
  phos.forEach((s, i) => { tint.set(LCOL[s.type]).multiplyScalar(0.94 + 0.1 * hash01(s.k * 7 + 1)); heads.mesh.setColorAt(i, tint); });
  const nSat = phos.reduce((n, s) => n + (s.type === 'SM' ? 2 : 1), 0), nUn = phos.filter(s => s.type !== 'SM').length;
  const tailSat = new InstSet(pkg.geometry('tail-sat'), pastelMaterial(0xffffff, { vertexColors: true, r: 0.6 }), nSat, lipidBounds);
  const tailUn = new InstSet(pkg.geometry('tail-unsat'), pastelMaterial(0xffffff, { vertexColors: true, r: 0.6 }), nUn, lipidBounds);
  let isat = 0, iun = 0;
  for (const s of phos) { s.tA = isat++; if (s.type === 'SM') { s.tB = isat++; s.tBsat = true; } else s.tB = iun++; }
  const cholSet = new InstSet(pkg.geometry('chol'), pastelMaterial(0xffffff, { vertexColors: true, r: 0.5 }), chol.length, lipidBounds);
  world.add(heads.mesh, tailSat.mesh, tailUn.mesh, cholSet.mesh);
  // a bracket beside the patch marking the bilayer's thickness (5 nm)
  const bracket = new THREE.Mesh(pkg.geometry('bracket'), pastelMaterial(0x6b5f55, { r: 0.6 }));
  bracket.position.set(0, 0, 0.25);
  world.add(bracket);
  named('heads', heads.mesh); named('tail-sat', tailSat.mesh); named('tail-unsat', tailUn.mesh); named('chol', cholSet.mesh); named('bracket', bracket);

  // ----- parts: the package lists the objects of each (back, solid, first, so a label hangs on the visible one) -----
  const parts = pkg.manifest.parts.map(p => {
    const part = { id: p.id, name: p.name };
    if (p.body) part.body = p.body;
    part.sources = p.sources; part.text = p.text;
    part.objects = p.objects.map(n => { const o = byName.get(n); if (!o) throw new Error(`level ${pkg.manifest.id}: part ${p.id} names an object ${n} that is not in the package`); return o; });
    return part;
  });
  // "drifting in" rings a molecule that is still outside the pocket's glow
  parts.find(x => x.id === 'glu').anchorOk = (i, L) => /drift|cross/.test(L?.text || '') ? gluAt[i] > 0.9 : true;
  // ion labels hang on an ion that is in or just at the pore (world units: 1 unit = 2 nm)
  { const inPore = v => 0.6 * Math.abs(v.y - 0.9); parts.find(x => x.id === 'na').anchorPenalty = inPore; parts.find(x => x.id === 'k').anchorPenalty = inPore; }

  // ---------- per-frame update: a pure function of the loop time ----------
  const subs = [{ f: 1, sub: 0 }, { f: -1, sub: 1 }];   // A at +x, B its mirror image
  const SITEP = [[], []];                                 // site positions this frame, per side, [back, front]
  const tmpTop = new THREE.Vector3(), q1 = new THREE.Quaternion();
  const pts = Array.from({ length: 18 }, () => new THREE.Vector3());
  const siteWorld = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  function moving(s) {
    // returns nothing: writes matrices and records where each pocket and linker end is (dimer frame), then sets the meshes
    for (const { f, sub } of subs) {
      const piv = flipX(CLAM_PIVOT, f), hing = flipX(HINGE, f);
      const gAng = -f * BETA * (1 - s.intact), hAng = -f * THETA * (1 - s.closed);
      const Mg = rotAbout(new THREE.Matrix4(), piv, AX_Z, gAng);
      const Mh = rotAbout(new THREE.Matrix4(), hing, AX_Z, hAng);
      const Md2 = new THREE.Matrix4().multiplyMatrices(Mg, Mh);
      // M3: tilts about its lower end so the top moves out as the gate opens
      const bot = flipX(M3_BOTTOM, f), top0 = flipX(M3_TOP, f), top1 = flipX(M3_TOP_OPEN, f);
      _a.set(top0[0] - bot[0], top0[1] - bot[1], top0[2] - bot[2]).normalize();
      _b.set(lerp(top0[0], top1[0], s.gate) - bot[0], lerp(top0[1], top1[1], s.gate) - bot[1], lerp(top0[2], top1[2], s.gate) - bot[2]).normalize();
      q1.setFromUnitVectors(_a, _b);
      const Mm = _m.makeTranslation(bot[0], bot[1], bot[2]).multiply(_m2.makeRotationFromQuaternion(q1)).multiply(new THREE.Matrix4().makeTranslation(-bot[0], -bot[1], -bot[2])).clone();
      // the end of the linker on the lower lobe, and its end on the top of M3, in the dimer frame
      const from = new THREE.Vector3(...flipX(LINKER_FROM, f)).applyMatrix4(Md2);
      const to = tmpTop.set(...top0).applyMatrix4(Mm).clone();
      const sag = 0.55 * (1 - s.gate) + 0.06;
      const ctrl = from.clone().lerp(to, 0.5).add(new THREE.Vector3(f * 0.9 * sag, -0.5 * sag, 0.9 * sag));
      for (let i = 0; i < pts.length; i++) {
        const u = i / (pts.length - 1), a = 1 - u;
        pts[i].set(a * a * from.x + 2 * a * u * ctrl.x + u * u * to.x, a * a * from.y + 2 * a * u * ctrl.y + u * u * to.y, a * a * from.z + 2 * a * u * ctrl.z + u * u * to.z);
      }
      for (const side of ['back', 'front']) {
        mov.d1[side][sub].matrix.copy(Mg); mov.d2[side][sub].matrix.copy(Md2); mov.m3[side][sub].matrix.copy(Mm);
        mov.d1[side][sub].matrixWorldNeedsUpdate = true; mov.d2[side][sub].matrixWorldNeedsUpdate = true; mov.m3[side][sub].matrixWorldNeedsUpdate = true;
        links[side].set(sub, pts);
      }
      // the pocket rides on D1
      const sp = new THREE.Vector3(...flipX(SITE, f)).applyMatrix4(Mg);
      siteWorld[sub] = [sp.x, sp.y, sp.z];          // front dimer (z > 0)
      siteWorld[2 + sub] = [-sp.x, sp.y, -sp.z];    // back dimer, turned 180 degrees about y
    }
    links.back.flush(); links.front.flush();
  }

  const gluAt = [9, 9, 9, 9];   // how far each glutamate is from its pocket this frame (nm)
  const GLU_FROM = [[4.2, 6.2, 3.0], [-3.8, 5.4, 3.6], [-4.4, 6.8, -2.8], [3.9, 5.8, -3.4]];
  const naGate = naP.map(p => p.uGate), kGate = kP.map(p => p.uGate);
  const pv = new THREE.Vector3();
  function update(tt) {
    const t = wrap(tt), s = ampaState(t);
    moving(s);
    // glutamate pockets and the glutamate itself
    for (let k = 0; k < 4; k++) {
      const sw = siteWorld[k];
      siteSet.set(k, sw[0], sw[1], sw[2], 1, 1, 1);
      const tA = EV.arrive[0] + 0.15 * k, tB = 7.6 + 0.1 * k;
      const a = Math.min(1, Math.max(0, (t - tA) / (tB - tA))), b = seg(t, 21.9 + 0.15 * k, 23.6);
      const g0 = GLU_FROM[k], amp = 0.5 * (1 - a) + 0.5 * b + 0.03;
      const sc = GLU_SCALE * smooth(tA - 0.1, tA + 0.5, t) * (1 - smooth(23.0 + 0.1 * k, 23.85, t));
      const x = sw[0] + (1 - a) * g0[0] + b * g0[0] * 0.9 + amp * wobble(k, t, 0);
      const y = sw[1] + (1 - a) * g0[1] + b * g0[1] * 0.9 + amp * wobble(k, t, 1);
      const z = sw[2] + (1 - a) * g0[2] + b * g0[2] * 0.9 + amp * wobble(k, t, 2);
      gluAt[k] = Math.hypot(x - sw[0], y - sw[1], z - sw[2]);
      gluSet.set(k, x, y, z, sc, sc, sc, 0.9 * Math.sin(W * 3 * t + k), 1.3 * Math.sin(W * 2 * t + 2 * k) + k, 0.7 * Math.cos(W * 3 * t + k));
    }
    siteSet.flush(); gluSet.flush();
    // ions: only ions that reach the gate while it is open appear, so nothing passes a shut gate
    const flow = (set, N, period, paths, gates, dir, rad) => {
      for (let i = 0; i < N; i++) {
        const ph = t / period + i / N, n = Math.floor(ph), u = ph - n, tb = t - u * period;
        const gt = tb + gates[i % 2] * period, w = smooth(0.72, 0.98, ampaState(gt).gate);
        if (w < 0.01) { set.hide(i); continue; }
        paths[i % 2].curve.getPointAt(Math.min(0.9999, u), pv);
        const e = Math.sin(Math.PI * u) ** 0.5 * w, jit = 0.07 * (1 - Math.min(1, Math.abs(pv.y - 0.5) / 5));
        set.set(i, pv.x + rad * dir + jit * wobble(i + 3, t, 0), pv.y + jit * wobble(i + 3, t, 1), pv.z + jit * wobble(i + 3, t, 2), e, e, e);
      }
      set.flush();
    };
    flow(naSet, N_NA, P_NA, naP, naGate, 1, 0.12);
    flow(kSet, N_K, P_K, kP, kGate, -1, 0.1);
    // lipids
    writeLipids(t);
    // glow on the gate and the filter while open
    setEmissive(mat.m3.back, 0xf2a65a, 0.12 * s.gate); setEmissive(mat.m3.front, 0xf2a65a, 0.05 * s.gate);
  }
  setEmissive(mat.m3.back, 0xf2a65a, 0);

  phos.forEach((s, i) => { s.hi = i; });
  function writeLipids(t) {
    const drift = (s) => {
      const f = s.calm, ph = s.leaf > 0 ? 0 : 1.7;
      return [f * 0.5 * Math.sin(W * 2 * t + 0.45 * s.z + ph), f * 0.38 * Math.sin(W * 3 * t + 0.38 * s.x + 0.6 + ph)];
    };
    for (const s of phos) {
      const [ddx, ddz] = drift(s), j = W * s.kj * t;
      const x = s.x + ddx + 0.08 * Math.sin(j + s.ph[0]), z = s.z + ddz + 0.07 * Math.sin(j * 0.87 + s.ph[1]), y = s.leaf * HEAD_Y + 0.07 * Math.sin(j * 1.13 + s.ph[2]);
      heads.set(s.hi, x, y, z, 1);
      const c = Math.cos(s.psi), sn = Math.sin(s.psi), w = W * s.kt * t, fl = s.leaf < 0 ? Math.PI : 0;
      for (const [which, ox] of [[0, -0.2], [1, 0.2]]) {
        const ax = 0.2 * Math.sin(w + s.ph[which ? 3 : 0]) + 0.05, az = 0.2 * Math.sin(w * 1.21 + s.ph[which ? 1 : 2]) - 0.03;
        const px = x + ox * c, pz = z + ox * sn, py = y - s.leaf * 0.38;
        const set = which === 0 || s.tBsat ? tailSat : tailUn, idx = which === 0 ? s.tA : s.tB;
        set.set(idx, px, py, pz, 1, 1, 1, ax, s.psi, az + fl);
      }
    }
    chol.forEach((s, i) => {
      const [ddx, ddz] = drift(s), j = W * s.kj * t;
      cholSet.set(i, s.x + ddx + 0.06 * Math.sin(j + s.ph[0]), s.leaf * 1.62 + 0.05 * Math.sin(j * 1.1 + s.ph[1]), s.z + ddz + 0.05 * Math.sin(j * 0.9 + s.ph[2]),
        1, 1, 1, 0.05 * Math.sin(W * s.kt * t + s.ph[3]), s.psi, 0.06 * Math.sin(W * s.kt * t * 1.2 + s.ph[0]) + (s.leaf < 0 ? Math.PI : 0));
    });
    for (const set of [heads, tailSat, tailUn, cholSet]) set.flush();
  }
  update(0);

  const cv = openCurve(240), tEnd = T;
  const panel = [{
    kind: 'trace', id: 'open', title: 'Open probability over one cycle', xLabel: 'time in the loop (s, slowed)', yLabel: 'fraction',
    xRange: [0, tEnd], yRange: [0, 1.05], xTicks: [0, 6, 12, 18, 24], yTicks: [0, 0.5, 1], height: 126,
    series: [{ label: 'gate open', color: '#c0622f', x: cv.x, y: cv.gate }, { label: 'clamshell closed', color: '#6a7fd0', x: cv.x, y: cv.closed }, { label: 'dimer interface intact', color: '#8a8a8a', x: cv.x, y: cv.intact }],
    note: 'Illustrative: the same scripted numbers that drive the picture, not measured data. In life the whole sequence takes milliseconds.',
    cursorAt: tl => wrap(tl),
  }];
  // Detail is chosen per protein by the pixel rule (engine/detail.js): every receptor mesh is one instance of one detail group; the
  // engine calls detail.view each frame with the real camera, and `apply` gives each mesh its high or low geometry. They start at high.
  const built = { root, parts, update, setLayer() {}, panel, lodGroups: [], lodMeshes: lods, dispose() { detail.unregister(groupName); } };
  const groupName = `ampa:${++built_n}`;
  const centre = new THREE.Vector3(), nLods = lods.length;
  const trisOf = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const radii = Float32Array.from(lods, m => { const g = m.userData.altGeometries[1]; g.computeBoundingSphere(); return g.boundingSphere.radius * K; });
  const sumTris = k => lods.reduce((n, m) => n + trisOf(m.userData.altGeometries[k]), 0) / nLods;
  const group = {
    name: groupName, count: nLods, radius: radii, featureSize: partFeature * K, triangles: [sumTris(1), sumTris(0)],
    // the mesh's true place: the middle of its high geometry through the mesh's own matrix (the moving parts change it each frame)
    position(i, out) {
      const m = lods[i], g = m.userData.altGeometries[1];
      m.updateWorldMatrix(true, false);
      if (!g.boundingSphere) g.computeBoundingSphere();
      centre.copy(g.boundingSphere.center).applyMatrix4(m.matrixWorld);
      out.x = centre.x; out.y = centre.y; out.z = centre.z;
    },
    thresholds: (fov, viewPx) => [switchDistance(partFeature * K, ERROR_PX, fov, viewPx)],
    apply(lv) { for (let i = 0; i < nLods; i++) { const m = lods[i]; m.geometry = m.userData.altGeometries[lv[i] ? 0 : 1]; } },
  };
  built.lodGroups.push(group); detail.register(group, built);
  return built;
}
