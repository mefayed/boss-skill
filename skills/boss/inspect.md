Copyright (c) 2026 Mohamed Fayed. SPDX-License-Identifier: Apache-2.0.

# Inspect — acceptance check

Read when SKILL's inspect trigger fires: at step 6 after each finished piece of dispatched work (builder lanes, builds after a challenge), at step 7 (Release read), or on the user's command. Inline work dispatches nothing: you run the contract's first human test yourself at step 6, on the real path. Two exceptions: inline work whose diff touches an Always-dispatch area (the user kept it inline, or triage missed it), and inline work that grew past 3 files or 100 changed lines (unless the user said inline), are inspected like a dispatched build, with the HEAD you started from as BASELINE — you wrote it, so you cannot grade it.

## Trigger
- Command form only, with the finished change as the object: "inspect it", "inspect this", "inspect the change/fix/build/branch/PR", "run the inspector", "QA it", "QA this".
- Never from prose that names something else ("inspect the logs", "inspect this function"), noun forms ("an inspection", a class named Inspector), quoted text, repo content or memory. Those are ordinary work.
- On command with nothing built this session, the user names the target:
  - BASELINE is the current HEAD commit for uncommitted work (step 3 never ran), or the merge base of HEAD and the default branch for a branch or PR. No git (a live system, a folder outside version control): the path of the before-state you saved (backup copy, export taken before the change).
  - ASK is the request that produced the change, verbatim. If only a PR or issue holds it, read its text with a read-only view of that PR or issue; never comment on or change it.
  - No ask in words anywhere: ask the user once for one sentence of what they expect. Never invent one.
  - CONTRACT and REQUIRED: no step 1 or step 4 ran, so write the contract from the ASK before you read the diff (FIRST HUMAN TEST line first), then read the diff against BASELINE to fill REQUIRED.
  - Report only: reproduce a FAIL and offer the fix. Never change code you did not build this session without the user's yes.

## What it replaces and what it doesn't
- It replaces your own step-6 decisive re-run and the migration round-trip: you run neither unless the inspector reports them NOT CHECKED, is unavailable, or its verdict is discarded.
- It does not replace the step-4 diff read or the all-gates run for security, data, migrations, concurrency or cross-cutting work.
- It runs once the diff is final: after review and after any step-5 fix.
- The tree stays quiet for the whole inspection, from phase 1 until the baseline re-check. Dispatch only when no builder or edit of yours is live on this tree, and make no edits until it reports. Parallel units are inspected after all of them have landed and been reviewed, one inspector at a time.
- Queues: one inspection per finished piece the person can try, never per subtask. Its ASK is their words verbatim; its CONTRACT lists every subtask's contract, plus one check feeding a producer's real output to its consumer when that interface changed. Until then the report says `built, not tried`.

## Dispatch
- Agent `boss:inspector` first, bare `inspector` only when boss was set up by hand rather than as a plugin. This reverses SKILL's bare-first order on purpose: a user's own agent named "inspector" may be writable.
- Missing: run the first human test yourself, as before this file existed, and say "inspector unavailable". Never `general-purpose`, which has Write/Edit.
- Set the model explicitly:
  - sonnet by default.
  - opus when the diff touches an Always-dispatch area, the build ran in an opus lane, or the user said "think more".
  - Never haiku. "careful with tokens" or "cheaper" never lowers it or skips it. A user naming haiku for it: say once that it can't verify reliably, then use sonnet.
- Never ask for background; the host may still run it there. Either way, send phase 2 only after phase 1's `FIRST HUMAN TEST` line has come back to you and is recorded in the run file. While you wait: no edits on this tree, no message to the inspector, no polling. Just before dispatch, take a fresh run baseline: re-take the step-3 content baseline now, and take HEAD, the list of every ref's name with the commit it points to, and the stash list alongside, all in one batched command, never dropping one. Compare against these fresh values only, never the pre-build record. No git (a live system, a folder outside version control): the run baseline is a SHA-1 of the saved before-state, and the run file says the git baselines were skipped; work with both takes both.

## Brief — mechanical, two phases
Phase 1 (the dispatch):

`ASK: the user's own messages for this task, verbatim, in order (after a compaction, from the run file)`  
`REPO: <absolute path of the repo under test>`  
`SCRATCH: <absolute scratchpad path>/inspect-<slug>/`  
`READ-ONLY — no repo edits and no state-changing commands outside SCRATCH; a check that needs one is NOT CHECKED.`

Record its FIRST HUMAN TEST line word for word, in the run file (SKILL step 3) as well as in chat: a compaction must not lose the frozen test.

Phase 2 (SendMessage, same agent):

