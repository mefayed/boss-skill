<p align="center">
  <img src="https://raw.githubusercontent.com/mefayed/boss-skill/1913e26bd64bd8b2b7065a02b6b0ed70941fcb31/assets/logo.svg" width="88" alt="boss logo">
</p>

<h1 align="center">boss</h1>

<p align="center"><b>Type a plain task. boss does the expert work behind it.</b></p>

<p align="center">
  <a href="https://github.com/mefayed/boss-skill/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/mefayed/boss-skill?style=flat-square&color=7C3AED"></a>
  <img alt="Claude Code plugin" src="https://img.shields.io/badge/Claude_Code-plugin-D97757?style=flat-square&logo=anthropic&logoColor=white">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-0-success?style=flat-square">
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/mefayed/boss-skill/1913e26bd64bd8b2b7065a02b6b0ed70941fcb31/assets/hero.svg" width="800" alt="A Claude Code session: /boss fix the export filter and add date range to search. boss routes the filter fix to haiku and the date range to sonnet, reviews the diff, and reports: done, 4 files, gates pass, 1 judgment call.">
</p>

<p align="center">
  boss adds an expert's care to every coding task. You type the task in plain words, and boss adds the steps an expert would add unasked, such as tests of what you asked for, safe handling of input and passwords, and keeping your existing data safe. Behind that, it sends each part to the right Claude model, reads every change in full, has a fresh model try the result the way you would, and reports in a few plain lines what changed, how to try it and what was not checked.
</p>

<p align="center">
  <sub>Works with</sub><br>
  <img alt="Claude" src="https://img.shields.io/badge/Claude-D97757?style=flat-square&logo=anthropic&logoColor=white">
</p>

<p align="center">
  <a href="#use">Use</a> ·
  <a href="#what-boss-never-does">Never does</a> ·
  <a href="#the-lanes">Lanes</a> ·
  <a href="#debate--validating-an-approach">Debate</a> ·
  <a href="#challenge-mode--iterating-a-plan">Challenge</a> ·
  <a href="#whats-inside">Inside</a>
</p>

---

## Use

Start a session on your strongest model (the supervisor role assumes it), then type `/boss <task>`.

It also triggers on plain coding tasks without the slash command. The phrases you'll use most:

- `boss think more` — one step up: deep variant or next model
- `boss careful with tokens` — one step down, advisor only if irreversible, batched edits
- `debate it` — 2–3 approaches argued on different models, a judge rules
- `challenge it` — one model writes the plan, a stronger one checks it
- `inspect it` — a fresh model tries the change the way you would
- `/boss:mode <task>` — the full chain for one task: debate, challenge, build, inspect
- `/boss:handoff` — print a checkpoint of unfinished work to keep; after /clear, paste it back

<details>
<summary>Every steering phrase</summary>

| You say                                 | Effect                                                            |
| --------------------------------------- | ----------------------------------------------------------------- |
| `boss think more`                       | shifts dispatches one step up (deep variant or next model)        |
| `boss careful with tokens`              | shifts down, skips the advisor unless irreversible, batches edits |
| `use sonnet` / `ask fable` / `no fable` | overrides the triage directly                                     |
| `debate it` / `validate this approach` / `compare options`, or just ask "which way is best?" | runs a structured debate before the work (see below)  |
| `challenge it` / `double-check this plan with another model` | adds a check to any request: one model writes the plan, a stronger one checks it, a judge settles what's left (see below) |
| `sonnet writes, opus checks` | picks the team yourself — add more checkers (`sonnet writes, opus and fable check`) or a judge (`fable judges`) |
| `inspect it` / `QA it` | a fresh model tries the change the way you would, from your own words, then presses each control on the changed screens once, up to a limit. Boss also does this itself when a builder finishes a piece you can try. On code boss didn't build this session it reports and offers the fix, it doesn't apply it |
| `push anyway` | skips the full read before a large or risky push; the report then says `not read before the push` |
| `/boss:mode <task>` (or `boss mode: …`, `…, full team`, `…, all in`, `do the full thing, best quality` once boss is loaded) | runs the whole chain for that one task: models argue the options, the winner's plan gets checked, boss builds it, a fresh model tries the result. About 15–20 model calls, so it only runs when you ask for it |
| `/boss:handoff [note]` (or `handoff` / `save progress` / `about to compact` as a command once boss is loaded) | boss prints a checkpoint of your unfinished work in one code block: goal, what is done, next step, remaining subtasks, checks, failed approaches, open questions, the git HEAD and short file hashes. Nothing is saved anywhere, and boss never does this on its own. Keep the block. After `/clear`, paste it as your first message with `/boss` (or `/boss:handoff resume`). Boss checks the repo against it, shows you anything that changed, then picks up. After a big finished run, boss may add a one-line `/clear` tip |
| `plan …, challenge it` | stops at the agreed plan instead of building it |
| `who can challenge?` | lists the models you can pick |
| `debate A vs B, then challenge` | the debate's winner writes the plan, the losers check it |
| `judge with opus` | puts that model in the judge seat of a debate or challenge (in a debate, if that model was arguing, Fable takes its place) |
| `write me a prompt for another tool` / `improve this prompt` | hands off to a prompt-writing skill if you have one (optional); otherwise boss writes it |

