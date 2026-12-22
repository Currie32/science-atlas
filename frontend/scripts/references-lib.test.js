// @vitest-environment node
// Step 6s33: the reference list (src/knowledge/references/body-photos.json) is consistent with the sources and the shoot views, and the
// figure-finding helpers read the formats the PMC full text and the Open Access bucket listing really have.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { readList, parseFigures, parseListing, pickImage, findImage, fetchRead, matchRegions } from './references-lib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const list = readList();
const sources = JSON.parse(readFileSync(join(HERE, '..', 'src', 'knowledge', 'sources.json'), 'utf8'));
const shootViews = new Set([...readFileSync(join(HERE, 'shoot-body.mjs'), 'utf8').matchAll(/(?:^|[ ,{])([a-zA-Z0-9]+): \[\[/gm)].map(m => m[1]));

describe('the reference list', () => {
  it('has unique ids, a known region and view, a Crossref-checked source and a shoot view that exists', () => {
    const ids = new Set();
    for (const e of list.entries) {
      expect(ids.has(e.id), `${e.id} twice`).toBe(false); ids.add(e.id);
      expect(list.regions, e.id).toContain(e.region);
      expect(['front', 'back', 'left', 'right', 'three-quarter', 'above', 'below'], e.id).toContain(e.view);
      expect(sources[e.source], `${e.id}: source ${e.source}`).toBeTruthy();
      expect(sources[e.source].verified, e.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.pmcid, e.id).toMatch(/^PMC\d+$/);
      expect(shootViews.has(e.shootView), `${e.id}: view ${e.shootView}`).toBe(true);
      for (const k of ['figure', 'who', 'licence', 'lookFor']) expect(e[k], `${e.id}.${k}`).toBeTruthy();
      for (const r of e.alsoShows || []) expect(list.regions, `${e.id} also shows ${r}`).toContain(r);
      if (e.crop) { expect(e.crop.length).toBe(4); expect(e.crop[0] + e.crop[2]).toBeLessThanOrEqual(1.0001); expect(e.crop[1] + e.crop[3]).toBeLessThanOrEqual(1.0001); }
    }
  });
  it('groups every shoot-body view into a region, and only views that exist', () => {
    const grouped = new Set(Object.values(list.viewRegions).flat());
    for (const v of grouped) expect(shootViews.has(v), `viewRegions names ${v}`).toBe(true);
    for (const v of shootViews) expect(grouped.has(v), `view ${v} is in no region`).toBe(true);
    for (const r of Object.keys(list.viewRegions)) expect(list.regions).toContain(r);
  });
  it('has at least two entries for the whole body, the face, the hand and the belly', () => {
    for (const r of ['whole body', 'head and face', 'wrist and hand', 'belly']) expect(list.entries.filter(e => e.region === r).length, r).toBeGreaterThanOrEqual(2);
  });
});

describe('--regions= names', () => {
  it('takes a name or its slug, any case', () => {
    expect(matchRegions(['head and face', 'head-and-face', 'Head-And-Face', 'WRIST AND HAND', 'belly'], list.regions))
      .toEqual(['head and face', 'head and face', 'head and face', 'wrist and hand', 'belly']);
    for (const r of list.regions) expect(matchRegions([r.replace(/ /g, '-')], list.regions)).toEqual([r]);
  });
  it('refuses a name that matches no region, listing the valid ones', () => {
    expect(() => matchRegions(['belly', 'nosuch'], list.regions)).toThrow(/no region "nosuch".*head and face.*whole body/);
    expect(() => matchRegions(['head'], list.regions)).toThrow(/no region "head"/);
  });
});

describe('finding a figure', () => {
  const xml = `<fig id="F1"><label>Fig. 1.</label><caption><p>a</p></caption><graphic xlink:href="x-g001.jpg"/></fig>
    <fig id="F2"><label>Figure 2</label><graphic mimetype="image" xlink:href="x-g002"/></fig><fig id="F3"><caption>no label</caption><graphic xlink:href="z.jpg"/></fig>`;
  it('reads the figures of a full text: the number from the label, the file name from the graphic', () => {
    expect(parseFigures(xml)).toEqual([{ num: '1', label: 'Fig. 1.', href: 'x-g001.jpg' }, { num: '2', label: 'Figure 2', href: 'x-g002' }]);
  });
  const listing = parseListing(`<ListBucketResult><Contents><Key>PMC1.1/PMC1.1.xml</Key><Size>10</Size></Contents><Contents><Key>PMC1.1/x-g001.webp</Key><Size>20</Size></Contents><Contents><Key>PMC1.1/x-g002.jpg</Key><Size>30</Size></Contents></ListBucketResult>`);
  it('reads the bucket listing and matches a file name with or without its extension, or with another image extension', () => {
    expect(listing.map(k => k.size)).toEqual([10, 20, 30]);
    expect(pickImage(listing, 'x-g002.jpg').key).toBe('PMC1.1/x-g002.jpg');
    expect(pickImage(listing, 'x-g002').key).toBe('PMC1.1/x-g002.jpg');
    expect(pickImage(listing, 'x-g001.jpg').key).toBe('PMC1.1/x-g001.webp');
    expect(pickImage(listing, 'x-g003.jpg')).toBeNull();
  });
  it('says why an author manuscript (no images in the dataset) cannot be fetched', async () => {
    const fake = async url => ({ ok: true, text: async () => (url.includes('s3.amazonaws') ? '<ListBucketResult><Contents><Key>PMC2.1/PMC2.1.xml</Key><Size>1</Size></Contents></ListBucketResult>' : xml) });
    await expect(findImage({ pmcid: 'PMC2', figure: '2' }, fake)).rejects.toThrow(/author manuscript/);
    await expect(findImage({ pmcid: 'PMC2', figure: '9' }, fake)).rejects.toThrow(/figure 9 is not in the article XML/);
  });
});

describe('the time limit on a network call (h8)', () => {
  it('fails a call that never answers, and a body that never ends, naming the host', async () => {
    const server = createServer((req, res) => { if (req.url === '/body') res.write('half'); });   // never ends; /head never answers at all
    await new Promise(ok => server.listen(0, '127.0.0.1', ok));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      for (const path of ['/head', '/body']) await expect(fetchRead(base + path, r => r.text(), fetch, 200)).rejects.toThrow(/127\.0\.0\.1:\d+: no answer within 0\.2 s/);
    } finally { server.closeAllConnections(); server.close(); }
  });
  it('gives every call a signal, and keeps the status message', async () => {
    const seen = [];
    await expect(fetchRead('https://host.example/x', r => r.text(), async (url, o) => { seen.push(o.signal); return { ok: false, status: 500 }; })).rejects.toThrow('host.example 500');
    expect(seen[0]).toBeInstanceOf(AbortSignal);
  });
});
