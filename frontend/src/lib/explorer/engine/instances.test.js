// A place built in the page that makes its data in stages (place.prepare, step perf-3): the engine makes it in idle moments from one
// level away, and holds a zoom in "Loading" when it is clicked before that has finished. No WebGL, no clock.
import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import * as registry from '../registry.js';
import { createInstances } from './instances.js';
import { createTransitions } from './transitions.js';

function make(stages) {
  let left = stages, calls = 0;
  const place = { id: 'child', parent: 'top', build: () => ({}), prepare: () => { calls++; return --left <= 0; }, prepared: () => left <= 0 };
  registry.register({ id: 'top', build: () => ({}) });
  registry.register(place);
  const emitted = [], c = { current: { id: 'top' }, ask: 1, loading: null, emit: () => emitted.push(c.loading) };
  createInstances(c);
  return { c, place, emitted, count: () => calls };
}
const until = async done => { for (let k = 0; k < 500 && !done(); k++) await new Promise(r => setTimeout(r, 5)); };

describe('a place made in stages', () => {
  it('holds the first zoom in "Loading" until it is made, then carries on', async () => {
    const { c, place, emitted, count } = make(3);
    let resumed = 0;
    expect(c.whenReady('child', () => { resumed++; })).toBe(false);
    expect(c.loading).toBe('child');
    expect(count()).toBe(0);   // nothing is done in the caller's own task
    await until(() => resumed);
    expect(resumed).toBe(1);
    expect(count()).toBe(3);
    expect(place.prepared()).toBe(true);
    expect(c.loading).toBe(null);
    expect(emitted[0]).toBe('child');
    expect(c.whenReady('child', () => {})).toBe(true);
  });
  it('does not hold the first place of a visit', () => {
    const { c, count } = make(3);
    c.current = null;
    expect(c.whenReady('child', () => {})).toBe(true);
    expect(count()).toBe(0);
  });
  it('drops the move when the reader has asked for something else, keeping the data', async () => {
    const { c, place } = make(2);
    let resumed = 0;
    c.whenReady('child', () => { resumed++; });
    c.ask = 2;
    await until(() => place.prepared() && !c.loading);
    expect(resumed).toBe(0);
  });
  it('is made a stage at a time in idle moments from one level away', async () => {
    const { c, place, count } = make(4);
    c.prefetch();
    await until(() => place.prepared());
    expect(count()).toBe(4);
  });
});

// warmUp compiles the variant the cross-fade needs against a tiny target of the same kind, not the full-size ones (step mob-3)
describe('warmUp', () => {
  it('compiles for a tiny target of the same type, samples and depth, and for the screen; no full-size target is made', () => {
    let target = 'screen';
    const compiled = [];
    const renderer = { getRenderTarget: () => null, setRenderTarget: t => { target = t; }, compileAsync: vi.fn(async () => { compiled.push(target); }), getPixelRatio: () => 2 };
    const c = { renderer, camera: {}, camera2: {}, controls: {}, tip: {}, size: { w: 412, h: 915 }, rtA: null, rtB: null, invalidate() {} };
    createTransitions(c);
    createInstances(c);
    const inst = { scene: {} };
    c.warmUp(inst);
    c.warmUp(inst);   // once
    expect(compiled.length).toBe(2);
    const warm = compiled[0];
    expect(warm).toBeInstanceOf(THREE.WebGLRenderTarget);
    expect(warm.width).toBeLessThanOrEqual(8); expect(warm.height).toBeLessThanOrEqual(8);
    expect(warm.samples).toBe(4);
    expect(warm.texture.type).toBe(THREE.HalfFloatType);
    expect(warm.depthBuffer).toBe(true);
    expect(compiled[1]).toBeNull();   // the screen
    expect(c.rtA).toBeNull(); expect(c.rtB).toBeNull();
    c.ensureRT();
    expect(c.rtA.samples).toBe(warm.samples);
    expect(c.rtA.texture.type).toBe(warm.texture.type);
    expect(c.rtA.depthBuffer).toBe(warm.depthBuffer);
    let freed = 0;
    warm.addEventListener('dispose', () => freed++);
    c.disposeTransitions();
    expect(freed).toBe(1);
  });
});

describe('a place that asks for a frame (step mob-6)', () => {
  it('hands build a redraw that asks the engine for a frame, and does nothing once the engine is gone', () => {
    let redraw = null;
    registry.register({ id: 'asker', parent: 'top', anchor: { at: [0, 0, 0] }, build: ctx => { redraw = ctx.redraw; return { root: new THREE.Group(), parts: [] }; } });
    let frames = 0;
    const c = { current: { id: 'asker' }, cache: new Map(), lookById: new Map(), invalidate: () => { frames++; } };
    createInstances(c);
    c.getInstance('asker');
    expect(typeof redraw).toBe('function');
    redraw(); expect(frames).toBe(1);
    c.disposed = true; redraw(); expect(frames).toBe(1);
  });
});
