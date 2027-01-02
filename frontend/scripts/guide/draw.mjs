// The picture (step guide-1): the structure (above) and ours (below) from the front, side and top, one scale, domains in the same colours, a
// 5 nm bar. Our own small z-buffer and PNG writer; no Chrome.
import { deflateSync } from 'node:zlib';

// ---------- PNG ----------
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const head = Buffer.alloc(8), tail = Buffer.alloc(4);
  head.writeUInt32BE(data.length, 0); head.write(type, 4, 'ascii');
  tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, tail]);
}
export function png(width, height, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) Buffer.from(rgb.buffer, y * width * 3, width * 3).copy(raw, y * (width * 3 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- letters, 3 x 5 (each row of a letter as three bits; M, N and W are 5 wide) ----------
const FONT = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447',
  M: [17, 27, 21, 17, 17], N: [17, 25, 21, 19, 17], O: '25552', P: '65644', Q: '25573', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: [17, 17, 21, 27, 17], X: '55255',
  Y: '55222', Z: '71247', 0: '25552', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34652', 7: '71244', 8: '25252', 9: '25316',
  '-': '00700', '+': '02720', '.': '00002', '/': '11244', '(': '12221', ')': '42224', ':': '02020', ',': '00024', ' ': '00000',
};

// ---------- the views: right, up, towards the viewer ----------
export const CAMERAS = {
  front: p => [p.x, p.y, p.z],
  side: p => [-p.z, p.y, p.x],
  top: p => [p.x, -p.z, p.y],
};

function canvas(w, h) {
  const rgb = new Uint8Array(w * h * 3).fill(255);
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) rgb.set(c, (y * w + x) * 3); };
  const rect = (x, y, rw, rh, c) => { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) set(x + i, y + j, c); };
  // -> the width written
  const text = (x, y, s, k = 3, c = [60, 55, 50]) => {
    let at = x;
    for (const ch of s.toUpperCase()) {
      const glyph = [...(FONT[ch] || FONT[' '])], wide = Array.isArray(FONT[ch]) ? 5 : 3;
      glyph.forEach((row, j) => { for (let i = 0; i < wide; i++) if (Number(row) & (1 << (wide - 1 - i))) rect(at + i * k, y + j * k, k, k, c); });
      at += (wide + 1) * k;
    }
    return at - x;
  };
  return { rgb, set, rect, text };
}

// points -> the nearest depth and colour of every pixel of one panel
function zbuffer(points, camera, colours, { w, h, scale, mid, range }) {
  const depth = new Float32Array(w * h).fill(-Infinity), colour = new Array(w * h), normal = new Float32Array(w * h);
  for (const p of points) {
    const [u, v, d] = camera(p), r = Math.max(p.r || 0, 0.1), cx = (u - mid[0]) * scale + w / 2, cy = h / 2 - (v - mid[1]) * scale, rp = r * scale;
    for (let j = Math.floor(cy - rp); j <= Math.ceil(cy + rp); j++) for (let i = Math.floor(cx - rp); i <= Math.ceil(cx + rp); i++) {
      if (i < 0 || j < 0 || i >= w || j >= h) continue;
      const q = ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2) / (rp * rp);
      if (q > 1) continue;
      const z = d + r * Math.sqrt(1 - q), k = j * w + i;
      if (z > depth[k]) { depth[k] = z; colour[k] = colours[p.d] || [120, 120, 120]; normal[k] = p.r > 0.12 ? Math.sqrt(1 - q) : 1; }
    }
  }
  // shade: nearer is lighter, ball edges and steps in depth darker
  return (k, i, j) => {
    if (depth[k] === -Infinity) return null;
    let shade = (0.5 + 0.55 * Math.max(0, Math.min(1, (depth[k] - range[0]) / (range[1] - range[0] || 1)))) * (0.8 + 0.2 * normal[k]);
    for (const [di, dj] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) {
      const x = i + di, y = j + dj, n = x >= 0 && y >= 0 && x < w && y < h ? depth[y * w + x] : -Infinity;
      if (n - depth[k] > 0.7) { shade *= 0.7; break; }
    }
    return colour[k].map(c => Math.max(0, Math.min(255, Math.round(c * shade))));
  };
}

export function picture(row, pair) {
  const colours = Object.fromEntries(row.domains.map(d => [d.name, d.color]));
  const views = Object.entries(CAMERAS), all = [...pair.real.points, ...pair.ours.points];
  const boxes = views.map(([, cam]) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const p of all) cam(p).forEach((v, k) => { const r = Math.max(p.r || 0, 0.1); lo[k] = Math.min(lo[k], v - r); hi[k] = Math.max(hi[k], v + r); });
    return { lo, hi };
  });
  const span = k => Math.max(...boxes.map(b => b.hi[k] - b.lo[k]));
  const scale = Math.min(34, Math.floor(1500 / boxes.reduce((s, b) => s + b.hi[0] - b.lo[0] + 1, 0)), Math.floor(760 / span(1)));
  const widths = boxes.map(b => Math.max(200, Math.ceil((b.hi[0] - b.lo[0] + 1) * scale)));
  // each row is as high as its own molecule needs, about the shared middle
  const rows = [pair.real.points, pair.ours.points];
  const heights = rows.map(points => Math.ceil((2 * Math.max(...views.map(([, cam], n) => {
    const mid = (boxes[n].lo[1] + boxes[n].hi[1]) / 2;
    return points.reduce((m, p) => Math.max(m, Math.abs(cam(p)[1] - mid) + Math.max(p.r || 0, 0.1)), 0);
  })) + 1) * scale));
  const LEFT = 20, HEAD = 60, FOOT = 60;
  const W = LEFT * 2 + widths.reduce((a, b) => a + b, 0), H = HEAD + heights[0] + heights[1] + 48 + FOOT;
  const C = canvas(W, H);
  C.text(LEFT, 10, `${row.entry} (real, above) and ours (below)`);
  let x = LEFT;
  views.forEach(([name, cam], n) => {
    const b = boxes[n], mid = [(b.lo[0] + b.hi[0]) / 2, (b.lo[1] + b.hi[1]) / 2], w = widths[n];
    C.text(x + 4, 34, name);
    rows.forEach((points, r) => {
      const panelH = heights[r], top = HEAD + r * (heights[0] + 24), at = zbuffer(points, cam, colours, { w, h: panelH, scale, mid, range: [b.lo[2], b.hi[2]] });
      for (let j = 0; j < panelH; j++) for (let i = 0; i < w; i++) { const c = at(j * w + i, i, j); if (c) C.set(x + i, top + j, c); }
    });
    x += w;
  });
  C.rect(LEFT, HEAD + heights[0] + 12, W - 2 * LEFT, 1, [190, 185, 178]);
  const y = H - FOOT + 14;
  C.rect(LEFT, y + 22, 5 * scale, 6, [40, 36, 32]);
  C.text(LEFT, y, '5 nm');
  let lx = LEFT + 5 * scale + 40;
  for (const d of row.domains) { C.rect(lx, y, 15, 15, d.color); lx += 22 + C.text(lx + 22, y, d.name) + 30; }
  return png(W, H, C.rgb);
}
