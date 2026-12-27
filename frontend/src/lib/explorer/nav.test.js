import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import * as NAV from './nav.js';
import { FOV } from './transition.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// places span 1 cm down to 0.1 nm: the maths must not care what the unit is
const SCALES = [1e-2, 1e-3, 1e-5, 1e-7, 1e-9, 1e-10];

function cam(pos, target, aspect = 1.6) {
  const c = new THREE.PerspectiveCamera(FOV, aspect, 1e-14, 1e6);
  c.position.copy(pos); c.lookAt(target); c.updateMatrixWorld(); c.updateProjectionMatrix();
  return c;
}
const ndcOf = (c, p) => p.clone().project(c);

describe('dolly toward the point under the cursor', () => {
  for (const s of SCALES) {
    it(`keeps the point at the same screen position, at scale ${s}`, () => {
      const pos = V(0.3 * s, 0.2 * s, 5 * s), target = V(0, 0, 0);
      const c0 = cam(pos, target);
      // a point under an off-centre cursor, 3 scale-units away along that ray
      const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(0.55, -0.4), c0);
      const point = ray.ray.at(3 * s, new THREE.Vector3());
      let p = pos.clone();
      const before = ndcOf(c0, point);
      for (let n = 0; n < 12; n++) p = NAV.dollyLog(p, point, NAV.wheelToLog(-100), 0);   // 12 notches in
      const after = ndcOf(cam(p, p.clone().add(target.clone().sub(pos))), point);
      expect(after.x).toBeCloseTo(before.x, 6);
      expect(after.y).toBeCloseTo(before.y, 6);
      // 15% of the distance per notch, exponentially
      expect(p.distanceTo(point) / pos.distanceTo(point)).toBeCloseTo(Math.pow(0.85, 12), 9);
    });
    it(`stops short of the surface and zooms out without limit, at scale ${s}`, () => {
      const point = V(0, 0, 0), pos = V(0, 0, 4 * s);
      let p = pos.clone();
      for (let n = 0; n < 200; n++) p = NAV.dollyLog(p, point, NAV.wheelToLog(-100), 0.5 * s);
      expect(p.distanceTo(point)).toBeCloseTo(0.5 * s, 12);
      for (let n = 0; n < 60; n++) p = NAV.dollyLog(p, point, NAV.wheelToLog(100), 0.5 * s);
      expect(p.distanceTo(point)).toBeGreaterThan(1000 * s);
    });
  }
  it('a notch out undoes a notch in', () => {
    const point = V(1, 2, 3), pos = V(5, 6, 9);
    const q = NAV.dollyLog(NAV.dollyLog(pos, point, NAV.wheelToLog(-100)), point, NAV.wheelToLog(100));
    expect(q.distanceTo(pos)).toBeLessThan(1e-12);
  });
  it('a pinch is stronger per pixel than a wheel', () => {
    expect(NAV.wheelToLog(-10, true)).toBeGreaterThan(NAV.wheelToLog(-10, false));
  });
});

describe('orbit and pan', () => {
  for (const s of SCALES) {
    it(`orbiting about a point keeps it where it is on screen, at scale ${s}`, () => {
      const pos = V(2 * s, 1 * s, 6 * s), target = V(0, 0, 0);
      const c0 = cam(pos, target);
      const pivot = new THREE.Raycaster(); pivot.setFromCamera(new THREE.Vector2(-0.3, 0.45), c0);
      const P = pivot.ray.at(4 * s, new THREE.Vector3());
      const before = ndcOf(c0, P);
      const o = NAV.orbit(pos, target, P, 0.9, -0.4);
      const after = ndcOf(cam(o.pos, o.target), P);
      expect(after.x).toBeCloseTo(before.x, 6);
      expect(after.y).toBeCloseTo(before.y, 6);
      expect(o.pos.distanceTo(P)).toBeCloseTo(pos.distanceTo(P), 12 + Math.round(-Math.log10(s)) * 0);
    });
    it(`panning moves the point under the pointer with the pointer, at scale ${s}`, () => {
      const pos = V(0, 0, 8 * s), target = V(0, 0, 0), W = 900;
      const c0 = cam(pos, target, 1);
      const P = V(0.7 * s, -0.2 * s, 0);
      const depth = pos.z - P.z;
      const n0 = ndcOf(c0, P);
      const r = NAV.pan(pos, target, 120, -40, depth, W);
      const n1 = ndcOf(cam(r.pos, r.target, 1), P);
      expect((n1.x - n0.x) * W / 2).toBeCloseTo(120, 3);          // 120 px right
      expect((n1.y - n0.y) * W / 2).toBeCloseTo(40, 3);           // 40 px up on screen (positive ndc y is up)
    });
  }
  it('dragging down moves the camera up and drag right turns the scene right', () => {
    const pos = V(0, 0, 10), target = V(0, 0, 0), P = V(0, 0, 0);
    const down = NAV.orbit(pos, target, P, 0, 0.3);
    expect(down.pos.y).toBeGreaterThan(0);
    const right = NAV.orbit(pos, target, P, -0.3, 0);   // yaw is negative for a drag to the right
    expect(right.pos.x).toBeLessThan(0);
  });
  it('the view never goes past the poles', () => {
    let pos = V(0, 0, 10), target = V(0, 0, 0);
    for (let k = 0; k < 40; k++) { const o = NAV.orbit(pos, target, target, 0.1, 0.3); pos = o.pos; target = o.target; }
    expect(Math.abs(NAV.pitchOf(pos, target))).toBeLessThanOrEqual(NAV.ELEV_MAX + 1e-9);
    expect(Number.isFinite(pos.x + pos.y + pos.z)).toBe(true);
  });
});

