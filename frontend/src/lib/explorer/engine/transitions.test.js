import { describe, it, expect, beforeAll } from 'vitest';
import * as registry from '../registry.js';
import '../places/index.js';
import * as TR from '../transition.js';
import { defaultPose } from '../labels.js';
import { arrivalPoses } from './transitions.js';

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
