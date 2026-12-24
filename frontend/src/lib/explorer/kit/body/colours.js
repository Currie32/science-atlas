// Where the skin has its own colour: the face (FACE_COLOUR) and the areolae, nails and patches (skinColours). Places only; the tints are in levels/body/runtime.js.
// Frame: FACE_COLOUR in the mean man's frame (cm); skinColours in body cm for the left side (+z).
// Tests: colours.test.js, levels/body/body.test.js.
import { F_STO, F_MOUTH } from './face.js';
import { TORSO_RELIEF } from './torso.js';
import { bodySd } from './index.js';

// Where the skin has its own colour (6s26): the vermilion of the lips round the line of the mouth, the band of the brows, a little more colour on the cheeks. The shape of each is
// in the mean man's frame, in cm (the runtime's shader paints them on the skin by position: no bytes in the package). The mouth: the line of the mouth at y, the half width, the height of the
// vermilion of the upper and of the lower lip; the brow: the centre line [y, z] from the inner end to the tail and its half height; the cheek: [y, z, ry, rz].
export const FACE_COLOUR = {
  mouth: { y: F_STO, half: F_MOUTH, up: 0.85, down: 1.1 },
  brow: { P: [[166.1, 1.3], [166.5, 2.5], [166.5, 3.8], [165.95, 5.2]], half: 0.5 },
  cheek: [161.0, 4.2, 2.6, 2.6],
};
// ---- where the skin has its own colour (step 6s50) ----
// The places the runtime's shader paints, in body cm for the left side (+z; the runtime mirrors by |z|), all taken from the frame: the areola from the nipple bump of
// TORSO_RELIEF, the fingernails from the hand's nail frames with the sourced sizes (beer-2001, li-2025; the thumb and the little finger in proportion to the digit's width),
// the toenails from the foot's raised plates, and the soft patches (knuckles, elbow, knee, heel, sole, toes, palm, fingertips, inner arm). The places are anatomy; the tints
// and their strengths are shape (no source gives colours for this lit, see-through skin), and they are in levels/body/runtime.js.
// Patch kinds: 0 knuckle, 1 elbow/knee/heel/toes (redder and a little darker), 2 pink (palm, sole, fingertips), 3 pale (inner arm). A patch is
// [kind, x, y, z, radius] (whole millimetres, to keep the package small), or with its outward normal [.., nx, ny, nz] (only that side), or a capsule [.., nx, ny, nz, x2, y2, z2].
export function skinColours(frame) {
  const s = frame.scale, F = frame.figures, P = frame.pieces, sd = p => bodySd(p[0], p[1], p[2], frame);
  const r2 = v => Math.round(v * 100) / 100 + 0;   // (+ 0: no minus zero, which JSON writes as 0)
  const add = (p, d, t) => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];
  const unit = d => { const l = Math.hypot(d[0], d[1], d[2]); return [d[0] / l, d[1] / l, d[2] / l]; };
  // the point of the skin reached from p (inside it) going along d
  const out = (p, d) => {
    let t = 0; while (t < 12 && sd(add(p, d, t + 0.1)) < 0) t += 0.1;
    let lo = t, hi = t + 0.1; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (sd(add(p, d, m)) < 0) lo = m; else hi = m; }
    return add(p, d, hi);
  };
  const mm = v => Math.round(v * 10) + 0;
  const patch = (kind, p, r, n, p2) => [kind, ...p.map(mm), mm(r * s), ...(n ? n.map(r2) : []), ...(p2 ? p2.map(mm) : [])];

  // the areola: the nipple's bump is the one small round bump on the front of the trunk
  const nip = TORSO_RELIEF.find(e => e.side === 'F' && e.c && e.r[0] <= 2);
  const at = out([-6 * s, nip.c[0] * s, nip.c[1] * s], [-1, 0, 0]);   // (straight out of the chest)
  const grad = unit([0, 1, 2].map(k => { const d = [0, 0, 0]; d[k] = 0.4; return sd(add(at, d, 1)) - sd(add(at, d, -1)); }));   // (over 0.8 cm, so the nipple's own point does not tip it)
  const areola = [...at.map(r2), ...grad.map(r2), r2(F.areolaWidth / 2), r2(F.areolaHeight / 2)];

  // the hand: a point (a, b, c) of its frame and a direction of it, in the body
  const H = P.hand, hp = q => [H.o[0] + q[1], H.o[1] + q[0] * H.u[1] + q[2] * H.w[1], H.o[2] + q[0] * H.u[2] + q[2] * H.w[2]];
  const hv = v => [v[1], v[0] * H.u[1] + v[2] * H.w[1], v[0] * H.u[2] + v[2] * H.w[2]];
  const digits = [...H.fingers.map(f => ({ name: f.name, ch: f.ch, nail: f.nail })), { name: 'thumb', ch: H.thumb, nail: H.thumbNail }];
  const hand = [], handNails = [];
  for (const d of digits) {
    const S = d.ch.seg, g = S[S.length - 1], n = d.nail, back = unit(hv(n.m.map(v => -v)));
    // the plate's own middle and size (nailOf): the point of the skin over its middle
    handNails.push([...out(hp(add(n.o, n.m, 0.35)), back).map(r2), ...unit(hv(n.d)).map(r2), ...back.map(r2), r2(n.hl), r2(n.hw)]);
    const spine = S.map(q => q.A).concat([d.ch.tip]), thumb = d.name === 'thumb';
    // the knuckles: the joints of the digit, on its back (the thumb's: the bend at the base of its two visible bones)
    for (const [i, r] of thumb ? [[3, 1.1], [5, 0.95]] : [[0, 1.15], [2, 0.95], [4, 0.75]]) {
      const b = thumb ? back : unit(hv(S[i].m.map(v => -v))), p = out(hp(spine[i]), b);
      hand.push(patch(0, add(p, b, 0.2), r));
    }
    // the fingertip's pad and end
    const pad = unit(hv(g.m));
    hand.push(patch(2, out(hp(add(d.ch.tip, g.d, -0.2 * s)), pad), 1.0));
  }
  // the palm, the thumb's ball and the little finger's
  const palm = unit(hv([0, 0, 1]));
  for (const [a, b, r] of [[5.6, 0.2, 3.2], [3.8, -2.5, 2.2], [4.4, 2.9, 2.0]]) hand.push(patch(2, out(hp([a * s, b * s, 0]), palm), r, palm));

  // the arm: a point (t, u, q) of its frame, in the body
  const A = P.arm, ap = (t, u, q) => [-q, A.o[1] + t * A.dy + u * A.dz, A.o[2] + t * A.dz - u * A.dy];
  const inner = unit([0, -A.dz, A.dy]);   // toward the trunk (-u)
  const arm = [
    patch(1, out(ap(A.tE + 0.8 * s, 0, 0), [1, 0, 0]), 2.4),   // the olecranon
    patch(3, out(ap(A.tE + 6 * s, 0, 0), inner), 2.6, inner, out(ap(A.tE + 20 * s, 0, 0), inner)),
    patch(3, out(ap(12 * s, 0, 0), inner), 3.0, inner, out(ap(A.tE - 7 * s, 0, 0), inner)),
  ];

  // the knee: the kneecap
  const K = frame.landmarks.knee, knee = [patch(1, out([K[0], K[1] + 0.4 * s, K[2] + 0.3 * s], [-1, 0, 0]), 3.6)];

  // the foot: a point (f, y, g) of its frame, in the body
  const Ft = P.foot, fp = q => [Ft.heelX - q[0], q[1], Ft.z0 + q[2]], fv = v => [-v[0], v[1], v[2]];
  const down = [0, -1, 0];
  const footNails = Ft.toes.map(t => {
    const n = t.nail, up = unit(fv(n.m.map(v => -v)));
    return [...out(fp(n.o), up).map(r2), ...unit(fv(n.d)).map(r2), ...up.map(r2), r2(n.r[0]), r2(n.r[1])];
  });
  const big = Ft.toes[0], small = Ft.toes[4];
  const foot = [
    patch(1, fp([2.0 * s, 2.0 * s, 0]), 3.3),   // the heel
    patch(2, out(fp([5 * s, 2 * s, 0.3 * s]), down), 3.6, down, out(fp([14 * s, 2.5 * s, 1.8 * s]), down)),   // the sole, along its outer border
    patch(2, out(fp([18.6 * s, 2 * s, -2.6 * s]), down), 3.4, down, out(fp([17.8 * s, 1.5 * s, 2.4 * s]), down)),   // the ball of the foot
    // the toes' joints and tips
    patch(1, fp(big.ch.seg[2].A), 1.5), patch(1, fp(big.ch.tip), 1.2),
    patch(1, fp(Ft.toes[1].ch.seg[2].A), 1.0), patch(1, fp(Ft.toes[2].ch.seg[2].A), 0.9), patch(1, fp(Ft.toes[3].ch.seg[2].A), 0.85), patch(1, fp(small.ch.seg[2].A), 0.8),
  ];
  return { areola, nails: { hand: handNails, foot: footNails }, patches: { hand, arm, knee, foot } };
}