describe('scale-adaptive speed and clip planes', () => {
  it('flies in proportion to the distance to the nearest surface', () => {
    for (const s of SCALES) {
      expect(NAV.flySpeed(200 * s, 1000 * s) / NAV.flySpeed(100 * s, 1000 * s)).toBeCloseTo(2, 9);
      expect(NAV.flySpeed(100 * s, 1000 * s, true) / NAV.flySpeed(100 * s, 1000 * s)).toBeCloseTo(3, 9);
    }
  });
  it('has a floor and a ceiling', () => {
    expect(NAV.flySpeed(0, 100)).toBeGreaterThan(0);
    expect(NAV.flySpeed(1e9, 100)).toBeLessThanOrEqual(80);
  });
  it('flyStep moves along the view direction', () => {
    const t = NAV.flyStep(V(0, 0, 5), V(0, 0, 0), { f: 1, r: 0, u: 0 }, 2, 0.5);
    expect(t.z).toBeCloseTo(-1, 12);
    expect(Math.abs(t.x) + Math.abs(t.y)).toBeLessThan(1e-12);
  });
  it('near follows the nearest surface and far keeps a usable depth ratio', () => {
    for (const s of SCALES) {
      const a = NAV.clipPlanes(1 * s, 40 * s, 135 * s), b = NAV.clipPlanes(1e-4 * s, 40 * s, 135 * s);
      expect(a.near / (0.05 * s)).toBeCloseTo(1, 9);
      expect(b.near).toBeLessThan(a.near);
      expect(b.far / b.near).toBeLessThanOrEqual(NAV.MAX_RATIO * 1.0000001);
      expect(a.far).toBeGreaterThan(a.near * 10);
    }
  });
  it('the near plane goes by the smallest distance that is known', () => {
    expect(NAV.nearestOf(497, 24, null)).toBe(24);
    expect(NAV.nearestOf(497, 24, 3)).toBe(3);
    expect(NAV.nearestOf(5, undefined, NaN, 0)).toBe(5);
  });
});

describe('soft bounds', () => {
  it('is zero inside and points back inside outside (sphere and box)', () => {
    const sph = { center: V(0, 0, 0), radius: 10 };
    expect(NAV.overshoot(V(3, 0, 0), sph).length()).toBe(0);
    const o = NAV.overshoot(V(15, 0, 0), sph);
    expect(o.x).toBeCloseTo(-5, 12);
    const box = { min: V(-1, -1, -1), max: V(1, 1, 1) };
    expect(NAV.overshoot(V(3, 0, 0.5), box).x).toBeCloseTo(-2, 12);
    expect(NAV.overshoot(V(0.5, 0.5, 0.5), box).length()).toBe(0);
  });
  it('the spring comes to rest: an overshoot under the floating-point scale moves nothing (step perf-2)', () => {
    // the measured case (the brain on a phone): z 38.00000000000001 with a max of 38; the spring's step was under one ulp of 38
    const box = { min: V(-22, -17, 0), max: V(22, 17, 38) };
    box.radius = box.min.distanceTo(box.max) / 2;   // as engine/freecam.js builds it
    const p = V(0, 0, 38.00000000000001);
    expect(NAV.overshoot(p, box).lengthSq()).toBeGreaterThan(0);
    expect(NAV.boundsSpring(p, box, 1 / 60)).toBeNull();
    expect(NAV.boundsSpring(V(0, 0, 38.02), box, 1 / 60).z).toBeLessThan(0);
    const sph = { center: V(0, 0, 0), radius: 34 };
    expect(NAV.boundsSpring(V(34.00000000000001, 0, 0), sph, 1 / 60)).toBeNull();
    expect(NAV.boundsSpring(V(34.02, 0, 0), sph, 1 / 60).x).toBeLessThan(0);
    // and from well outside it arrives, frame by frame, and stops
    const q = V(0, 0, 50);
    let frames = 0, back;
    while ((back = NAV.boundsSpring(q, box, 1 / 60)) && frames < 1000) { q.add(back); frames++; }
    expect(frames).toBeLessThan(600);   // 10 s at 60 frames a second
    expect(q.z - 38).toBeLessThanOrEqual(NAV.OVER_SLACK * box.radius);
  });
  it('the spring returns about 95% in a second, never overshooting', () => {
    const sph = { center: V(0, 0, 0), radius: 10 };
    let p = V(40, 0, 0);
    for (let k = 0; k < 60; k++) p.add(NAV.springBack(NAV.overshoot(p, sph), 1 / 60));
    expect(p.x).toBeGreaterThanOrEqual(10);
    expect(p.x).toBeLessThan(10 + 30 * 0.06);
  });
  it('pushes out of a solid in about 0.3 s and not at all outside it', () => {
    const p = V(0, -1, 0);   // a solid below the plane y = 0 (signed distance = y), the camera one unit inside
    for (let k = 0; k < 18; k++) p.add(NAV.pushOut(p.y, V(0, 1, 0), 1 / 60));   // 0.3 s
    expect(p.y).toBeGreaterThan(-0.05);
    expect(p.y).toBeLessThan(0.2);
    expect(NAV.pushOut(0.5, V(0, 1, 0), 0.016).length()).toBe(0);
  });
});

