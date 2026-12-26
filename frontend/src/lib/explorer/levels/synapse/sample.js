// What the synapse looks like when built, in a form that is compared with a record made from the level as it was built in the
// visitor's browser (__snapshots__/synapse.json, recorded from the old places/synapse.js before it went). Used by the test only,
// never imported by the browser.
import * as THREE from 'three';
import { resolveCite } from '../../../../knowledge/index.js';
import { shapeOf, descriptorOf, coloursOf } from '../motionChecks.js';

export const TIMES = [0, 0.7, 2.8, 6.1, 7.15, 9.3, 10.9];   // the pulse, fusion, sodium, the magnesium plug, CaMKII, uptake
const r = x => { const v = Math.round(x * 1e4) / 1e4; return Object.is(v, -0) ? 0 : v; };
const meshesOf = built => { const out = []; built.root.updateMatrixWorld(true); built.root.traverse(o => { if (o.isMesh) out.push(o); }); return out; };
// six instances spread over a set (every kind of motion is in every set)
const spread = n => [...new Set([0, Math.floor(n * 0.17), Math.floor(n * 0.37), Math.floor(n * 0.59), Math.floor(n * 0.81), n - 1])].filter(i => i >= 0 && i < n);

// per mesh at time t: the top three rows of some instances' matrices; for a single mesh its place, size, opacity and glow
export function momentAt(built, t) {
  built.update(t, 0, null);
  return meshesOf(built).map(o => {
    if (o.isInstancedMesh) return spread(o.count).flatMap(i => { const a = o.instanceMatrix.array; return [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14].map(k => r(a[i * 16 + k])); });
    if (!o.visible) return [0];   // a hidden mesh (the pulse ring between two beats) keeps wherever it last was
    const bk = o.material.userData._bk;
    return [...o.position.toArray(), ...o.scale.toArray(), o.material.opacity, bk ? bk.ei : 0, ...(bk ? bk.em.toArray() : [0, 0, 0])].map(r);
  });
}
const PROBES = [new THREE.Vector3(0.1, 0.02, -0.2), new THREE.Vector3(0.4, -0.3, -0.1), new THREE.Vector3(-0.5, 0.3, -0.4)];
export const partsOf = built => built.parts.map(p => ({
  id: p.id, name: p.name, body: p.body || null, text: p.text, sources: p.sources.map(resolveCite), objects: p.objects.length,
  anchorOk: p.anchorOk ? [0, 1, 2, 3].map(i => !!p.anchorOk(i)) : null, anchorPenalty: p.anchorPenalty ? PROBES.map(v => r(p.anchorPenalty(v))) : null,
  anchorMinScale: p.anchorMinScale ?? null,
}));
export const descriptor = place => ({ ...descriptorOf(place), body: place.body, layers: place.layers });
export const layerSample = built => ({
  shape: shapeOf(built), parts: partsOf(built), motion: TIMES.map(t => momentAt(built, t)),
  colours: TIMES.map(t => coloursAt(built, t)),
});
// the instance colours (which channel is open, CaMKII on or off) at time t
export const coloursAt = (built, t) => { built.update(t, 0, null); return coloursOf(built).map(c => c.map(r)); };

// the largest difference between two samples of the same shape
export function sampleDiff(a, b, where = '') {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b);
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.reduce((w, x, i) => Math.max(w, sampleDiff(x, b[i], `${where}[${i}]`)), 0);
  throw new Error(`the samples differ in shape at ${where}`);
}
