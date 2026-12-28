// "A whole neuron" as a level package (step perf-6, plans/performance/perf-6-neuron-packages.md): the package is reproducible and
// fresh, holds the generator's geometry (same triangles and spines in the same order, within the format's rounding; no vertex
// crosses the shader's limit), the built scene is the one the level built in the page (__snapshots__/neuron.json), and the hit test
// and `nearest` answer as the generator's cell does.
import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as registry from '../../registry.js';
import { bakeLevel, indexEntry, inputFiles } from '../bake.js';
import { decodeData } from '../format.js';
import { loadLevelsForNode } from '../node.js';
import LEVELS from '../levels.json';
import GRAPH from '../../../../knowledge/parts/neuron.json';
import STEPS from '../../../../knowledge/steps/neuron.json';
import { sceneOf, meshError, gridStep, isSwept, SHADE_TOLERANCE, reachedBy, GENERATORS } from '../packageChecks.js';
import { PAL, makeShared, attachTubePick, spansOf, nearestBranch, dendriteGeometries, axonGeometries } from '../../kit/neuronMesh.js';
import { DS } from '../../kit/pyramidal.js';
import { sources, computePoints, ATTRS, SOMA_ANCHOR } from './bake.js';

await loadLevelsForNode();
const inflate = bytes => new Uint8Array(inflateRawSync(bytes));
let first, second, decoded, S;
beforeAll(async () => {
  first = await bakeLevel('neuron');
  second = await bakeLevel('neuron');
  decoded = await decodeData(first.manifest, first.data, { inflate, decoder: MeshoptDecoder });
  S = sources();
}, 180000);

const rec = name => first.manifest.meshes.find(m => m.name === name);
const sourceMeshes = () => ({ ...S.meshes, ...S.shapes });
// an attribute of a package mesh, one value a vertex (a constant one filled in, as the runtime does)
const attribute = (name, a) => {
  const c = first.manifest.extra.constants[name];
  const n = decoded[rec(name).attributes.position].length / 3;
  return a in c ? new Float32Array(n).fill(c[a]) : decoded[first.manifest.arrays[`${name}.${a}`]];
};

