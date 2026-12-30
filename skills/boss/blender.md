# 3D films and pictures

For a film, clip or loop asked to look as real as a photo, and for any 3D picture. Every other video → `video.md`, which makes solid 3D ones too, much faster. A film from here is silent; when it should have a voice, music or words, `video.md` adds them: make the sound first, give this maker its length and times, and put the finished film into `video.md`'s drawn version as the picture. Not for movement on a web page (menus, scrolling, charts), a slideshow of the person's own photos or screen recordings: those need none of this. A tool the person named wins.

It is made with Blender, always the latest stable. Do this yourself, before the questions and the dispatch, every time:

1. **What is here:** `blender --version`, else the app in its usual place (Mac: `/Applications/Blender.app/Contents/MacOS/Blender`). `ffmpeg -version` too: it checks the finished film for flashes. Missing → its command (`brew install ffmpeg`, `winget install --id Gyan.FFmpeg -e` or `sudo apt install ffmpeg`) joins the question of step 3; no such question, or a no → no extra question, and the report says the film was checked by eye only.
2. **What is newest:** open https://download.blender.org/release/, take the highest `Blender<n>` folder, and in it the highest version. Never a beta, a release candidate, a daily build or a copy from another site. Can't look it up → say so in the report, never guess a number.
3. **Same version** → go on, no question about it. **Missing or older** → one picker question, together with the others the ask needs, in everyday words: what Blender is (a free program that makes 3D films), the version they have and the newest one, and the exact command. Nothing is installed or updated before their yes; then you run that command and no other.

| | Install | Update |
|---|---|---|
| Mac | `brew install --cask blender` | `brew upgrade --cask blender` |
| Windows | `winget install --id BlenderFoundation.Blender -e` | `winget upgrade --id BlenderFoundation.Blender -e` |
| Linux | `sudo snap install blender --classic` | `sudo snap refresh blender` |

That program is not there, the copy came another way, or the command asks for their password (Linux) → the person runs the command, or the installer from https://www.blender.org/download/. After it, run `blender --version` again. Still older than the newest (the store behind that command can lag a few days) → go on with the version it gave, say so in the report, and ask no second question.

- **No to the update** → use the version they have and say so in the report. **No to the install** → make the best film the tools already here can, and say before the build that it will look drawn, not real.

## Who makes it

Dispatch `boss:filmmaker` in the background, model sonnet unless the scene is hard (then opus), never inline, however small. The namespaced name goes first here, so no "not found" error reaches the chat; the bare `filmmaker` only on a manual install; neither exists → the SKILL.md fallback, with `agents/filmmaker.md` of this plugin as the contract. Its own file holds the steps: stills, preview, timing, the long render, the checks, clearing up. The brief adds only what it cannot know: FACTS carries the program's path and version and what the person said about the look, and FILES the film's name in REPO. Name no folder for the pictures: boss's hooks give it one, and the card counts from there. A new agent that carries on an unfinished film gets the old PICTURES folder in FACTS.

**A thing of their own** ("my bottle", "our product", a named place of theirs) and no picture of it in the ask or the project → ask once, before the build and with the other questions, for a photo of it, optional: `None, make one up` or `I'll send one`. "Go", "none" or a reply that skips it means none, and it never holds the build; the photo's path goes in FACTS. "A bottle" is anyone's: made up, no question.

**The preview.** A film whose full version takes over about 5 minutes comes back first as a `PREVIEW:` reply: a planned stop, no failure, no bounce and nothing to inspect yet. Look at frames of it first, the brightest and the most sudden ones included. A fault you can see (a flash, a hole, a jump) goes back to the same agent before the person sees anything; that spends no bounce. Then send it to the person, and ask one picker question: make the full film (about how many minutes), or change something first (they say what, then a new preview). Then wake the same agent with the answer. They ask for something else first → do that, and end that reply with the preview's question again. They drop the film → say in one line that it is dropped. They said "just go", or nobody can answer → send the preview and wake it at once to make the full film, no question.

The finished film gets its inspector like any other piece of work. A change asked for later goes to the same agent, or to a new one whose FACTS name the scene's script it kept, so the rest of the film stays the same. Other work the person asks for meanwhile is built and inspected as usual: a film being drawn holds nothing up. That includes the page or app the film goes into: once its words and steps are settled, build it on the first pictures or plain stand-ins of the same size, and put the real film in last.

## What the person hears

Their film, never how it is made. The program's name appears only in the install or update question; scripts, picture folders, commands and background work appear nowhere, the `triage:` and `adding:` lines and the agent's GOAL and short description, which the card shows, included. Say it like this:

- Start: "I'm making your film. The card shows how far it is. A long one comes as a quick preview first, usually within half an hour."
- Preview late: "The preview had a flash of light in it. I'm fixing that before you see it."
- Preview: "Here is a quick preview: small and a bit rough, but the movement is final. The full film takes up to about 40 minutes. Shall I make it, or change something first?"
- Going on: "Making the full film now, up to about 40 minutes. You can keep working."
- Trouble: "The film stopped part way. I'm carrying on from there."
- Done: "Your film is ready", what it shows, how long it is, and that it is silent unless sound was asked for. Say what was checked in everyday words ("I went through every picture: no flash, no jump, nothing frozen"), never a command, in the report's `caught:` and `What I ran instead:` lines too.

**Handing it over.** The preview and the film reach the person as something to play: sent into the chat when this session has a tool that sends files, else a clickable full path on its own line. The report also says what was made up (a product with no photo is a stand-in) and, when it applies, that an older version of the program was used, in those words.
