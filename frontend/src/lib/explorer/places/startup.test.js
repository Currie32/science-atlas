// What the page does when it loads (plans/performance/first-load.md): no clock, so a busy machine cannot make these fail.
import { describe, it, expect, vi } from 'vitest';

const calls = vi.hoisted(() => ({ bodyFrame: 0, ca1: 0, growCA1: 0, layoutCell: 0, mitoModel: 0, makeNisslStages: 0, makeCrowd: 0, sdfGeometry: 0 }));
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
vi.mock('../kit/cell/organelles/nissl.js', counted(['makeNisslStages']));
vi.mock('../kit/cell/organelles/crowd.js', counted(['makeCrowd']));
vi.mock('../kit/sdf.js', counted(['sdfGeometry']));
const NEURON = ['ca1', 'growCA1', 'layoutCell', 'mitoModel', 'makeNisslStages', 'makeCrowd', 'sdfGeometry'];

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
    // made a stage at a time, as the engine does it in idle moments one level away
    const prepare = registry.get('neuronCell').prepare;
    let stages = 1;
    while (!prepare()) stages++;
    expect(stages).toBeGreaterThan(4);
    for (const n of NEURON.filter(x => x !== 'growCA1')) expect(calls[n], n).toBeGreaterThan(0);   // the counters are wired (growCA1 is called inside its own module)
    const once = { ...calls };
    expect(prepare()).toBe(true);   // made once and kept
    const { neuronCellData } = await import('./neuronCell.js');
    expect(neuronCellData()).toBe(neuronCellData());
    expect(calls).toEqual(once);
  });
  it('has made the cell body\'s surface in its stages, so building "Inside a neuron" does not mesh it (step perf-6)', { timeout: 120000 }, async () => {
    await import('./index.js');
    const registry = await import('../registry.js'), place = registry.get('neuronCell');
    while (!place.prepare()) { /* the stages left */ }
    const meshed = calls.sdfGeometry;
    expect(meshed).toBeGreaterThan(0);
    place.build();
    expect(calls.sdfGeometry).toBe(meshed);
  });
  it('opens on the body when the address names no place (owner, 24 December 2026)', { timeout: 120000 }, async () => {
    const { START_PLACE } = await import('../engine.js');
    const registry = await import('../registry.js');
    expect(START_PLACE).toBe('body');
    expect(registry.get(START_PLACE)).toBeDefined();
  });
});