</details>

Directives last for the session until you countermand them. Boss also remembers standing preferences through Claude Code's own memory: say a preference once, or correct it twice, and it applies in future sessions too. Traits about you (not repo facts) are also offered as a line for your personal instructions file, so they travel across projects. Secrets are never stored.

Boss can also remember how to test your app. After a run that worked it out, it offers once, in one line, to keep a short note for that project: how to start the app, reach each screen and where the test login lives, never its value. It saves the note only if you say yes, and from then on corrects a line when that step changes. Without a yes nothing is kept, and boss doesn't offer again in that chat. Say "don't offer that" and it stops for good.

## Why

Small, local work stays in your chat. Bigger work goes to a builder subagent on Haiku, Sonnet or Opus, each in its own isolated context, so your main chat stays lean. Before a decision that's expensive to undo, boss asks a Fable advisor. No Fable on your plan? Boss uses Opus wherever it would use Fable and says so once. When an approach needs proof, it runs a debate across Claude models.

- **Sharp asks, not rewritten ones.** Before routing, boss checks every request against a diagnostic checklist: the precise operation, the separable tasks, a pass/fail it can verify, and the boundaries. It stays within the normal recon budget and asks you nothing extra. A fault it can't pin down quickly goes to the builder to trace. Your wording stays authoritative: a sharpening that would change what you meant shows up as a one-line judgment call, never a silent change.
- **Recommends, then asks.** Before any edit, boss lists the choices your ask leaves open. It settles the cheap ones itself and shows them as one `assuming:` line. A choice that would be costly to get wrong comes as a short question with boss's pick, why, and what a wrong pick costs; something only you know comes with why boss needs it. They arrive at most 5 at a time, as a picker when Claude Code can show one. Answer in your own words: "sounds good" takes the picks, or change any one. Say "don't ask me next time" and boss decides these itself from then on, though it still asks what it can't undo, what would throw the build away, and what only you know; "check with me first" makes it ask about every pick. No answer like these approves a commit, push or new package: boss asks for those by name. The report names every outcome that is partial or not done, and everything boss prints is a short plain summary, with the detail there when you ask.
- **Goes deeper on risky work by itself.** You just type `/boss <task>`. Small work is done and checked; normal work is built and then tried by a fresh model. Small work that grows past about 3 files or 100 lines is handed on and tried by a fresh model too, unless you asked to keep it in your chat. Work that touches login, security, permissions, data, migrations or anything hard to undo, or a hard-to-undo design choice, gets its plan checked by a fresh, stronger model before the build whenever that check could change a decision or catch a serious failure. The opening lines say so and boss doesn't wait: say "skip" to build straight away, or "check it harder" to have several models argue it out. These checks use Claude models only; `careful with tokens` turns them into a one-line offer.
- **Fills in what an expert would add.** Boss adds the essentials your ask needs to work and be safe (handling at the edges where input, outside services, logins or saved data come in, tests of what you asked for, keeping your existing data safe) and names them in one `adding:` line. When a change renames a command, flag or setting, boss updates the old name in the docs in the same build. A new limit or rule your users would hit is asked first, and anything else is only suggested.
- **Pages with no look yet get a design guide.** When you ask for a page or screen and leave the look open, the builder first reads a guide on finding the look in your own business, laying out the first screen, showing what you sell, and checking the result at computer and phone width. A redo after "it looks the same" changes the kind of design, not the shade. For a public page boss asks once for your logo, photos and words. You can say none, and it won't invent any facts about you.
- **Smallest change that does the whole job.** Before planning new code, boss looks for what already exists in the project or the platform. Parts nobody asked for stay out. Every place the change must reach, and every safety check, stays in.
- **Reads the whole change once, before a push.** When you ask for a push, a merge or a deploy of more than 100 lines, or one that touches a risky area, a fresh Opus reader reads everything that has not shipped yet, except lockfiles, binaries, generated files and files with over 2,000 changed lines, which it lists. It reports what a real person would hit. Smaller changes go straight out. Say "push anyway" to skip it; the report then says so.
- **Security work gets an expert.** A security or CVE fix goes to the strongest lane (and to a security skill or agent if you have one). Boss looks up the official advisory, finds every route that reaches the weak code, shows the attack working on the old code and refused after the fix, and tries one variant. It never fetches or runs exploit code. The result says "refused in this test", or "unproven" if the attack couldn't be shown, and every security fix is labelled a candidate fix that needs expert review.
- **Token efficiency.** Standing rules live in agent definitions, sent once per spawn and never repeated in briefs. Briefs are ten short fields. Reports are summaries. A bounce is a delta to a live agent, not a respawn. Escalation is bounded: one bounce, then a fresh Opus builder takes over.
- **Right-sized models.** Six lanes (haiku → opus-deep), routed by total expected cost _including review and rework_. A likely one-shot Sonnet beats Haiku-fail-then-Sonnet. Inline is the default: localized work (≤3 files, ≤~100 non-generated lines, an existing pattern, fast deterministic gates) never leaves main chat. Dispatch that buys no parallelism, specialization or context isolation costs a whole session for nothing.
- **Review-first.** The supervisor reads the actual diff in full, names any file it did not open, re-runs the decisive gate itself or has the inspector run it, and checks test edits before trusting green. Builder reports are claims, not evidence. Builders never commit.
- **Short by rule.** Reports cap at 8 lines, plain English, no tables or file:line stacks.

