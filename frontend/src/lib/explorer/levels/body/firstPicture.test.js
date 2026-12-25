// The first picture of the body (step perf-5): the still that index.html shows before the script has run. It must be of the body as it is
// baked now: after a step that changes how the body looks, make it again (the failure names the command). Reads committed files only.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sourceOf, MAKE_COMMAND } from '../../../../../scripts/first-picture-lib.mjs';
import { headScript, pictureCss } from '../../../../../scripts/first-picture-plugin.mjs';
import { STAGE_BG } from '../../pageLayout.js';
import LEVELS from '../levels.json';
import RUNTIME from './runtime.js?raw';
import DATA from '../../../../assets/first-body.json';

const stale = `the first picture of the body is out of date: run "${MAKE_COMMAND}" (in frontend/) and commit src/assets/first-body.*`;

describe('the first picture of the body', () => {
  it('was made from the baked body package, the default view, the materials and the background as they are now', () => {
    expect(DATA.source, stale).toEqual(sourceOf(LEVELS, RUNTIME, STAGE_BG));
  });

  it('is the committed picture the box describes, under 40 KB, and holds the whole body', () => {
    const bytes = readFileSync(new URL('../../../../assets/first-body.webp', import.meta.url));
    expect(bytes.toString('ascii', 0, 4)).toBe('RIFF');
    expect(bytes.length, stale).toBe(DATA.image.bytes);
    expect(bytes.length).toBeLessThan(40 * 1024);
    expect(DATA.image.height).toBeGreaterThan(1400);
    expect(DATA.image.width / DATA.image.height).toBeCloseTo(DATA.box.width / DATA.box.height, 3);
    // the body is 175.6 cm tall and seen a little from the front: the picture's height in cm is about that, inside the view
    expect(DATA.box.height).toBeGreaterThan(170); expect(DATA.box.height).toBeLessThan(190);
    expect(DATA.box.y).toBeLessThan(DATA.view.visibleCm / 2);
    expect(DATA.box.y - DATA.box.height).toBeGreaterThan(-DATA.view.visibleCm / 2);
  });

  // the head script decides before the first paint whether the visit opens on the body
  const shows = hash => {
    const classes = new Set(), head = [];
    const doc = { documentElement: { classList: { add: c => classes.add(c), remove: c => classes.delete(c) } }, createElement: () => ({ setAttribute() {} }), head: { appendChild: e => head.push(e) }, getElementById: () => null };
    new Function('location', 'document', 'addEventListener', headScript('/x.webp'))({ hash }, doc, () => {});
    expect(head.length).toBe(classes.has('bx-first-on') ? 1 : 0);   // and only then is the picture fetched
    return classes.has('bx-first-on');
  };
  it('shows on a visit that opens on the body and on no other', () => {
    for (const h of ['', '#', '#body']) expect(shows(h), h).toBe(true);
    for (const h of ['#brain', '#neuron', '#neuron&tour=2', '#body&tour=2', '#nothing-like-this']) expect(shows(h), h).toBe(false);
  });

  it('is placed by the numbers of its box, not by numbers typed again', () => {
    const css = pictureCss(DATA);
    for (const v of [DATA.box.x, DATA.box.y, DATA.box.width, DATA.box.height, DATA.view.visibleCm, DATA.view.fitWidthCm]) expect(css).toContain(String(v));
  });
});
