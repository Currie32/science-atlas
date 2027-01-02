#!/usr/bin/env python3
"""Tokens of each subagent of a session, for the handoff (docs/RUN.md, rule 4): one line per worker, named by the step plan in its brief.

usage: python3 scripts/worker-tokens.py [<session transcript>.jsonl]   (default: the newest transcript of this checkout)
Columns: written to the cache, read from the cache, output, calls. Reads only; prints no text of the conversation but the plan's name.
"""
import json, os, re, sys
from glob import glob


def usage(path):
    """Sums one transcript. A reply is stored once per block with the same usage, so count each message id once (its last record)."""
    seen, plan = {}, None
    with open(path, encoding="utf-8", errors="ignore") as f:
        for line in f:
            try:
                rec = json.loads(line)
            except ValueError:
                continue
            msg = rec.get("message") if isinstance(rec, dict) else None
            if not isinstance(msg, dict):
                continue
            if plan is None and msg.get("role") == "user":
                hit = re.search(r"plans/[\w./-]+?([\w-]+)\.md", json.dumps(msg.get("content")))
                plan = hit.group(1) if hit else "(no plan named)"
            if msg.get("usage") and msg.get("id"):
                seen[msg["id"]] = msg["usage"]
    total = lambda key: sum(u.get(key) or 0 for u in seen.values())
    return plan, total("cache_creation_input_tokens"), total("cache_read_input_tokens"), total("output_tokens"), len(seen)


def main():
    if len(sys.argv) > 1:
        session = sys.argv[1]
    else:
        root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        folder = os.path.expanduser("~/.claude/projects/" + re.sub(r"[^A-Za-z0-9]", "-", root))
        found = sorted(glob(folder + "/*.jsonl"), key=os.path.getmtime)
        if not found:
            sys.exit(f"no transcript in {folder}")
        session = found[-1]
    rows = [("coordinator", *usage(session)[1:])]
    rows += [usage(p) for p in sorted(glob(re.sub(r"\.jsonl$", "", session) + "/subagents/agent-*.jsonl"), key=os.path.getmtime)]
    workers = rows[1:]
    rows.append((f"all {len(workers)} workers", *(sum(r[i] for r in workers) for i in range(1, 5))))
    for name, wrote, read, out, calls in rows:
        print(f"{(name or '?')[:34]:<34} written {wrote / 1e6:6.2f} M  read {read / 1e6:7.1f} M  output {out / 1e3:6.0f} k  calls {calls}")


main()