describe('seeing a child', () => {
  it('apparent size grows as the camera approaches and is a fraction of the view height', () => {
    const far = NAV.apparentSize(20, 1), near = NAV.apparentSize(4, 1);
    expect(near).toBeGreaterThan(far);
    expect(NAV.apparentSize(0.5, 1)).toBe(2);
    // a sphere of radius d*tan(fov/2) fills the view height
    const r = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
    expect(NAV.apparentSize(1, r)).toBeGreaterThan(0.9);
  });
  it('is scale free', () => {
    for (const s of SCALES) expect(NAV.apparentSize(5 * s, 1 * s)).toBeCloseTo(NAV.apparentSize(5, 1), 9);
  });
  it('centrality: the ray must hit the sphere; the middle scores higher than the edge', () => {
    const o = V(0, 0, 10), c = V(0, 0, 0);
    const mid = NAV.raySphere(o, V(0, 0, -1), c, 1);
    const edgeDir = V(Math.sin(Math.asin(0.09)), 0, -Math.cos(Math.asin(0.09))).normalize();
    const edge = NAV.raySphere(o, edgeDir, c, 1);
    const miss = NAV.raySphere(o, V(0.5, 0, -1).normalize(), c, 1);
    expect(mid.hit && edge.hit).toBe(true);
    expect(miss.hit).toBe(false);
    expect(NAV.scoreOf(0.5, mid)).toBeGreaterThan(NAV.scoreOf(0.5, edge));
    expect(NAV.scoreOf(0.5, miss)).toBe(0);
  });
});

// ---------- the state machine, scripted ----------
// A script is a list of frames (every 16 ms) carrying the apparent size of one child "a" and whether the camera is at the zoom-out edge.
function runner(extra = {}) {
  const ap = NAV.createApproach();
  let now = 1000;
  const log = [];
  const frame = (apparent, o = {}) => {
    now += o.dt ?? 16;
    const r = ap.update({ now, cands: [{ id: 'a', apparent, score: o.miss ? 0 : apparent }], canOut: true, edge: false, manual: true, wait: false, ...extra, ...o });
    if (r.action) log.push({ t: now, ...r.action });
    return r;
  };
  const ramp = (a, b, ms, o = {}) => { const n = Math.max(1, Math.round(ms / 16)); let r; for (let k = 1; k <= n; k++) r = frame(a + (b - a) * k / n, o); return r; };
  const hold = (ms, o = {}) => { const n = Math.max(1, Math.round(ms / 16)); let r; for (let k = 0; k < n; k++) r = frame(0.1, o); return r; };
  return { ap, frame, ramp, hold, log, now: () => now };
}

describe('approach: levels never change by themselves', () => {
  it('zooming right up to a child (and past it) never returns an action; the chip is offered from 150 ms', () => {
    const R = runner();
    R.ramp(0.1, 0.3, 400);
    const r = R.ramp(0.3, 2, 1500);
    expect(R.log).toEqual([]);
    expect(r.action).toBeUndefined();
    expect(r.chip).toBe('a');
  });
  it('the chip needs 150 ms on the same target, and a flicker never reaches it', () => {
    const R = runner();
    for (let k = 0; k < 8; k++) R.frame(0.5);
    expect(R.frame(0.5).chip).toBe(null);
    for (let k = 0; k < 4; k++) R.frame(0.5);
    expect(R.frame(0.5).chip).toBe('a');
    const F = runner();
    let any = null;
    for (let k = 0; k < 40; k++) any = F.frame(0.5, { miss: k % 6 === 5 }).chip || any;
    expect(any).toBe(null);
  });
  it('a child that is small or off the ray is not offered', () => {
    const R = runner();
    expect(R.ramp(0.05, 0.24, 800).chip).toBe(null);
    expect(R.ramp(0.9, 0.95, 800, { miss: true }).chip).toBe(null);
  });
  it('a cooldown, a load or a guided flight (manual false) still offer the chip', () => {
    for (const o of [{ wait: true }, { manual: false }]) {
      const R = runner(o);
      expect(R.ramp(0.1, 1.1, 800).chip).toBe('a');
      expect(R.log).toEqual([]);
    }
  });
  it('a place without children never offers a chip', () => {
    const ap = NAV.createApproach();
    let r; for (let k = 0; k < 60; k++) r = ap.update({ now: k * 16, cands: [], canOut: true, edge: false, manual: true, wait: false });
    expect(r.chip).toBe(null); expect(r.target).toBe(null);
  });
});

