// node time.mjs : script time of one frame of the beat in Chrome (the level's ambient()), at full speed and with the CPU 4 times slower
const FE = 'REPO_ROOT/.claude/worktrees/cd-mv-3a/frontend';
const { openChrome } = await import(FE + '/scripts/shoot-steps.mjs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await openChrome(760, 700);
const { send, ev } = b;
await send('Page.navigate', { url: 'http://127.0.0.1:5233/?detail=high#mitralValve' });
for (let k = 0; k < 900 && !(await ev("!!window.__mitral && !!window.__explorer && window.__explorer.getState().placeId === 'mitralValve' && !window.__explorer.isTransitioning()")); k++) await sleep(100);
await ev('(() => { window.__explorer.setPaused(true); return 1; })()');
await sleep(3000);
for (const rate of [1, 4]) {
  await send('Emulation.setCPUThrottlingRate', { rate });
  const r = await ev(`(() => { const a = window.__mitral.ambient, t = []; for (let i = 0; i < 260; i++) { const c = 10 + i * 0.0473; const t0 = performance.now(); a(c); t.push(performance.now() - t0); } t.splice(0, 20); t.sort((x, y) => x - y); return JSON.stringify({ median: t[t.length >> 1], mean: t.reduce((s, x) => s + x, 0) / t.length, p95: t[Math.floor(t.length * 0.95)] }); })()`);
  console.log('cpu x' + rate, r);
}
b.chrome.kill(); process.exit(0);
