// What the site shows with diseases switched off (diseases.js): no disease word is left in any place, step, label, legend or part.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import LEVELS from './levels/levels.json';
import { SHOW_DISEASES, hideInPlace, hideInPart, stepTitle } from './diseases.js';
import { getSource, cardLinks, steps } from '../../knowledge/index.js';

const WORDS = /alzheimer|amyloid|tangle|neurodegen|tauopath|dementia|plaque|stroke/i;
const AD_PARTS = { synapse: ['nmdaIn', 'abeta'], transport: ['ptau', 'phf'] };   // built in the disease layer only
const ids = Object.keys(LEVELS.levels);
const placeOf = id => hideInPlace({ ...structuredClone(LEVELS.levels[id].place), id });
const rawParts = id => {
  const f = resolve(import.meta.dirname, '../../../public/explorer/levels', LEVELS.levels[id].dir, 'manifest.json');
  expect(existsSync(f), `${f} is baked`).toBe(true);
  return JSON.parse(readFileSync(f, 'utf8')).parts.filter(p => !AD_PARTS[id]?.includes(p.id));
};
const partsOf = id => rawParts(id).map(p => hideInPart(id, p));
const citesShown = s => (s || []).map(x => `${getSource(x.id)?.title || ''} ${x.note || ''}`);

describe('diseases off the site', () => {
  it('is switched off, and the data is still there', () => {
    expect(SHOW_DISEASES).toBe(false);
    expect(ids.filter(id => LEVELS.levels[id].place.layers)).toEqual(expect.arrayContaining(['synapse', 'mitochondrion', 'nucleus', 'transport']));
    expect(cardLinks('brain', null, 'brain').diseases.length).toBeGreaterThan(0);
  });
  it.each(ids)('%s: no layer bar and no disease words', id => {
    const p = placeOf(id), steps = p.timeline?.steps || [];
    expect(p.layers).toBeUndefined();
    const shown = [p.name, p.text, p.what, ...(p.legend?.items || []).map(i => i[1]), ...citesShown(p.sources)];
    for (const s of steps) {
      expect(s.ad).toBeUndefined();
      shown.push(s.title, s.text, ...(s.labels || []).filter(l => l.layer !== 'alzheimers').map(l => l.text), ...citesShown(s.sources));
      expect(s.sources?.length ?? 1, `${s.id} keeps a source`).toBeGreaterThan(0);
    }
    for (const q of partsOf(id)) { shown.push(q.name, q.text, ...citesShown(q.sources)); }
    expect(shown.filter(t => t && WORDS.test(t))).toEqual([]);
  });
  it('the links from stop to stop name no disease', () => {
    expect(Object.entries(steps).map(([id, s]) => stepTitle(id, s.title)).filter(t => WORDS.test(t))).toEqual([]);
  });
  it('keeps every label of a step in its place: their pins count them', () => {
    for (const id of ids) {
      const before = LEVELS.levels[id].place.timeline?.steps || [], after = placeOf(id).timeline?.steps || [];
      expect(after.map(s => (s.labels || []).length)).toEqual(before.map(s => (s.labels || []).length));
    }
  });
  it('keeps a source on every part that had one, and changes nothing the second time', () => {
    for (const id of ids) for (const q of partsOf(id)) expect(hideInPart(id, structuredClone(q))).toEqual(q);
    const raw = ids.flatMap(id => rawParts(id).filter(p => p.sources?.length).map(p => [id, p]));
    for (const [id, p] of raw) expect(hideInPart(id, structuredClone(p)).sources.length, `${id}/${p.id}`).toBeGreaterThan(0);
    const p = placeOf('hippocampus');
    expect(hideInPlace(structuredClone(p))).toEqual(p);
  });
});
