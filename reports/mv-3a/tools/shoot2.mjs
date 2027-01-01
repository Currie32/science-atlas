// node shoot2.mjs <outDir> <prefix> still|beat [moments]   (the whole heart; labels and panels hidden)
import { writeFileSync, mkdirSync } from 'node:fs';
const FE = 'REPO_ROOT/.claude/worktrees/cd-mv-3a/frontend';
const { openChrome, waitStill } = await import(FE + '/scripts/shoot-steps.mjs');
const [out, prefix, set, list] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await openChrome(760, 700);
const { send, ev } = b;
const errors = [];
await send('Runtime.enable');
await send('Page.navigate', { url: 'http://127.0.0.1:5233/?detail=high#mitralValve' });
for (let k = 0; k < 900 && !(await ev("!!window.__mitral && !!window.__explorer && window.__explorer.getState().placeId === 'mitralValve' && !window.__explorer.isTransitioning()")); k++) await sleep(100);
await ev(`(() => { const s = document.createElement('style'); s.textContent = '.bx-root > :not(.bx-stage), .bx-stage > :not(.bx-canvas), .bx-canvas > div { visibility: hidden !important; }'; document.head.appendChild(s); return 1; })()`);
const clockOf = ms => ms === null ? 0 : (((ms - 760) % 952) + 952) % 952 * 6 / 1000 + 5.712;
const VIEWS = { def: [[-169.8, -7.5, 123.6], [0, -37, 0]], above: [[-30, 150, 20], [0, -20, 0]], into: [[-72, -30, 30], [0, -46, -2]] };
const shot = async (name, ms, [pos, target]) => {
  await ev(`(() => { window.__explorer.setPaused(true); window.__explorer.setClock(${clockOf(ms)}); window.__explorer.setCamera(${JSON.stringify(pos)}, ${JSON.stringify(target)}); return 1; })()`);
  await sleep(300); await waitStill(b);
  const r = await ev('(() => { const r = document.querySelector(".bx-stage").getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 }; })()');
  let png;
  for (let t = 0; t < 4; t++) {
    png = Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip: r })).data, 'base64');
    if (png.length > 24000) break;
    console.log('BLANK', name, await ev('JSON.stringify(window.__explorer.getState())'));
    await sleep(1000); await waitStill(b);
  }
  writeFileSync(`${out}/${name}.png`, png);
};
const t0 = Date.now();
if (set === 'still') for (const v of Object.keys(VIEWS)) await shot(`${prefix}-${v}`, null, VIEWS[v]);
else for (const ms of list.split(',').map(Number)) { for (const v of Object.keys(VIEWS)) await shot(`${prefix}-${v}-${String(ms).padStart(3, '0')}`, ms, VIEWS[v]); console.log(ms, ((Date.now() - t0) / 1000).toFixed(0) + ' s'); }
const log = await ev('(window.__errors || []).join()');
if (log) console.log(log);
b.chrome.kill(); process.exit(0);
