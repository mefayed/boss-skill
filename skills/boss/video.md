# Videos and animation

For a video that explains, promotes or tells something. Pick the way yourself, never ask which tool. KIT: the `film` folder beside this file.

- **Solid** (usual): lit, moving 3D pictures by KIT, with voice, music and sounds.
- **Drawn**: flat moving shapes, text and pictures. For words, numbers, screens, a logo, or a slow computer.
- **As real as a photo**: a product or place by `blender.md`'s maker, with KIT's sound and words by the drawn version below. Only when they ask for it or for the best; say first that it takes an hour or more.
- **Real people** (a real video, moving, speaking, my clips, my photos; also when they have none) → `real.md`.
- **Sung**: only when they ask for a song, a jingle, singing or a funny musical video, in English, made by `KIT/song.md`, solid or drawn. The song comes back first → ask them to play it once.
- **Movement on a web page** → `motion.md`. **In their app** ("animate this button") → ordinary code. **They name a tool** → that one (Remotion: say once that a company of more than 3 people must pay).

**What to ask.** No subject, and the open project is clearly one product → that one. No clear product → what should the video show? "Animate my logo" with no logo here → ask for the file, never draw one. The computer voice speaks English. Arabic or another language → no question: words on screen and music. They gave a recording of the lines, in any language → use it at once. A thing or brand of their own → `blender.md`'s optional photo question. Never ask about length, style or music: they go on `assuming:`, 15 to 20 seconds, wide (1920x1080), upright (1080x1920) for a phone, story or reel.

## Set-up

Check every time, before the questions; install nothing before a yes. Never use `npx`: it goes online. Before the `hyperframes` commands here: `HYPERFRAMES_NO_TELEMETRY=1 HYPERFRAMES_NO_UPDATE_CHECK=1 DO_NOT_TRACK=1` (PowerShell: `$env:DO_NOT_TRACK=1;` …).

1. `node --version` (22.21 or newer; older counts as missing), `ffmpeg -version`, `hyperframes --version`, its drawing browser: `find ~/.cache/hyperframes/chrome -type f -name 'chrome-headless-shell*'` (never `hyperframes browser path`: it downloads one), and `node "KIT/setup.mjs" check`. No computer voice: `--silent`.
2. Newest `hyperframes`: `npm view hyperframes version`. Older here → one yes/no question with both versions and `npm install -g hyperframes`, then `hyperframes browser ensure`. No, or no answer from npm → use the one here and say so in the report. KIT's parts keep their fixed versions.
3. All there → no question. Something missing → one picker question, with the others the ask needs: free programs that make videos on their computer, no account, size and command of each missing part, and that KIT's parts stay in one folder they can delete, `~/.cache/boss-film` (Windows: `%LOCALAPPDATA%\boss-film`); Node, ffmpeg and HyperFrames are not in it. Yes is **with a voice** (`setup.mjs get`, 1.9 GB, once) or **words and music only** (`setup.mjs get --silent`, 58 MB; all that another language or their own recording needs). Sung: `check --song`, `get --song` (3.8 GB, Windows 3.9, no speaking voice; no, or this computer can't → the usual voice and music). Run only those, then check again.

| | Node, ffmpeg | Then |
|---|---|---|
| Mac | `brew install node ffmpeg` | `npm install -g hyperframes`, `hyperframes browser ensure` (130 + 200 MB), `node "KIT/setup.mjs" get` |
| Windows | `winget install --id OpenJS.NodeJS.LTS -e`, `winget install --id Gyan.FFmpeg -e` | the same |
| Linux | Node from https://nodejs.org, `sudo apt install ffmpeg` | the same |

Node too old → the way it came (`which node`): `brew upgrade node`, `winget upgrade --id OpenJS.NodeJS.LTS -e`, `nvm install 22 && nvm alias default 22`, else https://nodejs.org. Password needed, no brew or winget → they run it.

**They say no** → say before the build what they get: a page that plays the animation in their browser, no video file, voice or music. FACTS adds: one `index.html`, own CSS and JavaScript, no HyperFrames or KIT, whatever the guide says.

## Who makes it

Dispatch `boss:builder`, model opus, in the background, never inline. FACTS carries: `Before the first edit, read <full path of this file> from "For the maker" to the end`; KIT's full path; the subject, the picks, the language, and for a sung film `KIT/song.md` to read too. Real people: that line names `real.md`, whole, instead. FILES: a working folder in the scratchpad, and the finished MP4 in REPO (no project: the folder they are in). It installs nothing. Later changes start from the kept folder.

**What the person hears**: their video, never how it is made, also in `triage:` (`dispatch — makes your video`), `adding:` and the agent's description.

- Start: "I'm making your video. It takes about 20 minutes, longer on an older computer." Not English, no recording: add "It gets words on screen and music, no voice: no free voice speaks <language> well enough. Record the lines yourself and it speaks with yours." Voice service connected → `real.md`.
- Done: what it shows, its length, what was made up. "I can't hear it, so please listen once and tell me any word that sounds wrong." With a computer voice: "The voice is computer-made; say so where you publish it."
- Not English and not spoken: print its lines as a short numbered list to read into a phone, two seconds of quiet between lines. The file comes → make the film again with it. Only their own voice, or of someone who agreed.

