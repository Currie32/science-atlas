// "Action potential" in the browser: builds the three.js objects from the decoded package (levels/actionPotential/bake.js made the
// buffers) and moves them. build(ctx, pkg) has the same shape as every place's build(): it returns { root, parts, update, setLayer,
// panel, marks, lodGroups, dispose }. Nothing here generates geometry (no kit/proteins.js, kit/blobs.js), solves the model
// (models/hh.js's cable) or draws a random number: the voltage and the gates of the cable, the channels' places and fixed draws
// are in the package, and the motion is a pure function of the timeline time (model.js reads the cable and draws the channels'
// states). The ions are plain spheres made here; their scatter is a hash of the channel's number.
//
// The membrane is the voltage display: the colours of the two head bands are written along the axon every frame, so those bands
// get colour arrays of their own (the package's arrays are shared by every build and are never written).
//
// Detail is chosen per protein instance by the pixel rule (kit/instancedLod.js, engine/detail.js).
//
// pkg = { manifest, buffers, geometry(name), texture(name), array(name) }; its typed arrays are shared by every build of the
// level, so nothing here may change them.
import * as THREE from 'three';
import { phys, std } from '../../kit/materials.js';
import { InstSet } from '../../kit/instances.js';
import { InstancedLod } from '../../kit/instancedLod.js';
import { pastelMaterial } from '../../kit/pastel.js';
import { detail } from '../../engine/detail.js';
import { RO, RM, XL, XE, BLOCK, hash01, smoothstep, lerp, unpackCable, axonModel, siteOf, blockAt, naGate as naGateAt, naBall as naBallAt, kGate as kGateAt, setApModel, releaseApModel } from './model.js';

let built_n = 0;                         // makes each built scene's detail group names unique

// ---------- voltage colours: blue (-70 mV) through cream to warm (+30 mV) ----------
const LUT_LO = -80, LUT_HI = 45, LUT_N = 256;
const LUT = (() => {
  const stops = [[-80, 0x1b2f6b], [-70, 0x2a62c9], [-45, 0x7fb2e8], [-20, 0xefe9dd], [5, 0xf3b25f], [30, 0xe0502a], [45, 0xb02a16]];
  const out = new Float32Array(LUT_N * 3), a = new THREE.Color(), b = new THREE.Color(), c = new THREE.Color();
  for (let i = 0; i < LUT_N; i++) {
    const v = LUT_LO + (LUT_HI - LUT_LO) * i / (LUT_N - 1);
    let k = 1; while (k < stops.length - 1 && v > stops[k][0]) k++;
    const u = Math.min(1, Math.max(0, (v - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0])));
    c.copy(a.set(stops[k - 1][1])).lerp(b.set(stops[k][1]), u);
    out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b;
  }
  return out;
})();
const lutIndex = V => Math.max(0, Math.min(LUT_N - 1, Math.round((V - LUT_LO) / (LUT_HI - LUT_LO) * (LUT_N - 1))));

const sph = (r, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);
const NI = 6;                // ions in flight per open channel
const NA_CLOSED = 0x6f8f8a, NA_OPEN = 0x00f5c8, K_CLOSED = 0xcfc6dc, K_OPEN = 0xe020ff, BALL_FREE = 0xd9ccaa, BALL_PLUG = 0xe8892b;
const X_THRESH = [XE - 5.5, XE + 0.4], X_UNDER = [XE - 5.5, XE + 2.5];   // where the live marks may sit: inside the views of those steps
const CS = 1;                            // true size

