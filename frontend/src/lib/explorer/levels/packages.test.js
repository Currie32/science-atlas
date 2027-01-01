// Every level is a ready file, and no file grows without a word (plans/performance/instant-levels.md, step 6; perf-13). Reads the
// registry and levels.json only, so it is fast.
import { describe, it, expect } from 'vitest';
import * as registry from '../registry.js';
import '../places/index.js';
import LEVELS from './levels.json';

// A limit for each level's data and manifest together, in KB (1,000 bytes): the size of perf-15 (27 December 2026) and about a tenth more
// ("neuron" and "neuronCell": perf-16, 28 December, the branch tubes sent as their lines), and never over MOST. A level that needs more says why in its step's plan and moves its number here.
const MOST = 2700;
const LIMIT = {
  actionPotential: 198, ampa: 103, body: 395, brain: 890, chromatin: 625, dendrite: 45, dna: 100, hippocampus: 1180, membrane: 190,
  mitochondrion: 830, mitralValve: 1860, neuron: 540, neuronCell: 2120, neurons: 140, nucleosome: 930, nucleus: 950, synapse: 745, transport: 500,
};

describe('every level is a ready file', () => {
  it('has a package and no build() of its own until it is loaded', () => {
    expect(registry.all().length).toBeGreaterThan(0);
    for (const p of registry.all()) {
      expect(p.pkg, `${p.id} has no package: it would be built in the page`).toBeDefined();
      expect(p.build, `${p.id} has a build() in the page's script`).toBeUndefined();
    }
  });
  it('stays under its size limit', () => {
    expect(Object.keys(LIMIT).sort()).toEqual(registry.all().map(p => p.id).sort());
    for (const p of registry.all()) {
      const { data, manifest } = LEVELS.levels[p.id].bytes;
      expect(LIMIT[p.id], p.id).toBeLessThanOrEqual(MOST);
      expect((data + manifest) / 1000, `${p.id}: data and manifest, KB`).toBeLessThanOrEqual(LIMIT[p.id]);
    }
  });
});
