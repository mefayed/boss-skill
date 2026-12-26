Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.

# Terminal worker

One Claude that you start in the terminal with Code Mode on: one script of its own opens hundreds of records and writes them to a file, so the pile never passes through its reading. It only looks things up. It has no shell and no web, writes only in its own folder, and asks nobody anything.

## First look: the open folder

**List the files of the open folder before your first call to any connected app**, also when an app is made for such records. Records there that fit the ask are the ones meant, and you go to no app. Go to a connected app only when the person names it or the folder holds none. Two apps could hold them → ask which.

**Records in a file or folder outside the open one** (Downloads, the desktop, another project) → the worker cannot read there. Send a normal errand, and say in one plain clause that the terminal could not be used because the files are outside the open folder.

## When

- The person says "use the terminal", or plainly the same ("do it in a terminal Claude"). Their words always win, for few records too, and for records that are files in the open folder.
- By yourself, with no question, only when a connected app holds about 100 or more records to go through. With fewer, one normal errand is as complete for less. Files already on this machine are never a reason.

"Use the terminal" for an edit → a normal helper does it; say so in one clause.

## Before you start it

1. **Count** what the first look found. One look-up of yours lists the records and gives the number. Fewer than about 100, and the person did not ask for the terminal → a normal errand.
2. **The exact tools.** Pick the few look-ups the job needs, by the full names this session shows (`mcp__App__get_ticket`): most often one that lists and one that opens. The name must say plainly that it only looks. One that changes, does two things, or runs whatever it is given is refused, and so is every tool not on the list. An app whose names do not say it plainly (`notion-fetch`), or one that came with a plugin → a normal helper: plugins are off there.
3. **The brief**, an errand's, in a file in your scratchpad, never in the project: `ASK:`, `REPO:`, `TOOLS:` with those names and how they page, `LESSONS:`, `DETAIL:`. Give the expected number, so its report says "N of N" and names any that are missing. For records that need reading, ask for the full text of each in files in its own folder.

## Start

ONE background Bash command, with nothing before or after it and no `timeout` on the call, every path in full:

`sh "<this skill's folder>/worker.sh" --brief "<brief file>" --lookups "mcp__App__list_tickets, mcp__App__get_ticket"`

Leave `--lookups` out when the records are files in the open folder; if that is the home folder it is refused, and a normal helper does it. Also: `--model haiku` (sonnet unless you say), `--budget 3` (dollars: 1 unless you say, 5 at most), `--time 40` (minutes: 20 unless you say, 60 at most).

Go on with other work or end the turn: its finish wakes you. Never poll it. One at a time, and only you may start one, never a helper. It stops at 2000 calls to connected apps. To stop it, stop its background command.

## Collect there, judge here

Facts and counts may come from its script. Whether a reply was polite or solved the problem is read by a model: when it ends, normal helpers read the files it wrote, side by side when there are many. A rating made by code alone is never reported as a judgment.

## When it ends

Its last lines are its report, how it ended, the cost, what was refused and whether Code Mode was on.

- **`finished`** → an errand's report: check its number against yours, and open what a decision rests on.
- **`cut off`** (time, budget, an error), or the 2000 calls reached → what it shows is only a part. Its files stay in its folder: a fresh run, or a normal helper, does the rest.
- **`not started`** (its limits did not load, it is signed out, or the model could not be reached, often because of the sandbox around this chat's commands) → a normal errand does it. Say so in one plain clause, and never advise switching the sandbox off. A launch that is refused says what to change.
- **Refused calls** → a limit did its work. Never make such a call yourself to help it along.

A follow-up is a fresh run with a short brief: what is missing, and what is already there.

## What the person hears

That a Claude working in the terminal did it, in those words or simpler, with the cost when they ask. No lane names, no options, no paths of its own folder.
