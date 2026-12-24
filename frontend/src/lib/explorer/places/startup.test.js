// What the page does when it loads (plans/performance/first-load.md): no clock, so a busy machine cannot make these fail.
import { describe, it, expect, vi } from 'vitest';

const calls = vi.hoisted(() => ({ bodyFrame: 0 }));
// counts every call of bodyFrame, whoever imports it (kit/body.js re-exports it from here)
vi.mock('../kit/body/index.js', async importOriginal => {
  const real = await importOriginal();
  return { ...real, bodyFrame: (...args) => { calls.bodyFrame++; return real.bodyFrame(...args); } };
});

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
  it('opens on the body when the address names no place (owner, 24 December 2026)', { timeout: 120000 }, async () => {
    const { START_PLACE } = await import('../engine.js');
    const registry = await import('../registry.js');
    expect(START_PLACE).toBe('body');
    expect(registry.get(START_PLACE)).toBeDefined();
  });
});