describe('approach: the zoom-out edge button', () => {
  it('shows only after the camera has been held at the edge for 350 ms, and never changes the level itself', () => {
    const R = runner();
    expect(R.hold(300, { edge: true }).edgeUp).toBe(false);
    expect(R.hold(100, { edge: true }).edgeUp).toBe(true);
    expect(R.log).toEqual([]);
  });
  it('goes away when the camera leaves the edge, and a brief touch of the edge does not flash it', () => {
    const R = runner();
    R.hold(500, { edge: true });
    expect(R.hold(16, { edge: false }).edgeUp).toBe(false);
    for (let k = 0; k < 10; k++) { R.hold(160, { edge: true }); R.hold(32, { edge: false }); }
    expect(R.hold(16, { edge: false }).edgeUp).toBe(false);
  });
  it('never shows for the root (canOut false), a guided flight or a load', () => {
    for (const o of [{ canOut: false }, { manual: false }, { wait: true }]) {
      expect(runner(o).hold(1000, { edge: true }).edgeUp).toBe(false);
    }
  });
});

describe('atEdge: the soft bounds', () => {
  it('a sphere: within 3% of the radius or beyond', () => {
    const b = { center: new THREE.Vector3(0, 0, 0), radius: 100 };
    expect(NAV.atEdge(new THREE.Vector3(50, 0, 0), b)).toBe(false);
    expect(NAV.atEdge(new THREE.Vector3(96, 0, 0), b)).toBe(false);
    expect(NAV.atEdge(new THREE.Vector3(98, 0, 0), b)).toBe(true);
    expect(NAV.atEdge(new THREE.Vector3(150, 0, 0), b)).toBe(true);
  });
  it('a box: within 3% of the half-diagonal of a face, or outside', () => {
    const b = { min: new THREE.Vector3(-10, -10, -10), max: new THREE.Vector3(10, 10, 10), radius: 17.32 };
    expect(NAV.atEdge(new THREE.Vector3(0, 0, 0), b)).toBe(false);
    expect(NAV.atEdge(new THREE.Vector3(9.8, 0, 0), b)).toBe(true);
    expect(NAV.atEdge(new THREE.Vector3(0, 12, 0), b)).toBe(true);
  });
});

describe('chip names', () => {
  it('uses a short name, a place\'s own short, or the place name', () => {
    expect(NAV.shortName({ id: 'mitochondrion', name: 'Inside a mitochondrion' })).toBe('Mitochondrion');
    expect(NAV.shortName({ id: 'x', name: 'Thing', short: 'T' })).toBe('T');
    expect(NAV.shortName({ id: 'y', name: 'Other' })).toBe('Other');
  });
});

describe('keepTarget (tour steps keep their framed point)', () => {
  it('a hit near the target retargets', () => {
    expect(NAV.keepTarget(10, 10)).toBe(false);
    expect(NAV.keepTarget(14, 10)).toBe(false);
    expect(NAV.keepTarget(7, 10)).toBe(false);
  });
  it('a far or much nearer hit keeps the target', () => {
    expect(NAV.keepTarget(16, 10)).toBe(true);
    expect(NAV.keepTarget(1000, 10)).toBe(true);
    expect(NAV.keepTarget(6, 10)).toBe(true);
  });
  it('no hit (or a bad distance) keeps the target', () => {
    expect(NAV.keepTarget(null, 10)).toBe(true);
    expect(NAV.keepTarget(undefined, 10)).toBe(true);
    expect(NAV.keepTarget(10, 0)).toBe(true);
  });
  it('does not depend on the unit', () => {
    for (const s of SCALES) { expect(NAV.keepTarget(1.2 * s, s)).toBe(false); expect(NAV.keepTarget(3 * s, s)).toBe(true); }
  });
});

