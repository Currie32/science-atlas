// Pure maths for the free camera (no DOM, no scene): how a drag, a wheel notch or a key moves the camera, how near and far planes
// follow the distance to the nearest surface, the soft bounds, and the state machine that says which child is being
// approached and when the camera is held at the zoom-out edge (levels change only by a button, never by the camera's position). The event wiring and rays live in engine/freecam.js and
// engine/camera.js; the spec is the "Free camera" section of SPEC.md and plans/PLAN-free-exploration.md (B1 to B3).
//
// Units are the current place's own units, whatever they are (1 cm to 0.1 nm of real size): nothing here has a fixed length.
import * as THREE from 'three';
import { FOV } from './transition.js';

export const NOTCH = 0.15;            // a wheel notch moves 15% of the distance to the point under the cursor
export const WHEEL_PX = 100;          // one mouse-wheel notch is about 100 pixels of deltaY
export const ELEV_MAX = THREE.MathUtils.degToRad(86);   // the view never looks straight up or down (no gimbal flip)

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _q = new THREE.Quaternion();

// ---------- the tour target ----------
// In a guided step the target is the step's own framed point. The surface at the centre of the view (hitDist, null when nothing is hit)
// moves it only when it lies about as far as the target already is (within TOUR_KEEP_RATIO either way); a hit much farther away is another
// object behind the subject (a far copy of it, the wall of the scene) and a much nearer one is something in front of it.
export const TOUR_KEEP_RATIO = 1.5;
export function keepTarget(hitDist, focusDist, ratio = TOUR_KEEP_RATIO) {
  if (hitDist === null || hitDist === undefined || !(hitDist > 0) || !(focusDist > 0)) return true;
  return hitDist > focusDist * ratio || hitDist < focusDist / ratio;
}

// ---------- the camera frame ----------
export function forwardOf(pos, target, out = new THREE.Vector3()) { return out.subVectors(target, pos).normalize(); }
// right and up of a camera that looks from pos to target with world up (0,1,0)
export function basisOf(pos, target, right = new THREE.Vector3(), up = new THREE.Vector3()) {
  const f = forwardOf(pos, target, _c);
  right.crossVectors(f, UP);
  if (right.lengthSq() < 1e-12) right.set(1, 0, 0); else right.normalize();
  up.crossVectors(right, f).normalize();
  return { right, up, f };
}
export const pitchOf = (pos, target) => Math.asin(THREE.MathUtils.clamp(forwardOf(pos, target, _a).y, -1, 1));

// ---------- dolly ----------
// Distance multiplier for `notches` wheel notches (positive = in): exponential, so a notch feels the same at 1 cm and at 1 nm.
export const notchFactor = notches => Math.pow(1 - NOTCH, notches);
// wheel deltaY (pixels) to a log-distance change (positive = in). A trackpad pinch arrives as ctrl+wheel with small deltas.
export const wheelToLog = (deltaY, pinch = false) => pinch ? -deltaY * 0.01 : -deltaY / WHEEL_PX * -Math.log(1 - NOTCH);
// Move the camera along the ray to `point` so the distance to it is multiplied by exp(-dlog). Going in never ends closer than
// `stop` (a stop short of the surface); going out is unlimited. The camera does not turn, so the point keeps its screen position.
export function dollyLog(pos, point, dlog, stop = 0) {
  _a.subVectors(pos, point);
  const d = _a.length();
  if (d < 1e-300) return pos.clone();
  let nd = d * Math.exp(-dlog);
  if (dlog > 0) nd = Math.max(nd, Math.min(d, stop));
  return point.clone().addScaledVector(_a, nd / d);
}