describe('the whole-neuron bake', () => {
  it('is reproducible: two bakes give the same bytes and the same hash', () => {
    expect(second.hash).toBe(first.hash);
    expect(second.manifestText).toBe(first.manifestText);
    expect(Buffer.from(second.data).equals(Buffer.from(first.data))).toBe(true);
  });

  it('is fresh (levels.json holds what a bake gives now: npm run bake:levels) and under 0.65 MB', () => {
    expect(LEVELS.levels.neuron).toEqual(JSON.parse(JSON.stringify(indexEntry(first))));
    expect(first.data.length + first.manifestText.length).toBeLessThan(0.65 * 1000 * 1000);
  });

  it('the input hash covers the generators and the files it needs', () => {
    const files = inputFiles('neuron').map(f => f.replace(/^.*\/src\//, 'src/'));
    for (const f of ['src/lib/explorer/kit/pyramidal.js', 'src/lib/explorer/kit/neuronMesh.js', 'src/lib/explorer/kit/neuronView.js', 'src/lib/explorer/kit/sdf.js', 'src/lib/explorer/levels/neurons/anchor.js', 'src/knowledge/parts/neuron.json', 'src/knowledge/steps/neuron.json']) expect(files, f).toContain(f);
  });

  it('every mesh and spine shape is the generator\'s: the same triangles in the same order, each corner within the format\'s rounding', () => {
    const src = sourceMeshes();
    expect(first.manifest.meshes.map(m => m.name)).toEqual([...Object.keys(src), 'spines']);
    for (const [name, g] of Object.entries(src)) {
      const m = rec(name), e = meshError({ position: g.attributes.position.array, normal: g.attributes.normal.array, index: g.index.array }, decoded[m.attributes.position], decoded[m.attributes.normal], decoded[m.index], gridStep(first.manifest, m.attributes.position));
      expect(e.worst, name).toBeLessThanOrEqual(1);
      expect(e.far, name).toBeLessThan(0.05);   // µm: the axon reaches about 1 mm, where 2^-15 is 0.03
    }
  }, 120000);

  it('every vertex keeps its aR, aShade and aFade, and stays on its side of the shader\'s aR > 99.5', () => {
    for (const [name, g] of Object.entries(sourceMeshes())) {
      const got = Object.fromEntries(ATTRS.map(a => [a, attribute(name, a)]));
      const idx = decoded[rec(name).index], src = g.index.array, pos = decoded[rec(name).attributes.position], P = g.attributes.position.array;
      let worst = 0, crossed = 0;
      for (let t = 0; t < src.length; t += 3) for (let k = 0; k < 3; k++) {
        // the same corner of the triangle, whichever turn the index codec gave it: the turn whose three corners are nearest (a
        // sliver's corners can lie closer together than the grid's step)
        const s = src[t + k];
        let v = idx[t + k], best = Infinity;
        for (let r = 0; r < 3; r++) {
          const d = [0, 1, 2].reduce((sum, c) => { const g = src[t + c], u = idx[t + (c + r) % 3]; return sum + Math.hypot(pos[u * 3] - P[g * 3], pos[u * 3 + 1] - P[g * 3 + 1], pos[u * 3 + 2] - P[g * 3 + 2]); }, 0);
          if (d < best) { best = d; v = idx[t + (k + r) % 3]; }
        }
        for (const a of ATTRS) {
          const want = g.attributes[a].array[s], have = got[a][v];
          worst = Math.max(worst, Math.abs(have - want) / (a === 'aShade' && first.manifest.arrays[`${name}.${a}`] && isSwept(first.manifest, first.manifest.arrays[`${name}.${a}`]) ? SHADE_TOLERANCE : Math.abs(want) * 2 ** -15 + 1e-6));
          if (a === 'aR' && (have > 99.5) !== (want > 99.5)) crossed++;
        }
      }
      expect(crossed, name).toBe(0);
      expect(worst, name).toBeLessThanOrEqual(1);
    }
    // the soma is between 100 and 101 (the see-through share), the nucleus and the spines are 99
    const soma = attribute('soma', 'aR');
    expect(soma.reduce((a, b) => Math.min(a, b), Infinity)).toBeGreaterThan(99.9);
    expect(soma.reduce((a, b) => Math.max(a, b), -Infinity)).toBeLessThan(101.1);
    expect(attribute('nucleus', 'aR')[0]).toBe(99);
  }, 120000);

  it('the spines are the cell\'s, in the same order, and the branches its own', () => {
    const c = S.cell.spines, pos = decoded[rec('spines').attributes.position], dir = decoded[rec('spines').attributes.normal];
    const scale = decoded[first.manifest.arrays['spines.scale']], kind = decoded[first.manifest.arrays['spines.kind']];
    expect(pos.length / 3).toBe(c.n);
    expect(c.n).toBeGreaterThan(20000);
    let p = 0, a = 0, s = 0, kinds = 0;
    for (let i = 0; i < c.n; i++) {
      for (let k = 0; k < 3; k++) p = Math.max(p, Math.abs(pos[i * 3 + k] - c.pos[i * 3 + k]) / (Math.abs(c.pos[i * 3 + k]) * 2 ** -15 + 1e-6));
      a = Math.max(a, Math.acos(Math.min(1, dir[i * 3] * c.dir[i * 3] + dir[i * 3 + 1] * c.dir[i * 3 + 1] + dir[i * 3 + 2] * c.dir[i * 3 + 2])) * 180 / Math.PI);
      s = Math.max(s, Math.abs(scale[i] - c.scale[i]) / c.scale[i]);
      if (kind[i] !== c.kind[i]) kinds++;
    }
    expect(p).toBeLessThanOrEqual(1);
    expect(a).toBeLessThan(0.05);
    expect(s).toBeLessThanOrEqual(2 ** -15);
    expect(kinds).toBe(0);
    expect(first.manifest.extra.branchN).toEqual(S.cell.branches.map(b => b.n));
    S.cell.branches.forEach((b, i) => expect(b.id).toBe(i));
  });

  it('the parts are in the click order, with the text, sources and standard ids of parts/neuron.json; the steps\' sources are the step file\'s', () => {
    expect(first.manifest.parts.map(p => p.id)).toEqual(GRAPH.parts.map(n => n.id));
    for (const p of first.manifest.parts) {
      const n = GRAPH.parts.find(x => x.id === p.id);
      expect([p.name, p.text, p.xrefs], p.id).toEqual([n.name, n.text, n.xrefs]);
      expect(p.sources.map(s => s.id), p.id).toEqual(n.sources);
    }
    const steps = registry.get('neuron').timeline.steps;
    steps.forEach((s, i) => expect(s.sources.map(x => x.id), s.id).toEqual(STEPS.steps[i].sources));
    expect(registry.get('neuron').looks[1].sources.map(x => x.id)).toEqual(['pasternak-woolsey-1975']);
  });

  it('the points are computed from the cell: the labels of the steps and the anchors of the child places', () => {
    const p = computePoints(), place = registry.get('neuron');
    expect(place.points).toEqual({ somaAnchor: SOMA_ANCHOR, obliqueAnchor: p.oblique });
    expect(registry.get('neuronCell').anchor.at).toEqual(SOMA_ANCHOR);
    expect(registry.get('dendrite').anchor.at).toEqual(p.oblique);
    const label = (step, text) => place.timeline.steps.find(s => s.id === step).labels.find(l => l.text === text);
    expect(label('whole', 'apical dendrite').at).toEqual(p.labels.trunk);
    expect(label('axon', 'bouton: where the axon\nmakes a synapse').at).toEqual(p.bouton);
    expect(label('dendrites', 'mushroom spine: one input').at).toEqual(p.spines[0].at);
  });
});

describe('a whole neuron: the built scene is the one the level built in the page', () => {
  it('has the same meshes in the same order (triangles, materials, draw order, spine meshes) and the same parts', () => {
    const got = sceneOf(registry.get('neuron').build(), PAL);
    const want = JSON.parse(readFileSync(new URL('./__snapshots__/neuron.json', import.meta.url), 'utf8'));
    expect(got.parts).toEqual(want.parts);
    expect(got.meshes).toEqual(want.meshes);
  });

  it('a pick and `nearest` give the same answer as the generator\'s cell', () => {
    const b = registry.get('neuron').build(), cell = S.cell, shared = makeShared();
    // the generator's tubes with the same hit test, as the level had them in the page
    const dg = dendriteGeometries(cell), ag = axonGeometries(cell), ax = cell.axon, a1 = Math.round(cell.AIS.s1 / DS), a0 = Math.max(0, Math.round(11 / DS) - 2);
    const ref = {
      apical: [dg.apical, spansOf(cell, ['apical'])], oblique: [dg.oblique, spansOf(cell, ['oblique'])], tuft: [dg.tuft, spansOf(cell, ['tuft'])], basal: [dg.basal, spansOf(cell, ['basal'])],
      ais: [ag.ais, [{ b: ax, i0: a0, i1: a1 }]], axon: [ag.axon, [{ b: ax, i0: a1, i1: ax.n - 1 }, ...spansOf(cell, ['collateral'])]],
    };
    const cam = new THREE.PerspectiveCamera(35, 1.6, 1, 1e5);
    cam.position.set(...registry.get('neuron').camera.pos); cam.lookAt(...registry.get('neuron').camera.target); cam.updateMatrixWorld();
    b.view(cam);
    // the same minimum width on screen as the level's view gave its own (kit/neuronView.js cellView)
    const depth = Math.abs(new THREE.Vector3(10, 140, 0).sub(cam.position).dot(cam.getWorldDirection(new THREE.Vector3())));
    shared.uMinR.value = 0.8 * 2 * depth * Math.tan(THREE.MathUtils.degToRad(35) / 2) / 900;
    const meshOf = id => b.parts.find(p => p.id === id).objects[0];
    const ray = new THREE.Raycaster(), v = new THREE.Vector3();
    let hits = 0;
    for (const [id, [geo, list]] of Object.entries(ref)) {
      const mine = meshOf(id), theirs = new THREE.Mesh(geo);
      attachTubePick(theirs, list, shared);
      // rays at points along the drawn branches, and a few that pass beside them
      for (let k = 0; k < 24; k++) {
        const { b: br, i0, i1 } = list[(k * 7) % list.length], i = i0 + ((k * 13) % Math.max(1, i1 - i0));
        v.set(br.P[i * 3] + (k % 4 === 3 ? 6 : 0), br.P[i * 3 + 1], br.P[i * 3 + 2]);
        ray.set(cam.position, v.clone().sub(cam.position).normalize());
        const h = [], g = [];
        theirs.raycast(ray, h); mine.raycast(ray, g);
        expect(g.length, `${id} ${k}`).toBe(h.length);
        if (h.length) { hits++; expect(Math.abs(g[0].distance - h[0].distance), `${id} ${k}`).toBeLessThan(0.1); expect(g[0].point.distanceTo(h[0].point)).toBeLessThan(0.1); }
      }
    }
    expect(hits).toBeGreaterThan(80);
    const near = nearestBranch(cell);
    for (const q of [[0, 0, 0], [33.6, 127.8, 24], [200, -140, 800], [-300, 385, 0], [40, 200, 1310], [2.2, -36, 5]]) {
      const at = new THREE.Vector3(...q);
      expect(b.nearest(at), q.join(',')).toBeCloseTo(near(at), 1);
    }
  });

  it('the runtime reaches no generator', () => {
    const reached = reachedBy('levels/neuron/runtime.js');
    expect(reached).toContain('kit/neuronView.js');
    for (const g of GENERATORS) expect(reached, g).not.toContain(g);
  });
});
