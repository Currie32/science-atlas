// Shared by the body kit's test files: one built frame (bodyFrame()), the field sd(x, y, z) on it and small measuring helpers (cm, body axes).
import { bodyFrame, bodySd, FIG } from '../body.js';

export const frame = bodyFrame();
export const sd = (x, y, z) => bodySd(x, y, z, frame);
export const F = FIG, L = frame.landmarks;
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const within = (value, target, frac) => Math.abs(value - target) <= target * frac;
// the highest y with sd < 0 on a vertical line
export const topAt = (x, z, y0 = 0, y1 = 200) => { let top = -Infinity; for (let y = y0; y <= y1; y += 0.05) if (sd(x, y, z) < 0) top = y; return top; };
export const bottomAt = (x, z, y0 = 0, y1 = 200) => { for (let y = y0; y <= y1; y += 0.05) if (sd(x, y, z) < 0) return y; return Infinity; };
// from the middle outward: the distance to the first point outside
export const reach = (p, dir, step = 0.05) => { let t = 0; while (sd(p[0] + dir[0] * t, p[1] + dir[1] * t, p[2] + dir[2] * t) < 0 && t < 200) t += step; return t; };
