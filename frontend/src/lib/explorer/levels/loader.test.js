import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import * as registry from '../registry.js';
import '../places/index.js';
import { createRng } from '../rng.js';
import * as kit from '../kit/index.js';
import { stateAt } from '../timeline.js';
import LEVELS from './levels.json';
import { loadLevelsForNode, levelFiles } from './node.js';
import { loadLevel, releaseLevel, isReady, isLoaded, setLevelSource } from './loader.js';

const place = () => registry.get('hippocampus');
const ctx = () => ({ THREE, rng: createRng('hippocampus'), kit, layer: null });
const nodeSource = {
  manifest: async id => (await levelFiles(id)).manifestText,
  data: async id => (await levelFiles(id)).data,
  inflate: undefined,
};

describe('level loader', () => {
  it('registers the packaged level with everything the registry needs, and no build() until it is loaded', () => {
    expect(place().pkg).toEqual({ dir: LEVELS.levels.hippocampus.dir, hash: LEVELS.levels.hippocampus.hash });
    expect(registry.validate()).toEqual([]);
    expect(registry.path('neurons')).toEqual(['body', 'brain', 'hippocampus', 'neurons']);
  });

  it('keeps the places in the order they were registered when the cell membrane and the AMPA receptor were built in the page', () => {
    expect(registry.all().map(p => p.id).slice(-4)).toEqual(['synapse', 'actionPotential', 'membrane', 'ampa']);
    for (const id of ['membrane', 'ampa']) expect(registry.get(id).pkg, id).toEqual({ dir: LEVELS.levels[id].dir, hash: LEVELS.levels[id].hash });
  });

  it('loads the hippocampus in Node (no Worker) and builds it through the runtime', async () => {
    await loadLevelsForNode();
    expect(isReady('hippocampus')).toBe(true);
    expect(isLoaded('hippocampus')).toBe(true);
    const b = place().build(ctx());
    expect(b.parts.length).toBe(24);
    expect(b.parts.map(p => p.id).slice(0, 4)).toEqual(['head', 'body', 'tail', 'fimbria']);
    let meshes = 0, tris = 0;
    b.root.traverse(o => { if (o.isMesh) { meshes++; tris += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3; } });
    expect(meshes).toBeGreaterThan(40);
    expect(tris).toBeGreaterThan(150000);
    for (const p of b.parts) for (const o of p.objects) expect(o.isObject3D, p.id).toBe(true);
    expect(b.look).toBe('nissl');
    b.setLook('natural'); expect(b.look).toBe('natural');
    for (const t of [0, 7, 15, 20, 27]) b.update(t, 0.016, stateAt(place().timeline, t));
    expect(typeof place().animated).toBe('boolean');
  }, 60000);

  it('a second build shares the decoded arrays (no copies) and does not change them', async () => {
    const a = place().build(ctx()), c = place().build(ctx());
    const pos = o => { let g; o.root.traverse(m => { if (!g && m.isMesh && m.geometry.attributes.position) g = m.geometry.attributes.position.array; }); return g; };
    expect(pos(a)).toBe(pos(c));
  }, 60000);

  it('releaseLevel forgets the data and unsets build(); loading again brings it back', async () => {
    releaseLevel('hippocampus');
    expect(isReady('hippocampus')).toBe(false);
    expect(isLoaded('hippocampus')).toBe(false);
    expect(place().build).toBeUndefined();
    const p1 = loadLevel('hippocampus'), p2 = loadLevel('hippocampus');
    expect(p2).toBe(p1);   // concurrent calls share one load
    await p1;
    expect(isReady('hippocampus')).toBe(true);
    registry.register({ id: 'madeUp', build: () => ({}) });   // a made-up level built in the page (no package)
    releaseLevel('madeUp');   // a code level is left alone
    expect(isReady('madeUp')).toBe(true);
    await loadLevel('madeUp');
  }, 60000);

  it('rejects a manifest whose hash is not the one in levels.json, and a page served instead of a file', async () => {
    releaseLevel('hippocampus');
    const real = await levelFiles('hippocampus');
    try {
      setLevelSource({ ...nodeSource, inflate: undefined, manifest: async () => real.manifestText.replace(/"hash":"[0-9a-f]{10}"/, '"hash":"0000000000"') });
      await expect(loadLevel('hippocampus')).rejects.toThrow(/out of date/);
      expect(isReady('hippocampus')).toBe(false);
      setLevelSource({ ...nodeSource, manifest: async () => '<!doctype html><html><body>Not found</body></html>' });
      await expect(loadLevel('hippocampus')).rejects.toThrow(/web page/);
      await expect(loadLevel('nowhere')).rejects.toThrow(/no level/);
    } finally { await loadLevelsForNode(); }
    expect(isReady('hippocampus')).toBe(true);
  }, 60000);
});
