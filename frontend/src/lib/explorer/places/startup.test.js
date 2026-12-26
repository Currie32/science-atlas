// What the page does when it loads (plans/performance/first-load.md): no clock, so a busy machine cannot make these fail.
import { describe, it, expect, vi } from 'vitest';

const calls = vi.hoisted(() => ({ bodyFrame: 0, ca1: 0, growCA1: 0, layoutCell: 0, mitoModel: 0, makeNisslStages: 0, makeNissl: 0, makeCrowd: 0, sdfGeometry: 0, cachedCable: 0, simulateCable: 0 }));
// the real module with these exports counted
const counted = vi.hoisted(() => (names, rename = {}) => async importOriginal => {
  const real = await importOriginal(), out = { ...real };
  for (const n of names) out[n] = (...args) => { calls[rename[n] || n]++; return real[n](...args); };
  return out;
});
// counts every call of bodyFrame, whoever imports it (kit/body.js re-exports it from here)
vi.mock('../kit/body/index.js', async importOriginal => {
  const real = await importOriginal();
  return { ...real, bodyFrame: (...args) => { calls.bodyFrame++; return real.bodyFrame(...args); } };
});

vi.mock('../kit/pyramidal.js', counted(['ca1', 'growCA1']));
vi.mock('../kit/cell/layout.js', counted(['layoutCell']));
vi.mock('../kit/mitochondrion.js', counted(['mitoModel']));
vi.mock('../kit/cell/organelles/nissl.js', counted(['makeNisslStages', 'makeNissl']));
vi.mock('../kit/cell/organelles/crowd.js', counted(['makeCrowd']));
vi.mock('../kit/sdf.js', counted(['sdfGeometry']));
vi.mock('../models/hh.js', counted(['cachedCable', 'simulateCable']));
const NEURON = ['ca1', 'growCA1', 'layoutCell', 'mitoModel', 'makeNissl', 'makeNisslStages', 'makeCrowd', 'sdfGeometry'];

describe('start-up', () => {
  it('loads every place without building the body outline (step perf-2)', { timeout: 120000 }, async () => {
    await import('./index.js');
    expect(calls.bodyFrame).toBe(0);
    const registry = await import('../registry.js');
    // the brain's place in the body, without the outline: the number it was when bodyFrame() gave it, bit for bit
    const { bodyFrame, brainAnchor, brainBox } = await import('../kit/body.js');
    const anchor = brainAnchor({ brain: brainBox() });
    expect(anchor).toEqual([0.685381399999999, 168.71836728, 0]);
    expect(registry.get('brain').anchor.at).toEqual(anchor);
    const frame = bodyFrame();   // the counter is wired: this call is counted
    expect(calls.bodyFrame).toBe(1);
    expect(brainBox()).toEqual(frame.brain);
    expect(anchor).toEqual(brainAnchor(frame));
  });
  it('loads every place without growing a neuron or laying out its inside (step perf-3)', { timeout: 120000 }, async () => {
    await import('./index.js');
    for (const n of NEURON) expect(calls[n], n).toBe(0);
    const registry = await import('../registry.js');
    // the synapse is a ready file too (step perf-10)
    expect(registry.get('synapse').pkg).toBeDefined();
    expect(registry.get('synapse').build).toBeUndefined();
    // "Inside a neuron" is a ready file (step perf-8): the page builds nothing of it and makes nothing ahead of time
    const place = registry.get('neuronCell');
    expect(place.pkg).toBeDefined();
    expect(place.build).toBeUndefined();
    expect(place.prepare).toBeUndefined();
    // the counters are wired: the generator (run by the bake and the tests only) is counted
    const { neuronCellData } = await import('../kit/cells/ca1Inside.js');
    neuronCellData();
    for (const n of NEURON.filter(x => x !== 'growCA1' && x !== 'makeNisslStages' && x !== 'sdfGeometry')) expect(calls[n], n).toBeGreaterThan(0);
    const once = { ...calls };
    expect(neuronCellData()).toBe(neuronCellData());
    expect(calls).toEqual(once);
  });
  it('loads every place without solving the Hodgkin-Huxley cable (step perf-11)', { timeout: 120000 }, async () => {
    await import('./index.js');
    expect(calls.cachedCable).toBe(0);
    expect(calls.simulateCable).toBe(0);
    const registry = await import('../registry.js');
    // "Action potential" is a ready file: its cable comes solved in the package
    expect(registry.get('actionPotential').pkg).toBeDefined();
    expect(registry.get('actionPotential').build).toBeUndefined();
    // the counter is wired: the bake's cable is counted
    const { cable } = await import('../levels/actionPotential/bake.js');
    cable();
    expect(calls.cachedCable).toBe(1);
  });
  it('opens on the body when the address names no place (owner, 24 December 2026)', { timeout: 120000 }, async () => {
    const { START_PLACE } = await import('../engine.js');
    const registry = await import('../registry.js');
    expect(START_PLACE).toBe('body');
    expect(registry.get(START_PLACE)).toBeDefined();
  });
});