// Pinch dolly with one speed wherever the fingers are. The camera moves along the ray to `point` (the surface under the fingers, so it
// keeps its place on screen) but by a share of `focusDist` (the distance to the view's target at the start of the pinch), not of the
// distance to the point: pinching over a near surface and over the background zoom at the same rate. `lnSpread` is the total
// ln(finger spread now / finger spread at the start) of the pinch, `moved` the distance already travelled toward the point (signed,
// positive = in). Returns the new position and the new `moved`. Going in never ends nearer than `stop` to the point (nor past it);
// going out is unlimited. Reversible: opening then closing the fingers by the same amount comes back to the same place.
export function pinchDolly(pos, point, focusDist, lnSpread, moved, stop = 0) {
  _a.subVectors(point, pos);
  const d = _a.length();
  if (d < 1e-300 || !(focusDist > 0)) return { pos: pos.clone(), moved };
  let step = focusDist * (1 - Math.exp(-lnSpread)) - moved;
  if (step > 0) step = Math.min(step, Math.max(0, d - Math.min(d, stop)));
  return { pos: pos.clone().addScaledVector(_a, step / d), moved: moved + step };
}

// The distance scale a pinch measures its zoom by. `focusDist` (the camera's distance to the view's target) can be several times the
// distance to anything on screen: in a sparse field of thin cells the middle of the view often lies between cells, the target stays
// behind and the same finger spread flew the camera through the near cells. So the scale is clamped to `dView`, the distance to the
// nearest visible surface (a grid of rays over the view): a spread of the fingers by s then brings that surface s times closer and
// never carries the camera through it. With nothing visible (dView not finite) `dNear`, the engine's own nearest-surface distance, stands
// in. Never above `focusDist` (the zoom is never faster than it was) and never below `stop` (the camera's stop distance).
export function pinchScale(focusDist, dView, dNear, stop = 0) {
  if (!(focusDist > 0)) return focusDist;
  const near = dView > 0 && Number.isFinite(dView) ? dView : dNear > 0 && Number.isFinite(dNear) ? dNear : focusDist;
  return Math.min(focusDist, Math.max(near, stop));
}