## What boss never does

`rule` means the skill instructs it and the supervisor's review is the only check.

- **Commit.** `rule` Builders never commit. Nothing blocks the command itself: the supervisor compares HEAD, refs and the diff after every dispatch, and reviews or unpicks any commit it did not make.
- **Trust a green it didn't check.** `rule` Builder reports are claims. The supervisor reads the full diff and names any file it did not open. When a builder finishes a piece you can try, a fresh inspector model tries it the way you would, presses each control on the changed screens once, up to a limit, lists what it did not press, and replies PASS, FAIL or NOT CHECKED with the command and its output. Only the supervisor can accept a PASS.
- **Call another AI vendor's model.** `rule` This edition runs Claude models only; name another vendor and boss says so in one line.
- **Add tools or log in on its own.** `rule` It tells you what is missing.
- **Loop.** `rule` One bounce, then a fresh Opus builder takes over. A debate gets one rebuttal round at most.
- **Store secrets** in memory. `rule`
- **Report in more than 8 lines.** `rule`

## How it works

Your task flows through these steps:

1. Sharpen the ask.
2. The supervisor decides: small, local work is done inline; bigger work goes to a builder (haiku · sonnet · opus); anything hard to undo goes to the Fable advisor or a debate first.
3. The supervisor reviews the full diff, whichever path the work took.
4. Re-run the gate and exercise the change.
5. Finish with an 8-line report.
6. Before a large or risky push, one fresh reader reads the whole unshipped change.

<details>
<summary>The loop, step by step</summary>

