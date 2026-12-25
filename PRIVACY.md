# Privacy

Boss is a Claude Code plugin made of markdown files only: no scripts, and nothing that runs automatically on events. It has no server, collects no data and sends nothing to its author.

**What it reads.** The files and command output in the repo you are working in, through your own Claude Code session, only to do the task you asked for.

**What it stores.** Nothing between sessions. Boss's rules never use Claude's memory and never change your own instructions file. Claude Code's own memory feature is separate and works as you set it: if you ask Claude to remember something, Claude Code may save it. While it works it keeps notes in the session's temporary scratch folder, such as your task, the checks and, before a large or risky push, a copy of the change being read. A password, token or key you type is written there as `***`. `/boss:handoff` only prints a checkpoint in chat for you to keep; boss does not save it.

**What it sends.** Nothing by itself. Subagents run inside your Claude Code session on your Anthropic account, under Anthropic's terms. This edition runs Claude models only and sends nothing to any other AI vendor.

**Logins.** Boss reads no passwords or login secrets.

**Children.** Boss is a developer tool and is not intended for users under 18.

**Contact.** Questions: open an issue on the project's GitHub page.