export function build(ctx, pkg) {
  const { cable, counts: { na: N_NA, k: N_K, pump: N_PUMP }, features } = pkg.manifest.extra;
  const M = axonModel(cable, unpackCable(pkg.texture('cable').data, cable.places, cable.nt));
  setApModel(M);

  const root = new THREE.Group();
  const byName = new Map();   // the names the package's parts use -> three.js objects
  const add = (name, mesh) => { byName.set(name, mesh); root.add(mesh); return mesh; };

  // ---- the membrane: five bands, outermost first ----
  const bands = [['oh', true], ['ot', false], ['ml', false], ['it', false], ['ih', true]];
  const tailCol = { ot: 0xf0d89a, ml: 0xa8884a, it: 0xe9cf8c };
  const bandMeshes = {};
  for (const [id, heads] of bands) {
    const g = pkg.geometry(`band-${id}`);
    const colours = new Float32Array(g.attributes.position.count * 3);   // this build's own: the heads' colours are rewritten
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    let mat;
    if (heads) { mat = std(0xffffff, { r: 0.45, side: THREE.DoubleSide }); mat.vertexColors = true; g.userData.col = Int16Array.from(pkg.array(`col-${id}`)); }
    else {
      mat = std(tailCol[id], { r: 0.6, side: THREE.DoubleSide });
      const c = new THREE.Color(tailCol[id]), a = g.attributes.color;
      for (let v = 0; v < a.count; v++) a.setXYZ(v, c.r, c.g, c.b);
      mat.color.set(0xffffff); mat.vertexColors = true;
    }
    bandMeshes[id] = add(id, new THREE.Mesh(g, mat));
  }

  // the axoplasm: a faint blue wash just inside the membrane, so the axon has an inside to point at
  const wash = new THREE.Mesh(pkg.geometry('wash'), std(0x9ec1e6, { op: 0.1, side: THREE.DoubleSide }));
  wash.material.depthWrite = false;
  add('wash', wash);

  // ---- the channels and pumps: where each sits, its turn and its fixed draws ----
  const bytes = pkg.texture('channels').data;
  const rows = new Float64Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 8);
  const Y = new THREE.Vector3(0, 1, 0);
  const channel = i => {
    const [x, a, roll, u1, u2] = rows.subarray(i * 5, i * 5 + 5);
    const s = siteOf(x, a);
    const u = new THREE.Vector3(...s.u), q = new THREE.Quaternion().setFromUnitVectors(Y, u);
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(u, roll));
    return { x, a, u, q, P: new THREE.Vector3(...s.P), L: M.loc(x), u1, u2 };
  };
  const nas = Array.from({ length: N_NA }, (_, i) => Object.assign(channel(i), { id: i }));
  const ks = Array.from({ length: N_K }, (_, i) => Object.assign(channel(N_NA + i), { id: 10000 + i }));
  const pumps = Array.from({ length: N_PUMP }, (_, i) => channel(N_NA + N_K + i));

  // proteins: organic blobs, two levels of detail each (baked), drawn CS times life size
  const lods = [];
  const lodSet = (name, count, mat = pastelMaterial(0xffffff, { vertexColors: true })) => {
    const geos = { lo: pkg.geometry(`${name}.lo`), hi: pkg.geometry(`${name}.hi`) };
    geos.lo.computeBoundingSphere(); geos.hi.computeBoundingSphere();
    const set = new InstSet(geos.lo, mat, count, 14);
    lods.push({ name, il: new InstancedLod(set, geos, features[name]) });
    return set;
  };
  const gateMat = () => pastelMaterial(0x6a6f7a, { vertexColors: true });
  const naBody = lodSet('nav', N_NA), naGate = lodSet('gate', N_NA, gateMat());
  const naBall = lodSet('ball', N_NA);
  const kBody = lodSet('kv', N_K), kGate = lodSet('gateSmall', N_K, gateMat());
  const pumpBody = lodSet('pump', N_PUMP);
  add('nav', naBody.mesh); add('gate', naGate.mesh); add('ball', naBall.mesh); add('kv', kBody.mesh); add('gateSmall', kGate.mesh); add('pump', pumpBody.mesh);

  // ions: two per channel, three Na+ out and two K+ in per pump
  const ionNa = new InstSet(sph(0.002, 8, 6), std(0x8fb2e0, { r: 0.3, em: 0x6f98d0, ei: 0.6 }), N_NA * NI, 14);
  const ionK = new InstSet(sph(0.002, 8, 6), std(0x9b59d0, { r: 0.3, em: 0x8a3fc8, ei: 0.6 }), N_K * NI, 14);
  // the pump's own ions are separate parts (they move the opposite way: Na+ out, K+ in) and are drawn smaller and paler
  const ionNaP = new InstSet(sph(0.002, 8, 6), std(0xc9d6e8, { r: 0.4, em: 0x8aa0c0, ei: 0.3 }), N_PUMP * 3, 14);
  const ionKP = new InstSet(sph(0.002, 8, 6), std(0xcdb3e0, { r: 0.4, em: 0x9a78b8, ei: 0.3 }), N_PUMP * 2, 14);
  add('ionNa', ionNa.mesh); add('ionK', ionK.mesh); add('ionNaP', ionNaP.mesh); add('ionKP', ionKP.mesh);

  // static bodies
  const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _lq = new THREE.Quaternion(), _e = new THREE.Euler();
  const putLocal = (set, i, c, lx, ly, lz, lq, sc = 1) => {
    _v.set(lx * CS, ly * CS, lz * CS).applyQuaternion(c.q).add(c.P);
    _q.copy(c.q); if (lq) _q.multiply(lq);
    _s.set(sc, sc, sc);
    _m.compose(_v, _q, _s);
    set.mesh.setMatrixAt(i, _m);
  };
  nas.forEach((c, i) => putLocal(naBody, i, c, 0, 0, 0)); naBody.flush();
  ks.forEach((c, i) => putLocal(kBody, i, c, 0, 0, 0)); kBody.flush();
  const gMat = new THREE.Color(0x9bd994);
  pumps.forEach((c, i) => { putLocal(pumpBody, i, c, 0, 0, 0); pumpBody.mesh.setColorAt(i, gMat); }); pumpBody.flush();

  // the electrode: a lab glass micropipette (clear, with a thin silver wire inside), so it never reads as anatomy
  const tipY = RM - 0.9, topY = RM + 3.8;
  const pip = new THREE.Mesh(pkg.geometry('pip'), phys(0xcfe6f2, { op: 0.28, r: 0.05, cc: 0.8, side: THREE.DoubleSide, em: 0x9fd0e8, ei: 0.25 }));
  pip.position.set(XE, (topY + tipY) / 2, -0.28);
  const wire = new THREE.Mesh(pkg.geometry('wire'), phys(0xd9dde2, { r: 0.2, metal: 0.9 }));
  wire.position.set(XE, (topY + tipY) / 2 + 0.3, -0.28);
  const tipDot = new THREE.Mesh(pkg.geometry('tipDot'), phys(0xd9dde2, { r: 0.2, metal: 0.9 }));
  tipDot.position.set(XE, tipY + 0.02, -0.28);
  add('pip', pip); add('wire', wire); add('tipDot', tipDot);

  // ----- parts: the package lists the objects of each, in the order a click must try them -----
  const parts = pkg.manifest.parts.map(p => {
    const part = { id: p.id, name: p.name };
    if (p.body) part.body = p.body;
    part.sources = p.sources; part.text = p.text;
    part.objects = p.objects.map(n => { const o = byName.get(n); if (!o) throw new Error(`level ${pkg.manifest.id}: part ${p.id} names an object ${n} that is not in the package`); return o; });
    if (p.noFade) part.noFade = true;
    return part;
  });
  // labels pick a copy whose state matches what the label says ("open Na⁺ channel" never rings a shut one)
  const byId = id => parts.find(q => q.id === id);
  byId('nav').anchorOk = (i, L) => { const c = nas[i]; if (!c || c.open === undefined) return true; return /shut|clos/.test(L?.text || '') ? c.open < 0.1 : /starting/.test(L?.text || '') ? c.open > 0.04 : /open/.test(L?.text || '') ? c.open > 0.5 : /clos|shut/.test(L?.text || '') ? c.open < 0.1 : true; };
  byId('ball').anchorOk = (i, L) => { const c = nas[i]; if (!c || c.h === undefined) return true; return /plug|inactivat/.test(L?.text || '') ? c.h < 0.3 : true; };
  byId('kv').anchorOk = (i, L) => { const c = ks[i]; if (!c || c.open === undefined) return true; return /open/.test(L?.text || '') ? c.open > 0.5 : /clos/.test(L?.text || '') ? c.open > 0.08 && c.open < 0.6 : true; };
  // labels for the ions hang on a copy just outside the mouth it is heading for (the pore itself is hidden by the channel protein)
  const nearMouth = v => 30 * Math.abs(Math.hypot(v.y, v.z) - (RM - 0.06)) + 0.6 * Math.max(0, RM - v.y);   // just inside the inner mouth, in the open
  for (const id of ['na', 'k']) { const q = byId(id); q.anchorPenalty = nearMouth; q.anchorMinScale = 0.5; }
  byId('naPump').anchorPenalty = () => 0;   // (only copies that are fully visible)
  byId('kPump').anchorPenalty = () => 0;

  // ---- per-frame update ----
  const nCol = 121;
  const colR = new Float32Array(nCol), colG = new Float32Array(nCol), colB = new Float32Array(nCol);
  const colLoc = Array.from({ length: nCol }, (_, i) => M.loc(-XL + 2 * XL * i / (nCol - 1)));
  const heads = [bandMeshes.oh.geometry, bandMeshes.ih.geometry];
  let lastMs = -1;
  const recolour = (T) => {
    for (let i = 0; i < nCol; i++) {
      const k = lutIndex(M.bil(M.res.V, T, colLoc[i])) * 3;
      colR[i] = LUT[k]; colG[i] = LUT[k + 1]; colB[i] = LUT[k + 2];
    }
    for (const g of heads) {
      const a = g.attributes.color.array, ix = g.userData.col;
      for (let v = 0; v < ix.length; v++) { const j = ix[v]; a[v * 3] = colR[j]; a[v * 3 + 1] = colG[j]; a[v * 3 + 2] = colB[j]; }
      g.attributes.color.needsUpdate = true;
    }
  };
  const cNaC = new THREE.Color(NA_CLOSED), cNaO = new THREE.Color(NA_OPEN), cKC = new THREE.Color(K_CLOSED), cKO = new THREE.Color(K_OPEN);
  const cBF = new THREE.Color(BALL_FREE), cBP = new THREE.Color(BALL_PLUG), _c = new THREE.Color();
  const rx = ang => _lq.setFromEuler(_e.set(ang, 0, 0));

  // One ion's life, s from 0 to 1. Na+ (dir +1) starts OUTSIDE at full size, is drawn in towards the channel mouth,
  // crosses the pore, then drifts away from the mouth on the inside, spreading out as it fades: so the ions pile up on
  // the inside. K+ (dir -1) is the mirror image.
  const sstep = (a0, a1, x) => { const u = Math.min(1, Math.max(0, (x - a0) / (a1 - a0))); return u * u * (3 - 2 * u); };
  const ionPos = (set, i, c, j, s, dir, open, wob) => {
    // along the pore axis, in nm/100: the ion waits crowded at the mouth it comes from (0 to 0.4), crosses the pore quickly (0.4 to 0.6),
    // then drifts away from the other mouth (0.6 to 1); the pore is 5 nm long and the ion starts and ends 7 nm from the middle
    const g = s < 0.4 ? -0.07 + 0.025 * (s / 0.4) : s < 0.6 ? -0.045 + 0.09 * ((s - 0.4) / 0.2) : 0.045 + 0.025 * ((s - 0.6) / 0.4);
    const d = dir > 0 ? -g : g;
    const e = sstep(0, 0.08, s) * (1 - sstep(0.72, 0.86, s)) * open;
    if (e < 0.01) { set.hide(i); return; }
    const lx = hash01(c.id * 13 + j * 7 + 1) * 2 - 1, lt = hash01(c.id * 29 + j * 3 + 5) * 2 - 1;
    const amp = 0.03 * (1 - sstep(0, 0.36, s)) + 0.04 * sstep(0.6, 1, s);       // funnelled in towards the mouth it comes from, then spread out on the far side
    const w = 0.002 * Math.sin(wob);
    const x = c.P.x + w + lx * amp, tt = lt * amp;
    const px = c.P.y + c.u.y * d + c.u.z * tt, pz = c.P.z + c.u.z * d - c.u.y * tt;
    set.set(i, x, px, pz, e);
  };
  // live labels that ride on the wave, so the colour explains itself
  const marks = [];
  function updateMarks(T) {
    marks.length = 0;
    let xp = null, vp = -1e9, xu = null, vu = 1e9;
    for (let j = 0; j <= 120; j++) {
      const x = -XL + (2 * XL) * j / 120, v = M.bil(M.res.V, T, M.loc(x));
      if (x >= X_THRESH[0] && x <= X_THRESH[1] && v > vp) { vp = v; xp = x; }
      if (x >= X_UNDER[0] && x <= X_UNDER[1] && v < vu) { vu = v; xu = x; }
    }
    if (vp > -40) marks.push({ steps: ['threshold'], at: [xp, RO + 0.4, -0.2], text: vp < 0 ? `Threshold passed here (${Math.round(vp)} mV): more Na⁺ channels open, the voltage runs away upwards` : `Action potential here (${Math.round(vp)} mV): Na⁺ rushes in, inside turns positive`, strong: true });
    if (vu < -69 && xu !== null && (xp === null || Math.abs(xu - xp) > 2.5)) marks.push({ steps: ['undershoot'], at: [xu, RO + 0.4, -0.2], text: `Undershoot (${Math.round(vu)} mV): K⁺ flowing out, below rest` });
  }
  function update(tl) {
    const ms = M.msAt(tl), T = M.tloc(ms);
    if (Math.abs(ms - lastMs) > 1e-5) { lastMs = ms; recolour(T); updateMarks(T); }
    const B = blockAt(M, tl);
    const phase = tl / 0.9;
    // Na+ channels: the gate swings with m^3 and the inactivation ball with h (draws against the model's probabilities)
    for (let i = 0; i < N_NA; i++) {
      const c = nas[i];
      const a = naGateAt(M, c, B);
      const h = naBallAt(M, c, B);
      const open = a * h;
      c.open = open; c.h = h;
      putLocal(naGate, i, c, 0, -0.033, -0.015, rx(a * 1.45));   // the activation gate: a lens at the inner mouth of the pore, hinged at one edge
      const pl = 1 - h;                                          // 1: the inactivation gate has swung in and plugs the pore
      putLocal(naBall, i, c, lerp(0.046, 0, pl), lerp(-0.074, -0.043, pl), lerp(0.028, 0, pl));
      putLocal(naBody, i, c, 0, 0, 0);
      naBody.mesh.setColorAt(i, _c.copy(cNaC).lerp(cNaO, open));
      naBall.mesh.setColorAt(i, _c.copy(cBP).lerp(cBF, h));
      for (let j = 0; j < NI; j++) {
        const idx = i * NI + j;
        if (open < 0.02) { if (c.shown) { ionNa.hide(idx); } continue; }
        ionPos(ionNa, idx, c, j, ((phase + j / NI + c.u1 * 3) % 1 + 1) % 1, 1, open, tl * 7 + i + j);
      }
      c.shown = open >= 0.02;
    }
    // K+ channels: gate and colour follow n^4
    for (let i = 0; i < N_K; i++) {
      const c = ks[i];
      const o = kGateAt(M, c, B);
      putLocal(kGate, i, c, 0, -0.033, -0.012, rx(o * 1.45));
      putLocal(kBody, i, c, 0, 0, 0);
      c.open = o;
      kBody.mesh.setColorAt(i, _c.copy(cKC).lerp(cKO, o));
      for (let j = 0; j < NI; j++) {
        const idx = i * NI + j;
        if (o < 0.02) { if (c.shown) { ionK.hide(idx); } continue; }
        ionPos(ionK, idx, c, j, ((phase * 0.9 + j / NI + c.u1 * 3) % 1 + 1) % 1, -1, o, tl * 6 + i + j);
      }
      c.shown = o >= 0.02;
    }
    // pumps: always working, slowly (not part of the model)
    // the pump's ions are shown only before and after the spike: while Na+ is meant to be flowing in, a few Na+ moving out would confuse
    const pv = 1 - smoothstep(Math.min(1, Math.max(0, (tl - 5.4) / 1.4))) + smoothstep(Math.min(1, Math.max(0, (tl - 21.4) / 1.6)));
    for (let i = 0; i < N_PUMP; i++) {
      const c = pumps[i], pp = tl / 3.2 + i * 0.37;
      for (let j = 0; j < 3; j++) { const s = (((pp + j / 3) % 1) + 1) % 1; const d = -0.06 + 0.12 * s, e = Math.sin(Math.PI * s) ** 0.6 * pv; ionNaP.set(i * 3 + j, c.P.x + 0.004, c.P.y + c.u.y * d, c.P.z + c.u.z * d, e); }
      for (let j = 0; j < 2; j++) { const s = (((pp + 0.17 + j / 2) % 1) + 1) % 1; const d = 0.06 - 0.12 * s, e = Math.sin(Math.PI * s) ** 0.6 * pv; ionKP.set(i * 2 + j, c.P.x - 0.004, c.P.y + c.u.y * d, c.P.z + c.u.z * d, e); }
    }
    for (const s of [naGate, naBall, kGate, ionNa, ionK, ionNaP, ionKP]) s.flush();
    naBody.flush(); kBody.flush();
  }
  update(0);

  const tr = M.traces, tEnd = M.tEnd;
  const panel = [
    { kind: 'trace', id: 'vm', title: 'Voltage measured by the electrode', xLabel: 'time (ms, real)', yLabel: 'mV', xRange: [0, tEnd], yRange: [-85, 50], xTicks: [0, 2, 4, 6, 8, 10, 12], yTicks: [-80, -40, 0, 40],
      series: [{ label: 'V', color: '#c0622f', x: tr.t, y: tr.V }], cursorAt: tl => M.msAt(tl) },
    { kind: 'trace', id: 'g', title: 'Conductances', xLabel: 'time (ms, real)', yLabel: 'mS/cm²', xRange: [0, tEnd], yRange: [0, Math.ceil(Math.max(...tr.gNa, ...tr.gK) / 5) * 5], xTicks: [0, 2, 4, 6, 8, 10, 12],
      yTicks: Array.from({ length: Math.floor(Math.ceil(Math.max(...tr.gNa, ...tr.gK) / 5) * 5 / 10) + 1 }, (_, i) => i * 10),
      series: [{ label: 'g Na', color: '#19a58c', x: tr.t, y: tr.gNa }, { label: 'g K', color: '#a02fc0', x: tr.t, y: tr.gK }], cursorAt: tl => M.msAt(tl), height: 112 },
  ];
  for (const { il } of lods) il.attach(parts);
  const built = { root, parts, update, setLayer() {}, panel, marks, lodGroups: [], dispose() { releaseApModel(M); for (const n of groupNames) detail.unregister(n); } };
  // every protein set is a detail group of this scene: the engine calls detail.view each frame, which sets each instance's level
  const groupNames = lods.map(({ name, il }, k) => { const n = `actionPotential:${++built_n}:${k}:${name}`; const g = il.group(n); built.lodGroups.push(g); detail.register(g, built); return n; });
  return built;
}
