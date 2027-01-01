Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.

# A film in the style of one they like

A new film: the same family at first sight, livelier, never a copy.

**What is never taken**: the other film's words, name, logo, brand, people, characters, pictures, voice or music. Asked for the music: "I can take its style, but the music belongs to whoever made it. Yours gets its own." Only what they say is theirs (their earlier film, their brand) may stay.

## Before the build (boss)

- Only a link: download no video from a site. Ask once: "Can you send me the video file? A screen recording is fine."
- Tell them: to see its style, Claude looks at small pictures from it, so those go to Anthropic.
- Once ffmpeg is there, see it (step 1 below, run in a new scratchpad folder, never in theirs) and pick the way it was made, over `video.md`'s usual order: flat shapes and lettering → drawn; paper, clay, felt → handmade; lit 3D → solid; filmed people → `real.md`, with their own or free clips. Can't be made: the nearest; tell them.
- No ffmpeg, and they don't want it: ask for 6 to 8 screenshots, one per scene.
- Shape and length: like the liked film, at most 30 seconds, unless they say otherwise.

## For the maker

REF, the liked film, decides the look, `video.md` the rest; this file wins. Run all of it in your working folder: it leaves files. Before each `hyperframes` command: `video.md`'s "Drawn version" settings.

**1. See it whole.** Four pictures a second, then open every sheet:
`ffmpeg -i REF -vf "fps=4,scale=320:-1,tile=6x6:padding=6" all%02d.png`

**2. The idea, before you measure.** Only the new subject could have it. Name the trick people remember in REF, and answer it in the new subject's own way. Write `style.md`, one page, CHANGE first:

- **CHANGE**: everything never taken, and the layout of most scenes: where things stand, how the picture is divided. For each scene one line: what the hero does, what carries us to the next scene, the liked layout, the new one. At most one scene in three keeps its layout.
- **KEEP**: colours and how many at once, kind of lettering, beat, pace, how things enter and leave, how full the picture is (but the buyer or product shows from the first picture).
- **LIVELIER** than the liked film, never its stops. Scenes flow into each other: a shape, the camera or the hero carries us on. The hero acts in every scene. One planned rest under 1 second, else no full stop over 0.4 s. Best: a word acts out what it names, spelled right in every picture; others stand still while the world moves. They ask for calm: its own stillness.

**3. Measure for KEEP.**

- `hyperframes measure cuts REF`: the scenes and their lengths. `hyperframes measure events REF --map`: beat and sounds. On a cut trust `cuts`.
- `hyperframes measure look REF --at T --grid 8x6`: colours, from cells with no figure in them; one per scene.
- Every picture of a move, for how things enter, overshoot and stop: `ffmpeg -ss A -to B -i REF -vf "scale=384:-1,tile=6x8:padding=6" -frames:v 1 move.png`
- Lettering by eye: weight, width, capitals, height against the picture. Take a free font of that kind.

No `hyperframes measure`: read this from picture sheets and say so in OPEN.

**4. Build** with `video.md`'s steps, or `real.md`'s. Cuts follow the same beat and pace, not the same times. The tune is new, at that beat.

**5. Pairs.** From the first stills on, make one sheet: a liked scene above, the new one with the same job below, one pair per scene. Same family, different layouts: more than one in three alike → change them. Fix the weakest. Keep this sheet and liked pictures out of the `STILLS:` folder.

**6. Finished film.** `check.mjs` as always, then:

- Every picture of your own moves: stills hide faults.
- `hyperframes measure look REF --compare OUT`: an average. `same_look: false` alone is no failure; the pairs judge.
- `ffmpeg -i OUT -vf "freezedetect=n=0.001:d=0.3" -an -f null -` lists the full stops: only the planned rest may pass 0.4 s.
- `hyperframes measure energy REF OUT`: `mean_ratio` at least 1.6 (1.1 felt like slides), whatever its own text says. It sees only REF's length: run a longer film's last part too.
- Loudness each half second: no dull stretch or weak ending. Pairs again, from the film.

Hand back also: these results, the sheet's path, how many scenes kept their layout, what of the style was not reached.
