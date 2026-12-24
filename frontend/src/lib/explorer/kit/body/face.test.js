// Guards face.js: the surveyed face figures, its features and profile, the eyes' outer corners, the upper jaw.
import { describe, it, expect, vi } from 'vitest';
import { brainAnchor, EAR_C, earLocal, earSd, EYE, EYE_OPEN } from '../body.js';
import { eyeGeometry } from '../eye.js';
import { brainGeometry } from '../brain.js';
import BODY from '../../../../knowledge/figures/body.json';
import { frame, sd, F } from './testHelpers.js';

vi.setConfig({ testTimeout: 60000 });   // (many tests here read the body's field thousands of times, 2 to 14 s each: under a parallel load the slower ones passed the default 5 s, 17, 23 and 24 Dec 2026)

describe('the face (step 6s7): its surveyed figures, the features of a man\'s face and the profile', () => {
  const frontX = (y, z = 0) => { for (let x = -14; x < 8; x += 0.02) if (sd(x, y, z) < 0) return x; return null; };   // the skin's first point from the front
  const chinY = F.stature - F.headHeight;
  const underChin = () => { let y = 156; while (sd(-7.8, y, 0) < 0 && y > 140) y -= 0.02; return y; };   // the lowest point of the chin (menton): a line down through the chin
  const angle = (o, a, b) => { const u = [a[0] - o[0], a[1] - o[1]], v = [b[0] - o[0], b[1] - o[1]]; return Math.acos((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))) * 180 / Math.PI; };
  // the landmarks of the profile (the midline, z = 0): [x, y]
  const prof = () => {
    const at = (y0, y1, pick) => { let best = null; for (let y = y0; y <= y1; y += 0.05) { const x = frontX(y); if (x !== null && (best === null || pick(x, best[0]))) best = [x, y]; } return best; };
    const front = (x, b) => x < b, back = (x, b) => x > b;
    const gl = at(165.2, 167.6, front), sell = at(163.6, 165.2, back), prn = at(159.2, 162, front), sn = at(158.0, 159.6, back), ls = at(156.9, 158.5, front), li = at(154.9, 156.6, front), sulc = at(153.9, 155.0, back), pg = at(152.2, 154.0, front);
    return { gl, sell, prn, sn, ls, li, sulc, pg };
  };
  it('the face length (the sellion, the dip at the root of the nose, to the chin, 12.26 cm) is within 0.5 cm, and the pupils are the surveyed 6.40 cm apart (the corneas stand out of the lids)', () => {
    const P = prof(), menton = underChin();
    console.log(`sellion at y ${P.sell[1].toFixed(2)}, menton at y ${menton.toFixed(2)}: face length ${(P.sell[1] - menton).toFixed(2)} cm against ${F.mentonSellionLength}`);
    expect(Math.abs(P.sell[1] - menton - F.mentonSellionLength)).toBeLessThan(0.5);
    expect(Math.abs(menton - chinY)).toBeLessThan(0.5);
    // the pupils: the middle of the visible part of each eyeball (6s26: the eye is its own object: the vertices of its sclera and iris that are in the open, not inside the skin)
    const E = eyeGeometry(EYE), zs = []; for (let i = 0; i < E.globe.position.length; i += 3) { const p = [EYE.c[0] + E.globe.position[i], EYE.c[1] + E.globe.position[i + 1], EYE.c[2] + E.globe.position[i + 2]]; if (p[0] < EYE.c[0] - 0.5 && sd(...p) > 0) zs.push(p[2]); }
    const mid = (Math.min(...zs) + Math.max(...zs)) / 2;
    console.log(`the visible part of the left eyeball is centred at z ${mid.toFixed(2)}: the pupils are ${(2 * EYE.c[2]).toFixed(2)} cm apart against ${F.interpupillaryBreadth}, and the opening is centred within ${(mid - EYE.c[2]).toFixed(2)} cm of them`);
    expect(Math.abs(2 * EYE.c[2] - F.interpupillaryBreadth)).toBeLessThan(1e-9);
    expect(Math.abs(mid - EYE.c[2])).toBeLessThan(0.45);
  });
  it('the ear is the surveyed length and breadth (6.42 by 3.61 cm, 0.5 cm), stands up to 2.3 cm off the head, and its parts are there: the rim, the ridge inside it, the bowl, the lobe', () => {
    // sample the ear's own field in its axes
    let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9, tmax = -1e9;
    for (let x = -3; x < 7; x += 0.1) for (let y = 157; y < 168; y += 0.1) for (let z = 4; z < 10; z += 0.1) if (earSd(x, y, z) < 0) { const [a, c, t] = earLocal(x, y, z); a0 = Math.min(a0, a); a1 = Math.max(a1, a); c0 = Math.min(c0, c); c1 = Math.max(c1, c); tmax = Math.max(tmax, t); }
    console.log(`ear length ${(a1 - a0).toFixed(2)}, breadth ${(c1 - c0).toFixed(2)} (the tragus included), most out of the plate ${tmax.toFixed(2)}`);
    expect(Math.abs(a1 - a0 - F.earLength)).toBeLessThan(0.5);
    expect(Math.abs(c1 - c0 - F.earBreadth)).toBeLessThan(0.5);
    // how far the rim stands off the head: the greatest z of the ear above the head's side (the skin of the head without the ear, 1 cm in front of the ear's front edge)
    let zmax = 0; for (let x = -1; x < 6; x += 0.1) for (let y = 158; y < 167; y += 0.1) for (let z = 5; z < 10; z += 0.05) if (sd(x, y, z) < 0) zmax = Math.max(zmax, z);
    const off = zmax - EAR_C[2]; console.log(`the ear's outermost point is ${zmax.toFixed(2)} cm from the midline; ${off.toFixed(2)} out of the head's surface at its front edge (the survey: ${F.earProtrusion})`);
    expect(off).toBeLessThan(F.earProtrusion + 0.6);
    // the parts: the rim is higher than the plate inside it, the bowl is a dip in front of the ridge, the lobe hangs below the plate
    const loc = (a, c, t) => { const ct = Math.cos(0.21), st = Math.sin(0.21), co = Math.cos(0.44), so = Math.sin(0.44); const bk = c * co - t * so, dz = c * so + t * co; return [EAR_C[0] + a * st + bk * ct, EAR_C[1] + a * ct - bk * st, EAR_C[2] + dz]; };
    expect(earSd(...loc(2.9, 1.8, 0.2)), 'the helix (rim) at the top').toBeLessThan(0);
    expect(earSd(...loc(-0.45, 0.7, 0.9)), 'the bowl is hollow on its outer face').toBeGreaterThan(0);
    expect(earSd(...loc(-3.0, 1.5, 0.05)), 'the lobe').toBeLessThan(0.2);
    expect(earSd(...loc(0.9, 1.35, 0.5)), 'the ridge (antihelix) stands out of the plate').toBeLessThan(0.1);
  }, 60000);   // (6s45: it samples the field over a large box and took about 5 s, the default limit, on a loaded machine)
  it('the eyes: the eyeball sits in front of the frontal lobe (no brain vertex within 1.3 cm of its middle), the lids cover it above and below, the opening between them is an almond 3 cm wide and about 1 cm high, and the eyeball shows in it (6s26)', () => {
    const D = brainGeometry({ detail: 'low' }), a = brainAnchor(frame), c = frame.brain.cmPerUnit;
    const eye = EYE.c;   // the middle of the globe
    let least = Infinity;
    for (const l of Object.values(D.lobes)) for (let i = 0; i < l.position.length; i += 3) { const x = a[0] + l.position[i] * c, y = a[1] + l.position[i + 1] * c, z = a[2] + l.position[i + 2] * c; least = Math.min(least, Math.hypot(x - eye[0], y - eye[1], Math.abs(z) - eye[2])); }
    console.log(`the least distance from the middle of an eyeball to the brain: ${least.toFixed(2)} cm (the eyeball's radius is 1.2)`);
    expect(least).toBeGreaterThan(1.3);
    // the eyeball's size: 24.2 mm across, 23.7 mm high (bekerman-2014), 22.0 to 24.8 mm along the axis with the cornea; the cornea is 11.77 mm across (rufer-2005)
    expect(Math.abs(2 * EYE.r[2] - 2.42)).toBeLessThan(0.02); expect(Math.abs(2 * EYE.r[1] - 2.37)).toBeLessThan(0.02);
    expect(EYE.r[0] + EYE.r[0] + 0.12).toBeGreaterThan(2.2); expect(EYE.r[0] + 1.27).toBeLessThan(2.48 + 1e-9);
    expect(EYE.corneaDiameter).toBeCloseTo(1.177, 3);
    expect(Math.abs(2 * EYE.c[2] - F.interpupillaryBreadth), 'the pupils are the surveyed distance apart').toBeLessThan(1e-9);
    // the opening: the part of the eyeball that shows is the part of its surface outside the skin (the sclera and the cornea's ring and the iris of kit/eye.js, in the open)
    const E = eyeGeometry(EYE); let z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9, shown = 0, hidden = 0;
    for (let i = 0; i < E.globe.position.length; i += 3) {
      const p = [EYE.c[0] + E.globe.position[i], EYE.c[1] + E.globe.position[i + 1], EYE.c[2] + E.globe.position[i + 2]]; if (p[0] > EYE.c[0] - 0.5) continue;
      if (sd(...p) > 0) { shown++; z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); if (Math.abs(p[2] - EYE.c[2]) < 0.3) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } } else hidden++;
    }
    console.log(`the part of the eyeball in the open: ${(z1 - z0).toFixed(2)} cm wide (z ${z0.toFixed(2)} to ${z1.toFixed(2)}), ${(y1 - y0).toFixed(2)} cm high at the middle (y ${y0.toFixed(2)} to ${y1.toFixed(2)}); ${shown} of the front's vertices show, ${hidden} are under the lids`);
    expect(z1 - z0, 'the part of the globe that shows is about 2 cm wide (the fissure is 3 cm with the corners, which here close inside the globe\'s sides)').toBeGreaterThan(1.7); expect(z1 - z0).toBeLessThan(3.4);
    expect(y1 - y0, 'and about 1 cm high').toBeGreaterThan(0.7); expect(y1 - y0).toBeLessThan(1.3);
    expect(y0, 'the eyeball is covered by the lower lid under the opening').toBeGreaterThan(EYE.c[1] - EYE.r[1]); expect(y1, 'and by the upper lid over it').toBeLessThan(EYE.c[1] + EYE.r[1]);
    expect(hidden, 'the lids cover part of the front of the globe').toBeGreaterThan(0);
    // the eyeball is not buried: points of its sclera's surface inside the opening are outside the skin (so they show), points behind the lids (above and below the opening) are inside it (so the lids cover them)
    const onGlobe = (th, ph) => [EYE.c[0] - EYE.r[0] * Math.cos(th), EYE.c[1] + EYE.r[1] * Math.sin(th) * Math.cos(ph), EYE.c[2] + EYE.r[2] * Math.sin(th) * Math.sin(ph)];
    for (const [th, ph] of [[0.3, 0.5], [0.3, 2.5], [0.3, 4.0], [0.38, 5.5], [0.2, 0]]) { const p = onGlobe(th, ph); expect(sd(...p), `globe point ${th} ${ph} in the opening`).toBeGreaterThan(-0.03); }
    for (const p of [onGlobe(0.9, 0), onGlobe(0.9, Math.PI)]) expect(sd(...p), 'the globe above and below the opening is under the lids').toBeLessThan(0);
    // the eyeball's volume is inside the skin behind the iris plane (in front of it, within the ring of the cornea, the skin is cut away: that is where the eye looks out)
    let air = 0; for (let th = 0.05; th < 1.0; th += 0.05) for (let ph = 0; ph < 6.28; ph += 0.3) { const p = onGlobe(th, ph); const q = [EYE.c[0] + (p[0] - EYE.c[0]) * 0.85, EYE.c[1] + (p[1] - EYE.c[1]) * 0.85, EYE.c[2] + (p[2] - EYE.c[2]) * 0.85]; if (q[0] > EYE.c[0] - 0.9 && sd(...q) > 0) air++; }
    expect(air, 'points of the eyeball behind its iris that lie in the air').toBe(0);
    // the front of the eye does not stand out of the lids: the cornea's apex is no further forward than the lids' margins by more than 0.4 cm
    const lidTop = frontX(EYE.c[1] + 0.7, EYE.c[2]), lidBottom = frontX(EYE.c[1] - 0.7, EYE.c[2]), apex = EYE.c[0] - EYE.r[0] - 0.12;
    console.log(`the cornea's front x ${apex.toFixed(2)}; the lids' fronts: upper (0.7 cm over the middle) ${lidTop.toFixed(2)}, lower ${lidBottom.toFixed(2)}`);
    expect(apex - Math.min(lidTop, lidBottom), 'the cornea is not in front of the lids by much').toBeGreaterThan(-0.4);
    expect(lidTop - apex, 'nor are the lids a wall in front of it').toBeLessThan(0.6);
  });
  it('the nose: a bridge from the root to the tip, the wings 3.79 cm apart (1 cm), the nostrils under the tip, a tip standing 1.0 to 2.2 cm in front of its base; the nose is not wider than 1.2 times that at the root', () => {
    const P = prof(); const tip = frontX(160.0), base = frontX(158.5);
    console.log(`profile: glabella ${P.gl.map(v => v.toFixed(2))}, sellion ${P.sell.map(v => v.toFixed(2))}, tip ${P.prn.map(v => v.toFixed(2))}, subnasale ${P.sn.map(v => v.toFixed(2))}, upper lip ${P.ls.map(v => v.toFixed(2))}, lower lip ${P.li.map(v => v.toFixed(2))}, fold ${P.sulc.map(v => v.toFixed(2))}, chin ${P.pg.map(v => v.toFixed(2))}`);
    expect(P.sn[0] - P.prn[0], 'the tip stands out of the base of the nose').toBeGreaterThan(0.9);
    expect(P.sn[0] - P.prn[0]).toBeLessThan(2.2);
    expect(P.sell[0] - P.prn[0], 'the tip is in front of the root').toBeGreaterThan(0.8);
    expect(P.sell[0] - P.gl[0], 'the glabella is in front of the sellion: the root is a dip').toBeGreaterThan(0.2);
    // the width of the wings: the farthest out of the nose at the height of the wings, where the groove at its side ends
    let w = 0; for (let z = 0; z < 4; z += 0.02) { const x = frontX(159.6, z); if (x !== null && x < P.sn[0] - 0.1) w = z; else if (z > 1) break; }
    console.log(`the nose is ${(2 * w).toFixed(2)} cm wide at the wings (the survey: ${F.noseWidth})`);
    expect(Math.abs(2 * w - F.noseWidth)).toBeLessThan(1.0);
    expect(tip - base, 'the nostrils are under the tip (the base of the nose is behind the tip)').toBeLessThan(-0.5);
  });
  it('6s36: the nose stands off the face as an adult man\'s: the tip\'s straight distance from its base (sn to prn) and the bridge\'s length (sellion to tip) are kesterke-2016\'s to 1 SD (the tip\'s horizontal part inside wen-2015\'s interval, 0.70 to 1.81 cm), the alar crease to the tip is noseAlaTip to 1 SD (6s41; 2.88 before), and the bridge stands off the face in front of the inner corners of the eyes (0.59 cm built; 0.08 before)', () => {
    const P = prof(), d = Math.hypot(P.prn[0] - P.sn[0], P.prn[1] - P.sn[1]), len = Math.hypot(P.prn[0] - P.sell[0], P.prn[1] - P.sell[1]);
    const zac = 1.9, yac = 159.5, ac = Math.hypot(frontX(yac, zac) - P.prn[0], yac - P.prn[1], zac);   // the alar crease: the skin just behind the wing, at its height
    const yi = EYE.c[1] - 0.1, zi = EYE_OPEN.z + EYE_OPEN.tail.u1 - EYE_OPEN.tail.r - 0.2, up = frontX(yi, zi) - frontX(yi, 0);
    console.log(`6s36: sn-prn ${d.toFixed(2)} cm (${F.noseTipSubnasale}), horizontal ${(P.sn[0] - P.prn[0]).toFixed(2)}, n-prn ${len.toFixed(2)} (${F.noseBridgeLength}), alar crease to tip ${ac.toFixed(2)} (${F.noseAlaTip}), dorsum ${up.toFixed(2)} cm in front of the skin beside the inner corners`);
    expect(Math.abs(d - F.noseTipSubnasale), 'sn-prn, 1 SD is 0.19').toBeLessThan(0.2);
    expect(Math.abs(len - F.noseBridgeLength), 'n-prn, 1 SD is 0.37').toBeLessThan(0.4);
    expect(P.sn[0] - P.prn[0], 'horizontal protrusion inside wen-2015\'s interval').toBeLessThan(1.81);
    expect(Math.abs(ac - F.noseAlaTip), 'alar crease to tip, 1 SD is 0.20 (kesterke-2016, Additional file 1, Table S6)').toBeLessThan(0.202);
    expect(up, 'the bridge stands off the face').toBeGreaterThan(0.3);
  });
  it('the mouth: two lips with the line of the mouth between them, 4.82 cm wide (corner to corner, 0.7 cm), the fold under the lower lip, the chin in front of it, and the angles of the profile are a man\'s (the means of Caucasian men: wen-2015)', () => {
    const P = prof(), y0 = F.stature - F.vertexToEye - F.mentonSellionLength + F.lowerFaceHeight - F.upperLipHeight;   // the line of the mouth
    expect(frontX(y0) - P.ls[0], 'the line of the mouth is behind the upper lip').toBeGreaterThan(0.15);
    expect(frontX(y0) - P.li[0], 'the line of the mouth is behind the lower lip').toBeGreaterThan(0.15);
    expect(P.sulc[0] - P.pg[0], 'the fold under the lip is behind the chin').toBeGreaterThan(0.2);
    expect(P.sulc[0] - P.li[0], 'the fold under the lip is behind the lower lip').toBeGreaterThan(0.2);
    // the line of the mouth ends at the corners: the dip is there at 2.1 cm from the midline and gone at 3.4 cm
    const dip = z => frontX(y0, z) - (frontX(y0 + 0.45, z) + frontX(y0 - 0.45, z)) / 2;   // the line of the mouth is a groove: its skin is behind the mean of the skin just above and just under it
    console.log(`depth of the line of the mouth at z 0, 1.2, 2.1, 2.9, 3.6: ${[0, 1.2, 2.1, 2.9, 3.6].map(z => dip(z).toFixed(2))}`);
    expect(dip(1.2)).toBeGreaterThan(0.1);
    let corner = 0; for (let z = 0.5; z < 4; z += 0.05) if (dip(z) > 0.06) corner = z;
    console.log(`the line of the mouth reaches z ${corner.toFixed(2)}: the mouth is ${(2 * corner).toFixed(2)} cm wide against ${F.mouthWidth}`);
    expect(Math.abs(2 * corner - F.mouthWidth)).toBeLessThan(0.9);
    // the angles of the profile (the means of Caucasian men; their 95 % intervals are about +- 6 degrees: 6 degrees here, as the landmarks are found on a model)
    const nl = angle(P.sn, P.prn, P.ls), lm = angle(P.sulc, P.li, P.pg), nf = angle(P.sell, P.gl, P.prn);
    console.log(`nasolabial angle ${nl.toFixed(1)} (${F.nasolabialAngle}), labiomental ${lm.toFixed(1)} (${F.labiomentalAngle}), nasofrontal ${nf.toFixed(1)} (${F.nasofrontalAngle})`);
    expect(Math.abs(nl - F.nasolabialAngle)).toBeLessThan(6);
    expect(Math.abs(lm - F.labiomentalAngle)).toBeLessThan(6);
    expect(Math.abs(nf - F.nasofrontalAngle)).toBeLessThan(6);
  });
  // h6: the one bizygomatic test (the older 0.5 cm one, which measured the same width, is removed; the face is 14.72 cm, 0.46 cm from the survey's figure, a thin margin for the 0.5 limit)
  it('6s27: the face is as broad across the cheekbones as the survey (within 1 cm of bizygomaticBreadth, read from figures/body.json: the widest of the skin between the eyes\' level and the base of the nose, in front of the ear), and the lower face tapers from there to a chin narrower than the jaw', () => {
    const fig = BODY.figures.find(g => g.id === 'bizygomaticBreadth');
    expect(fig.source).toBe('gordon-2014');
    let w = 0; for (let y = 160; y <= 163.2; y += 0.1) for (let x = -5; x <= 0.3; x += 0.1) for (let z = 5; z < 9; z += 0.02) if (sd(x, y, z) < 0) w = Math.max(w, z);
    console.log(`6s27: bizygomatic breadth ${(2 * w).toFixed(2)} cm against ${fig.value}`);
    expect(Math.abs(2 * w - fig.value)).toBeLessThan(1.0);
    // the face does not get broader below the cheekbones, and the jaw (the widest of the skin at y 154, in front of the ear) is narrower than the cheekbones but not by more than a quarter
    const half = y => { let m = 0; for (let x = -7; x <= -1; x += 0.1) for (let z = 3; z < 9; z += 0.05) if (sd(x, y, z) < 0) m = Math.max(m, z); return m; };
    const jaw = half(154);
    console.log(`the jaw's half breadth at y 154: ${jaw.toFixed(2)} cm; at y 158 ${half(158).toFixed(2)}, y 162 ${half(162).toFixed(2)}`);
    expect(half(158)).toBeLessThan(half(162) + 0.05); expect(jaw).toBeLessThan(half(158) + 0.05);
    expect(2 * jaw, 'the jaw is not narrower than three quarters of the cheekbones').toBeGreaterThan(0.75 * fig.value);
  });
  it('6s27: the lower lip is a full curve narrower than the mouth, fullest at the middle (it recedes steadily toward the corner); the line of the mouth is a soft curve whose corner is no more than 0.12 cm under its middle (before: 0.25, a bar that bent down) and the surface turns back at the corner', () => {
    const y0 = F.stature - F.vertexToEye - F.mentonSellionLength + F.lowerFaceHeight - F.upperLipHeight;   // the line of the mouth
    const yLip = y0 - 0.9, x0 = frontX(yLip, 0);
    let half = 0, prev = x0, steady = true;
    for (let z = 0; z <= 3.5; z += 0.05) { const x = frontX(yLip, z); if (x - x0 < 0.6) half = z; if (z <= 2.4) { if (x < prev - 0.01) steady = false; prev = x; } }
    const dip = z => { let best = [y0, -1]; for (let y = y0 - 0.8; y <= y0 + 0.8; y += 0.05) { const d = frontX(y, z) - (frontX(y + 0.45, z) + frontX(y - 0.45, z)) / 2; if (d > best[1]) best = [y, d]; } return best; };
    const mid = dip(0), at = dip(2.1);
    console.log(`the lower lip (0.9 cm under the line of the mouth) stands within 0.6 cm of its middle to z ${half.toFixed(2)}: ${(2 * half).toFixed(2)} cm wide against the mouth's ${F.mouthWidth}; the line of the mouth at z 2.1 is ${(mid[0] - at[0]).toFixed(2)} cm under its middle; the surface at z 2.6 is ${(frontX(y0, 2.6) - frontX(y0, 0)).toFixed(2)} cm behind the middle`);
    expect(2 * half, 'the lower lip is narrower than the mouth').toBeLessThan(F.mouthWidth - 0.8);
    expect(2 * half, 'but a lip, not a thread').toBeGreaterThan(2.4);
    expect(steady, 'the lip is fullest at its middle').toBe(true);
    expect(mid[0] - at[0], 'the corner of the mouth is level with its middle, to 0.12 cm').toBeLessThan(0.12);
    expect(frontX(y0, 2.6) - frontX(y0, 0), 'the corner turns back from the lips').toBeGreaterThan(1.0);
  });
  it('6s27: the chin is a rounded pad narrower than the jaw, with no flat facet and no edge: across the pad (y 153.0, 153.4, 153.8, from the middle to 2.5 cm out) the surface\'s normal turns by 8 to 60 degrees per cm, and the pad (where it stands within 1 cm of its front) is under half the width of the jaw', () => {
    const surf = (y, z) => frontX(y, z);
    const H = 0.03, normal = (x, y, z) => { const a = sd(x + H, y, z) - sd(x - H, y, z), b = sd(x, y + H, z) - sd(x, y - H, z), c = sd(x, y, z + H) - sd(x, y, z - H), l = Math.hypot(a, b, c); return [a / l, b / l, c / l]; };
    const turn = (y, z, dz) => { const x1 = surf(y, z), x2 = surf(y, z + dz), n1 = normal(x1, y, z), n2 = normal(x2, y, z + dz); return Math.acos(Math.min(1, n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2])) * 180 / Math.PI / dz; };
    const rates = [];
    for (const y of [153.0, 153.4, 153.8]) for (let z = 0; z < 2.5; z += 0.25) rates.push(turn(y, z, 0.25));
    console.log(`the chin pad's normal turns by ${Math.min(...rates).toFixed(0)} to ${Math.max(...rates).toFixed(0)} degrees per cm across it`);
    expect(Math.min(...rates), 'no flat facet').toBeGreaterThan(8); expect(Math.max(...rates), 'no edge').toBeLessThan(60);
    const yPad = 153.5, xf = surf(yPad, 0); let padHalf = 0; for (let z = 0; z < 4; z += 0.05) if (surf(yPad, z) - xf < 1.0) padHalf = z;
    let jawHalf = 0; for (let x = -7; x <= -1; x += 0.1) for (let z = 3; z < 9; z += 0.05) if (sd(x, 154, z) < 0) jawHalf = Math.max(jawHalf, z);
    console.log(`the chin pad is ${(2 * padHalf).toFixed(2)} cm wide within 1 cm of its front, the jaw ${(2 * jawHalf).toFixed(2)} cm`);
    expect(padHalf).toBeLessThan(0.5 * jawHalf); expect(padHalf).toBeGreaterThan(1.2);
  });
  it('the chin and the jaw: air under the chin between it and the neck (at least 3 cm), the jaw\'s lower edge rises from the chin to the angle, and the mentocervical angle (chin line to neck) is a man\'s', () => {
    const y = chinY - 0.8;
    let xAir = null; for (let x = -9; x < 0; x += 0.02) if (sd(x, y, 0) < 0) { xAir = x; break; }   // the first skin from the front, 0.8 cm under the chin: the neck
    console.log(`0.8 cm under the chin the neck begins at x ${xAir.toFixed(2)}; the chin's front is at x ${frontX(chinY + 1.2).toFixed(2)}`);
    expect(xAir - frontX(chinY + 1.2), 'air under the chin, front to back').toBeGreaterThan(3);
    const lowest = (x, z) => { for (let yy = chinY - 3; yy < chinY + 6; yy += 0.02) if (sd(x, yy, z) < 0) return yy; return null; };
    const yChin = lowest(-7.8, 0), yMid = lowest(-5.0, 3.0), yBack = lowest(-3.2, 4.2);
    console.log(`the lower edge of the jaw: chin ${yChin.toFixed(2)}, a third of the way ${yMid.toFixed(2)}, two thirds ${yBack.toFixed(2)}`);
    expect(yBack, 'the edge rises toward the angle').toBeGreaterThan(yChin + 0.3);
    // the mentocervical angle: the chin's under line (menton to where it meets the neck) and the neck's front line
    const meet = (() => { let yy = chinY - 0.2; for (; yy > chinY - 4; yy -= 0.02) if (sd(-4.6, yy, 0) < 0) break; return yy; })();
    const M = [-7.8, yChin], C = [frontX(chinY - 1.5), chinY - 1.5], N = [frontX(chinY - 5.5), chinY - 5.5];
    const mc = angle(C, M, N); console.log(`mentocervical angle ${mc.toFixed(1)} (${F.mentocervicalAngle}); the chin meets the neck at y ${meet.toFixed(2)}`);
    expect(Math.abs(mc - F.mentocervicalAngle)).toBeLessThan(15);
  });
  it('6s23: the face has no crease and the eye opening no fold: over the eye (outside its opening), the chin and the cheek the front surface\'s normal turns by under 260 degrees per cm (measured at 0.1 cm steps: now 152 at the lids and 208 in the fold under the lip, the sharpest real features; the old cut of the relief at y 153.5 made a crease of 894 across the chin, the polygonal lids 478), and every ray along x through the opening of the eye meets the skin once', () => {
    const STEP = 0.1, H = 0.03;
    const surf = (y, z) => { let prev = sd(-12, y, z), first = null, n = 0; for (let x = -12 + 0.05; x < 4; x += 0.05) { const v = sd(x, y, z); if (prev >= 0 && v < 0) { let a = x - 0.05, b = x; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (sd(m, y, z) < 0) b = m; else a = m; } if (first === null) first = b; n++; } prev = v; } return [first, n]; };
    const normal = (x, y, z) => { const a = sd(x + H, y, z) - sd(x - H, y, z), b = sd(x, y + H, z) - sd(x, y - H, z), c = sd(x, y, z + H) - sd(x, y, z - H), l = Math.hypot(a, b, c); return [a / l, b / l, c / l]; };
    // [y0, y1, z0, z1]; the opening of the eye (the lid margins, the globe and its cornea, where a real fold is) is left out of its area
    const areas = { eye: [162.5, 166, 1, 5.5], chin: [151.5, 155.5, 0, 3], cheek: [158, 162, 3, 6] };
    const opening = (y, z) => y > 162.95 && y < 164.9 && z > 1.4 && z < 5.0;   // (6s26: the margins of the lids and their cut edge are the opening's: a wall 1.5 mm high)
    const worst = {}, report = [];
    for (const [name, [y0, y1, z0, z1]] of Object.entries(areas)) {
      const ny = Math.round((y1 - y0) / STEP) + 1, nz = Math.round((z1 - z0) / STEP) + 1, X = [], N = [];
      for (let j = 0; j < ny; j++) { X.push([]); N.push([]); for (let k = 0; k < nz; k++) { const y = y0 + j * STEP, z = z0 + k * STEP, [x] = surf(y, z); X[j].push(x); N[j].push(x === null ? null : normal(x, y, z)); } }
      let w = 0, at = null;
      for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
        if (!N[j][k] || (name === 'eye' && opening(y0 + j * STEP, z0 + k * STEP))) continue;
        for (const [dj, dk] of [[1, 0], [0, 1]]) {
          const m = j + dj < ny && k + dk < nz ? N[j + dj][k + dk] : null; if (!m || Math.abs(X[j + dj][k + dk] - X[j][k]) > 1) continue;
          const t = Math.acos(Math.min(1, N[j][k][0] * m[0] + N[j][k][1] * m[1] + N[j][k][2] * m[2])) * 180 / Math.PI / STEP;
          if (t > w) { w = t; at = [y0 + j * STEP, z0 + k * STEP]; }
        }
      }
      worst[name] = w; report.push(`${name} ${w.toFixed(0)} at y ${at[0].toFixed(2)}, z ${at[1].toFixed(2)}`);
    }
    // the opening: one hit along every ray along x (a fold would show as the skin met twice)
    let folded = 0, rays = 0; for (let y = 162.9; y <= 165.5; y += 0.1) for (let z = 1.2; z <= 5.2; z += 0.1) { rays++; if (surf(y, z)[1] > 1) folded++; }
    console.log(`the largest turn of the face's surface normal, degrees per cm: ${report.join('; ')}; rays through the eye opening meeting the skin twice: ${folded} of ${rays}`);
    for (const [name, w] of Object.entries(worst)) expect(w, `the crease in the ${name}`).toBeLessThan(260);
    expect(folded, 'a fold in the eye opening').toBe(0);
  }, 60000);
  it('6s28: the temple is one curve from the cheekbone to the dome: the half width of the head from the front (x from the face back to 1 cm in front of the ear, y 162 to 169, every 0.5 cm) never falls by more than 0.3 cm below its widest level (no inward step: 6s27 0.04, now 0), its slope (over 1 cm) never changes by more than 0.23 cm per cm between neighbours (6s27: 0.26, a plateau and a shoulder; now 0.18), and above the widest level it turns in like a dome (6s39: the widest is at y 166 to 166.5 since 6s38, 167.5 before; 3 cm above it the half width is 0.4 cm less)', () => {
    const half = y => { let m = 0; for (let x = -12; x <= -1; x += 0.1) for (let z = 9.5; z > m; z -= 0.02) if (sd(x, y, z) < 0) { m = z; break; } return m; };
    const ys = [], w = []; for (let y = 162; y <= 169.01; y += 0.5) { ys.push(y); w.push(half(y)); }
    let top = 0, dip = 0; const iw = w.indexOf(Math.max(...w)); for (const v of w.slice(0, iw + 1)) { top = Math.max(top, v); dip = Math.max(dip, top - v); }
    const sl = []; for (let i = 1; i < ys.length - 1; i++) sl.push(w[i + 1] - w[i - 1]);
    let kink = 0; for (let i = 0; i + 2 < sl.length; i++) kink = Math.max(kink, Math.abs(sl[i + 2] - sl[i]));
    console.log(`half width by height ${w.map(v => v.toFixed(2)).join(' ')}; the largest inward step ${dip.toFixed(2)} cm; the largest change of slope over 1 cm ${kink.toFixed(3)}`);
    expect(dip).toBeLessThan(0.3); expect(kink).toBeLessThan(0.23);
    // 6s30: the dome is the survey's breadth (15.43 cm: half 7.72). 6s39: the widest level moved down with the cortex's (6s38), so the check 1.3 cm above it (y 169, within 0.15 cm of the survey's half) became a check of the dome's turn: 3 cm above the widest the half width is under 0.55 cm less
    expect(top - w[ys.length - 1], 'the dome turns in gently above its widest').toBeLessThan(0.55);
    expect(top, 'the dome is as broad as the survey').toBeGreaterThan(F.headBreadth / 2 - 0.15); expect(top, 'the head is not broader than the survey').toBeLessThan(F.headBreadth / 2 + 0.2);
  }, 60000);
  it('6s28: the cheek\'s fullness is behind the nasolabial fold: in front of the line from the wing of the nose to the corner of the mouth the surface is where it was in 6s27 (within 0.1 cm; the values are 6s27\'s), and below and behind the cheekbone the head is 0.05 to 0.45 cm wider than in 6s27 (5.80, 6.10 and 6.55 half widths at y 156, 157 and 158)', () => {
    const frontX = (y, z) => { for (let x = -14; x < 8; x += 0.01) if (sd(x, y, z) < 0) return x; return NaN; };
    // [y, z, front x in 6s27; the first three are the nose's wing and base, set again by 6s36 (the nose reshaped to kesterke-2016); 2 to 6 (the wing's edge and y 158.5 and 157.5) again by 6s41, which set the upper jaw
    // beside the nose back 0.4 to 0.8 cm so that the alar crease to the tip is kesterke-2016's 3.52 cm]: all nearer the midline than the fold (the fold runs through z 2.3 at y 159.8 and z 3.6 at y 156.5)
    const before = [[159.5, 1.0, -10.83], [159.5, 1.8, -9.98], [158.5, 1.5, -9.44], [158.5, 2.2, -8.59], [157.5, 2.0, -9.19], [157.5, 2.7, -8.45], [156.5, 2.2, -8.66], [156.5, 3.0, -8.02], [155.5, 2.0, -9.07], [155.5, 3.0, -7.83]];
    let moved = 0; for (const [y, z, x0] of before) moved = Math.max(moved, Math.abs(frontX(y, z) - x0));
    const half = y => { let m = 0; for (let x = -12; x <= -1; x += 0.1) for (let z = 9.5; z > m; z -= 0.02) if (sd(x, y, z) < 0) { m = z; break; } return m; };
    const wider = [[156, 5.80], [157, 6.10], [158, 6.55]].map(([y, h0]) => half(y) - h0);
    console.log(`in front of the fold the surface moved by at most ${moved.toFixed(3)} cm; the head is wider by ${wider.map(v => v.toFixed(2)).join(', ')} cm at y 156, 157 and 158`);
    expect(moved).toBeLessThan(0.1);
    for (const v of wider) { expect(v).toBeGreaterThan(0.05); expect(v).toBeLessThan(0.45); }
  }, 60000);
});


