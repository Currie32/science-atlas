// Guards figures.js: FIG is an exact copy of knowledge/figures/body.json and every figure names a source.
import { describe, it, expect, vi } from 'vitest';
import { FIG } from '../body.js';
import BODY from '../../../../knowledge/figures/body.json';

vi.setConfig({ testTimeout: 60000 });   // (many tests here read the body's field thousands of times, 2 to 14 s each: under a parallel load the slower ones passed the default 5 s, 17, 23 and 24 Dec 2026)

describe('body figures', () => {
  it('FIG in body.js is an exact copy of knowledge/figures/body.json', () => {
    for (const g of [...BODY.figures, ...BODY.noSource]) expect(FIG[g.id], g.id).toBe(g.value);
    for (const k of Object.keys(FIG)) expect([...BODY.figures, ...BODY.noSource].some(g => g.id === k), k).toBe(true);
  });
  it('every figure names a source, or says it has none', () => {
    for (const g of BODY.figures) expect(g.source, g.id).toBeTruthy();
    for (const g of BODY.noSource) expect(g.noSource, g.id).toBe(true);
  });
});
