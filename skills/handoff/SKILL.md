---
name: handoff
description: Print a checkpoint of unfinished boss work in chat to keep and paste back after /clear, or resume from a pasted one. Runs only when the user types /boss:handoff.
argument-hint: [note | resume]
disable-model-invocation: true
---
Copyright (c) 2026 Mohamed Fayed. SPDX-License-Identifier: Apache-2.0.

# Boss handoff

The user typed the handoff command.

1. If the boss rules (the text headed `# Boss — orchestration across Claude models`) are not already in this conversation, read the boss skill's main file in full: the markdown file `../boss/SKILL` (written here without its markdown extension), counted from this skill's base directory (the path shown when this skill loaded), and act as its supervisor from here on.
2. Read the markdown file `../boss/handoff` (also without its extension here), counted from the same base directory. Argument `resume` → run its Resume on the checkpoint the user pasted (none pasted → ask for it). Anything else, or none → run its Print, with the argument as a note. Every rule in the boss skill still holds.

Argument: the text the user typed after the command, which follows below as ARGUMENTS; none shown means no argument.
