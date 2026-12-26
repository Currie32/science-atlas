// Shared by the test of "Action potential" (actionPotential.test.js) and by the record of the level as it was built in the page
// (__snapshots__/actionPotential.json): what of a built scene is compared. Never imported by the browser.
import * as THREE from 'three';
import { createHash } from 'node:crypto';

export const TIMES = [1.5, 5.2, 8.9, 13.1, 19.3];   // timeline seconds: rest, threshold, rise, fall, undershoot
export const LIVE_TIMES = [0, 2, 3.4, 5, 7.5, 8.9, 11, 13.1, 16, 19.3, 21.4, 25, 27.4];

const round = (x, k) => { const v = Math.round(x * k) / k; return Object.is(v, -0) ? 0 : v; };
const M = new THREE.Matrix4(), C = new THREE.Color();
// the instanced sets of a part, without the second (near) mesh of a detail pair: the far mesh reads any instance's true matrix by id
const setsOf = part => part.objects.filter(o => !part.objects.some(f => f !== o && f.userData.altGeometries && o.geometry === f.userData.altGeometries[1] && o.material === f.material));
const countOf = o => o.userData.lodCount ?? o.count;
const matrixAt = (o, i) => { o.getMatrixAt(i, M); return [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14].map(k => round(M.elements[k], 1e5)); };
const visible = (o, i) => { o.getMatrixAt(i, M); return Math.hypot(M.elements[0], M.elements[1], M.elements[2]) > 1e-9; };
// the colours of a set by instance id: with no detail.view every instance is drawn by the near mesh, in id order
function coloursOf(part, o) {
  const near = o.userData.altGeometries ? part.objects.find(n => n !== o && n.geometry === o.userData.altGeometries[1] && n.material === o.material) : o;
  if (!near.instanceColor) return null;
  const out = [];
  for (let i = 0; i < countOf(o); i++) { C.fromArray(near.instanceColor.array, i * 3); out.push(round(C.r, 1e3), round(C.g, 1e3), round(C.b, 1e3)); }
  return out;
}
// every colour of a set, as a short hash: the colours follow the open or shut draws, so one channel drawn otherwise changes it
const digest = list => (list ? createHash('sha256').update(list.join()).digest('hex').slice(0, 16) : null);
const every = (n, step) => Array.from({ length: Math.ceil(n / step) }, (_, i) => i * step);

// frames: where every protein of the three static sets sits (thinned), and the channel states through the colours; moving: for every
// set at each time, the number of instances shown, the matrices of up to 12 of them (spread over the shown ones) and every colour (a hash)
export function sample(built, times) {
  const part = id => built.parts.find(p => p.id === id);
  const frames = ['nav', 'kv', 'pump'].map(id => { const o = setsOf(part(id))[0]; return every(countOf(o), 3).flatMap(i => matrixAt(o, i)); });
  const moving = times.map(t => {
    built.update(t, 0, null);
    const sets = [];
    for (const id of ['nav', 'ball', 'kv', 'na', 'k', 'naPump', 'kPump']) for (const o of setsOf(part(id))) {
      const shown = every(countOf(o), 1).filter(i => visible(o, i));
      const pick = shown.length <= 12 ? shown : Array.from({ length: 12 }, (_, k) => shown[Math.floor(k * shown.length / 12)]);
      sets.push({ id, shown: shown.length, pick, matrices: pick.flatMap(i => matrixAt(o, i)), colours: digest(coloursOf(part(id), o)) });
    }
    // the voltage colours of the two head bands, by column along the axon (not by vertex number: welding renumbers the vertices),
    // every third column; all vertices of a column must have the same colour (`mixed` counts those that do not)
    const heads = part('bilayer').objects.filter((_, i) => i === 0 || i === 4).map(m => {
      const a = m.geometry.attributes.color.array, p = m.geometry.attributes.position.array, cols = new Map();
      let mixed = 0;
      for (let v = 0; v < p.length / 3; v++) {
        const col = Math.round((p[v * 3] + 10) / 20 * 120), c = [a[v * 3], a[v * 3 + 1], a[v * 3 + 2]].map(x => round(x, 1e4));
        if (!cols.has(col)) cols.set(col, c); else if (cols.get(col).join() !== c.join()) mixed++;
      }
      return { mixed, colours: every(121, 3).flatMap(i => cols.get(i)) };
    });
    return { sets, heads, marks: built.marks.map(m => ({ ...m, at: m.at.map(x => round(x, 1e4)) })) };
  });
  return { frames, moving };
}

export const panelSample = built => built.panel.map(({ cursorAt, series, ...p }) => ({
  ...p, cursor: [0, 5, 12, 20].map(t => round(cursorAt(t), 1e6)),
  series: series.map(s => ({ label: s.label, color: s.color, n: s.x.length, x: every(s.x.length, 4).map(i => round(s.x[i], 1e5)), y: every(s.y.length, 4).map(i => round(s.y[i], 1e4)) })),
}));
export const liveSample = liveAt => LIVE_TIMES.map(t => Object.fromEntries(Object.entries(liveAt(t)).map(([k, v]) => [k, round(v, 1e5)])));