describe('fitOrbit', () => {
  const box = { min: V(-7, -6.5, 0), max: V(8, 4.5, 31) };
  const inside = b => p => NAV.overshoot(p, b).lengthSq() === 0;
  const pivot = V(0.3, 0.27, 5.46), pos = V(0.3, 1.92, 31), target = V(0.3, 0.27, 5.46);
  it('an orbit inside the box is unchanged', () => {
    const o = { pos: V(1, 1, 20), target: V(0, 0, 5) };
    expect(NAV.fitOrbit(o, pivot, inside(box))).toBe(o);
  });
  it('an orbit that leaves the box comes back inside, same view direction, pivot on the same ray', () => {
    const o = NAV.orbit(pos, target, pivot, -0.5, 0);
    expect(inside(box)(o.pos)).toBe(false);
    const f = NAV.fitOrbit(o, pivot, inside(box), 0.35);
    expect(f).not.toBeNull();
    expect(inside(box)(f.pos)).toBe(true);
    expect(NAV.forwardOf(f.pos, f.target).distanceTo(NAV.forwardOf(o.pos, o.target))).toBeLessThan(1e-9);
    const a = pivot.clone().sub(f.pos).normalize(), b = pivot.clone().sub(o.pos).normalize();
    expect(a.distanceTo(b)).toBeLessThan(1e-9);
    expect(f.pos.distanceTo(pivot)).toBeLessThan(o.pos.distanceTo(pivot));
  });
  it('an impossible one returns null', () => {
    const o = { pos: V(100, 1, 5), target: V(0, 0, 5) };
    expect(NAV.fitOrbit(o, pivot, inside(box), 0.35)).toBeNull();
    expect(NAV.fitOrbit(o, V(50, 0, 5), inside(box))).toBeNull();
    const near = { pos: V(0.3, 1.92, 31), target };
    expect(NAV.fitOrbit({ pos: V(20, 0, 5.46), target }, pivot, inside(box), 0.35, 100)).toBeNull();
    expect(near).toBeTruthy();
  });
  it('works for a sphere', () => {
    const sph = { center: V(0, 0, 0), radius: 10 };
    const pv = V(2, 0, 0), o = { pos: V(12, 0, 0), target: V(2, 0, 0) };
    const f = NAV.fitOrbit(o, pv, inside(sph), 0.35);
    expect(f.pos.length()).toBeLessThanOrEqual(10 + 1e-9);
    expect(f.pos.length()).toBeGreaterThan(9.99);
    expect(f.target.clone().sub(f.pos).distanceTo(o.target.clone().sub(o.pos))).toBeLessThan(1e-9);
  });
});

describe('fitOrbit is reversible when fed the ideal pose', () => {
  it('turning out and back returns the start pose', () => {
    const box = { min: V(-8.5, -8, 0), max: V(9, 5.5, 38) };
    const ins = p => NAV.overshoot(p, box).lengthSq() === 0;
    const pivot = V(0.3, 0.27, 5.46);
    let ideal = { pos: V(0.3, 1.92, 38), target: V(0.3, 0.27, 5.46) };
    const step = d => { const o = NAV.orbit(ideal.pos, ideal.target, pivot, d, 0); const f = NAV.fitOrbit(o, pivot, ins, 0.35); if (f) { ideal = o; return f; } return null; };
    let shown; for (let i = 0; i < 10; i++) shown = step(-0.08);
    for (let i = 0; i < 10; i++) shown = step(0.08);
    expect(shown.pos.distanceTo(V(0.3, 1.92, 38))).toBeLessThan(1e-9);
  });
});

describe('orbit gain, step cap and dead zone', () => {
  it('a drag of one canvas height turns half a turn, the same for a mouse and a finger, at any canvas height', () => {
    for (const h of [400, 600, 772, 844, 1400]) expect(NAV.orbitGain(h) * h).toBeCloseTo(Math.PI, 12);
  });
  it('a 400 px drag of an 820 px view turns about 88 degrees (it was 176 for a mouse)', () => {
    expect(THREE.MathUtils.radToDeg(NAV.orbitGain(820) * 400)).toBeCloseTo(87.8, 0);
  });
  it('a step under the cap is unchanged; a longer one is cut to the cap and keeps its direction', () => {
    expect(NAV.capTurn(0.05, -0.1)).toEqual({ dYaw: 0.05, dElev: -0.1 });
    const c = NAV.capTurn(0.6, -0.8);
    expect(Math.hypot(c.dYaw, c.dElev)).toBeCloseTo(NAV.MAX_TURN_STEP, 12);
    expect(c.dYaw / c.dElev).toBeCloseTo(0.6 / -0.8, 12);
    expect(NAV.capTurn(0, 5, 0.3)).toEqual({ dYaw: 0, dElev: 0.3 });
    expect(NAV.capTurn(0, 0)).toEqual({ dYaw: 0, dElev: 0 });
  });
  it('a touch inside the dead zone moves nothing; leaving it passes the travel on once', () => {
    const st = { x: 0, y: 0, out: false };
    expect(NAV.deadZone(st, 2, 1)).toEqual({ dx: 0, dy: 0 });
    expect(NAV.deadZone(st, -2, 3)).toEqual({ dx: 0, dy: 0 });
    const r = NAV.deadZone(st, 7, 0);
    expect(r).toEqual({ dx: 7, dy: 4 });
    expect(NAV.deadZone(st, 1, 1)).toEqual({ dx: 1, dy: 1 });
  });
  it('a small jitter that returns to the start never leaves the dead zone', () => {
    const st = { x: 0, y: 0, out: false };
    for (let i = 0; i < 50; i++) expect(NAV.deadZone(st, i % 2 ? -3 : 3, 0)).toEqual({ dx: 0, dy: 0 });
  });
});

