// Where the cargo vesicles of "Inside a neuron" are at a time: a pure function of the time. The generator (the label points, the children),
// and the level's runtime use it; no generator here, so the browser can import it.
import * as THREE from 'three';

export const DURATION = 30;   // seconds of the place's timeline
const Z = new THREE.Vector3(0, 0, 1);
const _tg = new THREE.Vector3(), _nn = new THREE.Vector3(), _up = new THREE.Vector3();

// { cargo, mts } -> (i, t) -> { at, up }: vesicle i rides its microtubule (mts[cargo[i].mt].pts) back and forth, sitting on the side of it
export function cargoPoser({ cargo, mts }) {
  const CARGO_PATH = cargo.map(c => {
    const pts = mts[c.mt].pts, cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    return { pts, cum, len: cum[cum.length - 1] };
  });
  return function cargoPose(i, t) {
    const c = cargo[i], m = CARGO_PATH[i];
    // the transport cargo (c.extra) rests at s0 at t = T0 and eases away: (1 - cos) / 2 has no speed there
    const s = c.extra ? c.s0 + c.amp * (1 - Math.cos(2 * Math.PI * (t - c.T0) / DURATION)) / 2
      : Math.max(0.5, Math.min(m.len - 0.5, c.s0 + c.amp * Math.sin(2 * Math.PI * c.cycles * t / DURATION + c.ph)));
    let lo = 0, hi = m.cum.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (m.cum[mid] <= s) lo = mid; else hi = mid; }
    const u = (s - m.cum[lo]) / Math.max(1e-9, m.cum[hi] - m.cum[lo]), a = m.pts[lo], b = m.pts[hi];
    _tg.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    _nn.crossVectors(_tg, Z).normalize().multiplyScalar(c.side * Math.cos(c.psi));
    _up.copy(_nn).addScaledVector(Z, -Math.sin(c.psi)).normalize();
    if (c.up) _up.set(c.up[0], c.up[1], c.up[2]);   // the transport cargo hangs along the child's x axis, exactly
    return { at: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], up: [_up.x, _up.y, _up.z] };
  };
}
