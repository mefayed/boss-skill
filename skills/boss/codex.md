Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.

# Codex — procedure

Read when SKILL.md's Codex trigger fires, or when challenge.md or debate.md points here. The always-on rules (opt-in only, `--write` only on implementer runs, "claude only", the stale-verdict rule) live in SKILL.md and hold here too.

## Resolve the name

"codex", or any word the user uses as a model name (astra, sol — also the common typo "soul" — terra, luna, whatever ships next), routes through the `codex:rescue` skill (if installed). **Never hardcode the model list** — resolve the name against the live catalog at dispatch time:

```bash
codex debug models 2>/dev/null | grep -o '"slug":"[^"]*"' | cut -d'"' -f4 | sort -uV | grep -i -- <name>
```

The catalog is the only source of truth. Empty output from `codex debug models` means a CLI too old to print one → say so and suggest updating the Codex CLI from its own install instructions; never read Codex's own files under `~/.codex` instead. Normalize the typo first ("soul" → "sol"): grep sees only the literal word. The output is version-sorted, so the newest is the last line.
- Name only ("sol") → the newest match (`gpt-6.1-sol` over `gpt-6-sol`); the report names the slug used.
- Name plus version ("sol 6") → that exact slug.
- Version without a name ("use 6.1") → the slugs at that version: one → use it; several ("6" → astra, luna, sol) → ask.
- Ask also when no single newest exists: a tie at the top version, or a name that spans families ("gpt").
- Named version missing: newer than anything in the catalog ("sol 7") → say so and suggest updating the Codex CLI, since the catalog ships with the CLI; older and gone ("sol 5") → say so and ask. Never fall back to another version silently.
- "spark" is the companion's own alias for `gpt-5.3-codex-spark`, outside the catalog: pass `--model spark` and let the companion resolve it.
- No match at all → the word wasn't a model; read it as ordinary prose — unless the user explicitly asked for it as a participant, which goes to SKILL.md's Outside CLIs. No name given → leave the model unset (Codex uses its own default).
## Roles and the MCP check

Codex can take three roles: implementer (brief it like a builder, review its diff the same way), a second advisor alongside `fable-advisor`, or a debate advocate. Advisor and debate runs are read-only (shell-sandboxed; MCP servers are not); only an implementer run may write — the companion sets the sandbox from each invocation's `--write`, so pass it on every implementer dispatch and omit it everywhere else. Before every new Codex round (each review, advisor pass, debate or challenge seat, implementer run, including the first new one after a compaction), run `codex mcp list`, then ask the person first through the picker (text form when there is none): the resolved model, that it spends their OpenAI credits, and any enabled server that can act externally (code, browser, write APIs) — proceed live, use a Claude seat, or disable it in their config; run only on their yes. One review, advisor pass, debate or challenge run is one round however many turns or laps it takes; models named together get one question; a round already dispatched is harvested after a compaction, never re-asked or re-run. An answer from an earlier round never carries over. Never edit `~/.codex` or drop Codex without their yes.

## Run and harvest

Outside challenge mode the one-shot limit holds: Codex is a deep one-shot reviewer, never a loop participant. Its latency is model exploration turns, not plumbing — an open-ended brief costs 8+ minutes, a closed one a fraction of that. Dispatch it at most once per review cycle, in the background, in parallel with the Claude advisors; never serially after a fix, never on the critical path of a bounce. Prefer the purpose-built entry — `codex-companion.mjs adversarial-review --base <ref>` — over a free-form ask; its `--background` is parsed and ignored, so background it yourself; otherwise one closed brief: diff inline, exact files, every question batched, ending "verify only this; do not explore beyond these files." Fix re-validation goes to a Claude advisor; if the user insists on Codex, a fresh call (never `--resume`) with the patch inline, verify-only, `--effort low`.

For boss-internal dispatches call the companion script directly via Bash (one call returns a job id) — the `codex:rescue` subagent is a one-shot forwarder that cannot poll, so reserve it for user-initiated asks. The harness never notifies you when a detached Codex job ends — from either path, so a `codex:rescue` reply of "started in the background as <jobId>" needs a waiter too — so on launch start a background Bash waiter; its exit wakes you, so go on with everything that doesn't need its answer. Jobs are stored per workspace: launch from an absolute dir and pass that same `--cwd <dir>` to every `status`, `result` and `cancel`, since the shell's cwd resets between calls and a mismatch reads "No job found". Waiter, capped at the run's timeout — it stops on anything but queued/running, so a lost job ends at once instead of polling to the cap:

```bash
for i in $(seq <cap/15>); do s=$(node <companion> status <jobId> --cwd <dir> --json 2>/dev/null | jq -r '.job.status // empty'); case "$s" in queued|running) sleep 15;; *) break;; esac; done; echo "status=${s:-unknown}"
```

`status=completed` → harvest with `result <jobId> --cwd <dir>`; `unknown` → the job wasn't found: check the `--cwd`, never report it as still running. On timeout, `cancel <jobId>` and don't harvest — report a timeout, not a verdict; unless the job log shows "Requested Codex turn interrupt", tell the user Codex may still be running; reconcile an implementer's partial edits per SKILL.md step 5.

**It ran out** (the answer, log or error says usage limit reached, or credits or tokens used up, whatever the job's status) → no verdict, never a finished review. The person hears it at once, in SKILL.md's own line (Failure handling), with the time it comes back when the answer gives one. Go on with all work that doesn't need it; never start a waiter or a sleep for the reset. Something does need it → one question: a Claude model now (Recommended), or later with this one. Later → that part waits, the rest goes on, and when they say to use it again, that is a new round with its own question first. An implementer's partial edits are reconciled first.

Before dispatching a read-only run, re-take the step-3 baseline (SKILL.md's stale-verdict rule).
