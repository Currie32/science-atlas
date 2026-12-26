// The synapse in the browser: builds the three.js objects from the decoded package (levels/synapse/bake.js made the buffers) and
// moves them. build(ctx, pkg) has the same shape as every place's build(): it returns { root, parts, update, setLayer }.
// Nothing here generates geometry (no kit/proteins.js, kit/blobs.js, kit/membrane.js, kit/tube.js) and nothing is random: the
// meshes, the places of the vesicles and of the glutamate and the ion paths come with the package; only small three.js primitives
// (cylinders, capsules, spheres, the pulse ring) are made here. The motion is a pure function of the timeline time (what the
// bake's close-ups follow is in motion.js).
//
// pkg = { manifest, buffers, geometry(name), texture(name), array(name) }; its typed arrays are shared by every build of the
// level, so nothing here may change them.
//
// Layers. ctx.layer === 'alzheimers' builds the Alzheimer's version: a smaller spine head, fewer vesicles, receptors and ions,
// amyloid-β in the cleft, one receptor pulled inside. It is a separate build.
import * as THREE from 'three';
import { phys, std, setEmissive } from '../../kit/materials.js';
import { InstSet } from '../../kit/instances.js';
import { InstancedLod } from '../../kit/instancedLod.js';
import { pastelMaterial } from '../../kit/pastel.js';
import { seg, lin, lerp } from '../../kit/anim.js';
import { detail } from '../../engine/detail.js';
import { TOP, MID } from '../../places/synapseAnchors.js';
import { BOT, DOTS, jit, naPose, mgPose, vesiclePose, dotPose, fusion } from './motion.js';

const NM = 1 / 150;                // scene units per nanometre
const VR = 0.133;                  // vesicle radius (about 40 nm)
const PINK = 0xe5a0a6, PINKIN = 0xf7d6d6;       // sending side
const LILAC = 0xd495c4, LILACIN = 0xf2d3ea;     // receiving side
const TEAL = 0x86c2b0, TEALIN = 0xd3ece4;       // astrocyte
const AMPA_A = 0x93a9ee, AMPA_B = 0xc4d8ff;
const NMDA_A = 0xb494e4, NMDA_B = 0xdcc4ff;

const rows = (a, n) => Array.from({ length: a.length / n }, (_, i) => Array.from(a.subarray(i * n, i * n + n)));

