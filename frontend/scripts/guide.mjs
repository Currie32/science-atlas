// npm run guide -- <molecule>: how far one of our molecules is from a real public structure (step guide-1; docs/CHECKS.md, "Real structures
// as a guide"). Prints the table and writes one picture. Looking only: nothing of a structure goes into the repo or the site.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readStructure } from './guide/cif.mjs';
import { buildPair, measures, table } from './guide/compare.mjs';
import { entryText, guideDir } from './guide/fetch.mjs';
import { PAIRS } from './guide/pairs.mjs';
import { picture } from './guide/draw.mjs';

const asked = process.argv.slice(2);
const names = asked.includes('all') ? Object.keys(PAIRS) : asked;
if (!names.length || names.some(n => !PAIRS[n])) {
  console.log(`usage: npm run guide -- <${Object.keys(PAIRS).join('|')}|all>`);
  process.exit(1);
}
for (const name of names) {
  const row = PAIRS[name], pair = buildPair(row, readStructure(entryText(row.entry))), m = measures(row, pair);
  console.log(table(row, pair, m).join('\n'));
  mkdirSync(join(guideDir(), 'out'), { recursive: true });
  const file = join(guideDir(), 'out', `${name}.png`);
  writeFileSync(file, picture(row, pair));
  console.log(`picture (real above, ours below; front, side, top; 5 nm bar): ${file}\n`);
}
