// Moves a roadmap item through tracker.json (src/lib/explorer/tracker.json), then runs the tracker checks.
//   npm run tracker:step -- <id> <status> ["done line"]
//   status: a pipeline id (building, own-checks, screenshots, labels, review, merged, full, live, planned, brief):
//           the item goes from the queue to "now" (or stays in "now") at that step; the optional line replaces its activity text.
//           live or done: finished. The item goes from "now" to the top of the finished list (tracker-done.json) with today's date and the line (live: its activity sentence if no line is given).
//   --file=<path>  work on another copy of tracker.json (a dry run; its finished list is <path>-done.json): written there, no checks, no file list.
// Writes tracker.json and tracker-done.json with 2-space indent, runs `node scripts/tracker-sync.mjs --check`, and prints the files under the explorer
// folder that changed since the last commit that touched tracker.json (what the coordinator should publish).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stepItem } from './tracker-lib.mjs';

const FRONTEND = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TRACKER = join(FRONTEND, 'src/lib/explorer/tracker.json');
const args = process.argv.slice(2);
const file = args.find(a => a.startsWith('--file='))?.slice(7);
const [id, status, line] = args.filter(a => !a.startsWith('--'));
if (!id || !status) { console.error('usage: npm run tracker:step -- <id> <status|done> ["done line"] [--file=<tracker.json copy>]'); process.exit(2); }

const path = file ? resolve(file) : TRACKER, donePath = path.replace(/\.json$/, '') + '-done.json';
const read = p => JSON.parse(readFileSync(p, 'utf8'));
let result;
try { result = stepItem({ ...read(path), done: existsSync(donePath) ? read(donePath).done : [] }, id, status, line, new Date()); } catch (e) { console.error('tracker:step: ' + e.message); process.exit(1); }
const { done, ...rest } = result.data;
writeFileSync(path, JSON.stringify(rest, null, 2) + '\n');
if (status === 'live' || status === 'done') writeFileSync(donePath, JSON.stringify({ done }, null, 2) + '\n');
console.log('tracker:step: ' + result.message + (file ? ` (written to ${path}; no checks)` : ''));
if (file) process.exit(0);

const checks = spawnSync('node', [join(FRONTEND, 'scripts/tracker-sync.mjs'), '--check'], { cwd: FRONTEND, encoding: 'utf8' });
process.stdout.write(checks.stdout || ''); process.stderr.write(checks.stderr || '');
const git = (...a) => spawnSync('git', a, { cwd: FRONTEND, encoding: 'utf8' });
const top = git('rev-parse', '--show-toplevel').stdout.trim();
const explorer = 'frontend/src/lib/explorer';
const last = git('log', '-1', '--format=%H', '--', `${top}/${explorer}/tracker.json`).stdout.trim();
const changed = new Set([...git('diff', '--name-only', last || 'HEAD', '--', `${top}/${explorer}`).stdout.split('\n'), ...git('ls-files', '--others', '--exclude-standard', '--', `${top}/${explorer}`).stdout.split('\n')].filter(f => /(^|\/)(tracker\.json|ROADMAP\.md)$|\/(tracker|docs|plans)\//.test(f)));
console.log(changed.size ? `changed since the last tracker.json commit (publish the tracker if any of these matter):\n` + [...changed].sort().map(f => '  ' + f).join('\n') : 'no tracker files changed since the last tracker.json commit');
process.exit(checks.status || 0);
