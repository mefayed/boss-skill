# Films of real people

For a film of real people moving: the person's own phone clips and photos, or free clips, with KIT's voice, music, sounds and words. For: real, real people, my clips, my photos. KIT: the `film` folder beside this file. Everything before "1. Look" is boss's, before the builder starts; the builder reads it for the rules, asks nothing and downloads nothing.

**Ask once:** "Do you have clips or photos of your people?" Yes → the folder, and tell them: to pick shots, Claude looks at the photos and at small pictures from the clips, so those go to Anthropic. Also needed: the name on the end card. Neither → free clips of real people, the next part.

**Only people who agreed to be in the video.** Say it when you ask for the folder. Children need a parent's yes. Invent nothing about the business: no price, number, year, praise or promise they did not give.

Set-up is `video.md`'s, for Node, ffmpeg, HyperFrames with its browser, and KIT's parts. A person with clips downloads nothing more. Work in your own folder: the job file goes there and names files by full path. Their folder is only read.

## None: free clips of real people

1. `node "KIT/clips.mjs" find "coffee shop" barista --out DIR`: one or two things to see, in plain English, never the person's or business's name. It asks mixkit.co, lists clips with their size, and makes one picture sheet. Open the sheet.
2. Choose 5 to 8 that look like one place and one day: same light, people and hands first, no sign, brand or holiday. Then `check 224 41856 … --out DIR`: it reads the licence on each clip's page (free, also for adverts) and adds up the size.
3. Ask one question: the site's name, how many clips, their size together, free, no account. Yes → `get --out DIR`, in the background. The clips are in `DIR/clips`: step 1 on that folder.

The site stops programs now and then. Then do what the message says; never look for a way around it.

They are real people, but not theirs: never call them staff or customers, and give them no words of praise. Say so when you hand over. Nothing fits → offer photos of people who don't exist, or the animated film of `video.md`.

## A person who speaks, or a natural voice in another language

KIT can't make these. Only when a tool of this session belongs to a connected service that can, offer it; otherwise name no service and never have the person open an account:

1. Look up what is left on the plan, without making anything. Then ask, for this one film: which service, the exact words it gets, what it takes from the plan, and that a free plan may put its logo on the picture or forbid adverts. One yes is one try; another try needs another yes. Never buy or upgrade.
2. Take a speaker and a voice for that language that the service itself offers, never a copy of a real person.
3. Cut its sound into one file per line (`ffmpeg`, silence kept short) → `"recording"`. For lips to match, the shot's `from` = where the line begins in the clip, minus 0.15; for the first line, minus its `at`.
4. Say the speaker is computer-made. Leave the service's logo as it is.

## Photos of people who don't exist

Offer: free, no account, only the camera moves, 2 minutes a try, size from `node "KIT/setup.mjs" check --photos`. Yes → the same with `get`.

`node "KIT/photo.mjs" photos.json --out DIR`, in the background:

```json
{"photos":[{"name":"barista","text":"A candid documentary photograph…","seeds":[11,22,33]}]}
```

- One photo a shot; upright film: `"size":"704x1280"`. Each seed: one try.
- `text`, in English: place, age, hair, clothes, hands, light, lens, natural skin texture; walls, cups and clothes blank. Same person: same words.
- Clothed people only. Never a real person, a copy of their photo, a brand, a sign, police or army.
- Open every try full size. Wrong eyes, hands or writing → new seeds.
- Show the photos, then step 3. Say the people are computer-made, and an advert should say "Made with AI". Never call them the staff or customers.

## 1. Look

`node "KIT/real.mjs" look FOLDER --out DIR` prints each clip and photo (length, size, upright or wide, pictures a second, sound, problems) and writes one picture sheet per clip, the second on each picture. Open every sheet and photo. Never choose by file name.

## 2. Choose

- One shot, one thing: a face, hands at work, the product, the place. 15 seconds is 5 to 8 shots.
- Open on a person or an action, not a sign or a wall.
- Take steady, sharp, bright seconds where something moves. A clip still for 2 s fails the check.
- Never a shot that could embarrass someone, or that shows a passer-by, a screen, a car plate or papers.
- Close and wide in turns, no picture twice.
- Photos get a slow move; better between clips than all in a row.

## 3. Write

Five short lines or fewer, about 2.2 words a second, "it's" not "it is". Each line says what its shot shows. The computer voice speaks English; others get words on screen (`"spoken": false`) or their own voice (`"recording"`, `video.md`). The last line begins with the name: it becomes the end card.

## 4. The job

```json
{"lang":"en","seconds":15,"name":"Crumb","names":["Crumb"],"size":"1920x1080",
 "lines":[{"text":"We start before you wake.","at":0.4},{"text":"Crumb. See you soon.","at":8}],
 "shots":[{"file":"oven.mov","line":1,"from":3},{"file":"hands.jpg","line":1,"keep":[50,30]},{"file":"door.mp4","line":2,"words":"top"}]}
```

Everything `sound.mjs` reads works here (`voice`, `music`, `effects`, `say`). Set `at` so lines and pictures fill the whole film.

- `shots`: in order, at least one for every `line` (its number, from 1). Shots of one line share its time.
- `from`: the second of the clip to start at.
- `keep`: [left, top] in percent, the point that stays in view when edges are cut. Set it on faces.
- `fit`: `"fill"` or `"whole"` (all of it over its own blur). Left out, it is chosen: an upright clip in a wide film is shown whole.
- `words`: `"top"` when the words would lie on a face.
- `size`: `"1080x1920"` for a phone, story or reel.
- `clipSound`: `true` keeps the clips' own sound softly under the voice. Off unless they ask: talk in a clip fights the voice.

## 5. Make and check

`node "KIT/real.mjs" job.json --out DIR` writes `DIR/film.mp4` and checks it. In the background, several minutes: never end your turn before the film is done. A missing, broken or too short file is named in one sentence: do what it says. All points must pass; `frozen`, `black` or `first picture` means choose other seconds.

Then look at a full-size frame of every shot (`ffmpeg -ss 1.5 -i DIR/film.mp4 -frames:v 1 1.png`): no face cut or covered, words easy to read, nothing stretched, colours like the clip's. Change the job and run again.

Hand back: the kept folder in FILES; in OPEN what nobody has heard or seen, what was made up, and when the voice is computer-made.

## What it cannot do

It does not steady shaky clips, fix focus or noise, brighten a dark room much, remove things or people, move lips to the words, or make the people in a photo move. Only a clip shows people moving: with photos alone, say so and offer free clips. An iPhone HEIC photo opens only on a Mac; elsewhere use JPG. Windows and Linux are untried.