describe('orbitPivot: the turn keeps the centre of the thing in the middle of the view', () => {
  for (const sc of SCALES) {
    const focus = 5 * sc, target = V(0, 0, 0), pos = V(0.3 * sc, 0.2 * sc, focus), aspect = 1.6;
    const far = V(1e3 * sc, 1e3 * sc, -1e3 * sc);   // a centre that is nowhere near the view
    // the target's depth plane under a press at (nx, ny): the point the press ray reaches at the target's distance
    const planeAt = (c, nx, ny) => { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(nx, ny), c); const f = r.ray.direction.dot(NAV.forwardOf(pos, target)); return r.ray.at(pos.distanceTo(target) / f, new THREE.Vector3()); };
    it(`a press near the edge of the view turns about the target, at scale ${sc}`, () => {
      const P = (nx, ny) => NAV.orbitPivot(pos, target, nx, ny, far, aspect);
      expect(P(0.8, 0.1).distanceTo(target)).toBe(0);
      expect(P(0, 0.7).distanceTo(target)).toBe(0);
      expect(P(0, 0).distanceTo(target)).toBe(0);
    });
    it(`a press in the middle turns about the point under it in the target's depth, never farther than the reach, at scale ${sc}`, () => {
      const c = cam(pos, target, aspect), f = pos.distanceTo(target);
      const pv = NAV.orbitPivot(pos, target, 0.05, -0.05, far, aspect), want = planeAt(c, 0.05, -0.05);
      expect(pv.distanceTo(want)).toBeLessThan(1e-5 * f);   // the helper camera's own projection rounds at 1e-6
      for (const nx of [-0.4, -0.2, 0.2, 0.4]) for (const ny of [-0.4, 0, 0.4]) expect(NAV.orbitPivot(pos, target, nx, ny, far, aspect).distanceTo(target)).toBeLessThanOrEqual(NAV.PIVOT_REACH * f * (1 + 1e-9));
    });
    it(`the pivot moves smoothly with the press position: presses 1 px apart give pivots within a small distance, across the whole view, at scale ${sc}`, () => {
      const f = pos.distanceTo(target);
      for (const centre of [far, V(0, 0, -1.2 * sc), V(0, 0, -3 * sc)]) {
        for (const [H, aspectN] of [[820, 1.34], [844, 0.46], [600, 2.2]]) {
          let worst = 0;
          for (const ny of [-0.9, -0.4, 0, 0.3, 0.8]) {
            let prev = null;
            for (let px = 0; px <= H * aspectN; px++) {
              const nx = px / (H * aspectN / 2) - 1, pv = NAV.orbitPivot(pos, target, nx, ny, centre, aspectN);
              if (prev) worst = Math.max(worst, pv.distanceTo(prev) / f);
              prev = pv;
            }
          }
          expect(worst).toBeLessThan(0.005);   // under 0.5% of the camera's distance for one pixel of the press (the slope of the weights; the old hit-or-miss rule jumped 10% in one pixel)
        }
      }
    });
    it(`the pivot moves smoothly with the centre's depth (no jump), at scale ${sc}`, () => {
      const f = pos.distanceTo(target);
      let prev = null;
      for (let i = 0; i <= 200; i++) {
        const d = 1 + i * 0.01, centre = pos.clone().add(target.clone().sub(pos).multiplyScalar(d)), pv = NAV.orbitPivot(pos, target, 0, 0, centre, aspect);
        if (prev) expect(pv.distanceTo(prev)).toBeLessThan(0.06 * f);
        prev = pv;
      }
    });
    it(`with the centre of the place in the middle of the view and not far behind the target, the turn is about the centre, at scale ${sc}`, () => {
      const centre = V(0, 0, -1.2 * sc);   // 1.24 x the focus distance away
      expect(NAV.orbitPivot(pos, target, 0, 0, centre, aspect).distanceTo(centre)).toBeLessThan(1e-9 * sc);
      expect(NAV.orbitPivot(pos, target, 0.1, 0, centre, aspect).distanceTo(centre)).toBeLessThan(1e-9 * sc);
    });
    it(`zoomed in on a detail (the centre far behind it) or with the centre off to the side, the centre does not pull the turn, at scale ${sc}`, () => {
      const deep = V(0, 0, -20 * sc), aside = V(2.2 * sc, 0, 0);
      expect(NAV.orbitPivot(pos, target, 0, 0, deep, aspect).distanceTo(target)).toBe(0);
      expect(NAV.orbitPivot(pos, target, 0, 0, V(0, 0, 1.5 * sc), aspect).distanceTo(target)).toBe(0);   // 0.7 x the focus distance: in front of the target
      expect(NAV.orbitPivot(pos, target, 0, 0, V(0, 0, 0.25 * sc), aspect).distanceTo(V(0, 0, 0.25 * sc))).toBeLessThan(1e-9 * sc);   // 0.95: about as deep as the target
      expect(NAV.orbitPivot(pos, target, 0, 0, V(0, 0, -2.6 * sc), aspect).distanceTo(target)).toBe(0);   // 1.52 x the focus distance: a body's centre seen from 40 cm
      expect(NAV.orbitPivot(pos, target, 0, 0, aside, aspect).distanceTo(target)).toBe(0);
      expect(NAV.orbitPivot(pos, target, 0, 0, pos.clone().add(V(0, 0, 3 * sc)), aspect).distanceTo(target)).toBe(0);   // behind the camera
    });
    it(`300 px of a 820 px view (70 degrees) never takes the place's centre out of the middle half, and with no centre in play not the target either, wherever the press is, at scale ${sc}`, () => {
      const turn = NAV.orbitGain(820) * 300;
      let worst = 0;
      // the centre sits in the middle of the view (as at a place's default view), a little behind the surface or beyond it; `far` = no centre in play
      // (turning about the centre swings the surface in front of it by design, so the target is only held where the centre does not pull)
      for (const behind of [0, 0.3, 1, 1.5, 2.5, null]) {
        const centre = behind === null ? far : V(0, 0, -behind * sc);
        for (const nx of [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9]) for (const ny of [-0.9, -0.5, 0, 0.5, 0.9]) {
          const pv = NAV.orbitPivot(pos, target, nx, ny, centre, aspect);
          for (const [dy, de] of [[turn, 0], [-turn, 0], [0, turn], [0, -turn]]) {
            const o = NAV.orbit(pos, target, pv, dy, de), c2 = cam(o.pos, o.target, aspect);
            for (const pt of behind === null || behind >= 2.5 ? [target] : [centre]) { const n = ndcOf(c2, pt); worst = Math.max(worst, Math.abs(n.x), Math.abs(n.y)); }
          }
        }
      }
      expect(worst).toBeLessThan(0.5);
    });
  }
});

