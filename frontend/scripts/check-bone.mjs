// The bone row check from the command line (step sk-1): node scripts/check-bone.mjs <id>
import { checkBone } from '../src/lib/explorer/kit/bone/check.js';

const id = process.argv[2] || 'femur';
const row = (await import(`../src/lib/explorer/kit/bone/rows/${id}.js`)).default;
const r = checkBone(row);
for (const x of r.rows) console.log(`${x.ok ? 'ok  ' : 'FAIL'} ${x.key.padEnd(28)} row ${String(x.want).padEnd(7)} mesh ${x.got.toFixed(2).padEnd(9)} ${x.unit}`);
if (r.missing.length) console.log('not measured:', r.missing.join(', '));
console.log(`triangles ${r.triangles.got} of ${r.triangles.budget}; least depth under the skin ${(r.skin.least * 10).toFixed(1)} mm at ${r.skin.at.map(q => q.toFixed(1))} (cm)`);
if (r.rows.some(x => !x.ok) || r.missing.length) process.exitCode = 1;
