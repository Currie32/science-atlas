// Guards index.js (bodyFrame, bodySd): the outline against the survey, symmetry, determinism, scaling.
import { describe, it, expect, vi } from 'vitest';
import { bodyFrame, bodySd, headFrame } from '../body.js';
import { frame, sd, F, L, dist, within, topAt, bottomAt, reach } from './testHelpers.js';

vi.setConfig({ testTimeout: 60000 });   // (many tests here read the body's field thousands of times, 2 to 14 s each: under a parallel load the slower ones passed the default 5 s, 17, 23 and 24 Dec 2026)

describe('body outline', () => {
  it('the top of the head is at the stature (1 cm) and the soles at y = 0 (0.5 cm)', () => {
    expect(Math.abs(topAt(frame.vertex[0], 0) - F.stature)).toBeLessThan(1);
    expect(Math.abs(bottomAt(L.sole[0], L.sole[2], -1))).toBeLessThan(0.5);
    expect(bottomAt(-4, 0, 0, 30)).toBe(Infinity);   // nothing under the soles or between the feet
  });
  it('head height, shoulder width, hip width and chest depth are within 5 % of the survey', () => {
    // the chin: the lowest point of the face in front of the neck, found from above
    let y = F.stature - 5; const cx = frame.chin[0] - 1.5;
    while (sd(cx, y, 0) < 0) y -= 0.05;
    expect(within(F.stature - y, F.headHeight, 0.05), `head height ${(F.stature - y).toFixed(2)} vs ${F.headHeight}`).toBe(true);
    // the shoulder points are the surveyed distance apart; the deltoids (arms at 15 degrees) reach the surveyed width
    expect(dist(L.acromion, [0, L.acromion[1], -L.acromion[2]])).toBeCloseTo(F.biacromialBreadth, 6);
    let maxZ = 0;
    for (let yy = L.acromion[1] - 8; yy <= L.acromion[1]; yy += 0.25) for (let z = 10; z < 40; z += 0.05) if (sd(0, yy, z) < 0) maxZ = Math.max(maxZ, z);
    expect(within(2 * maxZ, F.bideltoidBreadth, 0.05), `bideltoid ${2 * maxZ}`).toBe(true);
    expect(within(2 * reach([0, F.trochanterionHeight, 0], [0, 0, 1]), F.hipBreadth, 0.05)).toBe(true);
    const yc = F.chestHeight, cx0 = -0.6;
    expect(within(reach([cx0, yc, 0], [-1, 0, 0]) + reach([cx0, yc, 0], [1, 0, 0]), F.chestDepth, 0.05)).toBe(true);
    expect(within(2 * reach([-0.4, F.waistHeight, 0], [0, 0, 1]), F.waistBreadth, 0.05)).toBe(true);
  });
  it('the limb segments are the surveyed lengths (landmarks) and the outline reaches them (hand, foot)', () => {
    expect(dist(L.acromion, L.elbow)).toBeCloseTo(F.upperArmLength, 6);
    expect(dist(L.elbow, L.wrist)).toBeCloseTo(F.forearmLength, 6);
    expect(dist(L.wrist, L.fingertip)).toBeCloseTo(F.handLength, 6);
    expect(within(L.hip[1] - L.knee[1], F.trochanterionHeight - F.kneeHeight, 0.05)).toBe(true);   // thigh
    expect(within(L.knee[1] - L.outerAnkle[1], F.kneeHeight - F.ankleHeight, 0.05)).toBe(true);    // shank
    // the arm is 15 degrees from the vertical
    const d = frame.arm.dir; expect(Math.atan2(d[2], -d[1]) * 180 / Math.PI).toBeCloseTo(15, 6);
  });
  it('is symmetric in z', () => {
    for (let i = 0; i < 400; i++) {
      const x = ((i * 37) % 61) - 30, y = (i * 53) % 190, z = ((i * 29) % 67) / 2 + 0.3;
      expect(sd(x, y, z)).toBe(sd(x, y, -z));
    }
  });
  it('inside and outside spot checks', () => {
    expect(sd(-0.6, F.chestHeight, 0)).toBeLessThan(0);                       // centre of the chest
    expect(sd(0.1, 68, 7.9)).toBeLessThan(0); expect(sd(0.1, 68, -7.9)).toBeLessThan(0);   // the middle of each thigh
    expect(sd(...headFrame(frame).center)).toBeLessThan(0);                  // the brain
    expect(sd(0.3, F.kneeHeight, 0)).toBeGreaterThan(0);                     // between the legs at knee height
    const d = frame.arm.dir, zArm = L.shoulder[2] + (L.shoulder[1] - F.waistHeight) / -d[1] * d[2];
    expect(sd(0, F.waistHeight, (zArm + F.waistBreadth / 2) / 2)).toBeGreaterThan(0);   // between an arm and the trunk at waist height
    expect(sd(60, 100, 0)).toBeGreaterThan(40); expect(sd(0, -5, 0)).toBeGreaterThan(0);
  });
  it('is deterministic, and scales with the stature', () => {
    const a = bodyFrame(), b = bodyFrame();
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    for (const p of [[1, 60, 5], [-10, 150, 3], [0, 100, 20]]) expect(bodySd(...p, a)).toBe(bodySd(...p, b));
    const big = bodyFrame({ stature: 190 });
    expect(big.stature).toBeCloseTo(190, 6);
    let top = -Infinity; for (let y = 150; y < 200; y += 0.05) if (bodySd(big.vertex[0], y, 0, big) < 0) top = y;
    expect(Math.abs(top - 190)).toBeLessThan(1);
  }, 60000);   // (builds three frames: slow under load)
});
