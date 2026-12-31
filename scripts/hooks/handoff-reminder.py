#!/usr/bin/env python3
"""Claude Code hook: tell Claude to run the /handoff skill once the conversation's context passes a threshold.

Wired to UserPromptSubmit and PostToolUse in .claude/settings.json. Runs only in hosted sessions (CLAUDE_CODE_REMOTE=true);
locally the owner's own user-level copy already fires. Reads the hook input (JSON on stdin), takes the
context size from the latest `usage` record in the session transcript (input + cache creation + cache read tokens),
and, the first time it is at or above HANDOFF_TOKENS (default 250000), prints JSON whose additionalContext asks Claude to
run /handoff at the next natural stopping point. It reminds once per session; it re-arms if the context later drops
below 80% of the threshold (after a compaction) and then crosses it again. Never blocks anything; any error -> no output.

In a subagent (the input has `agent_id`) it reads the subagent's own transcript, <session>/subagents/agent-<id>.jsonl, never the
coordinator's, and at WORKER_TOKENS (default 200000) asks the worker to finish, push, leave a "Next round" note and report.
"""
import json, os, re, sys

THRESHOLD = int(os.environ.get("HANDOFF_TOKENS", "250000"))
WORKER_THRESHOLD = int(os.environ.get("WORKER_TOKENS", "200000"))
PROJECT = os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()
STATE_DIR = os.path.join(PROJECT, ".claude", "worktrees", "checks", "hook-state")
TAIL_BYTES = 3_000_000   # the latest usage record is near the end; never read the whole (possibly huge) transcript
USAGE = re.compile(r'"usage":\{"input_tokens":(\d+),"cache_creation_input_tokens":(\d+),"cache_read_input_tokens":(\d+)')


def context_tokens(path):
    size = os.path.getsize(path)
    with open(path, "rb") as f:
        f.seek(max(0, size - TAIL_BYTES))
        tail = f.read().decode("utf-8", "ignore")
    found = USAGE.findall(tail)
    if not found:
        return None
    return sum(int(x) for x in found[-1])


def main():
    if os.environ.get("CLAUDE_CODE_REMOTE") != "true":
        return
    data = json.load(sys.stdin)
    path, session = data.get("transcript_path"), data.get("session_id") or "unknown"
    event = data.get("hook_event_name") or "UserPromptSubmit"
    agent = re.sub(r"[^A-Za-z0-9_-]", "", data.get("agent_id") or "")
    threshold = THRESHOLD
    if agent and path:
        path = os.path.join(re.sub(r"\.jsonl$", "", path), "subagents", f"agent-{agent}.jsonl")
        session, threshold = f"{session}-{agent}", WORKER_THRESHOLD
    if not path or not os.path.exists(path):
        return
    tokens = context_tokens(path)
    if tokens is None:
        return
    os.makedirs(STATE_DIR, exist_ok=True)
    state_file = os.path.join(STATE_DIR, f"handoff-{re.sub(r'[^A-Za-z0-9_-]', '', session)}.json")
    try:
        state = json.load(open(state_file))
    except Exception:
        state = {"reminded": False}
    if tokens < threshold * 0.8 and state.get("reminded"):
        state["reminded"] = False          # context shrank (compaction): arm again
    elif tokens >= threshold and not state.get("reminded"):
        state["reminded"] = True
        msg = (f"[handoff reminder] This conversation's context is about {tokens // 1000}k tokens, past the "
               f"{THRESHOLD // 1000}k mark. At the next natural stopping point (finish the step in progress; do not "
               "leave a merge, edit or check half-done), run the /handoff skill to write a handoff file, then tell the "
               "user where it is and that the work can continue in a fresh session. Keep working normally until then.")
        if agent:
            msg = (f"[context reminder] Your context is about {tokens // 1000}k tokens, past the {threshold // 1000}k mark, so every "
                   "call is now expensive. Do not start another round of fixes. Finish the part in hand, commit and push it, write what "
                   "is left under a \"Next round\" heading in the step plan (done, still wrong, files and numbers a fresh worker needs), "
                   "then report. If the step is nearly done, finish its checks and report as usual.")
        print(json.dumps({"hookSpecificOutput": {"hookEventName": event, "additionalContext": msg}}))
    json.dump(state, open(state_file, "w"))


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
