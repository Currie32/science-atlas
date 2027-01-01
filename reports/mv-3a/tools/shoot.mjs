// node shoot.mjs <outDir> <prefix> [set]   (set: eight | close | all)
import { writeFileSync, mkdirSync } from 'node:fs';
const FE = 'REPO_ROOT/.claude/worktrees/cd-mv-3a/frontend';
const { openChrome, waitStill } = await import(FE + '/scripts/shoot-steps.mjs');
const [out, prefix = 'a', set = 'eight'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await openChrome(760, 700);
const { send, ev } = b;
await send('Page.navigate', { url: 'http://127.0.0.1:5233/?detail=low#mitralValve' });
for (let k = 0; k < 900 && !(await ev("!!window.__mitral && !!window.__explorer && window.__explorer.getState().placeId === 'mitralValve' && !window.__explorer.isTransitioning()")); k++) await sleep(100);
await ev(`(() => { const s = document.createElement('style'); s.textContent = '.bx-root > :not(.bx-stage), .bx-stage > :not(.bx-canvas), .bx-canvas > div { visibility: hidden !important; }'; document.head.appendChild(s); return 1; })()`);
const clockOf = ms => ms === null ? 0 : (((ms - 760) % 952) + 952) % 952 * 6 / 1000 + 5.712;
const shot = async (name, ms, pos, target, solo = true) => {
  await ev(`(() => { const S = ${JSON.stringify(solo)}; for (const [n, m] of window.__mitral.meshes) m.visible = S === true ? ['anterior','posterior','cords'].includes(n) : S === false ? true : S.includes(n);
    window.__explorer.setPaused(true); window.__explorer.setClock(${clockOf(ms)}); window.__explorer.setCamera(${JSON.stringify(pos)}, ${JSON.stringify(target)}); return 1; })()`);
  await sleep(300); await waitStill(b);
  const r = await ev('(() => { const r = document.querySelector(".bx-stage").getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 }; })()');
  let png;
  for (let t = 0; t < 5; t++) {
    png = Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip: r })).data, 'base64');
    if (png.length > 24000) break;
    console.log('blank, again', name, await ev('JSON.stringify(window.__explorer.getState())'), await ev('[...window.__mitral.meshes].filter(x => x[1].visible).map(x => x[0]).join()'));
    await ev(`(() => { window.__explorer.setCamera(${JSON.stringify([pos[0] + 0.01 * (t + 1), pos[1], pos[2]])}, ${JSON.stringify(target)}); return 1; })()`); await sleep(1000); await waitStill(b);
  }
  writeFileSync(`${out}/${name}.png`, png);
};
const SIDE = [[-118, -2, 86], [0, -24, 0]], ABOVE = [[-22, 140, 14], [0, -12, 0]];
if (set === 'eight' || set === 'all') {
  const moments = [null, 0, 119, 238, 357, 476, 504, 595, 714, 882];
  for (const ms of moments) {
    const n = ms === null ? 'still' : String(ms).padStart(3, '0');
    await shot(`${prefix}-side-${n}`, ms, ...SIDE);
    await shot(`${prefix}-above-${n}`, ms, ...ABOVE);
  }
}
if (set === 'close' || set === 'all') {
  for (const [ms, tag] of [[150, 'shut'], [504, 'widest']]) {
    await shot(`${prefix}-close-${tag}-above`, ms, [-8, 95, 6], [0, -8, 0]);
    await shot(`${prefix}-close-${tag}-side`, ms, [-82, -4, 62], [0, -18, 0]);
    await shot(`${prefix}-close-${tag}-under`, ms, [-60, -85, 40], [0, -14, 0]);
    await shot(`${prefix}-close-${tag}-whole`, ms, [-118, -2, 86], [0, -24, 0], false);
  }
}
if (set === 'com') {
  for (const [ms, tag] of [[null, 'still'], [0, '000'], [150, '150'], [300, '300']]) {
    await shot(`${prefix}-com-${tag}`, ms, [-82, -4, 62], [0, -18, 0]);
    await shot(`${prefix}-com-${tag}-ant`, ms, [-82, -4, 62], [0, -18, 0], ['anterior']);
    await shot(`${prefix}-com-${tag}-post`, ms, [-82, -4, 62], [0, -18, 0], ['posterior']);
  }
}
b.chrome.kill(); process.exit(0);
