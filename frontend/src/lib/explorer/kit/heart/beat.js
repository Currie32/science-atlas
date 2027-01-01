// The one clock of the heart's beat (step mv-3a; plans/heart/mv-3-beat.md). Pure, no randomness: a time in the beat (ms, 0 = the mitral
// valve shuts) gives how open the leaflets are, the ring's travel toward the tip and its size, and how far the ventricle has emptied
// (from which the muscles' shortening and the gap between them follow). Periodic, and smooth across the seam.
//
// Sourced (the plan's "Numbers checked"; healthy adults, men where given): one beat 952 ms, valve shut to aortic valve open 38, ejection
// 286, aortic valve shut to mitral open 100, fall of the first filling wave 189 (Alhakak 2023); first wave 1.4 times the second (the same);
// ring's travel 14.5 mm and its size at the end of filling, front to back 25.0 / 32.1, side to side 34.6 / 35.5 (Leng 2018); muscles'
// shortening 14.1-38.7 and 21.0-27.6 % (drawn 28 and 27, see SHORTENING) and the gap between them 18.5-25.1 filled, 6.5-14.7 mm emptied (Zhang 2026).
// Our estimate (no source read yet): the first wave's rise (80 ms), the pause and the second wave's start and peak, how far the leaflets
// drift together between the waves (0.35), how wide each wave opens them, and the course of every curve between its knots. At its widest the
// hole between the leaflets, seen along the flow, is 5.2 cm2 in a ring of 10 (about what has to pass: two thirds of a stroke volume near
// 95 ml in the first wave's 269 ms, at a mean speed near 40 cm/s); the second wave opens them 1 / 1.4 as far.
// how open the leaflets are (the generator's `open`) at the first wave's peak
export const WIDEST = 0.82;
export const BEAT = { period: 952, isovolumic: 38, ejection: 286, relaxation: 100, rise: 80, fall: 189, secondStart: 822, secondPeak: 882 };
const SHUT = BEAT.isovolumic + BEAT.ejection + BEAT.relaxation;        // 424: the mitral valve opens
const EJECTED = BEAT.isovolumic + BEAT.ejection;                       // 324: the aortic valve shuts
const FIRST = SHUT + BEAT.rise, PAUSE = FIRST + BEAT.fall;             // 504 and 693
export const EVENTS = { shut: 0, ejectionStart: BEAT.isovolumic, ejectionEnd: EJECTED, mitralOpen: SHUT, firstPeak: FIRST, pauseStart: PAUSE, secondStart: BEAT.secondStart, secondPeak: BEAT.secondPeak };

export const TRAVEL = 14.5;                                            // mm
export const RING_FILLED = { ap: 25.0 / 32.1, side: 34.6 / 35.5 };     // against the ring as built (its size while the ventricle contracts)
// (what the warp of space gives, from the filled heart to the emptied one: inside Zhang's ranges, 14.1-38.7 and 21.0-27.6 %, whose middles
// are about 26 and 24)
export const SHORTENING = { al: 0.28, pm: 0.27 };
export const GAP = { filled: 21.8, emptied: 10.6 };                    // mm, the middles of Zhang's ranges

// knots [ms, value] of each curve, one beat
const KNOTS = {
  open: [[0, 0], [EJECTED, 0], [SHUT, 0], [FIRST, WIDEST], [PAUSE, 0.35], [BEAT.secondStart, 0.35], [BEAT.secondPeak, WIDEST / 1.4]],
  travel: [[0, 0], [BEAT.isovolumic, 0.6], [180, 9.5], [EJECTED, TRAVEL], [SHUT, 13.6], [FIRST, 8], [PAUSE, 4.5], [BEAT.secondStart, 4.2], [BEAT.secondPeak, 1.8]],
  ap: [[0, RING_FILLED.ap], [BEAT.isovolumic, 0.98], [100, 1], [EJECTED, 1.04], [SHUT, 1.02], [PAUSE, 1], [BEAT.secondStart, 1]],
  side: [[0, RING_FILLED.side], [BEAT.isovolumic, 1], [BEAT.secondStart, 1]],
  squeeze: [[0, 0], [BEAT.isovolumic, 0], [180, 0.65], [EJECTED, 1], [SHUT, 1], [FIRST, 0.55], [PAUSE, 0.3], [BEAT.secondStart, 0.27]],
};

// periodic monotone cubic (Fritsch, Carlson): a value goes only as far as its knots, and its slope has no jump, also at the seam
function curve(knots) {
  const n = knots.length, T = BEAT.period;
  const t = i => knots[((i % n) + n) % n][0] + Math.floor(i / n) * T, v = i => knots[((i % n) + n) % n][1];
  const secant = i => (v(i + 1) - v(i)) / (t(i + 1) - t(i));
  const slope = i => {
    const a = secant(i - 1), b = secant(i);
    if (a * b <= 0) return 0;
    const h0 = t(i) - t(i - 1), h1 = t(i + 1) - t(i), w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
    return (w0 + w1) / (w0 / a + w1 / b);
  };
  return ms => {
    const x = ((ms % T) + T) % T;
    let i = -1;
    while (i + 1 < n && knots[i + 1][0] <= x) i++;
    const h = t(i + 1) - t(i), s = (x - t(i)) / h, s2 = s * s, s3 = s2 * s;
    return v(i) * (2 * s3 - 3 * s2 + 1) + slope(i) * h * (s3 - 2 * s2 + s) + v(i + 1) * (3 * s2 - 2 * s3) + slope(i + 1) * h * (s3 - s2);
  };
}
const CURVES = Object.fromEntries(Object.entries(KNOTS).map(([k, x]) => [k, curve(x)]));

// the state of the heart at a time in the beat
export function beat(ms) {
  const s = Object.fromEntries(Object.entries(CURVES).map(([k, f]) => [k, f(ms)]));
  s.shortening = { al: SHORTENING.al * s.squeeze, pm: SHORTENING.pm * s.squeeze };
  s.gap = GAP.filled + (GAP.emptied - GAP.filled) * s.squeeze;
  // the muscles' heads stand toward the ring and toward each other (warp.js) the whole beat, so that the distance from their tips to the
  // ring hardly changes (Zhang 2026) and the cords keep their length when the valve is shut; only the still picture has them as baked
  s.heads = 1;
  s.ms = ((ms % BEAT.period) + BEAT.period) % BEAT.period;   // (the cords are looked up by the moment)
  return s;
}

// The still picture: the valve as it is baked (about a third open, everything else as built). For "Pause motion" before the clock has run
// and for a browser set to reduced motion.
export const STILL = Object.freeze({ open: 0.35, travel: 0, ap: 1, side: 1, squeeze: 0, heads: 0, shortening: Object.freeze({ al: 0, pm: 0 }), gap: GAP.filled });

// on screen: this many times slower than life; the clock starts in the pause of filling, where the leaflets stand about as in the still picture
export const SLOW = 6, START = 760;
export const beatTime = clock => (START + clock * 1000 / SLOW) % BEAT.period;
