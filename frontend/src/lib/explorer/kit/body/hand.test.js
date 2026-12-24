// Guards hand.js on the whole skin (bodySd): lengths, fingers, knuckles, nails, thumb, wrist.
import { describe, it, expect, vi } from 'vitest';
import { bodyFrame, bodySd, legSd } from '../body.js';
import { frame, sd, F, dist } from './testHelpers.js';

vi.setConfig({ testTimeout: 60000 });   // (many tests here read the body's field thousands of times, 2 to 14 s each: under a parallel load the slower ones passed the default 5 s, 17, 23 and 24 Dec 2026)

describe('body outline', () => {
  it('the hand: wrist to the tip of the middle finger is handLength (along the arm, 0.5 cm), the palm is handBreadth wide at the knuckles (0.5 cm), the fingers are separate and the thumb is forward', () => {
    const H = frame.pieces.hand, u = H.u, w = H.w;
    const at = (a, b, c) => [H.o[0] + b, H.o[1] + a * u[1] + c * w[1], H.o[2] + a * u[2] + c * w[2]];
    let aMax = -Infinity;
    for (let a = 15; a < 24; a += 0.1) for (let b = -5; b < 5; b += 0.2) for (let c = -3; c < 9; c += 0.2) if (sd(...at(a, b, c)) < 0) aMax = Math.max(aMax, a);   // (the fingers curl toward the palm: c grows to 8)
    expect(Math.abs(aMax - F.handLength), `hand length ${aMax}`).toBeLessThan(0.5);
    // the breadth across the palm at the knuckles (the back of the hand, away from the thumb, which is on the palm side)
    let lo = Infinity, hi = -Infinity;
    for (let a = 6.8; a < 8.0; a += 0.1) for (let b = -7; b < 7; b += 0.05) for (let c = -1.2; c <= 0.0; c += 0.2) if (sd(...at(a, b, c)) < 0) { lo = Math.min(lo, b); hi = Math.max(hi, b); }
    expect(Math.abs(hi - lo - F.handBreadth), `hand breadth ${hi - lo}`).toBeLessThan(0.5);
    // the four fingers are apart 3 cm past the knuckles: 4 separate runs across the hand (along a line of constant depth), and each cleft is wider than the skin grid's cell (0.25 cm)
    let runs = 0, narrow = Infinity;
    for (let c = -1; c <= 8; c += 0.5) {
      let n = 0, inside = false, gapStart = null;
      for (let b = -9; b < 9; b += 0.05) {
        const i = sd(...at(12, b, c)) < 0;
        if (i && !inside) { n++; if (gapStart !== null && n > 1) narrow = Math.min(narrow, b - gapStart); }
        if (!i && inside) gapStart = b;
        inside = i;
      }
      runs = Math.max(runs, n);
    }
    expect(runs).toBe(4);
    expect(narrow, 'the narrowest cleft between two fingers at 12 cm from the wrist').toBeGreaterThanOrEqual(0.25);
    // the thumb is on the front side (-x), pointing forward and in: its tip is 3 cm or more in front of the hand's middle line, inside the outline
    const tp = H.thumb.tip; expect(tp[1]).toBeLessThan(-3);
    expect(sd(...at(tp[0], tp[1], tp[2]))).toBeLessThan(0);
  });
  it('6s14: each finger tapers (the half width at its tip node is less than at its base, and the distal phalanx is slimmer than the proximal one) and the fingers lie close (the clefts at 12 cm are under 0.9 cm)', () => {
    const H = frame.pieces.hand;
    expect(H.fingers.length).toBe(4);
    for (const f of H.fingers) {
      const S = f.ch.seg, base = S[0].r0[0], tip = S[S.length - 1].r1[0], prox = S[1].r1[0], dist = S[S.length - 1].r0[0];
      expect(tip, `${f.name} tip ${tip} against base ${base}`).toBeLessThan(base);
      expect(dist, `${f.name} distal shaft ${dist} against proximal shaft ${prox}`).toBeLessThan(prox);
    }
    // measured on the skin: the clefts between neighbours at 12 cm from the wrist are open but narrow (fingers side by side, not splayed)
    const u = H.u, w = H.w, at = (a, b, c) => [H.o[0] + b, H.o[1] + a * u[1] + c * w[1], H.o[2] + a * u[2] + c * w[2]];
    let widest = 0;
    for (let c = -0.5; c <= 0.01; c += 0.25) {   // on the fingers' backs (the thumb lies on the palm side of them)
      let gapStart = null, inside = false, n = 0;
      for (let b = -9; b < 9; b += 0.05) {
        const i = sd(...at(12, b, c)) < 0;
        if (i && !inside) { n++; if (gapStart !== null && n > 1) widest = Math.max(widest, b - gapStart); }
        if (!i && inside) gapStart = b;
        inside = i;
      }
    }
    expect(widest, 'the widest cleft at 12 cm').toBeLessThan(0.9);   // (6s29: 0.8 before; the shafts are narrower than the joints now, 0.85 at the back of the shafts)
  });
  it('6s29: the fingers\' lengths on the skin: the middle finger reaches farthest along the hand, the ring\'s tip is beyond the index\'s, and the little finger ends short of the ring\'s DIP joint, near it (each measured along the hand\'s axis on the skin: the farthest point of the finger where the field is inside; the hand hangs relaxed, the fingers curled)', () => {
    const H = frame.pieces.hand, at = (a, b, c) => [H.o[0] + b, H.o[1] + a * H.u[1] + c * H.w[1], H.o[2] + a * H.u[2] + c * H.w[2]];
    const tipOf = f => {
      for (let a = 20.5; a > 12; a -= 0.05) for (let b = f.b0 - 0.8; b <= f.b0 + 0.8; b += 0.2) for (let c = -0.5; c <= 8; c += 0.25) if (sd(...at(a, b, c)) < 0) return a;
      return -1;
    };
    const ring = H.fingers[2], tip = H.fingers.map(tipOf);
    expect(tip[1], `middle ${tip[1]} against the others ${tip}`).toBeGreaterThan(Math.max(tip[0], tip[2], tip[3]) + 0.8);   // (measured: 1.0 beyond the ring, 1.15 beyond the index)
    expect(tip[2], `ring ${tip[2]} against index ${tip[0]}`).toBeGreaterThan(tip[0] + 0.05);   // (men\'s ring finger is a little longer than the index)
    expect(tip[0], `index ${tip[0]} against the middle ${tip[1]}`).toBeGreaterThan(tip[1] - 1.8);
    const ringDip = ring.ch.seg[3].A[0];   // the DIP joint of the ring finger (the end of its third segment pair)
    expect(tip[3], `little tip ${tip[3]} against the ring's DIP joint ${ringDip}`).toBeLessThan(ringDip);
    expect(tip[3], `little tip ${tip[3]} against the ring's DIP joint ${ringDip}`).toBeGreaterThan(ringDip - 2.0);
    // the knuckle line falls away to the little finger: the middle finger's MCP is the farthest, the little finger's the nearest (the index and the ring about 0.5 cm behind the middle)
    const mcp = H.fingers.map(f => f.ch.seg[0].A[0]);
    expect(mcp[1]).toBeGreaterThan(Math.max(mcp[0], mcp[2]) + 0.3); expect(mcp[3]).toBeLessThan(Math.min(mcp[0], mcp[2]) - 0.5);
  });
  it('6s29: each finger is jointed: on the skin it is wider across its PIP joint than across the shaft of its middle segment, and across its DIP joint than across the shaft of its last segment (the knuckles show; the first segment\'s shaft lies in the web, which joins the fingers)', () => {
    const H = frame.pieces.hand, at = (a, b, c) => [H.o[0] + b, H.o[1] + a * H.u[1] + c * H.w[1], H.o[2] + a * H.u[2] + c * H.w[2]];
    // the width of the finger across the hand (along b) at a node of its axis: from the node outward each way until the field is outside
    const wide = (f, n) => { const q = f.ch.seg[n].A; let w = 0; for (const dir of [-1, 1]) { let t = 0; while (sd(...at(q[0], q[1] + dir * t, q[2])) < 0 && t < 3) t += 0.02; w += t; } return w; };
    for (const f of H.fingers) {
      const pip = wide(f, 2), shaft2 = wide(f, 3), dip = wide(f, 4), shaft3 = wide(f, 5);
      expect(pip, `${f.name}: PIP ${pip} against the shaft after it ${shaft2}`).toBeGreaterThan(shaft2 + 0.04);
      expect(dip, `${f.name}: DIP ${dip} against the shaft after it ${shaft3}`).toBeGreaterThan(shaft3 + 0.04);
      expect(pip, `${f.name}: PIP ${pip} against the DIP ${dip}`).toBeGreaterThan(dip);   // the tapering finger
    }
  });
  // 6s51: the height of the back of the hand over its middle plane (−c of the hand's frame) at (a along the hand, b across it)
  const backHeight = (a, b, fr = frame) => {
    const H = frame.pieces.hand, at = c => [H.o[0] + b, H.o[1] + a * H.u[1] + c * H.w[1], H.o[2] + a * H.u[2] + c * H.w[2]];
    let c = -4.5; while (c < 3 && bodySd(...at(c), fr) >= 0) c += 0.05;
    let out = c - 0.05, inn = c; for (let i = 0; i < 16; i++) { const m = (out + inn) / 2; if (bodySd(...at(m), fr) < 0) inn = m; else out = m; }
    return -inn;
  };
  it('6s51: each knuckle is its own head: at its MCP joint the back of the hand stands 0.25 to 0.45 cm above the valley between it and each neighbour (the mean of their b), the back of the hand sinking between the metacarpal heads (before 6s51: 0.14, 0.53 and 0.11, 0.03 and 0.39, and -0.21 cm, the valleys as high as the knuckles)', () => {
    const F4 = frame.pieces.hand.fingers, mcp = F4.map(f => f.ch.seg[0].A), seen = [];
    F4.forEach((f, i) => {
      const [a, b] = mcp[i], top = backHeight(a, b);
      for (const j of [i - 1, i + 1]) if (j >= 0 && j < 4) {
        const d = top - backHeight(a, (b + mcp[j][1]) / 2);
        seen.push(`${f.name}/${F4[j].name} ${d.toFixed(2)}`);
        expect(d, `${f.name} over the valley beside the ${F4[j].name}`).toBeGreaterThanOrEqual(0.25);
        expect(d, `${f.name} over the valley beside the ${F4[j].name}`).toBeLessThanOrEqual(0.45);
      }
    });
    console.log(`6s51: knuckle over valley ${seen.join(', ')} cm`);
  });
  it('6s51: no ledge at the knuckles: along each finger\'s own line the back falls from the knuckle to the first shaft by at most 0.30 cm in any 0.5 cm (before: the little finger 0.37, the ring finger 0.33)', () => {
    for (const f of frame.pieces.hand.fingers) {
      const [a0, b] = f.ch.seg[0].A, end = a0 + f.ch.seg[0].L;   // (the middle of the first segment)
      let most = 0;
      for (let a = a0 - 0.5; a <= end - 0.5 + 1e-9; a += 0.1) most = Math.max(most, backHeight(a, b) - backHeight(a + 0.5, b));
      expect(most, f.name).toBeLessThanOrEqual(0.30);
    }
  });
  it('6s51: the nail plates have the sourced lengths and widths (li-2025; the thumb and the little finger in proportion) and stand out of the finger: at their sides and free edge by 0.04 to 0.13 cm, at their middle by under 0.05 (before: flat ellipsoids 0.67 to 0.76 cm long that could not be seen)', () => {
    const H = frame.pieces.hand, flat = bodyFrame(), list = fr => [...fr.pieces.hand.fingers.map(f => f.nail), fr.pieces.hand.thumbNail];
    for (const n of list(flat)) n.top = -2;   // (the plate under the skin: the finger alone)
    for (const [i, name] of [[0, 'Index'], [1, 'Middle'], [2, 'Ring']]) {
      expect(2 * H.fingers[i].nail.hl, name).toBeCloseTo(F['nailLength' + name], 6);
      expect(2 * H.fingers[i].nail.hw, name).toBeCloseTo(F['nailWidth' + name], 6);
    }
    expect(H.fingers[3].nail.hw, 'the little finger\'s is narrower than the ring\'s').toBeLessThan(H.fingers[2].nail.hw);
    // the skin's height over a point of the plate, along its normal (the hand's frame)
    const hp = q => [H.o[0] + q[1], H.o[1] + q[0] * H.u[1] + q[2] * H.w[1], H.o[2] + q[0] * H.u[2] + q[2] * H.w[2]];
    const height = (fr, n, u, v) => {
      const base = [0, 1, 2].map(k => n.o[k] + n.d[k] * u + n.s[k] * v + n.m[k] * 0.45), at = t => hp(base.map((x, k) => x - n.m[k] * t));
      let t = 0; while (t < 2 && bodySd(...at(t + 0.02), fr) < 0) t += 0.02;
      let inn = t, out = t + 0.02; for (let i = 0; i < 16; i++) { const m = (inn + out) / 2; if (bodySd(...at(m), fr) < 0) inn = m; else out = m; }
      return out - 0.45;
    };
    list(frame).forEach((n, i) => {
      const step = (u, v) => height(frame, n, u, v) - height(flat, n, u, v), who = ['index', 'middle', 'ring', 'little', 'thumb'][i];
      expect(step(0, 0), `${who} middle`).toBeGreaterThan(0); expect(step(0, 0), `${who} middle`).toBeLessThan(0.05);
      for (const [u, v] of [[0, n.hw - 0.1], [0, 0.1 - n.hw], [n.hl - 0.12, 0]]) { expect(step(u, v), `${who} edge`).toBeGreaterThan(0.04); expect(step(u, v), `${who} edge`).toBeLessThan(0.13); }
    });
  });
  it('6s14: the thumb reaches about the index finger\'s PIP joint along the hand (its tip node is not short of it by more than 0.5 cm: the cap of the tip reaches 0.7 cm past the node, and 6s14 round 2 shortened the thumb so the web fills the slot), lies beside the index (in front of it, a cleft between them) and its tip is inside the skin', () => {
    const H = frame.pieces.hand, index = H.fingers[0], pip = index.ch.seg[2].A, tp = H.thumb.tip;
    expect(tp[0], `thumb tip a ${tp[0]} against index PIP a ${pip[0]}`).toBeGreaterThanOrEqual(pip[0] - 0.5);
    expect(tp[1]).toBeLessThan(index.ch.seg[0].A[1] - 1.5);   // in front of the index finger's axis
    const u = H.u, w = H.w, at = (a, b, c) => [H.o[0] + b, H.o[1] + a * u[1] + c * w[1], H.o[2] + a * u[2] + c * w[2]];
    expect(sd(...at(tp[0], tp[1], tp[2]))).toBeLessThan(0);
    // the thumb and the index are two bodies along 3 cm below the thumb's base: the field is positive somewhere between their axes at the thumb's tip level
    let open = false;
    for (let t = 0.1; t < 0.9; t += 0.05) { const p = at(tp[0], tp[1] + (index.ch.seg[0].A[1] - tp[1]) * t, tp[2] + (index.ch.seg[0].A[2] - tp[2]) * t); if (sd(...p) > 0.05) open = true; }
    expect(open, 'a cleft between the thumb and the index at the thumb tip level').toBe(true);
  });
  it('6s24: the back of the hand has no outline and no ridge across the wrist: the forearm flows into it and the surface turns evenly (along lines at 1.5 cm either side of the middle and at the middle, from 4 cm before the wrist to 7 cm along the hand, the back\'s normal turns by under 25 degrees per cm and the rate of turning changes by under 19 between steps 0.3 cm apart; across the back at 1 to 6 cm, within 2.1 cm of the middle, the rate changes by under 12 between steps)', () => {
    // (the old plate\'s end cap and the arm\'s end cap, two surfaces that nearly coincide, stood up 0.4 cm as a ridge across the wrist, and its rounded-box edge started turning at once: a rim.
    // Measured with this definition: before 6s24 31.3, 29.7 and 20.6; 6s24 round 1 26.3, 22.6 and 14.2; now 23.5, 16.1 and 10.3)
    const H = frame.pieces.hand, at = (a, b, c) => [H.o[0] + b, H.o[1] + a * H.u[1] + c * H.w[1], H.o[2] + a * H.u[2] + c * H.w[2]];
    const back = (a, b) => { let lo = 0, hi = -5; for (let k = 0; k < 36; k++) { const m = (lo + hi) / 2; if (sd(...at(a, b, m)) < 0) lo = m; else hi = m; } return at(a, b, lo); };
    const nrm = p => { const h = 0.03, g = [sd(p[0] + h, p[1], p[2]) - sd(p[0] - h, p[1], p[2]), sd(p[0], p[1] + h, p[2]) - sd(p[0], p[1] - h, p[2]), sd(p[0], p[1], p[2] + h) - sd(p[0], p[1], p[2] - h)], l = Math.hypot(...g); return g.map(v => v / l); };
    const rates = pts => { const n = pts.map(nrm), r = []; for (let i = 1; i < pts.length; i++) r.push(Math.acos(Math.min(1, n[i][0] * n[i - 1][0] + n[i][1] * n[i - 1][1] + n[i][2] * n[i - 1][2])) * 180 / Math.PI / dist(pts[i], pts[i - 1])); return r; };
    let alongMax = 0, alongJump = 0, acrossJump = 0;
    for (const b of [-1.5, 0, 1.5]) {
      const pts = []; for (let a = -4; a <= 7.001; a += 0.3) pts.push(back(a, b));
      const r = rates(pts); for (let i = 0; i < r.length; i++) { alongMax = Math.max(alongMax, r[i]); if (i) alongJump = Math.max(alongJump, Math.abs(r[i] - r[i - 1])); }
    }
    for (let a = 1; a <= 6; a++) {
      const pts = []; for (let b = -2.1; b <= 2.101; b += 0.3) pts.push(back(a, b));
      const r = rates(pts); for (let i = 1; i < r.length; i++) acrossJump = Math.max(acrossJump, Math.abs(r[i] - r[i - 1]));
    }
    expect(alongMax, 'turn per cm along the back').toBeLessThan(25);
    expect(alongJump, 'change of the rate along the back').toBeLessThan(19);
    expect(acrossJump, 'change of the rate across the back').toBeLessThan(12);
  });
  it('the hand does not touch the thigh (at least 0.5 cm), and is not inside the trunk', () => {
    const H = frame.pieces.hand, u = H.u, w = H.w;
    let least = Infinity;
    for (let a = -1; a < 20; a += 0.4) for (let b = -6; b < 6; b += 0.4) for (let c = -3; c < 4; c += 0.4) {
      const p = [H.o[0] + b, H.o[1] + a * u[1] + c * w[1], H.o[2] + a * u[2] + c * w[2]];
      if (sd(...p) < 0.2 && p[1] < 100) least = Math.min(least, legSd(p[0], p[1], Math.abs(p[2]), frame.scale));
    }
    expect(least).toBeGreaterThanOrEqual(0.5);
  });
});