describe('pinchDolly: one zoom speed wherever the fingers are', () => {
  const pos = V(0, 0, 40), focus = 40;
  const run = (point, ln, stop = 0) => NAV.pinchDolly(pos, point, focus, ln, 0, stop);
  it('moves the camera the same distance for a near point, a far point and the target', () => {
    const near = run(V(3, 0, 20), Math.log(2)), far = run(V(-10, 5, -200), Math.log(2)), mid = run(V(0, 0, 0), Math.log(2));
    const move = r => r.pos.distanceTo(pos);
    expect(move(near)).toBeCloseTo(0.5 * focus, 6);
    expect(move(far)).toBeCloseTo(0.5 * focus, 6);
    expect(move(mid)).toBeCloseTo(0.5 * focus, 6);
  });
  it('keeps the point on its ray (it keeps its place on screen)', () => {
    const point = V(8, -3, -30), r = run(point, 0.4);
    const a = point.clone().sub(pos).normalize(), b = point.clone().sub(r.pos).normalize();
    expect(a.distanceTo(b)).toBeLessThan(1e-12);
  });
  it('is reversible: out by the same spread comes back', () => {
    const point = V(5, 2, -20);
    let r = NAV.pinchDolly(pos, point, focus, 0.7, 0, 0);
    r = NAV.pinchDolly(r.pos, point, focus, 0, r.moved, 0);
    expect(r.pos.distanceTo(pos)).toBeLessThan(1e-9);
  });
  it('never ends nearer than the stop to the point, and does not drift out of step after it', () => {
    const point = V(0, 0, 30);
    const r = NAV.pinchDolly(pos, point, focus, 3, 0, 4);
    expect(r.pos.distanceTo(point)).toBeCloseTo(4, 9);
    const back = NAV.pinchDolly(r.pos, point, focus, 3, r.moved, 4);
    expect(back.pos.distanceTo(r.pos)).toBe(0);
  });
  it('going out is unlimited and the same for any point', () => {
    const a = run(V(0, 0, 38), -0.5), b = run(V(0, 0, -500), -0.5);
    expect(a.pos.distanceTo(pos)).toBeCloseTo(b.pos.distanceTo(pos), 9);
    expect(a.pos.distanceTo(pos)).toBeCloseTo(focus * (Math.exp(0.5) - 1), 9);
  });
  it('works at any scale', () => {
    for (const s of SCALES) {
      const r = NAV.pinchDolly(pos.clone().multiplyScalar(s), V(2, 1, -9).multiplyScalar(s), focus * s, Math.log(2), 0, 0);
      expect(r.pos.distanceTo(pos.clone().multiplyScalar(s)) / (focus * s)).toBeCloseTo(0.5, 9);
    }
  });
});

