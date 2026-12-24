// The vitest reporter behind `npm run test:quiet` (scripts/test-quiet.mjs): no test names. It writes to the file in QUIET_OUT (else stdout)
// the failures (full name, message, place in the code, diff), the lines the tests log on purpose, and the totals.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';

const MESSAGE_LINES = 30, DIFF_LINES = 80, FAILURES_SHOWN = 30;
const strip = s => String(s).replace(/\u001b\[[0-9;]*m/g, '');
const cap = (s, n) => { const l = strip(s).replace(/\s+$/, '').split('\n'); return l.length > n ? [...l.slice(0, n), `... ${l.length - n} more lines: see the whole output`] : l; };
const indent = (lines, by = '  ') => lines.map(l => by + l);

/** The first stack frame in our own code (not node_modules, not node itself), as { file, line, column }; null when there is none. */
export function ownFrame(stack, root) {
  for (const m of strip(stack || '').matchAll(/^\s*(?:at |❯ )(?:[^\n(]*\()?(?:file:\/\/)?([^\n()]+?):(\d+):(\d+)\)?\s*$/gm)) {
    const [, f, line, column] = m;
    if (f.startsWith('node:') || f.includes('node_modules')) continue;
    const file = isAbsolute(f) ? f : resolve(root, f);
    if (!relative(root, file).startsWith('..') && existsSync(file)) return { file, line: +line, column: +column };
  }
  return null;
}

/** The lines of one failure: the message, where it happened with the code there, and the diff. */
export function describeError(e, root) {
  const out = cap(`${e.name && e.name !== 'Error' ? `${e.name}: ` : ''}${e.message || e.name || e}`, MESSAGE_LINES);
  const at = ownFrame(e.stack || (e.stacks || []).map(s => `at ${s.file}:${s.line}:${s.column}`).join('\n'), root);
  if (at) {
    out.push(`at ${relative(root, at.file)}:${at.line}:${at.column}`);
    const code = readFileSync(at.file, 'utf8').split('\n');
    for (let k = Math.max(1, at.line - 2); k <= Math.min(code.length, at.line + 1); k++) out.push(`${k === at.line ? '>' : ' '} ${String(k).padStart(4)} | ${code[k - 1].slice(0, 200)}`);
  }
  // a transform (syntax, import) error has no stack of ours: vite gives the place and the code round it
  const loc = e.__vitest_rollup_error__;
  if (!at && loc?.loc) out.push(`at ${relative(root, loc.loc.file || loc.id)}:${loc.loc.line}:${loc.loc.column}`, ...(loc.frame ? cap(loc.frame, 10) : []));
  if (e.diff) out.push(...cap(e.diff, DIFF_LINES));
  if (e.cause?.message) out.push(`caused by: ${strip(e.cause.message)}`);
  return out;
}

export default class QuietReporter {
  onInit(ctx) { this.ctx = ctx; this.root = ctx.config.root; this.logs = new Map(); this.t0 = Date.now(); }

  onUserConsoleLog(log) {
    const task = log.taskId ? this.ctx.state.idMap.get(log.taskId) : null;
    const file = (task?.file?.name ?? task?.name ?? '(outside a test)').replace(/^src\/lib\/explorer\//, '');
    if (!this.logs.has(file)) this.logs.set(file, []);
    this.logs.get(file).push(strip(log.content).replace(/\n+$/, ''));
  }

  onTestRunEnd(modules, unhandled = []) {
    const failures = [], tests = {}, files = {};
    const count = (o, k) => { o[k] = (o[k] || 0) + 1; };
    for (const mod of modules) {
      const name = relative(this.root, mod.moduleId);
      // an import or syntax error, or a failed hook, belongs to the file or the suite, not to a test
      for (const e of mod.errors()) failures.push([name, e]);
      for (const s of mod.children.allSuites()) for (const e of s.errors()) failures.push([`${name} > ${s.fullName}`, e]);
      let bad = mod.errors().length > 0;
      for (const t of mod.children.allTests()) {
        const r = t.result();
        count(tests, r.state);
        if (r.state === 'failed') { bad = true; for (const e of r.errors || []) failures.push([`${name} > ${t.fullName}`, e]); }
      }
      count(files, bad || mod.state() === 'failed' ? 'failed' : mod.state() === 'skipped' ? 'skipped' : 'passed');
    }
    for (const e of unhandled) failures.push(['unhandled error (not tied to one test)', e]);

    const out = [];
    for (const [title, e] of failures.slice(0, FAILURES_SHOWN)) out.push(`FAIL  ${title}`, ...indent(describeError(e, this.root)), '');
    if (failures.length > FAILURES_SHOWN) out.push(`... ${failures.length - FAILURES_SHOWN} more failures: ${failures.slice(FAILURES_SHOWN).map(f => f[0]).join('; ')}`, '');
    for (const [file, lines] of this.logs) out.push(`logged by ${file}:`, ...indent(lines.join('\n').split('\n')));
    const tally = o => { const all = Object.values(o).reduce((a, b) => a + b, 0); return `${['failed', 'passed', 'skipped', 'pending'].filter(k => o[k]).map(k => `${o[k]} ${k}`).join(', ') || 'none'} (${all})`; };
    out.push(`test files ${tally(files)}; tests ${tally(tests)}; ${((Date.now() - this.t0) / 1000).toFixed(1)} s`);
    const text = out.join('\n') + '\n';
    if (process.env.QUIET_OUT) writeFileSync(process.env.QUIET_OUT, text); else process.stdout.write(text);
  }
}
