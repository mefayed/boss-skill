# Videos and animation

Pick the way and style yourself; never ask or name them. KIT: the `film` folder beside this file.

**Usual**: KIT's film with voice, music and sounds, in the subject's style:

1. **Handmade**: built from one real material from the subject (paper, felt, painted wood, clay). For a cartoon film, a shop, a story, a feeling. The hero: an animal or object, not a person.
2. **Solid**: lit, moving 3D. For a real product close up, metal, glass, food, light.
3. **Drawn**: flat moving shapes, text and pictures. For words, numbers, screens, a logo, a slow computer.

Their own words about a style win. One that can't be made gives way to the next by itself; the person hears only that their video is coming.

**Other ways**:

- **Real as a photo**: a product or place by `blender.md`'s maker, KIT's sound, words by the drawn version below. Only when they ask for it or the best; say first: an hour or more.
- **Real people** (moving, speaking, my clips or photos; also with none) → `real.md`.
- **Like a video they send or name** → `like.md` first; it picks the way.
- **Sung**: only when they ask for a song, jingle, singing or funny musical video; English, any style, by `KIT/song.md`. The song comes first: ask them to play it once.
- **Movement on a web page**: `motion.md`. **In their app** ("animate this button"): ordinary code. **They name a tool**: that one (Remotion: say once that a company of more than 3 people must pay).

**What to ask.** No subject: the open project's product; none clear: what should the video show? "Animate my logo" with no logo here: ask for the file, never draw one. The computer voice speaks English; another language gets words on screen and music, no question. Use their recording of the lines, in any language, at once. Their own thing or brand: `blender.md`'s optional photo question. Never ask about length or music: on `assuming:`, 15 to 20 seconds, wide (1920x1080), upright (1080x1920) for a phone, story or reel.

## Set-up

Check each time, before the questions; install nothing before a yes. Never `npx`: it goes online. Before the `hyperframes` commands here: `HYPERFRAMES_NO_TELEMETRY=1 HYPERFRAMES_NO_UPDATE_CHECK=1 DO_NOT_TRACK=1` (PowerShell: `$env:DO_NOT_TRACK=1;` …).

