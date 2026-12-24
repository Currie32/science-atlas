// Shoots #body from many directions with the page's UI hidden (the coordinator's review shots of the whole-body steps).
// usage, from frontend/: TMPDIR=../.claude/worktrees/checks/chrome-tmp gtimeout 1200 npx -y node@22 scripts/shoot-body.mjs <baseUrl> <outDir> <prefix>
// A relative <outDir> is resolved against the MAIN checkout's frontend/ folder (the owner of the shared checks folder), not the working directory: from a worktree, `../.claude/worktrees/checks/shots/x` lands in <main>/.claude/worktrees/checks/shots/x. An absolute <outDir> is used as given.
// A shot that comes out blank (under 15 KB, which a one-colour picture always is; BLANK_KB=n changes the limit) is retaken (up to two more times, after the page settles); one still blank is named at the end and the exit code is 2.
// HEAT=<scan.json of scripts/scan-skin.mjs> (6s31) paints the skin by the scan's score (implies SOLID=1): grey where nothing is wrong, yellow from the low limit to red at the high limit, blue inside the allow-list; the baked package must have the scan's vertices (the count and a spread of positions, within the package's 16-bit quantisation, are checked; the run stops if not).
// It prints one line (the number of shots, the folder, the detail budget), naming any view still moving at the wait cap or still blank; VERBOSE=1 prints a line per view.
// VIEWS=a,b picks views (default: all). The body faces -x; camera = window.__explorer.setCamera(position, target), cm.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { checksDir } from './checks-dir.mjs';
import { openChrome, waitStill, requireServer } from './shoot-steps.mjs';
import { holdHeavyLock } from './heavy.mjs';
import { shootUntilNotBlank } from './shoot-lib.mjs';
import { explorerUrl, detailMode } from './explorer-url.mjs';
await requireServer(process.argv[2]);
process.env.EXPLORER_URL_QUIET = '1';   // the summary line says which budget
await holdHeavyLock();
const [base, outDir, prefix] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
// the main checkout's frontend/ folder: the checks folder is <main>/.claude/worktrees/checks (checks-dir.mjs), so the main checkout is three levels up
const outRoot = isAbsolute(outDir) ? outDir : resolve(dirname(dirname(dirname(checksDir()))), 'frontend', outDir);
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
  // the hand and foot review (6s5): the left hand hangs at z 34-39 with its palm toward the thigh (-z), the thumb forward (-x); the left foot is at z 7.2, toes toward -x
  handback: [[0, 82, 76], [0, 75, 36.5]], handpalm: [[-20, 66, 17], [0, 74, 37]], handthumb: [[-42, 77, 36.5], [0, 75, 36.5]], handpinky: [[42, 77, 36.5], [0, 75, 36.5]], handtips: [[-8, 47, 38], [0, 68, 36.5]],
  handclose: [[-28, 70, 54], [0, 70, 36.5]],
  // 6s24: the back of the hand straight on, close, and the top of the foot straight above the toes
  handbackc: [[0, 80, 54], [0, 80, 36.5]], toetopc: [[-20, 18, 7.2], [-19, 1.6, 7.2]],
  // 6s14: the thumb's tip and nail from the front and a little outside, close
  thumbtip: [[-17, 73.5, 40], [-5, 72, 36]],
  foottop: [[-26, 52, 12], [-9, 2, 7.2]], footinner: [[-60, 3.2, 0.2], [-6, 3.4, 4.5]], footouter: [[-9, 7, 52], [-9, 4, 7.2]], footfront: [[-52, 12, 8], [-14, 3, 7.2]], footback: [[40, 10, 14], [2, 4, 7.2]],
  // 6s5b: the arch seen from the gap between the feet (the camera is low, level with the sole, in the 6.6 cm gap between the inner borders; footarchb from behind, footarchc from in front), a close view of the toes, the heel and the outer ankle
  footarch: [[-6.5, 1.2, -2.8], [-6.5, 2.2, 7.2]], footarchb: [[-1, 1.5, -2.8], [-9, 2.5, 7.2]], footarchc: [[-14, 1.5, -2.8], [-5, 2.5, 7.2]],
  // 6s13: the instep's dome from the inner side and above (from the gap between the feet, looking out and down at the left foot)
  instep: [[-12, 22, -2], [-10, 5, 7.2]],
  toeclose: [[-34, 11, 2], [-24, 1.2, 5.5]], heelclose: [[20, 9, 20], [3, 5, 7.2]], ankleouter: [[-6, 11, 30], [0, 8, 7.2]], footside3q: [[-30, 14, 30], [-10, 3.5, 7.2]],
  // the face (6s6, 6s7): the eyes are near y 164, the chin near y 152
  face: [[-52, 160.5, 0], [0, 160.5, 0]], profile: [[0, 160.5, 52], [0, 160.5, 0]], face3q: [[-38, 161, 38], [0, 160.5, 0]],
  // 6s23: the nostrils from below and in front, close, and from the side below
  nostril: [[-17, 150.5, 2], [-9.6, 158.6, 0.5]], nostrilside: [[-12, 152, 12], [-9.6, 158.6, 0.5]], mouthclose: [[-22, 157, 0], [-9, 156.6, 0]], jaw3q: [[-30, 154, 40], [-6, 154, 2]],
  // 6s26: the left eye straight on and from the side, very close
  eyeclose: [[-17, 164, 3.2], [-8, 164, 3.2]], eyeclose3q: [[-15, 165, 11], [-8, 164, 3.2]],
  // 6s28: the temple and the cheek from in front and a little to the side, the neck's front (the laryngeal prominence) from in front and from the side, close
  temple: [[-26, 167, 24], [0, 165, 5]], cheek: [[-18, 158, 24], [-4, 157, 3]], neckclose: [[-30, 148.5, 8], [-4, 148, 0]], neckside: [[-6, 148.5, 34], [-4, 148, 0]],
  ownerside: [[0, 98, 330], [0, 90, 0]],   // the body's left side (+z)
  // 6s39: the body level's default view (places/layout.js VIEWS.body)
  defaultview: [[-93.4, 97.3, 311.2], [0, 88, 0]],
  // 6s33: the views that match the reference photos (src/knowledge/references/body-photos.json): whole-body posture photos taken level at hip height (the trochanters, y 90) from far enough to show the whole body (the papers give no distance: 3.6 m here); the left side is +z
  refFront: [[-360, 90, 0], [0, 90, 0]], refBack: [[360, 90, 0], [0, 90, 0]], refSide: [[0, 90, 360], [0, 90, 0]],
  // the face in profile from the right (the left one is `profile`), and the navel straight on from 30 cm (its height is figures/body.json waistHeight, 105.65)
  profiler: [[0, 160.5, -52], [0, 160.5, 0]], navelclose: [[-32, 105.65, 0], [-12, 105.65, 0]],
  // the whole left hand from straight behind its back (the fingers point down), 40 cm away, as in the hand photos
  handrefback: [[0, 76, 76.5], [0, 76, 36.5]],
  // 6s7: the face from the other three-quarter side, from below the chin, the left ear close, the face straight on and from the side, close
  face3qr: [[-38, 161, -38], [0, 160.5, 0]], facebelow: [[-38, 138, 14], [-2, 158, 0]], earclose: [[2, 163, 34], [1.5, 162.5, 6.5]],
  faceclose: [[-34, 160.5, 0], [0, 160.5, 0]], profileclose: [[-2, 160.5, 38], [-4, 160.5, 0]], faceside3q: [[-30, 162, 38], [0, 160.5, 0]],
  // the realism-loop review (plans/whole-body/realism-loop.md): every region from at least three sides, the whole body from all eight sides
  sider: [[0, 110, -260], [0, 110, 0]], front3qr: [[-150, 115, -150], [0, 110, 0]], back3ql: [[150, 125, 150], [0, 115, 0]],
  headback: [[60, 165, 0], [0, 165, 0]], headtop: [[-25, 235, 5], [0, 165, 0]],
  // 6s6: the head from the body's right side, from behind and to the left, from in front and above, from behind and above, and the whole head from a little farther
  headsider: [[0, 165, -60], [0, 165, 0]], headback3q: [[45, 172, 45], [0, 165, 0]], headfront3q: [[-45, 190, 40], [0, 166, 0]], headfront3qr: [[-45, 168, -40], [0, 166, 0]], headback3qr: [[45, 168, -45], [0, 166, 0]], headbackhigh: [[50, 195, 0], [0, 166, 0]],
  // 6s19: straight at the front of the left shoulder, close (the deltoid's front and the pectoral's outer end), and from in front and a little outside
  shoulderfront: [[-45, 138, 19], [0, 138, 19]], shoulderfront3q: [[-40, 139, 38], [0, 137, 17]],
  shoulder: [[-60, 142, 70], [0, 138, 18]], shoulderside: [[0, 140, 95], [0, 138, 18]], shoulderback: [[60, 142, 70], [0, 138, 18]],
  armfront: [[-85, 110, 60], [0, 110, 30]], armside: [[0, 110, 115], [0, 110, 30]], armback: [[85, 112, 60], [0, 110, 30]],
  // 6s8: the left elbow (at about y 111, z 27) from behind, from the inner side in front of the trunk and from behind it, and from the front
  elbowback: [[60, 113, 30], [0, 111, 27]], elbowinner: [[-45, 113, 6], [0, 111, 27]], elbowinnerb: [[45, 113, 6], [0, 111, 27]], elbowfront: [[-60, 113, 36], [0, 111, 27]],
  // 6s18: straight at the back of the left elbow and the forearm below it, close (the scratch below the olecranon)
  elbowclose: [[30, 108, 27], [0, 106, 27]], elbowclosel: [[26, 106, 40], [0, 106, 27]],
  wristfront: [[-28, 92, 46], [0, 86, 34]], wristback: [[28, 92, 46], [0, 86, 34]], wristinner: [[-22, 92, 14], [0, 86, 34]],
  nape: [[35, 150, 12], [9.5, 144, 4.6]],
  // 6s35: the back of the head and the nape: from behind, close (the two columns and the furrow between them), and from behind and the side; the profile of the skull's back and the nape, close, from the left
  napeback: [[40, 156, 0], [8, 156, 0]], napeback3q: [[34, 158, 24], [8, 157, 0]], occiput: [[8, 160, 45], [8, 160, 0]],
  thighfront: [[-105, 80, 20], [0, 80, 0]], thighside: [[0, 80, 115], [0, 80, 0]], hips: [[70, 95, 85], [0, 95, 0]],
  kneefront: [[-80, 55, 20], [0, 52, 8]], kneeside: [[0, 55, 90], [0, 52, 8]], kneeback: [[80, 55, 20], [0, 52, 8]],
  calfside: [[0, 30, 85], [0, 30, 8]], calfback: [[80, 32, 20], [0, 30, 8]],
  // 6s9: the legs: the inner side of the left knee from in front of and behind the gap between the thighs, the thigh from behind, the leg from the front and back three-quarter sides, the whole leg from the outer side
  kneeinner: [[-34, 52, -0.4], [0, 52, 6]], kneeinnerb: [[34, 52, -0.4], [0, 52, 6]], thighback: [[105, 78, 20], [0, 78, 0]], leg3q: [[-90, 48, 70], [0, 46, 8]], leg3qb: [[90, 48, 70], [0, 46, 8]],
  legside: [[0, 46, 200], [0, 46, 8]], legfront: [[-190, 46, 8], [0, 46, 8]],
  // 6s11: looking up between the thighs from the front and from behind, at the crotch; and the crotch from the side, close
  // 6s12: the lower back raked from low behind (looking up the spine) and from behind and the side, close (the profile of the erector columns)
  backrakeup: [[130, 70, 0], [0, 108, 0]], backrake3q: [[70, 104, -70], [0, 104, 0]],
  // 6s15: the buttock and the hip close, from behind and from the side-back, and raked from low behind the side (the band across the hips)
  buttockclose: [[48, 92, 9], [0, 92, 9]], buttockrake: [[45, 72, 55], [0, 92, 8]], hipsclose: [[30, 94, 52], [0, 93, 12]],
  // 6s17: the toes from in front, a little above toe height, close (the clefts between the toes and the line of their tops), and from the outer side at floor level
  toefront: [[-46, 6.5, 6.5], [-24, 1.4, 6.5]], toeouter: [[-26, 3.5, 24], [-24, 1.3, 6.5]],
  // 6s16: the left flank from straight outside at waist height (the arm is out of the way only a little: the view looks along z), and from the side-back, close
  flank: [[0, 108, 150], [0, 108, 0]], flankb: [[60, 108, 125], [0, 108, 14]], flankf: [[-60, 108, 125], [0, 108, 14]],
  // 6s20: the front of the trunk in profile: the left side of the belly at y 115 from the side and a little in front, close (the pectoral's lower border and the rectus' notches)
  bellyside: [[-30, 116, 70], [-12, 114, 8]], bellyprofile: [[0, 116, 70], [-10, 114, 8]],
  // 6s25: the chest from a little left and right of `chest` (to tell a mark on the near skin from one seen through it)
  chestl: [[-95, 132, -10], [0, 130, 0]], chestr: [[-95, 132, 50], [0, 130, 0]],
  crotchup: [[-70, 66, 0], [0, 86, 0]], crotchupb: [[70, 66, 0], [0, 86, 0]], crotchside: [[0, 86, 60], [0, 86, 0]], crotchlow: [[-90, 50, 3], [0, 86, 0]],
};
// HEAT (6s31): the skin's vertex colours from heat.json beside the scan.json (the scan's heat per vertex: 1 is the low limit, 2 the high limit)
let HEAT = null;
if (process.env.HEAT) {
  const f = process.env.HEAT.endsWith('.json') && existsSync(join(dirname(process.env.HEAT), 'heat.json')) ? join(dirname(process.env.HEAT), 'heat.json') : process.env.HEAT;
  const h = JSON.parse(readFileSync(f, 'utf8')), col = new Float32Array(h.vertices * 3);
  const GREY = [0.62, 0.6, 0.58], YEL = [1, 0.86, 0.1], RED = [0.95, 0.08, 0.04], BLUE = [0.25, 0.45, 0.95], lerp = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  for (let v = 0; v < h.vertices; v++) {
    const t = h.heat[v];
    col.set(t >= 1 ? lerp(YEL, RED, Math.min(1, t - 1)) : t >= 0.7 ? lerp(GREY, YEL, (t - 0.7) / 0.3) : h.heatAllowed[v] >= 1 ? BLUE : GREY, v * 3);
  }
  HEAT = { vertices: h.vertices, colour: Array.from(col, v => +v.toFixed(3)), position: h.position };
  process.env.SOLID = process.env.SOLID || '1';
}
const names = (process.env.VIEWS || Object.keys(V).join(',')).split(',');
const W = 1100, H = 820;
const b = await openChrome(W, H);
const { send, ev } = b;
const HIDE = '.bx-root > :not(.bx-stage), .bx-stage > :not(.bx-canvas), .bx-canvas > div { visibility: hidden !important; }';
await send('Page.navigate', { url: 'about:blank' });
await send('Page.navigate', { url: explorerUrl(base, 'body', { still: '1' }) });
for (let k = 0; k < 900 && !(await ev(`!!window.__explorer && window.__explorer.getState().placeId === 'body' && !window.__explorer.isTransitioning()`)); k++) await sleep(100);
await ev(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(HIDE)}; document.head.appendChild(s); return 1; })()`);
// HIDEBRAIN=1 hides the brain and the cord (the form of the face on its own) and the glowing marker sprites the engine puts in the scene where child places sit (the orange glow at the brain's anchor, which lit the dome from inside); SOLID=1 makes the skin opaque (dev builds only: window.__body; add HIDEBRAIN=1, the cord is drawn through the skin).
// Applied again before every shot. The engine's fade (labels.js setFade) rewrites the material's opacity every frame from userData._op0, so that is set too.
const SOLIDIFY = `(() => { const r = window.__body.root; if (${process.env.HIDEBRAIN ? 1 : 0}) { let sc = r; while (sc.parent) sc = sc.parent; sc.traverse(o => { if (o.isSprite) o.visible = false; }); } r.traverse(o => { if (${process.env.HIDEBRAIN ? 1 : 0} && (o.name.startsWith('brain:') || o.name === 'cord')) o.visible = false; if (${process.env.SOLID ? 1 : 0} && o.name === 'skin') { const u = o.material.userData; u._op0 = 1; u._tr0 = false; u._dw0 = true; o.material.opacity = 1; o.material.transparent = false; o.material.depthWrite = true; o.material.needsUpdate = true; } if (${process.env.SOLID ? 1 : 0} && o.name === 'skin:depth') o.visible = false; }); return 1; })()`;
// HEAT: the geometry of the skin in the page must be the scan's mesh (the vertex count, and the positions of a spread of vertices); a mismatch stops the run
const PAINT = HEAT && `(() => { const H = ${JSON.stringify(HEAT)}; let sk = null; window.__body.root.traverse(o => { if (o.name === 'skin') sk = o; }); const g = sk.geometry, P = g.attributes.position;
  if (P.count !== H.vertices) return 'the package has ' + P.count + ' skin vertices, the scan ' + H.vertices;
  for (let v = 0; v < H.vertices; v += 37) for (let k = 0; k < 3; k++) if (Math.abs(P.array[v * 3 + k] - H.position[v * 3 + k]) > 0.02) return 'vertex ' + v + ' is at ' + P.array[v * 3 + k] + ' in the package, ' + H.position[v * 3 + k] + ' in the scan';
  g.setAttribute('color', new P.constructor(Float32Array.from(H.colour), 3)); sk.material.vertexColors = true; sk.material.color.set(0xffffff); sk.material.needsUpdate = true;
  return 'ok'; })()`;
const applyLook = async () => { if (process.env.HIDEBRAIN || process.env.SOLID) await ev(SOLIDIFY); };
if (PAINT) {
  const r = await ev(PAINT);
  if (r !== 'ok') { console.error(`HEAT: the scan does not match the baked skin: ${r}. Bake the body level from the scan's commit, or scan this commit.`); b.chrome.kill(); process.exit(3); }
}
await applyLook();
mkdirSync(outRoot, { recursive: true });
const blankLeft = [], capped = [];
for (const n of names) {
  const [p, t] = V[n];
  await ev(`window.__explorer.setCamera(${JSON.stringify(p)}, ${JSON.stringify(t)}); 1`);
  await applyLook();
  const { w, png, blank } = await shootUntilNotBlank(n, async () => {   // a blank shot is retaken (shoot-lib.mjs)
    const w = await waitStill(b, 40000);
    const r = await ev('(() => { const r = document.querySelector(".bx-stage").getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 }; })()');
    return { w, png: Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip: r })).data, 'base64') };
  }, { again: async () => {
    // 6s52: a view late in a run (kneefront, kneeback or calfback) sometimes comes out as the bare background, and stayed so through the retakes: nothing redraws a still camera. Move it a little and back, which redraws.
    await ev(`window.__explorer.setCamera(${JSON.stringify([p[0] * 1.01, p[1], p[2]])}, ${JSON.stringify(t)}); 1`);
    await sleep(500);
    await ev(`window.__explorer.setCamera(${JSON.stringify(p)}, ${JSON.stringify(t)}); 1`);
    await applyLook();
  } });
  writeFileSync(join(outRoot, `${prefix}-${n}.png`), png);
  if (blank) blankLeft.push(n);
  if (w.capped) capped.push(n);
  if (process.env.VERBOSE) console.log(n, w.ms, w.capped ? 'CAPPED' : '', blank ? `STILL BLANK (${png.length} bytes)` : '');
}
console.log(`${names.length} shots in ${outRoot} (${prefix}-<view>.png), detail ${detailMode}${capped.length ? `; still moving at the wait cap: ${capped.join(', ')}` : ''}`);
if (blankLeft.length) console.log(`STILL BLANK after 2 retakes: ${blankLeft.join(', ')}`);
b.chrome.kill(); process.exit(blankLeft.length ? 2 : 0);
