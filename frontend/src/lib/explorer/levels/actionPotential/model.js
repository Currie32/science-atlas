// "Action potential": what the bake, the runtime and the page's "How the model works" panel share. The voltage and the gates of the
// Hodgkin-Huxley cable (models/hh.js) are worked out once by the bake (bake.js) and come with the package; here they are read back:
// the timeline's model time, bilinear lookup, the traces at the electrode, and each channel's open or shut draws. Nothing here
// generates geometry, solves the model or draws a random number, and it uses no three.js.
import { HH } from '../../models/hh.js';

export const RO = 3.0;                   // outer surface of the membrane (axon radius, 0.3 um); scene units, 1 unit = 100 nm
export const RM = RO - 0.025;            // middle of the bilayer (5 nm thick)
export const XL = 10;                    // the patch runs from -XL to +XL (2 um)
export const XE = 0;                     // where the electrode is (scene x)
export const BLOCK = 0.25;               // seconds of timeline between fresh random draws for each channel
export const CABLE_FIELDS = ['V', 'm', 'h', 'n'];

// a fast integer hash to [0, 1)
export const hash01 = n => { n = Math.imul((n ^ 61) ^ (n >>> 16), 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
export const smoothstep = u => u * u * (3 - 2 * u);
export const lerp = (a, b, u) => a + (b - a) * u;

// um of model axon shown at scene x (`win` = the stretch of model axon across the patch)
export const xModel = (xs, win) => win[0] + ((xs + XL) / (2 * XL)) * (win[1] - win[0]);

// The cable's four fields, without loss (bake.js packs them): each place's series of 32-bit floats, as third differences along time,
// zigzagged, with the four bytes of all the numbers kept together (planes), which deflate packs well. Returns { V, m, h, n }, each
// Float32Array(nt * places) indexed [it * places + ix] like the cable's own arrays.
export function unpackCable(bytes, places, nt) {
  const count = places * nt, out = {};
  if (bytes.length !== CABLE_FIELDS.length * count * 4) throw new Error(`action potential: the cable is ${bytes.length} bytes, expected ${CABLE_FIELDS.length * count * 4}`);
  CABLE_FIELDS.forEach((name, f) => {
    const base = f * count * 4, arr = new Float32Array(count), bits = new Uint32Array(arr.buffer);
    for (let p = 0, i = 0; p < places; p++) {
      let d2 = 0, d1 = 0, v = 0;   // second difference, first difference, the value's bits
      for (let it = 0; it < nt; it++, i++) {
        const z = (bytes[base + i] | (bytes[base + count + i] << 8) | (bytes[base + 2 * count + i] << 16) | (bytes[base + 3 * count + i] << 24)) >>> 0;
        d2 = (d2 + ((z >>> 1) ^ -(z & 1))) | 0;   // z is the zigzagged third difference
        d1 = (d1 + d2) | 0;
        v = (v + d1) | 0;
        bits[it * places + p] = v >>> 0;
      }
    }
    out[name] = arr;
  });
  return out;
}

// The model over the places the scene reads. meta: { places, nt, first (the index on the whole cable of the first place kept), nx (of
// the whole cable), dx (um), sd (ms between samples), dt (ms of one solver step), win, ev, tEnd }; fields: { V, m, h, n }.
export function axonModel(meta, fields) {
  const { places, nt, first, nx, dx, sd, dt, win, ev, tEnd } = meta, { V, m, h, n } = fields;
  const every = Math.round(sd / dt);
  const t = Float32Array.from({ length: nt }, (_, it) => it * every * dt);   // the times of the samples, as the cable wrote them
  const res = { V, m, h, n, nx: places, nt, t };
  // timeline seconds -> model milliseconds, piecewise linear through the step boundaries
  const keysTl = [0, 3.4, 6.8, 11, 16, 21.4, 27.4];
  const keysMs = [0, ev.enter, ev.thr, ev.peak + 0.15, ev.rest, ev.rec, ev.end];
  const msAt = tl => {
    if (tl <= 0) return 0;
    for (let i = 1; i < keysTl.length; i++) if (tl <= keysTl[i]) return keysMs[i - 1] + (keysMs[i] - keysMs[i - 1]) * (tl - keysTl[i - 1]) / (keysTl[i] - keysTl[i - 1]);
    return ev.end;
  };
  // one point of the arrays at (model time, scene x), bilinear
  const loc = xs => { const f = Math.min(nx - 1.001, Math.max(0, xModel(xs, win) / dx - 0.5)), i0 = Math.floor(f); return { i0: i0 - first, fx: f - i0 }; };
  const tloc = ms => { const f = Math.min(nt - 1.001, Math.max(0, ms / sd)), it = Math.floor(f); return { it, ft: f - it }; };
  const bil = (arr, T, L) => {
    const o0 = T.it * places + L.i0, o1 = o0 + places;
    const a = arr[o0] + (arr[o0 + 1] - arr[o0]) * L.fx, b = arr[o1] + (arr[o1 + 1] - arr[o1]) * L.fx;
    return a + (b - a) * T.ft;
  };
  // traces at the electrode
  const ie = Math.round(xModel(XE, win) / dx - 0.5) - first;
  const tr = Array.from(t), Ve = [], gNa = [], gK = [], mm = [], hh = [], nn = [];
  for (let it = 0; it < nt; it++) {
    const o = it * places + ie;
    Ve.push(V[o]);
    gNa.push(HH.gNa * m[o] ** 3 * h[o]);
    gK.push(HH.gK * n[o] ** 4);
    mm.push(m[o]); hh.push(h[o]); nn.push(n[o]);   // the gates at the electrode (for the model panel)
  }
  return { res, ev, sd, tEnd, msAt, loc, tloc, bil, traces: { t: tr, V: Ve, gNa, gK, m: mm, h: hh, n: nn } };
}

// The model of the level that is built now, for the page's "How the model works" panel (components/explorer/model/live.js). The
// runtime sets it when it builds the level and lets go of it when that scene is disposed; null while the level is not built.
let current = null;
export const setApModel = M => { current = M; };
export const releaseApModel = M => { if (current === M) current = null; };
export const apModel = () => current;

// ---------- channels ----------
// where a channel sits: x along the axon, a around it (from the back wall, z < 0); u is the outward normal, P the point in the bilayer
export function siteOf(x, a) {
  const u = [0, Math.sin(a), -Math.cos(a)];
  return { x, a, u, P: [x, RM * u[1], RM * u[2]] };
}

// A channel's fixed draw (u1 for its opening, u2 for its inactivation), shifted a little every block, against the model's probability.
const shiftOf = (c, which, k) => hash01(c.id * 977 + which * 131 + k) * 0.3;
const draw = (c, which, k, p) => {
  const u0 = which === 0 ? c.u1 : c.u2;
  let u = u0 + shiftOf(c, which, k); if (u >= 1) u -= 1;
  return u < p ? 1 : 0;
};
const stateAt = (M, c, which, k, T, field, pw) => draw(c, which, k, Math.pow(M.bil(field, T, c.L), pw));

// the block of timeline a moment is in: its index, how far into it (eased), and where the model is at its two ends
export function blockAt(M, tl) {
  const k = Math.floor(tl / BLOCK);
  return { k, f: smoothstep(tl / BLOCK - k), T0: M.tloc(M.msAt(k * BLOCK)), T1: M.tloc(M.msAt((k + 1) * BLOCK)) };
}
// the channel's gates at a moment: the activation gate (m^3, or n^4 for K+) and the inactivation gate (h; 1 is open)
export const naGate = (M, c, B) => lerp(stateAt(M, c, 0, B.k, B.T0, M.res.m, 3), stateAt(M, c, 0, B.k + 1, B.T1, M.res.m, 3), B.f);
export const naBall = (M, c, B) => lerp(stateAt(M, c, 1, B.k, B.T0, M.res.h, 1), stateAt(M, c, 1, B.k + 1, B.T1, M.res.h, 1), B.f);
export const kGate = (M, c, B) => lerp(stateAt(M, c, 0, B.k, B.T0, M.res.n, 4), stateAt(M, c, 0, B.k + 1, B.T1, M.res.n, 4), B.f);

// The close-up channels of the steps "rise" and "fall" (the cluster channel that is open for most of the step, from the same draws as
// the motion). nas, ks: channels with { x, a, u, P, L, id, u1, u2 }; nCluster: how many of the first K+ channels are the cluster's.
// Returns { na: [x, y, z], k: [x, y, z] }.
export function heroSpots(M, nas, ks, nCluster) {
  const openNaAt = (c, tl) => { const B = blockAt(M, tl); return naGate(M, c, B) * naBall(M, c, B); };
  const openKAt = (c, tl) => kGate(M, c, blockAt(M, tl));
  const naHAt = (c, tl) => naBall(M, c, blockAt(M, tl));
  const hero = (list, fn, t0, t1, extra = null) => {
    const times = []; for (let t = t0; t <= t1 + 1e-9; t += 0.25) times.push(t);
    let best = null, bs = -1;
    for (const c of list) { const sc = Math.min(...[0.5, 0.8].map(u => fn(c, t0 + (t1 - t0) * u))) * 10 + times.reduce((n, t) => n + fn(c, t), 0) / times.length + (extra ? extra(c, t0, t1) : 0); if (sc > bs) { bs = sc; best = c; } }
    return best.P.map((p, i) => p + best.u[i] * -0.02);
  };
  const facing = c => Math.abs(c.a) < 0.6;   // on the lower wall, which faces the camera
  // the K+ close-up should also hold a Na+ channel plugged by its inactivation gate (the step labels one), at both checked times
  const plugged = (c, t0, t1) => { let best = 0; for (const n of nas.filter(facing)) if (Math.hypot(n.P[0] - c.P[0], n.P[1] - c.P[1], n.P[2] - c.P[2]) < 0.08) { const ok = [0.5, 0.8].every(u => naHAt(n, t0 + (t1 - t0) * u) < 0.2); if (ok) best = 30; } return best; };
  return { na: hero(nas.filter(facing), openNaAt, 6.8, 11), k: hero(ks.slice(0, nCluster), openKAt, 11, 16, plugged) };   // the K+ cluster sits among the dense Na+ cluster
}