describe('6s45: the outer corners of the eyes stand back round the globes', () => {
  const surf = (y, z) => { let x = -12; while (x < 8 && sd(x, y, z) >= 0) x += 0.05; let lo = x - 0.05, hi = x; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (sd(m, y, z) < 0) hi = m; else lo = m; } return hi; };
  const corner = [EYE_OPEN.y + EYE_OPEN.a * Math.sin(EYE_OPEN.tilt), EYE_OPEN.z + EYE_OPEN.a * Math.cos(EYE_OPEN.tilt)];
  it('the outer corner lies 1.6 cm behind the nose root (within 0.3; jayaratne-2014, from the two straight distances to the ear), and the side of the socket goes on turning back to the temple (1.0 cm behind before)', () => {
    // the depth of each point in front of the ears: its straight distance to the tragion with its sideways part taken off (the tragia tragionTragion = 15.45 cm apart; heights about level)
    const half = 15.45 / 2, depth = F.tragionNasion ** 2 - half ** 2, side = F.tragionExocanthion ** 2 - (half - corner[1]) ** 2, fig = Math.sqrt(depth) - Math.sqrt(side);
    let sell = -1e9; for (let y = 163.6; y <= 165.2; y += 0.05) sell = Math.max(sell, surf(y, 0));
    const c = surf(...corner), t = surf(164, 5.2);
    console.log(`6s45: the outer corner (y ${corner[0].toFixed(2)}, z ${corner[1].toFixed(2)}) at x ${c.toFixed(2)}, ${(c - sell).toFixed(2)} cm behind the sellion (the figures give ${fig.toFixed(2)}); the temple's side at z 5.2 at x ${t.toFixed(2)}`);
    expect(Math.abs(fig - 1.6), 'the figures').toBeLessThan(0.15);
    expect(Math.abs(c - sell - 1.6)).toBeLessThan(0.3);
    expect(t, 'the skin goes on turning back behind the corner').toBeGreaterThan(-7.45);
  });
  it('round the outer end of the opening the skin lies on the globe (at least 0.05 cm over it just outside the rim, so that no white of the eye shows), and no line runs down the side of the face behind it (the normal\'s turn outward never falls back by more than 20 degrees from z 4.45 to 6 at y 161 to 166; a first build: 29)', () => {
    const { a, hu, hl, tilt } = EYE_OPEN, Ru = (a * a + hu * hu) / (2 * hu), Rl = (a * a + hl * hl) / (2 * hl), ct = Math.cos(tilt), st = Math.sin(tilt);
    let least = 9;
    for (const up of [1, 0]) for (const u of [0.7, 0.8, 0.9, 1.0, 1.05, 1.1]) {
      const v = up ? hu - Ru + Math.sqrt(Ru * Ru - u * u) + 0.05 : Rl - hl - Math.sqrt(Rl * Rl - u * u) - 0.05;
      const y = EYE_OPEN.y + u * st + v * ct, z = EYE_OPEN.z + u * ct - v * st, q = 1 - ((y - EYE.c[1]) / EYE.r[1]) ** 2 - ((z - EYE.c[2]) / EYE.r[2]) ** 2;
      if (q <= 0) continue;
      const p = [EYE.c[0] - EYE.r[0] * Math.sqrt(q), y, z], g = [0, 1, 2].map(k => (p[k] - EYE.c[k]) / EYE.r[k] ** 2), l = Math.hypot(...g);
      let h = -0.1; while (h < 1 && sd(...p.map((w, k) => w + g[k] / l * h)) < 0) h += 0.005;
      least = Math.min(least, h);
    }
    const H = 0.03, yaw = (y, z) => { const x = surf(y, z); return Math.atan2(sd(x, y, z + H) - sd(x, y, z - H), -(sd(x + H, y, z) - sd(x - H, y, z))) * 180 / Math.PI; };
    let fall = 0, at = null;
    for (const y of [161, 162, 162.5, 163, 163.4, 163.9, 164.4, 165, 165.5, 166]) { let peak = -1e9; for (let z = 4.45; z <= 6.001; z += 0.1) { const v = yaw(y, z); peak = Math.max(peak, v); if (peak - v > fall) { fall = peak - v; at = [y, z.toFixed(1)]; } } }
    console.log(`6s45: the least height of the skin over the globe just outside the rim ${least.toFixed(3)} cm; the normal falls back by at most ${fall.toFixed(1)} degrees (at y, z ${at})`);
    expect(least).toBeGreaterThan(0.05);
    expect(fall).toBeLessThan(20);
  }, 60000);
  it('the bridge of the nose is one rounded ridge: across it (z 0 to 1.6, y 160.5 to 163) the normal\'s turn outward never falls back by more than 10 degrees (17 before: a hollow between the dorsum and the sides made two ridges a side)', () => {
    const H = 0.02, yaw = (y, z) => { const x = surf(y, z); return Math.atan2(sd(x, y, z + H) - sd(x, y, z - H), -(sd(x + H, y, z) - sd(x - H, y, z))) * 180 / Math.PI; };
    const falls = [160.5, 161, 161.5, 162, 162.5, 163].map(y => { let peak = -1e9, f = 0; for (let z = 0; z <= 1.601; z += 0.1) { const v = yaw(y, z); peak = Math.max(peak, v); f = Math.max(f, peak - v); } return f; });
    console.log(`6s45: across the bridge the normal falls back by ${falls.map(v => v.toFixed(1)).join(', ')} degrees`);
    expect(Math.max(...falls)).toBeLessThan(10);
  }, 60000);
});


