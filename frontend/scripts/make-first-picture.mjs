// Makes the first picture of the body (step perf-5): a still of #body at its default view, with real alpha, that index.html shows before
// any script has run. It takes the engine's own renderer and draws the body's scene on black and on white (the skin is see-through: the two
// pictures give the alpha and the colour exactly), without the zoom marker, cuts it to the body's box and writes
// (the alpha is rounded up to a few levels and the difference is taken into the colour, so that the picture on the stage's gradient is the
// same and the file is small: a finely varying alpha is stored without loss and costs three times as much)
//   src/assets/first-body.webp   the picture (WebP with alpha)
//   src/assets/first-body.json   its box in body cm at the camera target's plane, the view's size in cm, and what it was made from
// usage, from frontend/:  npx -y node@22 scripts/make-first-picture.mjs [baseUrl]      (without a URL it bakes and starts its own dev server)
// Options: --quality=N (WebP colour), --alpha-levels=N, --canvas=H (canvas height in pixels; the body is about 0.86 of it).
// Run it again after every step that changes how the body looks (levels/body/firstPicture.test.js fails until you do).
// Takes the heavy-job lock. Needs Node 22 and Google Chrome (CHROME=...); software rendering, like the shoot scripts.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { simd } from 'wasm-feature-detect';
import encodeWebp, { init as initWebp } from '@jsquash/webp/encode.js';
import { holdHeavyLock } from './heavy.mjs';
import { checksDir } from './checks-dir.mjs';
import { openChrome, waitStill, requireServer } from './shoot-steps.mjs';
import { sourceOf } from './first-picture-lib.mjs';
import { STAGE_BG, STAGE_BG_TOP, STAGE_BG_BOTTOM } from '../src/lib/explorer/pageLayout.js';

const FRONTEND = resolve(fileURLToPath(import.meta.url), '../..');
const args = process.argv.slice(2);
const opt = (n, d) => Number(args.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d);
const given = args.find(a => !a.startsWith('--'));
const QUALITY = opt('quality', 85), ALPHA_LEVELS = opt('alpha-levels', 10), CANVAS_H = opt('canvas', 1750);
const sleep = ms => new Promise(r => setTimeout(r, ms));

if (given) await requireServer(given);
await holdHeavyLock();
if (!process.env.TMPDIR) { const t = join(checksDir(), 'chrome-tmp'); if (existsSync(checksDir())) { mkdirSync(t, { recursive: true }); process.env.TMPDIR = t; } }

let server = null, base = given;
if (!base) {
  if (spawnSync('npm', ['run', '-s', 'bake:levels'], { cwd: FRONTEND, stdio: 'inherit' }).status !== 0) throw new Error('the bake failed');
  const { createServer } = await import('vite');
  server = await createServer({ root: FRONTEND, configFile: join(FRONTEND, 'vite.config.js'), server: { port: 5290, strictPort: false } });
  await server.listen();
  base = server.resolvedUrls.local[0];
}
base = base.replace(/\/+$/, '');

// the canvas is the stage at 2 pixels a point; at 560 points wide the stage is the whole width and the camera is where it stands by default
const DPR = 2, W = 560, H = Math.round(CANVAS_H / DPR) + 48;
const b = await openChrome(W, H);
const { send, ev } = b;
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: false });
await send('Page.navigate', { url: `${base}/?still#body` });
for (let k = 0; k < 1200 && !(await ev(`!!window.__explorer && window.__explorer.getState().placeId === 'body' && !window.__explorer.isTransitioning()`)); k++) await sleep(100);
await waitStill(b, 60000);
// keep hold of the scene and camera the engine draws, then ask for one more frame
await ev(`(() => { const R = window.__bxRenderer, draw = R.render.bind(R); R.render = (s, c) => { if (s.isScene) { window.__fpScene = s; window.__fpCamera = c; } return draw(s, c); }; window.__explorer.resize(); return 1; })()`);
for (let k = 0; k < 600 && !(await ev('!!window.__fpScene')); k++) await sleep(100);
await waitStill(b, 60000);

