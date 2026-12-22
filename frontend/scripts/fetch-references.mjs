// Fetches the reference figures of src/knowledge/references/body-photos.json into <checks>/refs/<id>.<ext> (git-ignored; never committed).
// usage, from frontend/: npx -y node@22 scripts/fetch-references.mjs [id,id,...]
// Prints one line per entry: fetched / cached / FAILED and why. Files already there are skipped. Route: references-lib.mjs.
// Every network call has a 60 s limit (step h8): a host that answers slowly fails that call, not the run.
import { readList, findImage, fetchRead, localFile, saveRef, refsDir } from './references-lib.mjs';

const only = process.argv[2] ? new Set(process.argv[2].split(',')) : null;
const entries = readList().entries.filter(e => !only || only.has(e.id));
let fetched = 0, cached = 0, failed = 0;
const bytesOf = new Map();   // entries that share a figure (its panels) download it once per run
for (const e of entries) {
  const have = localFile(e.id);
  if (have) { cached++; console.log(`cached   ${e.id}`); continue; }
  try {
    const img = await findImage(e);
    if (!bytesOf.has(img.url)) {
      bytesOf.set(img.url, await fetchRead(img.url, async r => Buffer.from(await r.arrayBuffer())));
    }
    saveRef(e.id, img.key, bytesOf.get(img.url));
    fetched++; console.log(`fetched  ${e.id}  ${img.key.split('/').pop()}  ${Math.round(img.size / 1024)} KB`);
  } catch (err) { failed++; console.log(`FAILED   ${e.id}  ${e.pmcid} fig ${e.figure}: ${err.message}`); }
}
console.log(`${entries.length} entries: ${fetched} fetched, ${cached} cached, ${failed} failed (in ${refsDir()})`);
process.exit(failed ? 1 : 0);
