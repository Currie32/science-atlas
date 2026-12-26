import { describe, it, expect, beforeAll, vi } from 'vitest';
import * as THREE from 'three';
import * as registry from '../registry.js';
import '../places/index.js';
import * as TR from '../transition.js';
import { defaultPose } from '../labels.js';
import { arrivalPoses, createTransitions } from './transitions.js';

const dist = p => p.pos.distanceTo(p.target);

describe('arrival fit: the fade ends on the pose arrival uses', () => {
  beforeAll(() => { expect(registry.get('brain')).toBeTruthy(); });
  for (const [id, aspect, fitAspect] of [['brain', 1100 / 820, 1100 / 820], ['brain', 1100 / 820, 1100 / 820 / 2], ['brain', 390 / 664, 390 / 664], ['hippocampus', 1100 / 820, 1100 / 820]]) {
    it(`${id} at aspect ${aspect.toFixed(2)}, fit aspect ${fitAspect.toFixed(2)}`, () => {
      const child = registry.get(id);
      const { raw, fit, s, mapped } = arrivalPoses(child, defaultPose, aspect, fitAspect);
      // the fade's child pose is what the arrival (enter with no pose) computes
      const arrival = defaultPose(child, aspect, fitAspect);
      expect(fit.pos.distanceTo(arrival.pos)).toBe(0);
      expect(fit.target.distanceTo(arrival.target)).toBe(0);
      // fitted, never nearer than the raw camera, same direction and target
      expect(dist(fit)).toBeGreaterThanOrEqual(dist(raw) - 1e-9);
      expect(fit.target.distanceTo(raw.target)).toBe(0);
      // s stays the raw ratio: the anchor sphere is the raw view
      expect(s).toBeCloseTo(TR.childScale(child.anchor, TR.viewHeight([raw.pos.x, raw.pos.y, raw.pos.z], [raw.target.x, raw.target.y, raw.target.z])), 12);
      // the parent camera maps back to the fitted child pose, and sees the same width of object: its view height is s * the child's
      const back = TR.poseToChild(child.anchor, s, mapped);
      expect(back.pos[0]).toBeCloseTo(fit.pos.x, 6); expect(back.pos[1]).toBeCloseTo(fit.pos.y, 6); expect(back.pos[2]).toBeCloseTo(fit.pos.z, 6);
      expect(TR.viewHeight(mapped.pos, mapped.target)).toBeCloseTo(s * TR.viewHeight([fit.pos.x, fit.pos.y, fit.pos.z], [fit.target.x, fit.target.y, fit.target.z]), 6);
    });
  }
});

// The two full-size cross-fade targets are 80 MB each on a phone: they must exist only while a move runs (step mob-3). No WebGL:
// three's render targets are plain objects until a renderer draws into them, and they say when they are disposed.
function makeEngine(start) {
  const size = { w: 412, h: 915 };
  const made = new Set(), disposed = new Set();
  const track = rt => { if (rt && !made.has(rt)) { made.add(rt); rt.addEventListener('dispose', () => disposed.add(rt)); } };
  const renderer = { getPixelRatio: () => 2, setRenderTarget() {}, setViewport() {}, setScissor() {}, setScissorTest() {}, render: vi.fn() };
  const camera = new THREE.PerspectiveCamera(), controls = { enabled: true, target: new THREE.Vector3() };
  const c = {
    renderer, camera, camera2: new THREE.PerspectiveCamera(), controls, tip: { style: {} }, size, queue: [], ask: 0, layer: 'healthy', cooldown: 0, hold: 0,
    current: { id: start }, rtA: null, rtB: null,
    place: () => registry.get(c.current.id), mainInstance: () => ({ scene: {}, markers: [] }),
    getInstance: () => ({ id: 'x', ready: true, built: {}, scene: {}, markers: [] }),
    whenReady: () => true, inheritLook() {}, snapArrival() {}, warmUp() {}, emit() {}, invalidate() {}, updateLabels() {}, updateStepLabels() {}, updateMarkers() {}, scaleFor() {},
    drawScene: (scene, cam, x, y, w, h, target) => { if (target) track(target); },
    setCamPose: (cam, pose) => { cam.position.copy(pose.pos); }, defaultPose, effMax: () => 1e9, fitAspect: () => size.w / size.h,
    enter: id => { c.current = { id }; },
  };
  createTransitions(c);
  // draw the frame `u` (seconds of the move) of the move in progress, as the loop would
  const frame = u => c.renderTransition(c.tr.start + u);
  const live = () => [...made].filter(rt => !disposed.has(rt));
  return { c, frame, made, disposed, live };
}
// run the running move to its end, drawing one frame in the middle of the fade first
const finishMove = e => {
  const t = e.c.tr, fadeAt = t.kind === 'in' ? TR.FLY + TR.FADE / 2 : TR.FADE / 2;
  e.frame(fadeAt / t.speed);
  expect(e.live().length).toBe(2);
  expect(e.c.rtA).toBeTruthy();
  expect(e.c.rtA.width).toBe(824); expect(e.c.rtA.height).toBe(1830);
  e.frame((TR.FLY + TR.FADE + 0.01) / t.speed);
};

describe('cross-fade targets live only during a move', () => {
  it('are freed when a move ends, and the composite lets go of their textures', () => {
    const e = makeEngine('body');
    e.c.goTo('brain');
    expect(e.live().length).toBe(0);   // the fly phase of a zoom in needs none
    e.frame(TR.FLY / 2 / e.c.tr.speed);
    expect(e.live().length).toBe(0);
    finishMove(e);
    expect(e.c.tr).toBeNull();
    expect(e.live().length).toBe(0);
    expect(e.made.size).toBe(2);
    expect(e.c.rtA).toBeNull(); expect(e.c.rtB).toBeNull();
    const comp = e.c.renderer.render.mock.calls.at(-1)[0].children[0];
    expect(comp.material.uniforms.uA.value).toBeNull();
    expect(comp.material.uniforms.uB.value).toBeNull();
  });
  it('stay between the moves of a chain and are freed after the last', () => {
    const e = makeEngine('body');
    e.c.goTo('hippocampus');
    finishMove(e);
    expect(e.c.current.id).toBe('brain');
    expect(e.c.tr).toBeTruthy();
    expect(e.live().length).toBe(2);
    finishMove(e);
    expect(e.c.current.id).toBe('hippocampus');
    expect(e.live().length).toBe(0);
    expect(e.made.size).toBe(2);   // one pair for the whole chain
  });
  it('are freed when a move is cut short by an instant jump, and at dispose', () => {
    const e = makeEngine('body');
    e.c.goTo('brain');
    e.frame((TR.FLY + TR.FADE / 2) / e.c.tr.speed);
    expect(e.live().length).toBe(2);
    e.c.goTo('hippocampus', { instant: true });
    expect(e.c.tr).toBeNull();
    expect(e.live().length).toBe(0);
    e.c.goTo('brain');   // a zoom out fades first: targets on the first frame
    e.frame(TR.FADE / 2 / e.c.tr.speed);
    expect(e.live().length).toBe(2);
    e.c.disposeTransitions();
    expect(e.live().length).toBe(0);
    expect(e.c.rtA).toBeNull();
  });
});
