// Shoots #body from many directions with the page's UI hidden (the coordinator's review shots of the whole-body steps).
// usage, from frontend/: TMPDIR=../.claude/worktrees/checks/chrome-tmp gtimeout 1200 npx -y node@22 scripts/shoot-body.mjs <baseUrl> <outDir> <prefix>
// VIEWS=a,b picks views (default: all). The body faces -x; camera = window.__explorer.setCamera(position, target), cm.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { openChrome, waitStill } from './shoot-steps.mjs';
import { holdHeavyLock } from './heavy.mjs';
import { explorerUrl } from './explorer-url.mjs';
await holdHeavyLock();
const [base, outDir, prefix] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const V = {
  front: [[-260, 115, 30], [0, 115, 0]],
  back: [[200, 125, 0], [0, 118, 0]],
  side: [[0, 110, 260], [0, 110, 0]],
  side3q: [[-150, 115, 150], [0, 110, 0]],
  back3q: [[150, 125, -150], [0, 115, 0]],
  chest: [[-95, 132, 20], [0, 130, 0]],
  abdomen: [[-110, 100, 25], [0, 100, 0]],
  backclose: [[100, 125, -15], [0, 125, 0]],
  backlow: [[100, 95, -15], [0, 95, 0]],
  chest3q: [[-70, 140, 70], [0, 128, 0]], chest3qb: [[-85, 135, 55], [0, 128, 0]],
  sideclose: [[0, 112, 120], [0, 112, 0]], neckbase: [[-50, 146, 12], [0, 143, 6]], axilla: [[70, 128, 55], [0, 130, 12]],
  hand: [[-30, 78, 60], [0, 74, 36]],
  // the face (6s6, 6s7): the eyes are near y 164, the chin near y 152
  face: [[-60, 162, 0], [0, 162, 0]], profile: [[0, 162, 60], [0, 162, 0]], face3q: [[-45, 163, 40], [0, 162, 0]],
  ownerside: [[0, 130, -320], [0, 110, 0]],
};
const names = (process.env.VIEWS || Object.keys(V).join(',')).split(',');
const W = 1100, H = 820;
const b = await openChrome(W, H);
const { send, ev } = b;
const HIDE = '.bx-root > :not(.bx-stage), .bx-stage > :not(.bx-canvas), .bx-canvas > div { visibility: hidden !important; }';
await send('Page.navigate', { url: 'about:blank' });
await send('Page.navigate', { url: explorerUrl(base, 'body', { still: '1' }) });
for (let k = 0; k < 900 && !(await ev(`!!window.__explorer && window.__explorer.getState().placeId === 'body' && !window.__explorer.isTransitioning()`)); k++) await sleep(100);
await ev(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(HIDE)}; document.head.appendChild(s); return 1; })()`);
mkdirSync(resolve(outDir), { recursive: true });
for (const n of names) {
  const [p, t] = V[n];
  await ev(`window.__explorer.setCamera(${JSON.stringify(p)}, ${JSON.stringify(t)}); 1`);
  const w = await waitStill(b, 40000);
  const r = await ev('(() => { const r = document.querySelector(".bx-stage").getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 }; })()');
  writeFileSync(join(resolve(outDir), `${prefix}-${n}.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip: r })).data, 'base64'));
  console.log(n, w.ms, w.capped ? 'CAPPED' : '');
}
b.chrome.kill(); process.exit(0);