1. `node --version` (22.21 or newer, else missing), `ffmpeg -version`, `hyperframes --version`, its drawing browser: `find ~/.cache/hyperframes/chrome -type f -name 'chrome-headless-shell*'` (never `hyperframes browser path`: it downloads one), and `node "KIT/setup.mjs" check`. No computer voice: `--silent`.
2. Newest: `npm view hyperframes version`. Older here: one yes/no question with both versions, then `npm install -g hyperframes` and `hyperframes browser ensure`. No, or npm silent: use the one here and report it. KIT's versions stay fixed. For a video they like, also `hyperframes measure --help`: missing → this same question; still missing → go on, `like.md` says how.
3. Something missing: one picker question, with the others: free programs on their computer, no account, each part's size and command, KIT's parts in one folder they can delete, `~/.cache/boss-film` (Windows: `%LOCALAPPDATA%\boss-film`; not Node, ffmpeg, HyperFrames). Yes: **with a voice** (`setup.mjs get`, 1.9 GB, once) or **words and music only** (`get --silent`, 77 MB, enough for another language or their own recording). Sung: `check --song`, `get --song` (3.8 GB, Windows 3.9, no speaking voice; if they say no or this computer can't: the usual voice and music). Run only that, then check again.

Mac: `brew install node ffmpeg`. Windows: `winget install --id OpenJS.NodeJS.LTS -e`, `winget install --id Gyan.FFmpeg -e`. Linux: Node from https://nodejs.org, `sudo apt install ffmpeg`. Then: `npm install -g hyperframes`, `hyperframes browser ensure` (130 + 200 MB).

Old Node, the way it came (`which node`): `brew upgrade node`, `winget upgrade --id OpenJS.NodeJS.LTS -e`, `nvm install 22 && nvm alias default 22`, else https://nodejs.org. Password needed, no brew or winget: they run it.

**They say no**: tell them before the build: a page that plays in their browser, no video file, voice or music. FACTS adds: one `index.html`, own CSS and JavaScript, no HyperFrames, KIT or `STILLS:` stop, whatever the guide says.

## Who makes it

`boss:builder`, model opus, in the background, never inline. FACTS carries: `Before the first edit, read <full path of this file> from "For the maker" to the end`; KIT's full path; the subject, style, language and picks; for a sung film `KIT/song.md` to read too. Real people: that line names `real.md`, whole. A video they like: `like.md` to read too, the video's full path, what in it is theirs. FILES: a working folder in the scratchpad, kept for later changes, and the finished MP4 in REPO (no project: the folder they are in). It installs nothing.

**Fresh eyes.** Before the long drawing the maker stops once with `STILLS: <path>`: planned, no failure, no inspector yet. Send `boss:viewer`, model opus, with only that path, what the film is for in one sentence, and `SCRATCH:` with an empty folder; never how or by whom it was made. Message the same maker its fixes word for word, or `GO`, also when no answer came. One round, never a second viewer, also after "just go". No such agent → `general-purpose`, model opus, with `agents/viewer.md` inlined.

**The person hears** of their video, never how it is made, in `triage:` (`dispatch — makes your video`), `adding:` and the agent's description too.

- Start: "I'm making your video. It takes about 40 minutes, longer on an older computer." Not English, no recording: add "It gets words on screen and music, no voice: no free voice speaks <language> well enough. Record the lines yourself and it speaks with yours." Voice service connected: `real.md`.
- Fresh eyes, at most: "I'm looking at it with fresh eyes before the final drawing."
- Done: what it shows, its length, what was made up. "I can't hear it, so please listen once and tell me any word that sounds wrong." Computer voice: "The voice is computer-made; say so where you publish it."
- Not English and not spoken: print its lines, numbered, to read into a phone, two quiet seconds between. Make the film again with that file. Only their voice, or one who agreed.

Send the video into the chat if a tool can, else its full path, alone on a line.

## For the maker

Long runs go in the background. Never end your turn before the film is done, but once in step 5.

**1. Story first.** One idea only this subject could have: the customer acts, the thing changes, the promise is kept. With sound and words off, a stranger soon knows what is sold, to whom: a symbol may open, but the real product and buyer's place must appear. What the story turns on is big and plain from its first picture. Could a shot seem a threat, rude or holy? The first picture is sharp, moving, fit for the cover. Invent no price, number or praise. Shots first: 6 to 10 in 15 seconds, one thing to see each, one very close, one truly still (under 2 s), one surprise, none empty, none seen three times.

**2. Words.** For the ear: "it's", not "it is". At most five short lines, about 2.2 words a second, silence where the picture works. A line stays up to 1.2 s after its end: cut later. A name goes in `names`.

**3. Sound.** Write `job.json`; `node "KIT/sound.mjs" job.json --out DIR` writes `mix.wav` and `timing.json`.

```json
{"lang":"en","seconds":15,"names":["Crumb"],
 "lines":[{"text":"Leave the rest to us.","at":5.4}],
 "music":{"tempo":89,"key":"D major","parts":[{"instrument":"piano","notes":"F#4 A4 E5:2 D5","loudness":60}]},
 "effects":[{"name":"tap","at":1.7,"pan":0.2}]}
```

No `at`: the lines place themselves. No `music`: a plain bed. `voice`, `mood` and `pace` change the speaker: only when asked. Worth it: a four or five note tune that returns at the end, instruments entering with the picture. `node "KIT/fx.mjs"` names the effects. No recording from the web. No voice here or none wanted: `"spoken": false`. A person's recording: `"recording": "me.m4a"`, or a list, one file per line; if it can't be cut, hand back what it prints.

**4. Picture.** `node "KIT/film.mjs" new DIR --timing DIR/timing.json` (upright: `--size 1080x1920`) makes `scene.js`; its comments say how to fill its empty choices.

- Handmade: add `--look craft`; first read `KIT/craft.md`, and for a dog, cat or rabbit `KIT/animal.md`.
- Solid: words at the top of `stage.js`. People: first read `KIT/people.md` and use its `person`, not your own.
- Drawn: see below.

A style that ends with 3, fails twice at the same thing or lacks a part gives way, whatever its message says: handmade → solid → drawn. Same story, sound and words, in a new folder with `timing.json` and `mix.wav` copied in. For all three:

- One light with a visible, moving source. Dark opposite side, tight dark line where things touch.
- The thing sold must survive its closest shot: torn, worn, printed or woven detail; smooth reads as plastic. Solid: a thin part drawn only near a surface returns a safe distance outside its zone.
- Each camera move reveals something. Fast against still; small things finish last. Something moves to the last second, by a cause we see (hand, wind, weight).
- Each line comes up whole, in one planned empty place, heavy enough for a phone, never over the subject. A screen's message is big and up long enough to read.
- The end: the whole product, still in use, its name large (`name` in `words`), one line. Nothing floats or moves alone unless that's the idea.

**5. Look.** `film.mjs stills DIR 1.2,3.6,…`: one per shot, full size, 4 rounds or more. No words or subject cut by an edge, no part that floats or pokes through. Stripes can crawl: see stills 1/8 s apart. Stop: copy the last stills, one per shot, second in the name, into a new folder, and answer only

`STILLS: <absolute path of that folder>`

Back comes `GO` or at most three fixes: check each against the picture, fix those that hold, look again, go on. No second stop, also in another style.

**6. Film.** `film.mjs render DIR OUT.mp4 --sound DIR/mix.wav`, then, after every drawing, `node "KIT/check.mjs" OUT.mp4 --timing DIR/timing.json`. Its last line must be `every measured point passed`, else the film is sent back; look at each `LOOK`.

**Drawn version.** One `index.html` for HyperFrames, same story, sound, words and steps. Rules: `hyperframes docs gsap`, `docs compositions`; this file wins. Before each `hyperframes` command: `HYPERFRAMES_NO_TELEMETRY=1 HYPERFRAMES_NO_UPDATE_CHECK=1 HYPERFRAMES_NO_AUTO_INSTALL=1 DO_NOT_TRACK=1 NODE_USE_ENV_PROXY=1 HTTPS_PROXY=http://127.0.0.1:9 HYPERFRAMES_BROWSER_PATH="<the browser found in set-up>"`. Root: `data-composition-id="main" data-start="0" data-width data-height data-duration`; one paused GSAP timeline in `window.__timelines["main"]`; no clock, no chance, no web address; `<audio id="mix" src="mix.wav" data-start="0" data-duration="…">`. Beside the page copy the highest GSAP from `$(npm root -g)/hyperframes/dist/vendor/npm/gsap@*/dist/gsap.min.js` and fonts from `node "KIT/setup.mjs" font <name> [--lang ar]` (two files under one name need the same `font-weight` range).

- Step 5: `hyperframes snapshot DIR --no-end --at 1.2,3.6 -o DIR/stills`, and `hyperframes check DIR --json --no-contrast` (upright: `--safe-zone=standard`) for small words, unread lines, blank or dead stretches. Some are false: look at each; ignore the exit code.
- Step 6: `hyperframes render DIR -q delivery -f 30 -o OUT.mp4`, then `check.mjs`.

**7. Hand back.** The kept folder in FILES. OPEN: nobody has listened, what was made up, what looks weak.
