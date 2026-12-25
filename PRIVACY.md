# Privacy

Boss is a Claude Code plugin made of markdown files only: no scripts, and nothing that runs automatically on events. It has no server, collects no data and sends nothing to its author.

**What it reads.** The files and command output in the repo you are working in, through your own Claude Code session, only to do the task you asked for.

**What it stores.** When you state a standing preference ("keep reports short"), boss saves it to Claude Code's own auto-memory on your machine. It offers a one-line addition to your personal instructions file (the one that applies to all your projects) and writes it only if you say yes. It never stores passwords, tokens or keys. While it works it also keeps its own notes in the session's temporary scratch folder, such as your task, the checks and, before a large or risky push, a copy of the change being read. The handoff is separate: `/boss:handoff` only prints a checkpoint in chat for you to keep. Boss does not store or read it.

**What it sends.** Nothing by itself. Subagents run inside your Claude Code session on your Anthropic account, under Anthropic's terms. This edition runs Claude models only and sends nothing to any other AI vendor.

**Logins.** Boss reads no passwords or login secrets.

**Children.** Boss is a developer tool and is not intended for users under 18.

**Contact.** Questions: open an issue on the project's GitHub page.