1. Supervisor sharpens the ask (precise operation, separable tasks, a pass/fail it can check, boundaries — within the recon budget), traces the affected code, splits the task, records a content baseline (`git diff HEAD` plus hashed untracked files — `git status` alone misses an edit to an already-modified file). Risky areas (auth, permissions, migrations or stored data, concurrency, destructive or external effects, a public API break, an open design choice) are checked first and always go to a builder; the decision is printed as one `triage:` line before any edit. Small localized work stays inline — dispatch buys parallelism, specialization, or context isolation, and costs a session when it buys none. Recon past two quick reads goes to the builder, which traces its own bounded area.
2. Each builder gets a self-contained brief: `GOAL / REPO / FILES / CONTRACT / VERIFY / TOOLS / UNTOUCHED / DONE WHEN / FACTS / LESSONS` — the checks that prove the job is done (written from your ask and seen failing before any edit), exact gate commands, explicit no-touch list, decisions carried forward from earlier subtasks, and up to ten of your remembered preferences and project notes that match.
3. Builders verify their own work and return a structured report that opens with a status (a builder may say `BLOCKED` instead of guessing) and shows each contract check failing before the change. They never commit.
4. Supervisor reviews the diff (test edits first) and surfaces judgment calls. The decisive check then runs on the path you would use (UI: drives it and checks a screenshot): by a fresh inspector after a builder's work, by the supervisor itself for small inline work.
5. Small defect → supervisor patches it. Substantial → one delta bounce to the same agent. Still wrong → a fresh Opus builder takes over. No loops.
6. Queues get a progress file, decided-facts carry-forward, and a coherence close (full gates + repo-wide grep) at the end.

</details>

## The lanes

Rung zero is inline: small, local work never leaves your chat. Above that, six model lanes:

From cheaper to stronger:

- haiku — mechanical, pattern exists, zero design decisions
- haiku-deep — fiddly-mechanical: the cheap-model-thinking-hard bet
- sonnet — standard feature/fix, clear spec
- sonnet-deep — hard but contained
- opus — cross-cutting, security, uncertain spec
- opus-deep — rare, genuinely hard

And the lanes off the ladder:

| Lane        | For                                                                  |
| ----------- | -------------------------------------------------------------------- |
| errand      | bounded read-only lookup — docs, MCP/skill queries, tool runs; returns an answer, never edits |
| advisor     | one-exchange critique, on demand — a blocking decision or the user asks |
| inspector   | tries each finished piece the way you would, and presses each control on the changed screens once |
| reader      | reads the whole unshipped change once, before a push; always Opus |
| debate      | validate an approach when 2+ real options exist (see below)          |

## Debate — validating an approach

When you want proof that an approach is the best one before expensive work, say `debate it` (or `validate this approach`, `compare options`, or just ask which way is best). Boss also starts one by itself when a build hits a hard-to-undo design choice with 2+ real options that one advisor can't settle, using Claude models only. The supervisor:

1. Traces the code and frames 2–3 real candidate approaches with shared facts. When the options aren't clear, or you ask an open question ("what's the best way to X"), it first runs an **open round**: 2–3 models answer blind with no options given, and the candidates come from their answers — so the debate isn't capped by the supervisor's own framing. If they all agree and no rival can be named, you get that consensus, marked as untested.
2. Spawns one read-only **advocate** per candidate, in parallel, on **different models** (default Sonnet + Opus) so it isn't one model arguing with itself. Each argues its position with `file:line` evidence and must concede the condition under which a rival wins.
3. A **judge** rules — Fable by default (Opus when Fable isn't available), or whoever you name (`judge with opus`; if that model was arguing, Fable takes its place). Everyone argues blind: advocates and the judge see only labels (Advocate A, B…), never which model said what; you get the mapping in the verdict. It replies `WINNER / WHY / RISKS / WHAT WOULD CHANGE THE VERDICT` — or `INSUFFICIENT EVIDENCE` / `REFRAME` when a forced winner would be false confidence.
4. Too close → one delta rebuttal round (each advocate sees only the attacks against it), then the judge decides. Never a third round.
5. You get a compact verdict; the expensive work still waits for your green light. A debate boss started itself during a build ends as a pick: built straight away if a wrong pick is cheap to redo, otherwise asked as one question with the winner as boss's pick.

Cost dials apply: `careful with tokens` → 2 cheap advocates, Opus judges. `think more` → Opus advocates, Fable judges. Every seat is a Claude model.

## Challenge mode — iterating a plan

Add `challenge it` to any request (or ask in your own words, like "double-check this plan with another model"). One writes, others check, the writer fixes, and they repeat until everyone is happy. If they still disagree, a judge decides.

If you don't name anyone, boss picks the team by how hard the task is:

| Task | Writes | Checks | Judges |
| --- | --- | --- | --- |
| Simple (boss would just do it; it says so, and "skip" builds straight away) | Haiku | Sonnet | Fable |
| Normal | Sonnet | Opus | Fable |
| Hard: security, permissions, data or migrations, concurrency, destructive or external effects, public APIs, open design questions | Sonnet | Fable | Opus |

When boss picks, the checker is always stronger than the writer (your own picks win, after one warning), and the judge never takes part in the back-and-forth. `think more` moves one row down the table, `careful with tokens` one row up.

<details>
<summary>Picking the team, rounds, and the rest of the rules</summary>

- `challenge it` lets boss pick; `sonnet writes, opus checks` (optionally `, fable judges`, or more checkers: `sonnet writes, opus and fable check`) picks it yourself.
- If your request asks for something to be built, boss builds it as soon as everyone agrees. `plan …, challenge it` stops at the plan instead. Boss pauses to ask first if a judge had to decide, a check failed, the check didn't finish, or the plan deletes data, reaches outside the repo or can't be undone.
- `who can challenge?` lists the models you can pick; `show me the discussion` shows the full back-and-forth.
- Everyone is blind: the writer, checkers and judge see only roles (Writer, Checker 1…), never which model is which. You still see the real names.
- `writer opus, checker fable, judge sonnet` works too. The same model as writer and checker gets one warning first.
- A checker can't just say "looks good": it has to show what it actually checked, or it doesn't count.
- On risky work boss has one stronger model check the plan by itself and offers this fuller check without waiting: say "check it harder". Say "don't auto-check plans" and both stop (the diff review and the fresh-model check of the result still run).
- Up to 3 rounds by default. Boss asks before going further, with a hard stop at 5 rounds or 10 calls unless you lift it.
- Every seat and the judge are Claude models.

</details>

## What's inside

- `skills/boss/SKILL` — the orchestration protocol (triage, briefs, review, escalation)
- `skills/boss/challenge` — challenge-mode procedure, read only when you ask for one
- `skills/boss/debate` — debate procedure, read only when a debate runs
- `skills/boss/inspect` — inspection procedure, read only when an inspection runs
- `skills/boss/design` — design guide the builder follows when a page or screen has no look yet
- `skills/boss/mode` — full-chain procedure, read only when you ask for boss mode
- `skills/boss/handoff` — manual checkpoint to paste back, resume from a pasted one, plus when to suggest /clear
- `skills/mode/SKILL` — the /boss:mode command: loads boss and runs the full chain; never starts on its own
- `skills/handoff/SKILL` — the /boss:handoff command: loads boss, prints a checkpoint or resumes from a pasted one; never starts on its own
- `agents/builder` — implementer contract — rules + report format, model chosen per dispatch
- `agents/builder-deep` — same contract at high reasoning effort
- `agents/errand` — bounded read-only lookup contract — answers, never edits; Agent tool denied too
- `agents/fable-advisor` — design critique before irreversible decisions; advises, never edits
- `agents/advocate` — argues one assigned approach in a debate; read-only, evidence-cited
- `agents/inspector` — tries a finished change like the user would and presses each control on the changed screens, on scratch copies; reports PASS / FAIL / NOT CHECKED
- `agents/reader` — reads the whole unshipped change once, before a push; reports, never edits

Every entry above is a markdown file.

<details>
<summary>Nothing automatic: what guards a builder</summary>

Boss ships no script and nothing that runs automatically. Anthropic's plugin directory accepts neither from organizations that are not Verified, so the tripwire that used to block push, commit and other destructive Bash from builder agents is gone (it stays in the git history at commit `1913e26`, with the benchmark and the tests). What remains: the builder contract forbids those commands, and after every dispatch the supervisor compares HEAD, refs and the content baseline and reads the full diff. A commit, or a push that moves a tracking ref, is caught after the fact, not prevented. A write to GitHub or another remote service through a command-line client or an HTTP request is not caught.

</details>

<details>
<summary>Read-only lanes: how far "read-only" goes</summary>

The errand agent has Write/Edit/NotebookEdit/Agent hard-removed at dispatch; the advisory lanes (`fable-advisor`, `advocate`) instead enumerate a closed `tools:` list, which also withholds every MCP server. The `inspector` and the `reader` have a closed `tools:` list too. No lane has a guard on push or commit: each agent's own rules are the check, plus the supervisor's HEAD and ref compare after a dispatch (and a stash compare around the inspector and the reader). None of these is read-only enforcement: Bash stays live in every one of these lanes. A plugin cannot sandbox a shell, so an authenticated CLI can still reach the outside world, the errand lane keeps every writable MCP server the session carries, a `Skill` that runs in its own subagent brings its own tools, and an unchanged content baseline cannot see commits, pushes, or external state. The brief's READ-ONLY line is the contract; re-running decisive checks yourself is the enforcement.

</details>

<details>
<summary>Scoping what an agent can reach</summary>

There is no per-dispatch scoping: the Agent tool takes no tools parameter. A lane's surface is fixed in its agent file:

| Frontmatter | Effect |
| ----------- | ------ |
| `tools:` | Allowlist: the lane gets exactly what you name and nothing else. Omit `Skill`, the MCP tools or `ToolSearch` and the lane cannot reach them — verified: an agent pinned to `Read, Glob, Grep, Bash` sees no MCP at all |
| `disallowedTools:` | Denylist, takes patterns — `mcp__github`, `mcp__*` |
| `mcpServers:` | Ignored in plugin agent files — the loader warns and drops it. Subagents inherit the session's servers; close `tools:` to withhold them |
| `skills:` | Preload full skill content at startup |

Omitting `tools:` inherits everything, but MCP schemas are **deferred**: names only, ~0 tokens until a tool is actually called. That is why the errand lane omits it. Inheriting is what lets it run skill and MCP errands, and it costs nothing until one is used.

</details>

## What it runs and sends

Boss is markdown only. It has no server, makes no network calls of its own and collects nothing.

- **No scripts, nothing automatic.** Boss sends nothing to its author. What it saves on your machine is listed under Memory below and on the privacy page.
- **Subagents** run inside your Claude Code session, on your own Anthropic account, like any other subagent. They run the commands a task needs (tests, builds, searches) in your repo.
- **The inspector** runs your app's real entry point (the CLI, localhost requests, playwright-cli if available) against scratch copies of your repo, or against a test address you name yourself. It runs on your own account like any other subagent.
- **Claude models only.** This edition calls no other AI vendor.
- **Memory.** When you state a standing preference ("keep reports short"), boss saves it to Claude Code's own auto-memory on your machine. It offers a one-line addition to your personal instructions file and writes it only if you say yes. The note on how to test your app is also saved only after your yes. It never stores secrets. The handoff is separate: `/boss:handoff` only prints a checkpoint in chat for you to keep. Boss does not store or read it. Upgrading from 1.21–1.23: delete the `boss-handoff` memory file and its "Boss handoff pending" line from your project's memory folder; boss no longer reads or removes them.

## Requirements

- Claude Code with subagent support (agent definitions, per-dispatch model overrides).
- Access to the models you want in the lanes; edit the `model:` frontmatter in the agent files under `agents/` to match your plan.
- A Sonnet or Opus main session. Boss's supervisor is your main model; in our tests Haiku as supervisor skipped boss's own rules (it accepted a user's wrong guess about a bug and committed unasked).

The plugin itself has **zero dependencies**: markdown only. Everything else is optional. When a tool is missing, boss degrades to the nearest available check, says so in its report, and suggests what to add.

<details>
<summary>Optional tools</summary>

| Tool | Unlocks |
| ---- | ------- |
| playwright-cli | driving UI work through the changed interaction |
| any prompt-writing skill | copy-paste prompts for other tools on explicit ask |

</details>

## License

Licensed under Apache-2.0. Copyright (c) 2026 Mohamed Fayed. Free to use, modify, fork and sell. Redistributions keep the copyright line in each file, the notice file's text and a copy of the license, and mark changed files. Versions up to and including 1.21.1 were released under MIT.
