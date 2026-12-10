---
name: mode
description: Boss at full strength for one task — debate the options, challenge the winning plan, build it, then have a fresh model inspect the result. Runs only when the user types /boss:mode.
argument-hint: [task]
disable-model-invocation: true
---
Copyright (c) 2026 Mohamed Fayed. SPDX-License-Identifier: Apache-2.0.

# Boss mode

The user asked for the full chain on one task.

1. If the boss rules (the text headed `# Boss — orchestration across Claude models`) are not already in this conversation, read the boss skill's main file in full: the markdown file `../boss/SKILL` (written here without its markdown extension), counted from this skill's base directory (the path shown when this skill loaded), and act as its supervisor from here on.
2. Read the markdown file `../boss/mode` (also without its extension here), counted from the same base directory, and run its chain on the task below. Every rule in the boss skill still holds.

Task: the text the user typed after the command, which follows below as ARGUMENTS; none shown means no task was attached.
