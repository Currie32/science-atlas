// SessionStart hook: prints a short summary of the real state (worktrees, ports, load, Chrome, heavy lock, handoff).
// Its stdout lands in the session's context, so keep it under ~25 lines. Must be fast and must never fail the session.
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { loadavg } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';

const run = (cmd, args, opts = {}) => {
  try { return execFileSync(cmd, args, { encoding: 'utf8', timeout: 1500, stdio: ['ignore', 'pipe', 'ignore'], ...opts }); } catch (e) { return typeof e.stdout === 'string' ? e.stdout : ''; }
};
const ok = (cmd, args, opts = {}) => { try { execFileSync(cmd, args, { stdio: 'ignore', timeout: 1500, ...opts }); return true; } catch { return false; } };
const section = (fn) => { try { return fn() || []; } catch { return []; } };

// async variants, so the per-worktree git calls run in parallel
const runA = (cmd, args) => new Promise(res => execFile(cmd, args, { encoding: 'utf8', timeout: 1500 }, (e, so) => res(so || '')));
const okA = (cmd, args) => new Promise(res => execFile(cmd, args, { timeout: 1500 }, e => res(!e)));

async function main() {
  const cwd = process.cwd();
  const common = run('git', ['-C', cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir']).trim();
  const root = common ? dirname(common) : resolve(cwd);
  const checks = join(root, '.claude', 'worktrees', 'checks');
  const rel = p => p.startsWith(root + '/') ? p.slice(root.length + 1) : p;
  const out = ['[explorer session start]'];

  // worktrees: removable = clean and HEAD already in main (the main checkout itself is never removable)
  out.push(...await (async () => { try {
    const trees = [];
    let cur = null;
    for (const line of run('git', ['-C', root, 'worktree', 'list', '--porcelain']).split('\n')) {
      if (line.startsWith('worktree ')) { cur = { path: line.slice(9) }; trees.push(cur); }
      else if (cur && line.startsWith('branch ')) cur.branch = line.slice(7).replace('refs/heads/', '');
      else if (cur && line === 'detached') cur.branch = '(detached)';
      else if (cur && line === 'prunable' || (cur && line.startsWith('prunable'))) cur.prunable = true;
    }
    const targets = (await okA('git', ['-C', root, 'rev-parse', '--verify', '-q', 'main'])) ? ['main'] : [];
    const info = await Promise.all(trees.filter(t => t.path !== root).map(async t => {
      if (!existsSync(t.path)) return { ...t, dirty: false, merged: false };
      const [st, ...m] = await Promise.all([runA('git', ['-C', t.path, 'status', '--porcelain']), ...targets.map(b => okA('git', ['-C', t.path, 'merge-base', '--is-ancestor', 'HEAD', b]))]);
      return { ...t, dirty: st.trim() !== '', merged: m.some(Boolean) };
    }));
    const removable = info.filter(t => !t.dirty && t.merged), busy = info.filter(t => !removable.includes(t));
    const l = [`worktrees: ${trees.length} (main checkout${trees.find(t => t.path === root) ? ' on ' + trees.find(t => t.path === root).branch : ''})`];
    for (const t of busy) l.push(`  ${basename(t.path)} [${t.branch}]${t.dirty ? ' uncommitted' : ' unmerged'}`);
    if (removable.length) l.push(`  removable (clean, merged): ${removable.map(t => basename(t.path)).join(', ')}`);
    return l;
  } catch { return []; } })());

  // listening dev ports: ours are 5231 (main checkout) and 5233-5249 (step worktrees); 5173 and 5203 are daves-world's, not ours
  const procs = {};
  const ports = section(() => {
    const found = [];
    for (const line of run('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN', '-FpnL']).split('\n')) {
      if (line[0] === 'p') found.push({ pid: line.slice(1) });
      else if (line[0] === 'n' && found.length) {
        const m = line.match(/:(\d+)$/);
        if (m) (found[found.length - 1].ports ||= new Set()).add(+m[1]);
      }
    }
    return found.filter(p => p.ports).map(p => ({ pid: p.pid, ports: [...p.ports].filter(n => n === 5173 || n === 5203 || (n >= 5231 && n <= 5249)) })).filter(p => p.ports.length);
  });
  if (ports.length) {
    const cwds = {};
    let pid = null;
    for (const line of run('lsof', ['-a', '-d', 'cwd', '-p', ports.map(p => p.pid).join(','), '-Fn']).split('\n')) {
      if (line[0] === 'p') pid = line.slice(1); else if (line[0] === 'n' && pid) cwds[pid] = line.slice(1);
    }
    const label = (n, q) => `${n}${cwds[q.pid] ? ' (' + basename(cwds[q.pid].replace(/\/frontend$/, '')) + ')' : ''}`;
    const theirs = n => n === 5173 || n === 5203;
    const items = ports.flatMap(q => q.ports.map(n => ({ n, text: label(n, q) })));
    const ours = items.filter(i => !theirs(i.n)).map(i => i.text), notOurs = items.filter(i => theirs(i.n)).map(i => i.n);
    out.push(`dev ports listening: ${ours.length ? ours.sort().join(', ') : 'none of ours (5231, 5233-5249)'}${notOurs.length ? `; not ours (daves-world): ${notOurs.join(', ')}` : ''}`);
  } else out.push('dev ports listening: none of ours (5231, 5233-5249)');

  // load, headless Chrome, heavy lock
  out.push(`load average: ${loadavg().map(n => n.toFixed(1)).join(' ')}`);
  const chrome = run('ps', ['-axo', 'command']).split('\n').filter(l => /headless/.test(l) && /(Chrome|chromium)/i.test(l) && !/Helper/.test(l)).length;
  out.push(`headless Chrome running: ${chrome}`);
  const lock = join(checks, 'heavy.lock');
  if (existsSync(checks)) {
    const free = !existsSync('/usr/bin/lockf') ? null : ok('/usr/bin/lockf', ['-k', '-t', '0', lock, 'true']);
    out.push(`heavy-job lock: ${free === null ? 'unknown' : free ? 'free' : 'HELD (jobs queue; use `npm run heavy -- <cmd>`)'}`);
  }
  // newest handoff: handoffs/ (tracked, used by hosted sessions) first, then the old git-ignored checks folder
  for (const dir of [join(root, 'handoffs'), join(cwd, 'handoffs'), checks]) {
    if (!existsSync(dir)) continue;
    const hs = readdirSync(dir).filter(f => /^HANDOFF-.*\.md$/.test(f)).map(f => ({ f, t: statSync(join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t)[0];
    if (hs) { out.push(`newest handoff: ${rel(join(dir, hs.f))} (${Math.round((Date.now() - hs.t) / 3600000)} h old)`); break; }
  }
  if (!out.some(l => l.startsWith('newest handoff'))) out.push('newest handoff: none');

  // another Claude session working in the main checkout (cwd there, but not inside .claude/worktrees/)?
  const wts = join(root, '.claude', 'worktrees');
  const inMain = p => (p === root || p.startsWith(root + '/')) && p !== wts && !p.startsWith(wts + '/');
  const others = run('lsof', ['-a', '-d', 'cwd', '-c', 'claude', '-Fn']).split('\n').filter(l => l[0] === 'n').map(l => l.slice(1)).filter(inMain).length - (inMain(cwd) ? 1 : 0);
  out.push(others > 0 ? `WARNING: another Claude session appears to be working in the main checkout (${others}). Only one coordinating session should work there at a time.`
    : 'Reminder: only one coordinating session should work in the main checkout at a time; step work goes in .claude/worktrees/cd-<step>.');
  return out.slice(0, 25);
}

try { console.log((await main()).join('\n')); } catch { /* never fail the session */ }
process.exit(0);
