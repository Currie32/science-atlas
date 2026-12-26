// The cell membrane in the browser: builds the three.js objects from the decoded package (levels/membrane/bake.js made the buffers)
// and moves them. build(ctx, pkg) has the same shape as every place's build(): it returns { root, parts, update, setLayer }.
// Nothing here generates geometry (no kit/proteins.js, kit/lipids.js) and nothing is random: the lipid sites, the phases and the
// numbers of cycles, the sugar chains' roots and the water are arrays of the package. The motion is a pure function of the loop time.
//
// pkg = { manifest, buffers, geometry(name), texture(name), array(name) }; its typed arrays are shared by every build of the
// level, so nothing here may change them.
import * as THREE from 'three';
import { CUT_PLANES, setEmissive } from '../../kit/materials.js';
import { InstSet } from '../../kit/instances.js';
import { pastelMaterial } from '../../kit/pastel.js';
import { seg } from '../../kit/anim.js';

const hash01 = n => { n = Math.imul((n ^ 61) ^ (n >>> 16), 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };

export function build(ctx, pkg) {
  const { k: K, duration: T, headY: HEAD_Y, headR: HEAD_R, lipids, colours: COL, flip: flipAt, proteins } = pkg.manifest.extra;
  const { ampa: AMPA_AT, k2p: K2P_AT, peripheral: PERI_AT } = proteins;
  const W = (Math.PI * 2) / T;           // base angular frequency: every motion uses a whole number of cycles per loop

  // matrix = [flip about z] * Ry(ay) * Rx(ax) * Rz(az) * diag(1, sy, 1), written into a column-major instance array
  function setRot(arr, i, px, py, pz, ax, ay, az, flip, sy = 1, sc = 1) {
    const ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(ay), sb = Math.sin(ay), cc = Math.cos(az), sg = Math.sin(az);
    const a00 = cc, a01 = -sg, a02 = 0, a10 = ca * sg, a11 = ca * cc, a12 = -sa, a20 = sa * sg, a21 = sa * cc, a22 = ca;
    let m00 = cb * a00 + sb * a20, m01 = cb * a01 + sb * a21, m02 = cb * a02 + sb * a22;
    let m10 = a10, m11 = a11, m12 = a12;
    const m20 = -sb * a00 + cb * a20, m21 = -sb * a01 + cb * a21, m22 = -sb * a02 + cb * a22;
    if (flip) { m00 = -m00; m01 = -m01; m02 = -m02; m10 = -m10; m11 = -m11; m12 = -m12; }
    const o = i * 16;
    arr[o] = m00 * sc; arr[o + 1] = m10 * sc; arr[o + 2] = m20 * sc; arr[o + 3] = 0;
    arr[o + 4] = m01 * sy * sc; arr[o + 5] = m11 * sy * sc; arr[o + 6] = m21 * sy * sc; arr[o + 7] = 0;
    arr[o + 8] = m02 * sc; arr[o + 9] = m12 * sc; arr[o + 10] = m22 * sc; arr[o + 11] = 0;
    arr[o + 12] = px * K; arr[o + 13] = py * K; arr[o + 14] = pz * K; arr[o + 15] = 1;
  }
  function setPos(arr, i, px, py, pz, s = 1) {
    const o = i * 16;
    arr[o] = s; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0; arr[o + 4] = 0; arr[o + 5] = s; arr[o + 6] = 0; arr[o + 7] = 0;
    arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = s; arr[o + 11] = 0; arr[o + 12] = px * K; arr[o + 13] = py * K; arr[o + 14] = pz * K; arr[o + 15] = 1;
  }

  const root = new THREE.Group();
  const byName = new Map();   // the names the package's parts use -> three.js objects
  const add = (name, mesh) => { byName.set(name, mesh); root.add(mesh); return mesh; };
  const pastel = (hex, o = {}) => pastelMaterial(hex, { vertexColors: true, ...o });

  // ---- the lipid sites, one row each ----
  const S = pkg.array('sites');
  const sites = [];
  for (let k = 0; k * 12 < S.length; k++) {
    const [x, z, leaf, kind, psi, p0, p1, p2, p3, kj, kt, calm] = S.subarray(k * 12, k * 12 + 12);
    sites.push({ k, x, z, leaf, type: lipids[kind], psi, ph: [p0, p1, p2, p3], kj, kt, calm, flip: k === flipAt });
  }
  const flip = sites[flipAt];
  const phos = sites.filter(s => s.type !== 'CH' && !s.flip), chol = sites.filter(s => s.type === 'CH');

  // ---- heads, tails, cholesterol ----
  const headGeo = new THREE.SphereGeometry(HEAD_R * K, 10, 7);
  // one set of heads per lipid kind (and leaflet for phosphatidylcholine), so each has its own card
  const tint = new THREE.Color();
  const headKey = s => (s.type === 'PC' ? (s.leaf > 0 ? 'PC_out' : 'PC_in') : s.type);
  const headLists = {};
  for (const s of phos) (headLists[headKey(s)] ||= []).push(s);
  const heads = {};
  for (const [key, list] of Object.entries(headLists)) {
    heads[key] = new InstSet(headGeo.clone(), pastelMaterial(0xffffff, { r: 0.5 }), list.length, 18);
    list.forEach((s, i) => { s.harr = heads[key].mesh.instanceMatrix.array; s.hi = i; tint.set(COL[s.type]).multiplyScalar(0.94 + 0.1 * hash01(s.k * 7 + 1)); heads[key].mesh.setColorAt(i, tint); });
  }
  // tails: saturated and unsaturated, shared by both leaflets (one mesh each, one instance per tail)
  const nSat = phos.reduce((n, s) => n + (s.type === 'SM' ? 2 : 1), 0), nUn = phos.filter(s => s.type !== 'SM').length;
  const tailSat = new InstSet(pkg.geometry('tail-sat'), pastel(0xffffff, { r: 0.6 }), nSat, 18), tailUn = new InstSet(pkg.geometry('tail-unsat'), pastel(0xffffff, { r: 0.6 }), nUn, 18);
  let isat = 0, iun = 0;
  for (const s of phos) { s.tA = isat++; if (s.type === 'SM') { s.tB = isat++; s.tBsat = true; } else s.tB = iun++; }
  // cholesterol
  const cholSet = new InstSet(pkg.geometry('chol'), pastel(0xffffff, { r: 0.5 }), chol.length, 18);
  // the flipping lipid: its own head and two tails
  const flipHead = new InstSet(headGeo.clone(), pastelMaterial(COL.PC, { r: 0.5, em: 0xff6f9a, ei: 0.0 }), 1, 18);
  const flipTailA = new InstSet(pkg.geometry('tail-sat'), pastel(0xffffff, { r: 0.6 }), 1, 18), flipTailB = new InstSet(pkg.geometry('tail-unsat'), pastel(0xffffff, { r: 0.6 }), 1, 18);
  for (const [key, set] of Object.entries(heads)) add(`heads-${key}`, set.mesh);
  add('tail-sat', tailSat.mesh); add('tail-unsat', tailUn.mesh); add('chol', cholSet.mesh);
  add('flip-head', flipHead.mesh); add('flip-tail-a', flipTailA.mesh); add('flip-tail-b', flipTailB.mesh);

  // ---- proteins, cut through the middle ----
  const proteinMesh = (name, color) => {
    const g = pkg.geometry(name);
    const body = new InstSet(g, pastel(color, { clip: true }), 1, 18);
    // flat colour on the cut face: the inside of the surface, seen through the cut
    const cutMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.3), vertexColors: true, side: THREE.BackSide, clippingPlanes: CUT_PLANES });
    const cut = new InstSet(g, cutMat, 1, 18);
    add(name, body.mesh); add(`${name}-cut`, cut.mesh);
    return { body, cut };
  };
  const ampa = proteinMesh('ampa', 0x93a9ee), k2p = proteinMesh('k2p', 0xf3a0b0);
  const peri = new InstSet(pkg.geometry('peripheral'), pastel(0x82d4c8), 1, 18);
  add('peripheral', peri.mesh);

  // ---- sugar chains: on glycolipids and on the outer parts of the proteins ----
  const PG = pkg.array('protGly');
  const protGly = [];
  for (let i = 0; i * 7 < PG.length; i++) { const [p, x, y, z, nx, ny, nz] = PG.subarray(i * 7, i * 7 + 7); protGly.push({ at: p === 0 ? AMPA_AT : K2P_AT, v: [x, y, z], n: [nx, ny, nz] }); }
  const glyco = Array.from(pkg.array('glyco'), k => sites[k]);
  const nGly = new InstSet(pkg.geometry('nglycan'), pastel(0xffffff, { r: 0.45 }), Math.max(1, protGly.length), 18);
  const gang = new InstSet(pkg.geometry('ganglioside'), pastel(0xffffff, { r: 0.45 }), glyco.length, 18);
  add('nglycans', nGly.mesh); add('gangliosides', gang.mesh);

  // ---- a bracket beside the patch marking the bilayer's thickness (5 nm), clickable as 'the bilayer' ----
  const bracket = new THREE.Mesh(pkg.geometry('bracket'), pastelMaterial(0x6b5f55, { r: 0.6 }));
  bracket.position.set(0, 0, 0.25 * K);
  add('bracket', bracket);

  // ---- water above and below ----
  const WA = pkg.array('water');
  const water = [];
  for (let i = 0; i * 12 < WA.length; i++) {
    const [x, y, z, p0, p1, p2, k0, k1, k2, kr, ax, az] = WA.subarray(i * 12, i * 12 + 12);
    water.push({ x, y, z, ph: [p0, p1, p2], k: [k0, k1, k2], kr, ax, az });
  }
  const waterSet = new InstSet(pkg.geometry('water'), pastel(0xffffff, { r: 0.4 }), water.length, 18);
  add('water', waterSet.mesh);

  // ----- parts: the package lists the objects of each, in the order a click must try them -----
  const parts = pkg.manifest.parts.map(p => {
    const part = { id: p.id, name: p.name };
    if (p.body) part.body = p.body;
    part.sources = p.sources; part.text = p.text;
    part.objects = p.objects.map(n => { const o = byName.get(n); if (!o) throw new Error(`level ${pkg.manifest.id}: part ${p.id} names an object ${n} that is not in the package`); return o; });
    return part;
  });

  // ---- per-frame update: everything is a pure function of the loop time ----
  const mtx = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), vp = new THREE.Vector3(), vs = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), dv = new THREE.Vector3();
  const place = (set, i, p, dir, roll, s = 1) => {
    qa.setFromUnitVectors(up, dir.normalize()); qb.setFromAxisAngle(dir, roll); qa.premultiply(qb);
    vs.set(s, s, s); mtx.compose(p, qa, vs); set.mesh.setMatrixAt(i, mtx);
  };
  const headPos = new Float32Array(sites.length * 3);   // head centres this frame (nm), for the sugar chains
  function update(tt) {
    const t = ((tt % T) + T) % T;
    const sA = tailSat.mesh.instanceMatrix.array, uA = tailUn.mesh.instanceMatrix.array;
    // lipids
    let ddx = 0, ddz = 0;
    const drift = (s) => {
      const f = s.calm, ph = s.leaf > 0 ? 0 : 1.7;
      ddx = f * 0.55 * Math.sin(W * 2 * t + 0.45 * s.z + ph); ddz = f * 0.4 * Math.sin(W * 3 * t + 0.38 * s.x + 0.6 + ph);
    };
    const write = (list) => list.forEach((s) => {
      drift(s); const dx = ddx, dz = ddz, j = W * s.kj * t;
      const x = s.x + dx + 0.08 * Math.sin(j + s.ph[0]), z = s.z + dz + 0.07 * Math.sin(j * 0.87 + s.ph[1]), y = s.leaf * HEAD_Y + 0.07 * Math.sin(j * 1.13 + s.ph[2]);
      setPos(s.harr, s.hi, x, y, z);
      headPos[s.k * 3] = x; headPos[s.k * 3 + 1] = y; headPos[s.k * 3 + 2] = z;
      const c = Math.cos(s.psi), sn = Math.sin(s.psi), flipT = s.leaf < 0, w = W * s.kt * t;
      for (const [which, ox] of [[0, -0.2], [1, 0.2]]) {
        const ax = 0.2 * Math.sin(w + s.ph[which ? 3 : 0]) * (which ? 1 : 0.9) + 0.05, az = 0.2 * Math.sin(w * 1.21 + s.ph[which ? 1 : 2]) - 0.03, sy = 1 + 0.05 * Math.sin(w * 0.7 + which);
        const px = x + ox * c, pz = z + ox * sn, py = y - s.leaf * 0.38;
        if (which === 0) setRot(sA, s.tA, px, py, pz, ax, s.psi, az, flipT, sy);
        else if (s.tBsat) setRot(sA, s.tB, px, py, pz, ax, s.psi, az, flipT, sy);
        else setRot(uA, s.tB, px, py, pz, ax, s.psi, az, flipT, sy);
      }
    });
    write(phos);
    // cholesterol: rigid, so it only jiggles and sways a little
    const cA = cholSet.mesh.instanceMatrix.array;
    chol.forEach((s, i) => {
      drift(s); const dx = ddx, dz = ddz, j = W * s.kj * t;
      setRot(cA, i, s.x + dx + 0.06 * Math.sin(j + s.ph[0]), s.leaf * 1.62 + 0.05 * Math.sin(j * 1.1 + s.ph[1]), s.z + dz + 0.05 * Math.sin(j * 0.9 + s.ph[2]),
        0.05 * Math.sin(W * s.kt * t + s.ph[3]), s.psi, 0.06 * Math.sin(W * s.kt * t * 1.2 + s.ph[0]), s.leaf < 0);
    });
    // the flipping lipid: out to in (24.6 to 27 s), a pause, and back (27.8 to 29.8 s). Centre and angle, pivoting about the body.
    {
      const s = flip, u = seg(t, 24.6, 27) - seg(t, 27.8, 29.8), j = W * s.kj * t;
      drift(s); const dx = ddx, dz = ddz;
      const cy = 1.1 - 2.2 * u, phi = Math.PI * u;
      const hx = -0.95 * Math.sin(phi), hy = 0.95 * Math.cos(phi);     // the head, relative to the body centre
      const x = s.x + dx + 0.06 * Math.sin(j), z = s.z + dz;
      setPos(flipHead.mesh.instanceMatrix.array, 0, x + hx, cy + hy, z);
      const tailAt = (ox, arr, ax, az) => {
        // the tail attaches 0.38 nm below the head, and turns with the lipid
        const rx = ox * Math.cos(phi) + 0.38 * Math.sin(phi), ry = ox * Math.sin(phi) - 0.38 * Math.cos(phi);
        setRot(arr, 0, x + hx + rx, cy + hy + ry, z, ax, 0, az + phi, false);
      };
      tailAt(-0.2, flipTailA.mesh.instanceMatrix.array, 0.05, 0.0); tailAt(0.2, flipTailB.mesh.instanceMatrix.array, 0.05, 0.0);
      setEmissive(flipHead.mesh.material, 0xff6f9a, u > 0.02 && u < 0.98 ? 0.3 : 0);
      headPos[s.k * 3] = x + hx; headPos[s.k * 3 + 1] = cy + hy; headPos[s.k * 3 + 2] = z;
    }
    for (const set of [...Object.values(heads), tailSat, tailUn, cholSet, flipHead, flipTailA, flipTailB]) set.flush();
    // proteins drift a little (the fluid mosaic)
    const pa = { x: AMPA_AT.x + 0.3 * Math.sin(W * t + 0.4), z: AMPA_AT.z }, pk = { x: K2P_AT.x + 0.3 * Math.sin(W * t * 2 + 1.9), z: K2P_AT.z };
    for (const [pr, at, off] of [[ampa, AMPA_AT, pa], [k2p, K2P_AT, pk]]) {
      pr.body.set(0, off.x * K, 0, off.z * K, 1, 1, 1, 0, at.yaw, 0); pr.cut.set(0, off.x * K, 0, off.z * K, 1, 1, 1, 0, at.yaw, 0);
      pr.body.flush(); pr.cut.flush();
    }
    peri.set(0, PERI_AT.x * K, 0, PERI_AT.z * K, 1, 1, 1, 0, PERI_AT.yaw, 0); peri.flush();
    // sugar chains follow what they are attached to
    protGly.forEach((g, i) => {
      const off = g.at === AMPA_AT ? pa : pk, c = Math.cos(g.at.yaw), s = Math.sin(g.at.yaw);
      const sway = 0.12 * Math.sin(W * (3 + i) * t + i * 1.3);
      vp.set((off.x + g.v[0] * c + g.v[2] * s) * K, g.v[1] * K, (off.z - g.v[0] * s + g.v[2] * c) * K);
      dv.set(g.n[0] * c + g.n[2] * s + sway, g.n[1] + 0.3, -g.n[0] * s + g.n[2] * c + sway * 0.7);
      vp.addScaledVector(dv.clone().normalize(), -0.15 * K);
      place(nGly, i, vp, dv, i * 1.7 + 0.2 * Math.sin(W * 2 * t + i));
    });
    nGly.flush();
    glyco.forEach((s, i) => {
      const o = s.k * 3, sway = 0.1 * Math.sin(W * (4 + (i % 3)) * t + i);
      vp.set(headPos[o] * K, (headPos[o + 1] + HEAD_R * 0.7) * K, headPos[o + 2] * K);
      dv.set(sway, 1, sway * 0.6);
      place(gang, i, vp, dv, i * 2.1);
    });
    gang.flush();
    // water: small random motion and tumbling
    const wA = waterSet.mesh.instanceMatrix.array;
    water.forEach((w, i) => {
      const a = W * t;
      setRot(wA, i, w.x + 0.5 * Math.sin(a * w.k[0] + w.ph[0]), w.y + 0.45 * Math.sin(a * w.k[1] + w.ph[1]), w.z + 0.5 * Math.sin(a * w.k[2] + w.ph[2]), w.ax + a * w.kr, w.ax * 0.5 + a * w.kr * 0.7, w.az + a * w.kr * 1.3, false);
    });
    waterSet.flush();
  }
  update(0);
  return { root, parts, update, setLayer() {} };
}
