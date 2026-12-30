# A sung film

Only when they ask for a song, a jingle or singing. English only.

**Words.** One small everyday joke that a stranger gets at once. Two sides that disagree: one sings, the others answer in round brackets. Short lines, 5 to 8 plain words, the clear word last. The last line turns the joke round; the line before it leads there and stops. Verse and chorus must each be funny alone, because the film gets only one of them. Your own words, never those of a known song. No digits.

```json
{"lang":"en","seconds":17,
 "verse":["I bought a robot for the floor","It hit the wall and asked for more","I said, please clean beneath the bed","It looked at me and shook its head"],
 "chorus":["Clean the kitchen! (No, not me!)","Clean the kitchen! (Wait and see!)","It took my coffee and my chair","And now I clean while it sits there"]}
```

A line takes about 4 s, so `seconds` is 4 for each line and 1 more. Also possible: `verse2`; `style`, the singer and band in English words; `names`, words the checker skips.

**Make it.** `node "KIT/song.mjs" song.json --out DIR` sings up to four tries, takes the best part and writes `mix.wav` and `timing.json`. Allow ten minutes. Then `film.mjs` as usual.

**Its answer.**

- Ends with 0: the checker heard every word. A person still listens once before it is published.
- `LISTEN FIRST`: words were not heard. The checker is small and often misses sung words, so nobody knows yet. Change the lines it names to simpler words and run once more. Still not all heard → draw nothing. Hand back the full path of `mix.wav` and its words, for the person to play once. All words there and they like it → draw. Else → the spoken voice.
- Nothing written, or a tune they know → other words, or `skip` as it tells you. Two runs without a good one → the spoken voice with music (it may need `setup.mjs get`: ask first): the same joke as `job.json` for `sound.mjs`.

Never say that it sounds good or that the tune is new: you can't hear it.

**Draw to it.** Each line in `timing.json` starts on a beat, right to about half a second. Change the picture where a line starts, and show the answer in brackets as another face or side. Hold the picture still before the last line. No sound effect over sung words.

**Check.** `check.mjs` marks a sung line it did not hear with LOOK. That is no fault when `song.mjs` heard it or the person did. Every other point must pass.
