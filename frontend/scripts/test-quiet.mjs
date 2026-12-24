// vitest that prints only what needs reading: the failures (name, message, place, diff), the lines the tests log on purpose and the totals.
// The whole output (every test name) goes to <checks folder>/logs/test-quiet-<worktree>.log. Exit code: vitest's.
//   npm run test:quiet -- <files or folders> [vitest options]     (vitest run; -t "name" picks tests)
//   npm run test:quiet -- related <changed files>                 (vitest related --run)
// Like `npx vitest run` it does not bake; a big run goes under the heavy-job lock: npm run heavy -- npm run test:quiet -- <files>
import { spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checksDir } from './checks-dir.mjs';

const FRONTEND = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const related = args[0] === 'related';
const rest = args.slice(related || args[0] === 'run' ? 1 : 0).filter(a => a !== '--run');

const logDir = join(checksDir(), 'logs');
mkdirSync(logDir, { recursive: true });
const log = join(logDir, `test-quiet-${basename(dirname(FRONTEND))}.log`), summary = `${log}.summary`;
rmSync(summary, { force: true });
const fd = openSync(log, 'w');
const r = spawnSync(process.execPath, [join(FRONTEND, 'node_modules/vitest/vitest.mjs'), ...(related ? ['related', '--run'] : ['run']), ...rest,
  '--reporter=verbose', `--reporter=${join(FRONTEND, 'scripts/quiet-reporter.mjs')}`],
{ cwd: FRONTEND, env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1', QUIET_OUT: summary }, stdio: ['ignore', fd, fd] });
closeSync(fd);
const code = r.status ?? 1;

const tail = n => readFileSync(log, 'utf8').trim().split('\n').slice(-n).join('\n');
const done = existsSync(summary);
if (done) process.stdout.write(readFileSync(summary, 'utf8'));
// vitest did not get to the end (a config or start-up error), or it failed without a failing test (no test files found, a bad option)
if (!done || (code && !/^FAIL /m.test(readFileSync(summary, 'utf8')))) console.log(`vitest exit ${code}; the last lines of its output:\n${tail(done ? 25 : 60)}`);
console.log(`whole output: ${log}`);
rmSync(summary, { force: true });
process.exit(code);