const shot = await ev(`(() => {
  const R = window.__bxRenderer, scene = window.__fpScene, camera = window.__fpCamera, gl = R.getContext();
  scene.traverse(o => { if (o.isSprite) o.visible = false; });   // the zoom marker belongs to the page
  scene.background = null;
  R.setPixelRatio(${DPR});
  const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, size = R.domElement;
  const draw = colour => { R.setClearColor(colour, 1); R.setRenderTarget(null); R.setScissorTest(false); R.setViewport(0, 0, size.width / ${DPR}, size.height / ${DPR}); R.render(scene, camera);
    const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
  const k = draw(0x000000), w = draw(0xffffff);
  const out = new Uint8ClampedArray(W * H * 4);
  let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = ((H - 1 - y) * W + x) * 4, o = (y * W + x) * 4;   // readPixels is bottom row first
    const a = 1 - ((w[i] - k[i]) + (w[i + 1] - k[i + 1]) + (w[i + 2] - k[i + 2])) / (3 * 255);
    if (!(a > 1.5 / 255)) continue;
    const al = Math.min(1, a);
    for (let c = 0; c < 3; c++) out[o + c] = k[i + c] / al;
    out[o + 3] = al * 255;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, cut = new Uint8Array(bw * bh * 4);
  for (let y = 0; y < bh; y++) cut.set(out.subarray(((y0 + y) * W + x0) * 4, ((y0 + y) * W + x0 + bw) * 4), y * bw * 4);
  let s = ''; for (let i = 0; i < cut.length; i += 32768) s += String.fromCharCode.apply(null, cut.subarray(i, i + 32768));
  return { W, H, x0, y0, bw, bh, fov: camera.fov, pos: window.__explorer.cameraPose().pos, data: btoa(s) };
})()`);
b.chrome.kill();
if (server) await server.close();
if (!shot || shot.bw < 10) throw new Error('nothing was drawn');

const source = sourceOf(JSON.parse(readFileSync(join(FRONTEND, 'src/lib/explorer/levels/levels.json'), 'utf8')), readFileSync(join(FRONTEND, 'src/lib/explorer/levels/body/runtime.js'), 'utf8'), STAGE_BG);
// the view the picture is of must be the default one (the box would be wrong if the engine had moved the camera)
if (shot.pos.some((v, i) => Math.abs(v - source.camera.pos[i]) > 0.01)) throw new Error(`the camera is not at the default pose: ${shot.pos} instead of ${source.camera.pos} (the window is too narrow for the body's fit width)`);
// the box in cm at the plane of the place's default target, measured from the middle of the view (x right, y up). The engine's own target is
// not used: the free camera moves it onto the surface at the centre of the view.
const dist = Math.hypot(...source.camera.pos.map((v, i) => v - source.camera.target[i]));
const visibleCm = 2 * dist * Math.tan(shot.fov * Math.PI / 360);
const px = shot.H / visibleCm;
const round = v => Math.round(v * 1000) / 1000;
const dir = createRequire(import.meta.url).resolve('@jsquash/webp/package.json').replace(/package\.json$/, '');
await initWebp(await WebAssembly.compile(readFileSync(`${dir}codec/enc/${(await simd()) ? 'webp_enc_simd' : 'webp_enc'}.wasm`)));
const rgba = new Uint8ClampedArray(Buffer.from(shot.data, 'base64'));
// round the alpha up to ALPHA_LEVELS steps and take the difference into the colour: with C' = (C a + bg (a' - a)) / a' the picture on the
// gradient behind the stage (bg, at the pixel's own height in the default view) is unchanged
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), top = hex(STAGE_BG_TOP), bottom = hex(STAGE_BG_BOTTOM);
for (let y = 0; y < shot.bh; y++) {
  const t = Math.min(1, Math.max(0, (shot.y0 + y + 0.5) / shot.H)), bg = top.map((v, i) => v + (bottom[i] - v) * t);
  for (let x = 0; x < shot.bw; x++) {
    const o = (y * shot.bw + x) * 4, a = rgba[o + 3] / 255;
    if (!a) continue;
    const up = Math.ceil(a * ALPHA_LEVELS - 1e-6) / ALPHA_LEVELS;
    for (let k = 0; k < 3; k++) rgba[o + k] = (rgba[o + k] * a + bg[k] * (up - a)) / up;
    rgba[o + 3] = up * 255;
  }
}
const webp = new Uint8Array(await encodeWebp({ data: rgba, width: shot.bw, height: shot.bh }, { quality: QUALITY, alpha_quality: 100, method: 6, use_sharp_yuv: 1 }));

const json = {
  note: `the first picture of the body; made by scripts/make-first-picture.mjs, do not edit`,
  image: { width: shot.bw, height: shot.bh, bytes: webp.length },
  box: { x: round((shot.x0 - shot.W / 2) / px), y: round((shot.H / 2 - shot.y0) / px), width: round(shot.bw / px), height: round(shot.bh / px) },
  view: { visibleCm: round(visibleCm), fitWidthCm: source.fitWidth },
  source,
};
mkdirSync(join(FRONTEND, 'src/assets'), { recursive: true });
writeFileSync(join(FRONTEND, 'src/assets/first-body.webp'), webp);
writeFileSync(join(FRONTEND, 'src/assets/first-body.json'), JSON.stringify(json, null, 1) + '\n');
console.log(`first picture: src/assets/first-body.webp ${shot.bw}x${shot.bh}, ${(webp.length / 1024).toFixed(1)} KB (quality ${QUALITY}, ${ALPHA_LEVELS} alpha levels); body package ${source.bodyHash}`);
process.exit(0);
