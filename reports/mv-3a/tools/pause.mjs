const FE = 'REPO_ROOT/.claude/worktrees/cd-mv-3a/frontend';
const { openChrome, waitStill } = await import(FE + '/scripts/shoot-steps.mjs');
import { writeFileSync } from 'node:fs';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await openChrome(1100, 820); const { send, ev } = b;
const load = async reduced => {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  await send('Page.navigate', { url: 'about:blank' }); await sleep(300);
  await send('Page.navigate', { url: 'http://127.0.0.1:5233/?detail=low#mitralValve' });
  for (let k = 0; k < 900 && !(await ev("!!window.__mitral && !!window.__explorer && window.__explorer.getState().placeId === 'mitralValve' && !window.__explorer.isTransitioning()")); k++) await sleep(100);
};
const snap = () => ev(`(() => { const now = window.__mitral.now(); const o = {}; for (const n of ['anterior','posterior','cords']) { const p = window.__mitral.meshes.get(n).geometry.attributes.position.array; let h = 0; for (let i = 0; i < p.length; i += 97) h += p[i] * (1 + (i % 13)); o[n] = +h.toFixed(3); } const btn = [...document.querySelectorAll('button')].find(x => /motion/.test(x.textContent)); return JSON.stringify({ open: +now.open.toFixed(3), ms: now.ms === undefined ? 'still' : Math.round(now.ms), hash: o, button: btn ? btn.textContent.trim() + ' pressed=' + btn.getAttribute('aria-pressed') : null }); })()`);
const click = () => ev(`(() => { const btn = [...document.querySelectorAll('button')].find(x => /motion/.test(x.textContent)); btn.click(); return 1; })()`);
const shot = async name => writeFileSync('REPO_ROOT/.claude/worktrees/checks/shots/mv-3a/' + name + '.png', Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
await load(true); await sleep(4000); console.log('reduced A', await snap()); await sleep(3000); console.log('reduced B', await snap()); await shot('r4d-reduced');
await load(false); await sleep(4000); console.log('normal A', await snap()); await sleep(2000); console.log('normal B', await snap()); await click(); await sleep(500); console.log('paused A', await snap()); await sleep(2500); console.log('paused B', await snap()); await shot('r4d-paused'); await click(); await sleep(2000); console.log('resumed', await snap());
b.chrome.kill(); process.exit(0);