let builtN = 0;   // makes each built scene's detail group names unique (the healthy and Alzheimer's variants are both cached)
export function build(ctx, pkg) {
  const E = pkg.manifest.extra, ad = ctx.layer === 'alzheimers', sfx = ad ? ':ad' : '';
  const D = ad ? E.alzheimers : E.healthy;          // the lists the motion starts from
  const HS = D.hs;                                   // spine head size
  const { docked, fi, chan, ampaPos, nmdaXZ, es: ES, em: EM, ck: CK, abBase, glu, naIons, caIons, caIn } = D;
  const ves = rows(pkg.array('vesicles' + sfx), 3);  // 0..docked - 1 docked, then reserve
  const dotOff = rows(pkg.array('dots' + sfx), 3);
  const cleftPos = rows(pkg.array('cleft' + sfx), 3);
  const nDocked = docked.length, nV = ves.length, nAmpa = ampaPos.length, nNmda = nmdaXZ.length, nGlu = glu.length;
  const root = new THREE.Group();
  const byName = new Map();
  const reg = (name, obj) => { byName.set(name, obj); return obj; };
  // a mesh of the package; the two layers share a name where the geometry is the same
  const baked = (name, mat) => reg(name, new THREE.Mesh(pkg.geometry(pkg.manifest.meshes.some(m => m.name === name + sfx) ? name + sfx : name), mat));

  // protein instances come in two levels of detail, chosen per instance by the pixel rule (kit/instancedLod.js, engine/detail.js)
  const lods = [];
  const lodSet = (name, mat, count) => {
    const geos = { lo: pkg.geometry(`${name}.lo`), hi: pkg.geometry(`${name}.hi`) };
    for (const g of [geos.lo, geos.hi]) g.computeBoundingSphere();
    const set = new InstSet(geos.lo, mat, count);
    lods.push({ name, il: new InstancedLod(set, geos, E.feature[name]) });
    return set;
  };
  const pastel = (hex, o = {}) => pastelMaterial(hex, { vertexColors: true, ...o });
  const small = (geo, mat, count) => new InstSet(geo, mat, count);
  const ball = (r, w, h) => new THREE.SphereGeometry(r, w, h);

  // the membranes cut open (the two lathes of each, with the darker rim): the same materials as kit/membrane.js lathePair
  const lathe = (name, color, inside, rim) => {
    const outer = baked(`${name}-outer`, phys(color, { clip: true, side: THREE.DoubleSide, r: 0.5, cc: 0.35, sh: 0.3 }));
    const inner = baked(`${name}-inner`, phys(inside, { clip: true, side: THREE.BackSide, r: 0.8, cc: 0, sh: 0 }));
    const edge = baked(`${name}-rim`, phys(rim, { r: 0.5, cc: 0.3 }));
    root.add(outer, inner, edge);
    return { outer, inner, edge };
  };

  // ---- sending bouton ----
  lathe('bouton', PINK, PINKIN, 0xb8606a);
  // active zone: a dense disc of protein on the inside of the membrane
  const azone = reg('azone', new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.04, 48), phys(0x9a7d86, { r: 0.8, cc: 0, sh: 0, clip: true, side: THREE.DoubleSide, op: 0.45 })));
  azone.position.y = BOT + 0.035;
  root.add(azone);

  // ---- spine head, neck and dendrite shaft ----
  const spine = lathe('spine', LILAC, LILACIN, 0x9a5a8c);
  const SHAFT_R = 0.8, shaftTop = TOP - 2.3, shaftY = shaftTop - SHAFT_R;
  const shaftG = new THREE.CylinderGeometry(SHAFT_R, SHAFT_R, 9, 64, 1, true); shaftG.rotateZ(Math.PI / 2);
  const shaft = reg('shaft', new THREE.Mesh(shaftG, phys(LILAC, { clip: true, side: THREE.DoubleSide, r: 0.5, cc: 0.35, sh: 0.3 })));
  shaft.position.y = shaftY;
  const shaftInG = new THREE.CylinderGeometry(SHAFT_R - 0.045, SHAFT_R - 0.045, 9, 64, 1, true); shaftInG.rotateZ(Math.PI / 2);
  const shaftIn = reg('shaft-in', new THREE.Mesh(shaftInG, phys(LILACIN, { clip: true, side: THREE.BackSide, r: 0.8, cc: 0, sh: 0 })));
  shaftIn.position.y = shaftY;
  const shaftRim = baked('shaft-rim', phys(0x9a5a8c, { r: 0.5 }));
  root.add(shaft, shaftIn, shaftRim);
  root.add(baked('mts', phys(0x6d8fcf, { r: 0.4 })));
  root.add(baked('actin', phys(0xb07a98, { r: 0.6 })));

  // postsynaptic density
  const psd = reg('psd', new THREE.Mesh(new THREE.CylinderGeometry(0.62 * HS, 0.6 * HS, 0.16, 48), phys(0x6e3d5c, { clip: true, r: 0.9, cc: 0, sh: 0, side: THREE.DoubleSide, op: 0.55 })));
  psd.position.y = TOP - 0.09;
  root.add(psd);

  // ---- cleft haze (clickable "cleft") ----
  const cleft = reg('cleft', new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, BOT - TOP, 48, 1, true, Math.PI / 2, Math.PI), phys(0xa8d4f2, { op: 0.13, side: THREE.DoubleSide, r: 0.3, cc: 0, sh: 0 })));
  root.add(cleft);

  // ---- astrocyte process: a skirt around the cleft, open at the front ----
  root.add(baked('astro', phys(TEAL, { clip: true, side: THREE.DoubleSide, r: 0.5, cc: 0.35, sh: 0.3 })),
    baked('astro-in', phys(TEALIN, { clip: true, side: THREE.BackSide, r: 0.8, cc: 0, sh: 0 })),
    baked('astro-rim', phys(0x3f8f7d, { r: 0.5 })));

  // EAAT transporters on the tip of the astrocyte process: they stand still (their matrices come with the package)
  const eaatM = pkg.array('eaat'), nEaat = eaatM.length / 16;
  const eaat = lodSet('eaat', pastelMaterial(0x9fdcb4, { vertexColors: true }), nEaat);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < nEaat; i++) eaat.mesh.setMatrixAt(i, m4.fromArray(eaatM, i * 16));
  eaat.flush();
  root.add(reg('eaat', eaat.mesh));

  // ---- vesicles ----
  const vesSet = small(ball(VR, 20, 14), phys(0xfff1c2, { op: 0.6, r: 0.15, cc: 0.8, sh: 0 }), nV);
  const dotsInV = small(ball(0.0023, 8, 6), std(0x2fa36a, { em: 0x0c4d2c, ei: 0.4 }), nV * DOTS);
  root.add(reg('vesicles', vesSet.mesh), reg('dots', dotsInV.mesh));
  const snares = lodSet('snare', pastel(0xf3cf86), nDocked);
  root.add(reg('snares', snares.mesh));

  // ---- calcium channels ----
  const vg = lodSet('vgcc', pastel(0xffffff), chan.length);
  const gates = small(pkg.geometry('gateSmall'), pastelMaterial(0x8a6a44, { vertexColors: true }), chan.length);
  root.add(reg('vgcc', vg.mesh), reg('gates', gates.mesh));

  // ---- mitochondrion with cristae ----
  const mito = new THREE.Group(); mito.position.set(0.82, BOT + 1.33, 0); mito.rotation.z = -0.35;
  const cap1 = new THREE.CapsuleGeometry(0.28, 0.7, 12, 32); cap1.rotateZ(Math.PI / 2);
  const cap2 = new THREE.CapsuleGeometry(0.24, 0.66, 12, 32); cap2.rotateZ(Math.PI / 2);
  const mOuter = reg('mito-outer', new THREE.Mesh(cap1, phys(0xe58a45, { clip: true, side: THREE.DoubleSide, r: 0.45 })));
  const mIn = reg('mito-in', new THREE.Mesh(cap2, phys(0xf6c38f, { clip: true, side: THREE.BackSide, r: 0.8, cc: 0 })));
  const mCrist = reg('mito-crista', baked('cristae', phys(0xc8642a, { clip: true, r: 0.6, side: THREE.DoubleSide })));
  mito.add(mOuter, mIn, mCrist); root.add(mito);

  // ---- receptors ----
  const ampa = lodSet('ampa', pastel(0xffffff), nAmpa);
  const ampaN = lodSet('ampa', pastel(0xffffff), 1);   // the receptor the endosome delivers
  root.add(reg('ampa', ampa.mesh), reg('ampaNew', ampaN.mesh));
  const nmda = lodSet('nmda', pastel(0xffffff), nNmda + (ad ? 1 : 0));
  root.add(reg('nmda', nmda.mesh));
  const mg = small(ball(0.0014, 14, 10), phys(0xb7c2cf, { r: 0.25, metal: 0.4, cc: 0.4, sh: 0 }), nNmda);
  root.add(reg('mg', mg.mesh));

  // ---- inside the spine: endosome with a stored AMPA receptor, CaMKII ----
  const endoMat = phys(0xe9eefc, { op: 0.5, r: 0.2, cc: 0.8, sh: 0 });
  const endo = reg('endo', new THREE.Mesh(ball(0.19, 28, 20), endoMat));
  root.add(endo);
  let nmdaIn = null;
  if (ad) {
    nmdaIn = reg('nmdaIn', new THREE.Mesh(ball(0.17, 24, 18), phys(0xf3e6f0, { op: 0.5, r: 0.2, cc: 0.8, sh: 0 })));
    nmdaIn.position.set(0.3, TOP - 0.62, -0.15);
    root.add(nmdaIn);
  }
  const ckLay = E.camkii;                              // the outward directions of the twelve kinase domains
  const ckHub = lodSet('hub', pastel(0xffffff), 1);
  const ckKin = lodSet('kinase', pastel(0xffffff), ckLay.length);
  const ckStalk = small(pkg.geometry('rod'), pastelMaterial(0xc9d8d1, {}), ckLay.length);   // the linker between hub and kinase: its length is the moving part
  root.add(reg('ck-hub', ckHub.mesh), reg('ck-kin', ckKin.mesh), reg('ck-stalk', ckStalk.mesh));

  // ---- particles ----
  const gluSet = small(ball(0.0023, 8, 6), std(0x2fa36a, { em: 0x0c4d2c, ei: 0.45 }), nGlu);
  const caSet = small(ball(0.0013, 10, 8), std(0xf0b429, { em: 0x8a5a00, ei: 0.4 }), 12);
  const caSp = small(ball(0.0013, 10, 8), std(0xf0b429, { em: 0x8a5a00, ei: 0.4 }), 10);   // Ca2+ in the spine (through the NMDA receptors)
  const naSet = small(ball(0.0013, 10, 8), std(0x8aa4bd, { em: 0x2a3d52, ei: 0.3 }), nAmpa * 2);
  root.add(reg('glu', gluSet.mesh), reg('ca', caSet.mesh), reg('caSp', caSp.mesh), reg('na', naSet.mesh));

  // AP pulse ring that travels down the terminal membrane
  const boutonProfile = E.bouton;
  const pulseMat = phys(0xfff2b0, { clip: true, r: 0.3, cc: 0, sh: 0, em: 0xffd36b, ei: 1.4, side: THREE.DoubleSide });
  pulseMat.transparent = true;
  const pulse = reg('pulse', new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 64), pulseMat));
  pulse.rotation.x = Math.PI / 2; pulse.visible = false;
  root.add(pulse);

  // amyloid-β oligomers (Alzheimer's)
  let abSet = null;
  if (ad) {
    abSet = small(ball(0.03, 12, 9), phys(0xc0392b, { r: 0.4, cc: 0.5, sh: 0 }), abBase.length);
    abBase.forEach((p, i) => abSet.set(i, ...p));
    abSet.flush();
    root.add(reg('abeta', abSet.mesh));
  }

  // ----- parts: the package lists the objects of each, in the order a click must try them -----
  const parts = pkg.manifest.parts.filter(p => ad || !E.adOnly.includes(p.id)).map(p => {
    const part = { id: p.id, name: (ad && E.ad.name[p.id]) || p.name };
    if (p.body) part.body = p.body;
    part.sources = p.sources; part.text = (ad && E.ad.text[p.id]) || p.text;
    part.objects = p.objects.map(n => { const o = byName.get(n); if (!o) throw new Error(`level ${pkg.manifest.id}: part ${p.id} names an object ${n} that is not built`); return o; });
    return part;
  });

  // where a label may hang: on the copy that shows the thing (the fusing vesicle, an ion on its way through a channel, glutamate in the cleft)
  const [fx, fz] = docked[fi];
  const part = id => parts.find(x => x.id === id);
  part('vesicles').anchorPenalty = v => 2 * Math.hypot(v.x - fx, v.y - (BOT + 0.2), v.z - fz);
  part('gluVes').anchorPenalty = v => 2 * Math.hypot(v.x - fx, v.y - (BOT + 0.2), v.z - fz); part('gluVes').anchorMinScale = 0.25;
  part('ca').anchorPenalty = v => 3 * Math.abs(v.y - (BOT + 0.08));
  part('caSp').anchorPenalty = v => 3 * Math.abs(v.y - (TOP - 0.1));
  part('na').anchorPenalty = v => 3 * Math.abs(v.y - (TOP - 0.1));
  part('nmda').anchorOk = i => i < nNmda;   // never the Alzheimer's receptor pulled inside the spine: it is neither open nor blocked
  part('glu').anchorPenalty = v => 3 * Math.max(0, Math.abs(v.y) - 0.07);

  const glowMats = [spine.outer.material, shaft.material];
  const motion = { ves, fi };
  const P = {}, Q = {}, gp = { x: 0, y: 0, z: 0, s: 0 };

  // ---- per-frame update: everything is a pure function of the timeline time t ----
  function update(t) {
    // pulse
    const pu = lin(t, 0.1, 1.4);
    pulse.visible = pu > 0 && pu < 1;
    if (pulse.visible) {
      const e = 1 - pu, idx = Math.min(boutonProfile.length - 1, Math.max(0, Math.round(e * (boutonProfile.length - 1))));
      const [r, y] = boutonProfile[idx];
      pulse.position.y = y; pulse.scale.set(Math.max(r - 0.02, 0.04), Math.max(r - 0.02, 0.04), 1);
      pulse.scale.z = 1;
    }
    // channels
    const gO = seg(t, 1.3, 1.7) * (1 - seg(t, 3.4, 3.9));
    chan.forEach(([x, z], c) => {
      vg.setDir(c, x, BOT + MID, z, 0, -1, 0, 1);
      vg.colorLerp(c, 0xe3be8c, 0xffd966, gO);
      gates.set(c, x + 0.05 * gO, BOT + MID - 6.2 * NM, z - 1.2 * NM, 1, 1, 1, 0, 0, 0.35 * gO);   // a lens over the outer mouth of the pore, hinged at one edge
    });
    vg.flush(); gates.flush();
    // calcium into the terminal
    caIons.forEach((p, i) => {
      const u = seg(t, p.t0, p.t0 + 1.0);
      const s = seg(t, p.t0, p.t0 + 0.08) * (1 - seg(t, 4.6 + 0.15 * p.k, 5.4));
      if (s <= 0.001) { caSet.hide(i); return; }
      const j = jit(i, t, 0.004 * seg(t, p.t0 + 0.9, p.t0 + 1.2));
      const y0 = BOT - 0.1, y1 = BOT + 0.08;
      let x = p.x, y, z = p.z;
      if (u < 0.5) y = lerp(y0, y1, u * 2); else { y = lerp(y1, p.end[1], (u - 0.5) * 2); x = lerp(p.x, p.end[0], (u - 0.5) * 2); z = lerp(p.z, p.end[2], (u - 0.5) * 2); }
      caSet.set(i, x + j[0], y + j[1], z + j[2], s);
    });
    // calcium into the spine through NMDA receptors
    caIn.forEach((p, i) => {
      const s = seg(t, p.t0, p.t0 + 0.08) * (1 - seg(t, 10.4, 11.3));
      if (s <= 0.001) { caSp.hide(i); return; }
      const u = seg(t, p.t0, p.t0 + 1.0);
      const j = jit(40 + i, t, 0.004 * seg(t, p.t0 + 0.9, p.t0 + 1.3));
      let x = p.x, y, z = p.z;
      if (u < 0.5) y = lerp(TOP + 0.1, TOP - 0.05, u * 2); else { y = lerp(TOP - 0.05, p.end[1], (u - 0.5) * 2); x = lerp(p.x, p.end[0], (u - 0.5) * 2); z = lerp(p.z, p.end[2], (u - 0.5) * 2); }
      caSp.set(i, x + j[0], y + j[1], z + j[2], s);
    });
    caSet.flush(); caSp.flush();
    // sodium into the spine through AMPA receptors
    naIons.forEach((p, i) => {
      naPose(p, i, t, P);
      if (P.s === 0) { naSet.hide(i); return; }
      naSet.set(i, P.x, P.y, P.z, P.s);
    });
    naSet.flush();
    // depolarisation glow on the spine
    const gl = seg(t, 5.4, 6.6) * (1 - seg(t, 9.6, 10.6)) * (ad ? 0.6 : 1);
    for (const m of glowMats) setEmissive(m, 0xff8a3d, 0.42 * gl);
    // vesicles
    const f = fusion(t);
    for (let v = 0; v < nV; v++) {
      vesiclePose(motion, v, t, Q);
      vesSet.set(v, Q.x, Q.y, Q.z, Q.sx, Q.sy, Q.sz);
      for (let d = 0; d < DOTS; d++) {
        dotPose(Q, dotOff[v * DOTS + d], v * DOTS + d, t, P);
        dotsInV.set(v * DOTS + d, P.x, P.y, P.z, P.s);
      }
    }
    vesSet.flush(); dotsInV.flush();
    // SNARE complexes zip up and vanish under the fusing vesicle
    for (let v = 0; v < nDocked; v++) {
      const k = v === fi ? 1 - 0.92 * f : 1;
      snares.set(v, docked[v][0], BOT + 0.07, docked[v][1], 1, 0.83 * k, 1, 0, v * 1.3, 0);
    }
    snares.flush();
    // glutamate released into the cleft
    const gluPose = (g, j, tt, o, jitter) => {
      if (tt < g.tRel) { o.s = 0; return; }
      const C = cleftPos[j];
      const aJ = seg(tt, g.tRel + 0.5, g.tRel + 0.9);
      const jj = jitter ? jit(300 + j, tt, 0.006 * aJ) : [0, 0, 0];
      const e0 = seg(tt, g.tRel, g.tRel + 0.55);
      let x = lerp(fx, C[0], e0) + jj[0], y = lerp(BOT - 0.005, C[1], e0) + jj[1], z = lerp(fz, C[2], e0) + jj[2];
      if (g.site) {
        const eB = seg(tt, g.tb, g.tb + 0.7);
        x = lerp(x, g.site[0], eB); y = lerp(y, g.site[1], eB); z = lerp(z, g.site[2], eB);
      }
      const eU = seg(tt, g.tUp, g.tUp + 0.85);
      x = lerp(x, g.E[0], eU); y = lerp(y, g.E[1], eU); z = lerp(z, g.E[2], eU);
      o.x = x; o.y = y; o.z = z; o.s = seg(tt, g.tRel, g.tRel + 0.1) * (1 - seg(tt, g.tUp + 0.65, g.tUp + 0.85));
    };
    glu.forEach((g, j) => {
      gluPose(g, j, t, gp, true);
      if (gp.s <= 0.001) { gluSet.hide(j); return; }
      gluSet.set(j, gp.x, gp.y, gp.z, gp.s);
    });
    gluSet.flush();
    // AMPA receptors
    const aO = seg(t, 5.0, 5.5) * (1 - seg(t, 10.4, 11.1));
    ampaPos.forEach(([x, z], i) => {
      ampa.set(i, x, TOP - MID, z, 1, 1, 1, 0, i * 0.9 + 0.15 * aO, 0);   // binding twists the four subunits slightly
      ampa.colorLerp(i, AMPA_A, AMPA_B, aO);
    });
    // endosome and the receptor it delivers (healthy only)
    const goes = !ad;
    const mv = goes ? seg(t, 9.0, 9.8) * (1 - seg(t, 11.3, 12.0)) : 0;
    const ex = lerp(ES[0], EM[0], mv), ey = lerp(ES[1], EM[1], mv), ez = lerp(ES[2], EM[2], mv);
    const flat = goes ? seg(t, 9.8, 10.3) * (1 - seg(t, 10.9, 11.4)) : 0;
    endo.position.set(ex, ey, ez); endo.scale.set(1 + 0.2 * flat, 1 - 0.6 * flat, 1 + 0.2 * flat);
    endoMat.opacity = 0.5 - 0.2 * flat;   // stays visible as a membrane pocket
    const pIns = goes ? seg(t, 9.5, 10.0) * (1 - seg(t, 11.0, 11.7)) : 0;
    const sx0 = ex, sy0 = ey - 0.04, sz0 = ez;
    ampaN.set(0, lerp(sx0, EM[0], pIns), lerp(sy0, TOP - MID, pIns), lerp(sz0, EM[2], pIns), lerp(0.7, 1 + 0.06 * aO, pIns), lerp(0.7, 1 + 0.02 * aO, pIns), lerp(0.7, 1 + 0.06 * aO, pIns), 0, 0.5, 0);
    ampaN.colorLerp(0, AMPA_A, AMPA_B, aO * pIns);
    ampa.flush(); ampaN.flush();
    // NMDA receptors and their magnesium blocks
    const nO = seg(t, 7.3, 7.8) * (1 - seg(t, 10.6, 11.1));
    nmdaXZ.forEach(([x, z], i) => {
      nmda.set(i, x, TOP - MID, z, 1, 1, 1, 0, i * 1.3 + 0.12 * nO, 0);
      nmda.colorLerp(i, NMDA_A, NMDA_B, nO);
      mgPose([x, z], i, t, P);
      mg.set(i, P.x, P.y, P.z, 1);
    });
    if (ad) { nmda.set(nNmda, nmdaIn.position.x, nmdaIn.position.y - 0.02, nmdaIn.position.z, 0.8, 0.8, 0.8, Math.PI, 0.4, 0); nmda.colorLerp(nNmda, NMDA_A, NMDA_B, 0); }
    mg.flush(); nmda.flush();
    // CaMKII
    const k = goes ? seg(t, 8.8, 9.4) * (1 - seg(t, 11.0, 11.8)) : 0;
    // switched on, the twelve kinase domains swing out from the hub on their linkers and the ring turns
    const R = lerp(6.4, 9.0, k), ang = k * (t - 8.8) * 1.2, ca = Math.cos(ang), sa = Math.sin(ang);
    ckLay.forEach(([dx0, dy, dz0], i) => {
      const dx = dx0 * ca + dz0 * sa, dz = -dx0 * sa + dz0 * ca;
      ckKin.setDir(i, CK[0] + dx * R * NM, CK[1] + dy * R * NM, CK[2] + dz * R * NM, dx, dy, dz, 1);
      ckKin.colorLerp(i, 0xbccfc5, 0x57d894, k);
      ckStalk.setDir(i, CK[0] + dx * 3.8 * NM, CK[1] + dy * 3.8 * NM, CK[2] + dz * 3.8 * NM, dx, dy, dz, 1, R - 5.1, 1);
    });
    ckHub.set(0, CK[0], CK[1], CK[2], 1, 1, 1, 0, ang, 0);
    ckHub.colorLerp(0, 0xa9bfb4, 0x86d6ae, k);
    ckKin.flush(); ckStalk.flush(); ckHub.flush();
    // amyloid-β jostles
    if (abSet) { abBase.forEach((p, i) => { const j = jit(500 + i, t, 0.012); abSet.set(i, p[0] + j[0], p[1] + j[1], p[2] + j[2]); }); abSet.flush(); }
  }

  update(0);
  for (const { il } of lods) il.attach(parts);
  const built = { root, parts, update, setLayer() {}, lodGroups: [], dispose() { for (const n of groupNames) detail.unregister(n); } };
  // every protein set is a detail group of this scene: the engine calls detail.view each frame, which sets each instance's level
  const groupNames = lods.map(({ name, il }, k) => { const n = `synapse:${ad ? 'ad' : 'h'}:${++builtN}:${k}:${name}`; const g = il.group(n); built.lodGroups.push(g); detail.register(g, built); return n; });
  return built;
}