// ---------- orbit and pan ----------
// One turn rule for every place and every input. A drag of one canvas height turns the view ORBIT_TURN radians (half a turn), the
// same for a mouse and a finger (a mouse used to turn twice that, and 400 px of an 820 px view swung the body through 176 degrees).
// The first TOUCH_DEAD_ZONE_PX of finger travel move nothing, so a tap or a resting thumb never nudges the view. No single pointer event
// turns more than MAX_TURN_STEP (a dropped frame brings one long step: it must not throw the view).
export const ORBIT_TURN = Math.PI;   // radians per canvas height
export const MAX_TURN_STEP = 0.2;    // radians per pointer event (11.5 degrees)
export const TOUCH_DEAD_ZONE_PX = 6;
export const orbitGain = viewHeightPx => ORBIT_TURN / viewHeightPx;
// Cap one event's turn (yaw and elevation together, so the direction of the drag is kept).
export function capTurn(dYaw, dElev, max = MAX_TURN_STEP) {
  const m = Math.hypot(dYaw, dElev);
  return m > max ? { dYaw: dYaw * max / m, dElev: dElev * max / m } : { dYaw, dElev };
}
// The point a drag turns the view about. Turning about a point away from the middle of the view swings the middle (and the whole object
// with it) across the screen, so the pivot is chosen in two steps, both smooth in where the press is and in the view (no jump as the press
// moves by a pixel, crosses the edge of the body, or the zoom changes):
//  1. The view's target, moved toward the point under the press IN THE TARGET'S OWN DEPTH PLANE (the press ray at the target's depth, never
//     the surface the ray happens to hit: that point jumps by up to the whole reach when the press crosses the edge of the body, a gap or
//     the see-through skin, and the whole object then turned about a different point) by a weight that is 1 within PIVOT_NEAR of the middle
//     of the view (the larger of |nx|, |ny|), falling to 0 at PIVOT_FAR, and never by more than PIVOT_REACH x the distance to the target.
//     A press near the edge of the screen turns about the target; a press on the body and one beside it turn about the same point.
//  2. Then toward the place's own centre (its default target: the middle of the body, of the brain, of the cell), by a weight that is 1
//     while that centre is in the middle of the view (inside CENTRE_NEAR, falling to 0 at CENTRE_FAR) and not much deeper than the
//     target (the centre's depth over the target's: 1 from SHALLOW_NEAR up to DEPTH_NEAR, falling to 0 at DEPTH_FAR deeper and at SHALLOW_FAR
//     nearer: a centre well in front of the target, as when looking at the far wall of a cell, pulls nothing either). With a whole object in
//     view the view turns about its middle, like a turntable (the default views of the body, the brain and a cell have it at 0.93 to 1.24
//     times the target's distance); zoomed in on a detail (the centre 1.5 times the target's distance or more, or 0.75 or less, or off to
//     the side) it turns about the detail, which stays where it is.
// So the centre of the thing you look at stays in the middle half of the view for a drag of up to a quarter of a turn, at any level.
export const PIVOT_NEAR = 0.2, PIVOT_FAR = 0.5, PIVOT_REACH = 0.1;
export const CENTRE_NEAR = 0.3, CENTRE_FAR = 0.6, DEPTH_NEAR = 1.3, DEPTH_FAR = 1.5, SHALLOW_NEAR = 0.9, SHALLOW_FAR = 0.75;
const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// pos, target: the camera; (nx, ny): the press in -1..1 of the view (y up); centre: the place's centre (or null); aspect: width over height of the view.
// The press ray's own surface hit is deliberately not an input: the pivot is a function of the press position and the view only.
export function orbitPivot(pos, target, nx, ny, centre = null, aspect = 1) {
  const focus = pos.distanceTo(target);
  if (!(focus > 0)) return target.clone();
  const pivot = target.clone();
  const { right, up, f } = basisOf(pos, target, new THREE.Vector3(), new THREE.Vector3());
  const t = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
  {
    // the point of the press ray in the target's depth plane, as an offset from the target
    const w = 1 - smooth(PIVOT_NEAR, PIVOT_FAR, Math.max(Math.abs(nx), Math.abs(ny)));
    const off = right.clone().multiplyScalar(nx * t * aspect * focus).addScaledVector(up, ny * t * focus).multiplyScalar(w), cap = PIVOT_REACH * focus, l = off.length();
    if (l > cap) off.multiplyScalar(cap / l);
    pivot.add(off);
  }
  if (centre) {
    const d = centre.clone().sub(pos), z = d.dot(f);
    if (z > 0) {
      const cx = d.dot(right) / z / (t * aspect), cy = d.dot(up) / z / t;
      const w = (1 - smooth(CENTRE_NEAR, CENTRE_FAR, Math.max(Math.abs(cx), Math.abs(cy)))) * (1 - smooth(DEPTH_NEAR, DEPTH_FAR, z / focus)) * smooth(SHALLOW_FAR, SHALLOW_NEAR, z / focus);
      pivot.addScaledVector(centre.clone().sub(pivot), w);
    }
  }
  return pivot;
}
// Dead zone of one finger: `st` = { x, y, out } holds the travel since the finger went down. Returns the movement { dx, dy } to apply
// for this step: nothing while the finger is still inside the zone, the whole step once it left (the zone is crossed once per touch).
export function deadZone(st, dx, dy, radius = TOUCH_DEAD_ZONE_PX) {
  if (st.out) return { dx, dy };
  st.x += dx; st.y += dy;
  if (Math.hypot(st.x, st.y) <= radius) return { dx: 0, dy: 0 };
  st.out = true;
  return { dx: st.x, dy: st.y };   // the travel so far, so the finger and the view stay in step
}