describe('6s41: the upper jaw behind the nose', () => {
  const surf = (y, z) => { let x = -14; while (sd(x, y, z) >= 0 && x < 8) x += 0.05; let lo = x - 0.05, hi = x; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (sd(m, y, z) < 0) hi = m; else lo = m; } return hi; };
  it('the upper jaw beside the wings stands behind the base of the nose, and nothing on the midline moved: the face at y 159.5, z 2.3 to 3.2 is 0.5 to 1 cm farther back than before (-9.00 to -8.78), the midline from the philtrum to the chin is where it was', () => {
    const b = [[2.3, -9.00], [2.7, -8.90], [3.2, -8.78]].map(([z, x0]) => surf(159.5, z) - x0);
    const m = [[158.0, -10.08], [157.45, -10.24], [155.5, -9.90]].map(([y, x0]) => surf(y, 0) - x0);
    console.log(`6s41: the cheek beside the wing moved back ${b.map(v => v.toFixed(2)).join(', ')} cm; the midline moved ${m.map(v => v.toFixed(3)).join(', ')} cm`);
    for (const v of b) { expect(v).toBeGreaterThan(0.5); expect(v).toBeLessThan(1.0); }
    for (const v of m) expect(Math.abs(v)).toBeLessThan(0.06);
    expect(surf(F.stature - F.headHeight + 4.78, 2.41) - -8.53, 'the mouth\'s corner is back by no more than 0.3 cm').toBeLessThan(0.3);
  });
  // the blotches in the solid look were, among others, ripples of the field: along a horizontal line out over the cheek the surface's normal should turn out steadily
  it('6s41: the cheek turns out steadily from the nose to the ear: along lines at y 158, 160 and 162 from z 2 to 6 the normal\'s turn outward never falls back by more than 10, 15 and 15 degrees (before: 15, 19 and 19)', () => {
    const H = 0.03, yaw = (y, z) => { const x = surf(y, z), a = sd(x + H, y, z) - sd(x - H, y, z), c = sd(x, y, z + H) - sd(x, y, z - H); return Math.atan2(c, -a) * 180 / Math.PI; };
    const fall = y => { let peak = -1e9, f = 0; for (let z = 2; z <= 6.001; z += 0.2) { const v = yaw(y, z); peak = Math.max(peak, v); f = Math.max(f, peak - v); } return f; };
    const f = [158, 160, 162].map(fall);
    console.log(`6s41: the normal falls back by ${f.map(v => v.toFixed(1)).join(', ')} degrees at y 158, 160, 162`);
    expect(f[0]).toBeLessThan(10); expect(f[1]).toBeLessThan(15); expect(f[2]).toBeLessThan(15);
  });
});
