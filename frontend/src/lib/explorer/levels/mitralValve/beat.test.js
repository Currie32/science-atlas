// The beat's clock (step mv-3a): each number of plans/heart/mv-3-beat.md at its moment, and the whole beat periodic and smooth.
import { describe, it, expect } from 'vitest';
import { beat, beatTime, BEAT, EVENTS, STILL, SLOW, TRAVEL, WIDEST } from '../../kit/heart/beat.js';
import { OPEN_SHOWN } from '../../kit/heart/mitral.js';

const at = ms => beat(ms);

describe('the beat: the times and amounts', () => {
  it('lasts 952 ms, the valve shut for 38 + 286 + 100 ms and open for the rest', () => {
    expect(BEAT.period).toBe(952);
    expect(EVENTS.mitralOpen).toBe(424);
    expect(BEAT.period - EVENTS.mitralOpen).toBe(528);
    for (let t = 0; t <= 424; t += 4) expect(at(t).open).toBe(0);
    for (let t = 440; t < 940; t += 4) expect(at(t).open).toBeGreaterThan(0);
  });
  it('opens widest with the first filling wave, falls over 189 ms, and less wide (1 / 1.4 as far) with the second', () => {
    expect(at(EVENTS.firstPeak).open).toBeCloseTo(WIDEST, 9);
    expect(EVENTS.pauseStart - EVENTS.firstPeak).toBe(189);
    expect(at(EVENTS.pauseStart).open).toBeCloseTo(0.35, 9);
    expect(at(EVENTS.secondPeak).open).toBeCloseTo(WIDEST / 1.4, 9);
  });
  it('brings the ring 14.5 mm toward the tip by the end of ejection and back by the end of filling', () => {
    expect(at(0).travel).toBeCloseTo(0, 9);
    expect(at(EVENTS.ejectionEnd).travel).toBeCloseTo(TRAVEL, 9);
    for (let t = 0; t < 952; t += 4) { expect(at(t).travel).toBeGreaterThanOrEqual(0); expect(at(t).travel).toBeLessThanOrEqual(TRAVEL + 1e-9); }
  });
  it('has the ring smallest as the valve shuts (Leng) and of its built size again at once and while the ventricle contracts (Henry)', () => {
    expect(at(0).ap).toBeCloseTo(25.0 / 32.1, 9);
    expect(at(0).side).toBeCloseTo(34.6 / 35.5, 9);
    expect(at(0).ap * at(0).side).toBeGreaterThan(0.72); expect(at(0).ap * at(0).side).toBeLessThan(0.82);
    for (let t = BEAT.isovolumic; t <= EVENTS.ejectionEnd; t += 4) { expect(at(t).ap).toBeGreaterThan(0.97); expect(at(t).ap).toBeLessThan(1.05); }
  });
  it('shortens the muscles 28 and 27 % (what the warp gives, inside Zhang\'s ranges) and brings them from 21.8 to 10.6 mm apart', () => {
    const s = at(EVENTS.ejectionEnd);
    expect(s.shortening.al).toBeCloseTo(0.28, 9); expect(s.shortening.pm).toBeCloseTo(0.27, 9);
    expect(s.gap).toBeCloseTo(10.6, 9); expect(at(0).gap).toBeCloseTo(21.8, 9);
  });
  it('is periodic and smooth: no jump and no corner, also at the seam', () => {
    for (const k of ['open', 'travel', 'ap', 'side', 'squeeze']) {
      const f = t => at(t)[k], range = Math.max(...Array.from({ length: 952 }, (_, t) => f(t))) - Math.min(...Array.from({ length: 952 }, (_, t) => f(t)));
      expect(f(BEAT.period + 123)).toBeCloseTo(f(123), 9);
      for (let t = 0; t < 952; t++) {
        expect(Math.abs(f(t + 1) - f(t))).toBeLessThan(0.05 * range);
        expect(Math.abs((f(t + 1.01) - f(t + 1)) - (f(t + 0.99 ) - f(t + 0.98))) / 0.01).toBeLessThan(0.01 * range);
      }
    }
  });
  it('runs six times slower on screen, starts near the still picture, and the still picture is the baked one', () => {
    expect(beatTime(SLOW * 0.952)).toBeCloseTo(beatTime(0), 6);
    expect(at(beatTime(0)).open).toBeCloseTo(STILL.open, 2);
    expect(STILL).toMatchObject({ open: OPEN_SHOWN, travel: 0, ap: 1, side: 1, squeeze: 0 });
  });
});