// Turn the whole camera (position and target) about `pivot`: yaw about world up, then elevation about the camera's right axis.
// dElev > 0 moves the camera up and looks down. Elevation of the view direction is clamped to +-ELEV_MAX. The pivot keeps its
// place on screen because the camera turns as a rigid body about it and stays level.
export function orbit(pos, target, pivot, dYaw, dElev, maxElev = ELEV_MAX) {
  const p = pos.clone().sub(pivot), t = target.clone().sub(pivot);
  if (dYaw) { _q.setFromAxisAngle(UP, dYaw); p.applyQuaternion(_q); t.applyQuaternion(_q); }
  if (dElev) {
    const f = _b.subVectors(t, p).normalize();
    const cur = Math.asin(THREE.MathUtils.clamp(f.y, -1, 1));
    const next = THREE.MathUtils.clamp(cur - dElev, -maxElev, maxElev);
    const th = next - cur;
    if (th) {
      const right = _a.crossVectors(f, UP);
      if (right.lengthSq() > 1e-12) { right.normalize(); _q.setFromAxisAngle(right, th); p.applyQuaternion(_q); t.applyQuaternion(_q); }
    }
  }
  return { pos: p.add(pivot), target: t.add(pivot) };
}
// Keep an orbit inside the bounds without turning the view away: `o` is { pos, target } from `orbit` and `inside(p)` tests a point.
// Inside: returned unchanged. Outside: camera and target slide together along the line to the pivot (pos -> pivot + (pos - pivot) * s,
// the largest s in [minScale, 1] that is inside), so the view direction and the pivot's place on screen are kept and the object only
// comes a little nearer. Never nearer than `minDist` to the pivot. Null when no such slide exists (or the pivot is outside): the
// caller keeps the old pose.
export function fitOrbit(o, pivot, inside, minScale = 0.35, minDist = 0) {
  if (inside(o.pos)) return o;
  if (!inside(pivot)) return null;
  const off = o.pos.clone().sub(pivot), len = off.length();
  if (len <= 0) return null;
  const lo0 = Math.max(minScale, minDist / len);
  if (lo0 > 1) return null;
  const at = s => pivot.clone().addScaledVector(off, s);
  if (!inside(at(lo0))) return null;
  let lo = lo0, hi = 1;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (inside(at(m))) lo = m; else hi = m; }
  const pos = at(lo);
  return { pos, target: o.target.clone().add(pos).sub(o.pos) };
}
// Slide the camera in its screen plane so that the point at `depth` in front of it follows the pointer by (dx, dy) pixels.
export function pan(pos, target, dx, dy, depth, viewHeightPx, fovDeg = FOV) {
  const k = 2 * depth * Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2) / viewHeightPx;
  const { right, up } = basisOf(pos, target);
  const off = right.multiplyScalar(-dx * k).addScaledVector(up, dy * k);
  return { pos: pos.clone().add(off), target: target.clone().add(off) };
}
// Fly: input is { f, r, u } in -1..1 (forward, right, world up). Returns the translation for `dt` seconds at `speed` units a second.
export function flyStep(pos, target, input, speed, dt, out = new THREE.Vector3()) {
  const { right, f } = basisOf(pos, target);
  out.set(0, 0, 0).addScaledVector(f, input.f).addScaledVector(right, input.r).addScaledVector(UP, input.u);
  return out.multiplyScalar(speed * dt);
}
// Fly speed from the distance to the nearest surface: proportional to it (so the same feel at every scale), never zero, never
// faster than the place's bounds allow.
export function flySpeed(dNear, boundsR, shift = false) {
  const v = Math.min(Math.max(dNear * 2, boundsR * 0.003), boundsR * 0.8);
  return shift ? v * 3 : v;
}

// ---------- clip planes ----------
// near follows the nearest surface (there is no orbit target when flying); far reaches the far side of the place's bounds, and never
// more than `MAX_RATIO` times near, so the depth buffer keeps its precision when the camera is very close to something.
export const MAX_RATIO = 3e5;
// The distance the near plane goes by: the smallest of what is known about how close things are. The camera's few rays miss a thin branch
// altogether, so the distance to the camera's target and the place's own answer count too. Unknown ones (null, NaN, not above 0) are left out.
export function nearestOf(...dists) {
  let best = Infinity;
  for (const d of dists) if (d > 0 && d < best) best = d;
  return best;
}
export function clipPlanes(dNear, distToCentre, boundsR) {
  const near = Math.max(dNear * 0.05, 1e-30);
  let far = distToCentre + boundsR * 1.5 + 60;
  far = Math.min(Math.max(far, near * 10), near * MAX_RATIO);
  return { near, far };
}