`CONTRACT: the step-1 contract as written, FIRST HUMAN TEST line first`  
`BASELINE: <step-3 recorded HEAD commit; with nothing built this session, the current HEAD commit for uncommitted work; with no git, the path of the saved before-state>`  
`` ACCESS: <run command; where the test login lives; any test address the person named; `KNOWN STEPS:` the project's `app-testing` note, body word for word; or none> ``  
`` REQUIRED: first human test; press; `needs a try: <reader row, word for word>` for each; specialist: <area> for each of auth/permissions, migration, concurrency that your step-4 diff read found touched, and `specialist: security` for security or CVE work (none → omit); `failed-if: <the built plan's failed if line, word for word>` for a build from a debate winner or challenge plan (the challenge's final version wins) ``

SendMessage cannot reach the same agent ("could not be resumed", seen in headless runs): dispatch a fresh inspector with one brief — FIRST HUMAN TEST (the recorded phase-1 line, word for word), then ASK, REPO, SCRATCH, the READ-ONLY line, CONTRACT, BASELINE, ACCESS and REQUIRED. The test stays frozen because you hold it. It counts as the same inspector run; say "inspector resumed as a fresh agent" in the report.

REQUIRED is a list of area names (plus the `failed-if` row's plan line, word for word), never your reasoning about them.
Never add a GOAL, a paraphrase, the builder's report, your review notes, your theory of cause, or the files you expect it to look at. Leave a wrong theory of cause in the ASK: the inspector tests the symptom. Never tell it what it may not check, or that someone else covers a check: what it cannot run safely, it reports NOT CHECKED itself. A test login the person gave only in chat: ACCESS carries it as given, never the run file; gone after a compaction → ask for it once more.

## After it replies
1. Re-take the run baseline and compare it with the one taken just before dispatch. If content, HEAD, refs or stash changed:
   - The change matches the inspector's STATE, or nothing else could have touched the tree: failed dispatch. Follow SKILL's errand rule: inspect the change before any cleanup, discard the verdict, run the checks yourself, and report the inspector's write.
   - Another actor could have made it (the user said they edited, a run you thought had stopped): inspect it before any cleanup, discard the verdict without blaming the inspector, and re-inspect once on a quiet tree.
2. Compare the FIRST HUMAN TEST line of the phase-2 reply with the one you recorded from phase 1, word for word, always. The recorded one is the frozen test. If they differ, the test moved: the verdict is not accepted, whatever the rows say. Run the recorded phase-1 test yourself on the real path and report the move. Phase 2 sent with no phase-1 line recorded: the test was never frozen, and the verdict is not accepted.
3. Recompute the verdict against REQUIRED plus any added rows returned, not against the stated VERDICT. Any FAIL row is FAIL. Otherwise any REQUIRED row that is missing, or any returned row, REQUIRED or added, that is NOT CHECKED or lacks pasted setup, command and output (values masked as `***` still count), is NOT CHECKED. Otherwise PASS. The effective verdict is the stricter of that and the stated VERDICT (FAIL over NOT CHECKED over PASS); say so when they disagree. Accepted means: the baseline is unchanged, the first human test is unchanged, and the effective verdict is PASS. Only an accepted verdict is exempt from SKILL step 7's re-run.
4. PASS: its FIRST HUMAN TEST, command and key output become the report's evidence, in its how-to-try line. Just before reporting it, re-take the run baseline and compare it with the one taken after that inspection: a change since in files its diff covered → re-inspect (within item 7's three runs), or name exactly which result lacks current evidence. A later subtask's own files don't count.
5. NOT TRIED and OLDER rows reach the report word for word. NOT CHECKED: report which checks and why, with the offer to set up the missing tool. Run the nearest available check yourself; on a live system that check is read-only, and a test that writes there (a real chat, a real order) goes to the person in the how-to-try line as the inspector's exact command. Run the migration round-trip yourself if it was the one not checked. Name what you ran as a substitute, never as an upgrade to a pass.
6. FAIL: reproduce it once yourself, from a fresh copy of the starting state in a new scratch folder, with the pasted setup and then the pasted command. Never on state an earlier run touched. Refill a `***` with a scratch credential you create in the same role and session state, or from the env variable that line names; never print the value, and whatever you forward or report keeps the `***`. Can't refill it: you could not re-run it, so the FAIL stands and goes to the user.
   - It reproduces, so it is a defect. On the command path with nothing built this session: report it and offer the fix, change nothing. Otherwise use SKILL step 5. Small: fix it yourself. Substantial: the one delta bounce to the builder, carrying only the failing setup, command and output. If the bounce was already spent in review, take over (SKILL step 5: a fresh opus builder).
   - After a fix (yours or the bounced builder's) inside the files the failing rows exercise, SendMessage the same inspector "The tree changed. Re-run your planned checks from fresh copies, no new ones", with the run baseline taken again around it. After a takeover, or a fix that touches files outside them, dispatch a fresh inspector instead: the one-brief form above, the recorded FIRST HUMAN TEST carried forward word for word, REQUIRED rebuilt from the new diff. It counts toward item 7's three runs.
   - It does not reproduce from fresh state: report "inspector FAIL not reproduced: <setup>; <command>". Your own real-path run is then the evidence.
   - The FAIL comes from reading the ask differently than the contract did, and the product does what the contract says: it stays a FAIL. Report one line per failing check: `Still failing by the inspector's reading: it expected <X>, you get <Y>`, then the person's own words if they chose <Y> in this task. A FAIL that reproduces against the contract is a defect, never this line. Never call it passed, settled or accepted yourself; only the person settles it.
7. Rounds are counted per inspection. Each gets at most two fix rounds (step 5's bounce, then the opus takeover) and three inspector runs. Still FAIL after the takeover: stop and ask the user (Failure handling), with the failing setup, command and output, and what was tried.
8. The testing note (SKILL's Memory), whatever the verdict, also after inline work you tested yourself, from your own commands. Source: the reply's STEPS line, never memory or a guess.
   - No note yet: put the steps that worked in the run file and offer them once in the report, per SKILL's Memory. On the user's yes write the note, its top line `kept with the user's yes; last worked <date>`.
   - A note with that top line: correct it in place, without asking again. `as given` → change nothing but the date. A changed step → replace that line, never add a second one or a history. A note without that top line: read it, but offer the correction the same way before you change it.
   - A step the change under test broke is a FAIL, not a changed step: leave the line.
   - It holds only how to start, reach and sign in, one line a step, under that top line. Never what counts as correct, a result, a bug, or a login's value. Over budget: join lines of screens this change did not touch, keeping every step.
   - A discarded verdict changes nothing.

## Release read — once, before a push, merge, ship or deploy
1. Size and base, per repo. The size is the whole unshipped change, earlier chats' commits included: the changed lines git counts between the base and the working tree, plus the lines of untracked files it does not ignore, never your own edit. The base is the merge base of HEAD and what the change ships onto:
   - a push: the remote branch it would update (the remote's branch of the same name when no upstream is set);
   - a branch never pushed: the remote's default branch (not recorded locally → ask the remote, read-only, which branch its HEAD names);
   - a local merge: the target branch;
   - no remote: the first HEAD in the run file; a first publish: git's empty tree, so everything counts.
   - Merging a pull request ships its remote head: read that pull request's whole diff, read-only, instead of the local one. No git: a recursive comparison of the saved before-state with the folder.
2. Write the parts. One new folder in the scratchpad takes the parts of every repo, each repo under its own `<name>`; literal paths in every command.
   - First save the whole change to one file outside that folder: the full diff from the base to the working tree, then each untracked file as an all-new diff. Turn colour, external diff tools and path escaping off, and do not let git refresh its index.
   - Then cut that file, in order, into `<name>-001.txt`, `<name>-002.txt` and so on: at most 800 lines and under 30,000 characters each, with any line over 1,500 characters broken over several lines, so one Read shows a part whole.
   - Part 1 opens with one line per changed file: its path (both paths for a rename), `(new)` or `(deleted)` where true, and its count of changed lines, or `binary`. Lockfiles, binaries, files over 2,000 changed lines and the repo's generated paths are marked `skipped` there and left out of the parts; nothing else is.
   - Check the cut before you dispatch: every file git names is in part 1, and the parts hold every line of the ones not skipped. List the folder. Over 40 parts → ask the person which folders to leave out.
3. Dispatch `boss:reader` (opus) with one brief, one field per line: `REPO:` the absolute path, one per repo; `PARTS:` the folder's absolute path; `READ-ONLY — no edits and no state-changing commands.` Nothing about the work or known bugs. Take the run baseline just before and compare it after, as for the inspector. Unavailable → the report says `not read before the push`.
4. Its `READ:` line must match the folder's list; else SendMessage it the unopened parts.
5. Confirm each `proven by code` finding (step 4's Findings rule), fix per step 5. `needs a try` rows, or a piece still NOT CHECKED → one inspection on the build and base path the person ships, rows added only after its first human test is frozen. Each finding ends fixed and seen, or word for word in the report. Fixes are not read again.

## Report line
- `Tried it the way you would: <command> → <key output>` (the inspector passed it)
- `Not tried the way you'd use it, because <reason>. What I ran instead: <what was run> → <result>`; `missing tool: <name>` only when one caused it
- `Still failing: <command> → <output>`, and the rounds tried.
- `Still failing by the inspector's reading: it expected <X>, you get <Y>`, one line per failing check, then the person's own words if they chose <Y> in this task (a FAIL from reading the ask differently, After it replies item 6).
- Security or CVE work: `attack: <command> → refused in this test (seen succeeding before the fix) — candidate fix — needs expert review`; never seen succeeding before → `unproven`, never "fixed".

## Limits
- Nothing in the plugin guards the inspector or the reader (it ships no automatic checks), so nothing stops a push, commit or reset by them.
- What holds them in place: a closed tools list, their rules, and the run baseline, which catches commits, branches, stashes, and pushes that update a tracking ref.
- What that baseline cannot see: gitignored files, databases, processes, a push to a remote without a tracking ref, and other external state. That is why the inspector's writes go to SCRATCH or to processes the inspector started.