describe('pinchScale: the pinch measures its zoom by what is on screen', () => {
  it('is the distance to the target when that is the nearest thing (a brain, a slab)', () => {
    expect(NAV.pinchScale(40, 40, 30)).toBe(40);
    expect(NAV.pinchScale(40, 55, 30)).toBe(40);   // never above the distance to the target: never faster than before
  });
  it('is the distance to the nearest visible surface when that is nearer than the target', () => {
    expect(NAV.pinchScale(51.8, 12, 3)).toBe(12);
    expect(NAV.pinchScale(51.8, 0.5, 3)).toBe(0.5);
  });
  it('with nothing visible, the engine\'s own nearest distance stands in (still never above the target distance)', () => {
    expect(NAV.pinchScale(51.8, Infinity, 7.3)).toBe(7.3);
    expect(NAV.pinchScale(51.8, Infinity, 90)).toBe(51.8);
    expect(NAV.pinchScale(51.8, Infinity, NaN)).toBe(51.8);
  });
  it('never below the stop distance, and a missing target distance passes through', () => {
    expect(NAV.pinchScale(40, 0.001, 0.001, 0.8)).toBe(0.8);
    expect(NAV.pinchScale(0.5, 0.001, 0.001, 0.8)).toBe(0.5);
    expect(NAV.pinchScale(0, 3, 3)).toBe(0);
  });
  it('a spread of s brings the nearest visible surface s times closer, whatever the target distance', () => {
    const pos = V(0, 0, 40);
    for (const focus of [45, 300, 5000]) {
      const point = V(0, 0, 40 - 12);   // the nearest surface, 12 away, straight ahead
      const f0 = NAV.pinchScale(focus, 12, 12, 0);
      const r = NAV.pinchDolly(pos, point, f0, Math.log(2), 0, 0);
      expect(r.pos.distanceTo(point)).toBeCloseTo(6, 9);
    }
  });
  it('never carries the camera through the nearest surface, however far the fingers spread', () => {
    const pos = V(0, 0, 40), point = V(0, 0, 28), f0 = NAV.pinchScale(600, 12, 12, 0);
    const r = NAV.pinchDolly(pos, point, f0, Math.log(40), 0, 0);
    expect(r.pos.z).toBeGreaterThan(point.z);
  });
  it('works at any scale', () => {
    for (const s of SCALES) expect(NAV.pinchScale(50 * s, 12 * s, 3 * s, 0.1 * s)).toBeCloseTo(12 * s, 9);
  });
});

describe('the default view always fits (holdPose, step mob-7)', () => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const box = { min: V(-10, -10, -10), max: V(10, 10, 38), center: V(0, 0, 14), radius: 30 };
  const target = V(0, 0, 0);
  it('leaves the bounds alone while the pose is inside them (a wide screen)', () => {
    const b = NAV.holdPose(box, V(0, 0, 20), target);
    expect(b).toBe(box);
  });
  it('holds a pose outside them (a narrow screen), with room to zoom out and on every side of the target', () => {
    const b = NAV.holdPose(box, V(0, 0, 60), target);
    for (const p of [V(0, 0, 60), V(0, 0, 70), V(60, 0, 0), V(0, -60, 0), V(0, 0, -60)]) expect(NAV.overshoot(p, b).lengthSq()).toBe(0);
    expect(NAV.overshoot(V(0, 0, 80), b).z).toBeCloseTo(-8, 9);   // the spring goes back to the nearest of the two
  });
  it('the place\'s own box still counts, outside the sphere too', () => {
    const wide = { min: V(-500, -10, -10), max: V(500, 10, 38), center: V(0, 0, 14), radius: 100 };
    const b = NAV.holdPose(wide, V(0, 0, 60), target);
    expect(NAV.overshoot(V(400, 0, 0), b).lengthSq()).toBe(0);
    expect(NAV.atEdge(V(400, 0, 0), b)).toBe(false);
  });
  it('the edge is the edge of the two together', () => {
    const b = NAV.holdPose(box, V(0, 0, 60), target);
    expect(NAV.atEdge(V(0, 0, 60), b)).toBe(false);
    expect(NAV.atEdge(V(0, 0, 72), b)).toBe(true);
    expect(NAV.atEdge(V(0, 0, 37.9), b)).toBe(false);   // at the box's wall but deep inside the sphere
  });
  it('works with a sphere of bounds', () => {
    const b = NAV.holdPose({ center: V(0, 0, 0), radius: 30 }, V(0, 0, 60), target);
    expect(NAV.overshoot(V(0, 0, 70), b).lengthSq()).toBe(0);
    expect(NAV.overshoot(V(0, 75, 0), b).y).toBeCloseTo(-3, 9);
  });
});