// ---------- soft bounds ----------
// How far outside the bounds the camera is: a sphere { center, radius } or a box { min, max } (Vector3), and with it, when there is one,
// the sphere `hold` (holdPose below): inside either is inside. 0 when inside; otherwise the vector from the camera to the nearest point inside.
export function overshoot(pos, b, out = new THREE.Vector3()) {
  if (b.min && b.max) { _a.copy(pos).clamp(b.min, b.max); out.subVectors(_a, pos); }
  else outsideSphere(pos, b, out);
  if (b.hold && out.lengthSq() > 0) { const h = outsideSphere(pos, b.hold, _c); if (h.lengthSq() < out.lengthSq()) out.copy(h); }
  return out;
}
function outsideSphere(pos, s, out) {
  _a.subVectors(pos, s.center);
  const d = _a.length();
  if (d <= s.radius) return out.set(0, 0, 0);
  return out.copy(_a).multiplyScalar(-(d - s.radius) / d);
}
// ---------- the default view always fits (step mob-7) ----------
// A place's default pose is fitted to the screen's shape (labels.js defaultPose): on a narrow screen it stands much farther back than the
// pose its bounds were made round, and outside them it glided in and cut the picture at both sides. So one rule for every place: when the
// default pose is not inside with HOLD_NEED to spare (a share of its distance to the target), the bounds also take in a sphere round the
// default target, HOLD_ROOM times as far as the pose: the default view can be turned to every side and zoomed out a little. Where the pose
// fits already (wide screens) the bounds are the place's own.
export const HOLD_NEED = 1.02, HOLD_ROOM = 1.2;
export function holdPose(b, pos, target) {
  const off = pos.clone().sub(target);
  if (!(off.length() > 0) || overshoot(target.clone().addScaledVector(off, HOLD_NEED), b).lengthSq() === 0) return b;
  return { ...b, hold: { center: target.clone(), radius: off.length() * HOLD_ROOM } };
}
// the spring: each second the camera comes back by (1 - exp(-rate)) of its overshoot
export const springBack = (over, dt, rate = 3) => over.clone().multiplyScalar(1 - Math.exp(-rate * dt));
// What the spring moves the camera by this frame, or null when it is at rest. An overshoot under OVER_SLACK of the bounds' radius counts
// as none: the spring's steps become smaller than the camera's floating-point spacing, so it would never arrive and every frame would be
// a movement (the brain on a phone came to rest at z 38.00000000000001, max 38, and was drawn for ever). The share is well under a pixel
// (the brain: 0.004 units, about a tenth of a pixel on a phone), and the spring's long last part is not drawn either.
export const OVER_SLACK = 1e-4;
export function boundsSpring(pos, b, dt) {
  const over = overshoot(pos, b);
  return over.lengthSq() <= (OVER_SLACK * b.radius) ** 2 ? null : springBack(over, dt);
}
// push out of a solid: `sd` is the signed distance at the camera (negative inside) and `grad` its direction out of the solid; the
// camera is cleared in about 0.3 s
export function pushOut(sd, grad, dt, time = 0.3) {
  if (!(sd < 0)) return new THREE.Vector3();
  const k = 1 - Math.exp(-dt * 3.6 / time);   // clears about 98% in `time`
  return grad.clone().normalize().multiplyScalar(-sd * k * 1.1);
}

