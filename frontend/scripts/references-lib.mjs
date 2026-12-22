// Shared by fetch-references.mjs and compare-references.mjs (step 6s33): the reference list, where fetched figures live,
// and how a figure's image is found from its PMC id and figure number.
//
// Route (the cloud's PMC article pages answer with a captcha, so they are not used):
//   1. the article's full-text XML gives each figure's label and file name: Europe PMC (www.ebi.ac.uk), else NCBI eutils;
//   2. the image comes from the PMC Open Access dataset on AWS (pmc-oa-opendata.s3.amazonaws.com/<PMCID>.<version>/<file>).
//      Author manuscripts and some other records are in the dataset as text and XML only, with no images: those entries fail with a reason.
// Nothing fetched is ever committed: the files go to <checks>/refs/ (git-ignored).
import { readFileSync, mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checksDir } from './checks-dir.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const LIST_PATH = resolve(HERE, '..', 'src', 'knowledge', 'references', 'body-photos.json');
export const refsDir = () => join(checksDir(), 'refs');
export const readList = (path = LIST_PATH) => JSON.parse(readFileSync(path, 'utf8'));
export const S3 = 'https://pmc-oa-opendata.s3.amazonaws.com';

const regionKey = s => s.trim().toLowerCase().replace(/[\s-]+/g, '-');
/** The region names of the list that --regions= asks for. Each is a name ("head and face") or its slug ("head-and-face"), any case. A name that matches no region throws, listing the valid ones. */
export function matchRegions(wanted, regions) {
  return wanted.map(w => {
    const hit = regions.find(r => regionKey(r) === regionKey(w));
    if (!hit) throw new Error(`no region "${w}". The regions are: ${regions.join(', ')} (or a slug, spaces as "-")`);
    return hit;
  });
}

/** The figures of a PMC full-text XML: [{ num, label, href }]. num is the first number in the label (a figure number, not a panel). */
export function parseFigures(xml) {
  const out = [];
  for (const m of xml.matchAll(/<fig\b[\s\S]*?<\/fig>/g)) {
    const label = (m[0].match(/<label>([\s\S]*?)<\/label>/) || [])[1]?.replace(/<[^>]+>/g, '').trim();
    const href = (m[0].match(/<graphic\b[^>]*?href="([^"]*)"/) || [])[1];
    const num = (label || '').match(/\d+/)?.[0];
    if (num && href) out.push({ num, label, href });
  }
  return out;
}

/** The keys (file names) in the dataset under one PMCID, from the bucket listing: [{ key, size }]. */
export function parseListing(xml) {
  return [...xml.matchAll(/<Key>([^<]*)<\/Key>[\s\S]*?<Size>(\d+)<\/Size>/g)].map(m => ({ key: m[1], size: +m[2] }));
}

/** The dataset key of a figure's image: the one in the listing whose file name is the XML's href (with or without extension). */
export function pickImage(listing, href) {
  const stem = href.replace(/\.[A-Za-z0-9]{3,4}$/, '');
  const hit = listing.filter(k => /\.(jpe?g|png|gif|webp)$/i.test(k.key)).filter(k => k.key.split('/').pop().replace(/\.[^.]+$/, '') === stem);
  return hit.length ? hit[hit.length - 1] : null; // the newest version sorts last
}

export const TIME_LIMIT_MS = 60_000;

/** One network read, `read(response)`, under a time limit that covers the headers and the body's download (step h8): a stuck host fails with its name and the limit, so a run goes on. */
export async function fetchRead(url, read, fetchImpl = fetch, limit = TIME_LIMIT_MS) {
  const host = new URL(url).host;
  try {
    const r = await fetchImpl(url, { signal: AbortSignal.timeout(limit) });
    if (!r.ok) throw new Error(`${host} ${r.status}`);
    return await read(r);
  } catch (e) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') throw new Error(`${host}: no answer within ${limit / 1000} s`);
    throw e;
  }
}
const getText = (url, fetchImpl) => fetchRead(url, r => r.text(), fetchImpl);

/** The full-text XML of a PMC article: Europe PMC first, then eutils. */
export async function articleXml(pmcid, fetchImpl = fetch) {
  const why = [];
  for (const url of [
    `https://www.ebi.ac.uk/europepmc/webservices/rest/${pmcid}/fullTextXML`,
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=${pmcid.replace(/^PMC/, '')}`,
  ]) {
    try {
      const t = await getText(url, fetchImpl);
      if (parseFigures(t).length) return t;
      why.push(`${new URL(url).host}: no figures in the XML`);
    } catch (e) { why.push(e.message); }
  }
  throw new Error(`no full text (${why.join('; ')})`);
}

/** Where the image of an entry is: { key, size, url }, or throws with the reason. */
export async function findImage(entry, fetchImpl = fetch) {
  const xml = await articleXml(entry.pmcid, fetchImpl);
  const fig = parseFigures(xml).find(f => f.num === String(entry.figure));
  if (!fig) throw new Error(`figure ${entry.figure} is not in the article XML`);
  const listing = parseListing(await getText(`${S3}/?list-type=2&prefix=${entry.pmcid}.`, fetchImpl));
  const hit = pickImage(listing, fig.href);
  if (!hit) throw new Error(`${fig.href} is not in the Open Access dataset (${listing.length ? 'the record has no images: an author manuscript or a non-OA paper' : 'the paper is not in the dataset'})`);
  return { ...hit, url: `${S3}/${hit.key}` };
}

/** The local file of an entry once fetched (any extension), or null. */
export function localFile(id, dir = refsDir()) {
  for (const ext of ['jpg', 'jpeg', 'png', 'gif', 'webp']) { const p = join(dir, `${id}.${ext}`); if (existsSync(p)) return p; }
  return null;
}

export function saveRef(id, key, bytes, dir = refsDir()) {
  mkdirSync(dir, { recursive: true });
  const ext = (key.match(/\.(jpe?g|png|gif|webp)$/i)?.[1] || 'jpg').toLowerCase();
  const p = join(dir, `${id}.${ext}`);
  writeFileSync(p, bytes);
  return p;
}