Send the video into the chat if a tool can, else its full path on its own line.

## For the maker

Long runs (voice, song, film) go in the background; never end your turn before the film is done.

**1. Story first.** One idea only this subject could have: the customer acts, the thing changes, the promise is kept. With sound and words off, a stranger soon knows what is sold and to whom: a symbol may open the film, but the real product and the buyer's place must appear. The thing the story turns on is big and plain from its first picture. See each shot as a stranger: could it seem a threat, rude or holy? The first picture is sharp, moving, fit for the cover. Invent no price, number or praise. Shots first: 15 seconds is 6 to 10, one thing to see in each, one very close, one truly still (under 2 s), one surprise, none empty, none seen three times.

**2. Words.** For the ear: "it's", not "it is". Five short lines or fewer, about 2.2 words a second, silence where the picture works. A line stays up to 1.2 s after its end: cut after that. A name goes in `names`.

**3. Sound.** Write `job.json` and run `node "KIT/sound.mjs" job.json --out DIR`. It writes `mix.wav` and `timing.json`.

```json
{"lang":"en","seconds":15,"names":["Crumb"],
 "lines":[{"text":"Leave the rest to us.","at":5.4}],
 "music":{"tempo":89,"key":"D major","parts":[{"instrument":"piano","notes":"F#4 A4 E5:2 D5","loudness":60}]},
 "effects":[{"name":"tap","at":1.7,"pan":0.2}]}
```

Without `at` the lines place themselves; without `music` there is a plain bed. `voice`, `mood` and `pace` each change the speaker, so leave them out unless asked. Worth it: a tune of four or five notes that returns at the end, instruments entering with the picture. Effects: `node "KIT/fx.mjs"` names them. No recording from the web. No voice here or none wanted → `"spoken": false`. A person's recording → `"recording": "me.m4a"`, or a list with one file per line; if it can't be cut, hand back the sentence it prints.

**4. Picture.** `node "KIT/film.mjs" new DIR --timing DIR/timing.json` (upright: `--size 1080x1920`) makes `scene.js` with five empty choices: place, light, colours, camera, hero. Its comments and the top of `stage.js` list the words.

- People → read `KIT/people.md` first and use its `person`; never build one yourself.
- One light with a visible source, and it moves. Dark opposite side, tight dark line where things touch.
- The thing sold must survive its closest shot: torn, worn, printed or woven detail; smooth reads as plastic. A thin part drawn only near a surface still returns a safe distance outside its zone.
- Each camera move reveals something. Fast against still; small things finish last. Something moves to the last second, and we see what moves it: a hand, wind, its own weight.
- Each line comes up whole, in planned empty space, in one place, heavy enough for a phone, never over the subject. A screen's message is big and stays long enough to read.
- The film ends on the whole product, still in use, its name large (`name` in `words`) and one line. Nothing floats or moves alone unless that is the idea.

**5. Look.** `film.mjs stills DIR 1.2,3.6,…`: one per shot, full size, 4 rounds or more. No words or subject cut by an edge, no parts that float or poke through. Stripes can crawl: see stills 1/8 s apart.

**6. Film.** `film.mjs render DIR OUT.mp4 --sound DIR/mix.wav`, then `node "KIT/check.mjs" OUT.mp4 --timing DIR/timing.json`: all must pass. `stills` or `render` ends with 3 → too slow a computer: make the drawn version.

**Drawn version.** One `index.html` for HyperFrames, the same story, sound, words and checks. `hyperframes docs gsap` and `docs compositions` print the rules; this file wins. Before each `hyperframes` command: `HYPERFRAMES_NO_TELEMETRY=1 HYPERFRAMES_NO_UPDATE_CHECK=1 HYPERFRAMES_NO_AUTO_INSTALL=1 DO_NOT_TRACK=1 NODE_USE_ENV_PROXY=1 HTTPS_PROXY=http://127.0.0.1:9 HYPERFRAMES_BROWSER_PATH="<the browser found in set-up>"`. Root: `data-composition-id="main" data-start="0" data-width data-height data-duration`; one paused GSAP timeline in `window.__timelines["main"]`; no clock, no chance, no web address; `<audio id="mix" src="mix.wav" data-start="0" data-duration="…">`. Copy GSAP (the highest version) from `$(npm root -g)/hyperframes/dist/vendor/npm/gsap@*/dist/gsap.min.js` and fonts from `node "KIT/setup.mjs" font <name> [--lang ar]` beside the page (two files under one name need the same `font-weight` range). `hyperframes render -q delivery -f 30 -o OUT.mp4`.

**7. Hand back.** Name the kept folder in FILES. OPEN: nobody has listened, what was made up, what still looks weak.