// ---------- seeing a child ----------
// Apparent size of a sphere of `radius` at `dist`, as a fraction of the view's height (angular diameter over the field of view).
export function apparentSize(dist, radius, fovDeg = FOV) {
  if (dist <= radius) return 2;
  return 2 * Math.asin(Math.min(1, radius / dist)) / THREE.MathUtils.degToRad(fovDeg);
}
// Does the ray from `origin` along unit `dir` pass through the sphere? Returns { hit, angle (to the sphere's centre), maxAngle }.
export function raySphere(origin, dir, center, radius) {
  _a.subVectors(center, origin);
  const d = _a.length();
  if (d <= radius) return { hit: true, angle: 0, maxAngle: Math.PI / 2 };
  const angle = Math.acos(THREE.MathUtils.clamp(_a.dot(dir) / d, -1, 1)), maxAngle = Math.asin(radius / d);
  return { hit: angle <= maxAngle, angle, maxAngle };
}
// apparent size times centrality (1 on the ray's axis, 0.5 at the edge of the sphere); 0 when the ray misses
export const scoreOf = (apparent, ray) => !ray.hit ? 0 : apparent * (1 - 0.5 * (ray.maxAngle > 0 ? ray.angle / ray.maxAngle : 0));

// ---------- the approach state machine ----------
// Pure and scripted by the tests. The camera module calls update() every frame with what it sees; the answer says which child is
// being approached (for the ring and chip) and whether the camera is held at the zoom-out edge (for the "Up" button). It never
// changes level itself: levels change only by a button (the chip, Enter, double-click, the edge button, Up a level).
export const BANDS = {
  show: 0.25,        // a child this big on screen, and on the ray, becomes the approached one
  hold: 150,         // ms a child must stay approached before the chip shows or it may be entered
  edgeHold: 350,     // ms the camera must stay at the zoom-out edge before the Up button shows
  edgeTol: 0.03,     // "at the edge" means within this fraction of the bounds' radius of the boundary (or past it)
};
// Is the camera at (or past) the edge of the bounds? A sphere { center, radius } or a box { min, max }.
export function atEdge(pos, b, tol = BANDS.edgeTol) {
  // with a `hold` sphere (holdPose): the edge of the two together, so deep inside either is not at it
  if (b.hold && pos.distanceTo(b.hold.center) < b.hold.radius * (1 - tol)) return false;
  if (b.min && b.max) {
    const m = Math.min(pos.x - b.min.x, b.max.x - pos.x, pos.y - b.min.y, b.max.y - pos.y, pos.z - b.min.z, b.max.z - pos.z);
    return m <= tol * b.radius;
  }
  return pos.distanceTo(b.center) >= b.radius * (1 - tol);
}
export function createApproach(bands = BANDS) {
  let s;
  const reset = () => { s = { target: null, since: 0, edgeSince: 0 }; };
  reset();
  // input: { now (ms), cands [{ id, apparent, score }], canOut, edge (the camera is at the zoom-out edge), manual, wait (cooldown or a load) }
  function update(i) {
    const B = bands, now = i.now;
    // the approached child: the best score among those on the ray and big enough
    let best = null;
    for (const c of i.cands) if (c.score > 0 && c.apparent >= B.show && (!best || c.score > best.score)) best = c;
    if ((best ? best.id : null) !== s.target) { s.target = best ? best.id : null; s.since = now; }
    const held = s.target ? now - s.since : 0;
    if (i.edge && i.canOut) { if (!s.edgeSince) s.edgeSince = now; } else s.edgeSince = 0;
    const edgeUp = !!s.edgeSince && now - s.edgeSince >= B.edgeHold && !!i.manual && !i.wait;
    return { target: s.target, held, chip: held >= B.hold ? s.target : null, edgeUp };
  }
  return { reset, update, state: () => s };
}

// Short names for the approach chip ("Mitochondrion >"); a place may also set `short`. Falls back to the place's name.
export const SHORT_NAMES = { mitochondrion: 'Mitochondrion', nucleus: 'Nucleus', transport: 'Microtubule transport', neuronCell: 'Inside the neuron', chromatin: 'Chromatin', nucleosome: 'Nucleosome', neuron: 'Neuron', synapse: 'Synapse', dendrite: 'Dendrite', membrane: 'Cell membrane', ampa: 'AMPA receptor', actionPotential: 'Action potential' };
export const shortName = p => p.short || SHORT_NAMES[p.id] || p.name;
