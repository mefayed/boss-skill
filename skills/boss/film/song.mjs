// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Makes the finished sound of a sung film from one JSON file: sings the song several times, takes the verse or chorus whose words are heard
// best, cuts it to the film's length and checks the files it wrote.
// use: song.mjs song.json --out DIR. Ends with 0: made, and every word was heard; 1: made, but a check failed or a word was not heard, so a person
// must listen first (or no try was fit to keep, and it says so); 2: a mistake in the song file; 3: a part is missing, or this computer cannot sing.
// song: {"lang": "en", "seconds", "verse": [lines], "chorus": [lines], "verse2"?: [lines], "style"?: the singer and the band in English words,
//   "names"?: [words the checker skips], "skip"?: [numbers of tries to leave out]}. A reply by the others stands in round brackets.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import * as d from './dsp.mjs';
import {hear} from './ear.mjs';
import {BadJob, compare, heardIn, readSong, wordTimes, wordsOf} from './job.mjs';
import {file, hasFfmpeg, isMain, noSinging, parts, singer} from './setup.mjs';
import {master} from './sound.mjs';

// Everything the song maker is told, in one place. `tries` are the seeds, used in this order; TRIES of them in one run.
const TRIES = 4;
const RECIPE = {
  tries: [7, 73, 109, 41, 19, 2026, 11, 13, 101, 211, 307, 401],
  style: 'Funny theatrical story song, real expressive male lead singer with a warm cheeky voice, small group answering him, springy double bass, plucked strings, hand drums and claps, dry close vocals, stops for jokes, big singalong chorus, original tune, clear words',
  bpm: 122, beats: 8, // one line is two bars of four beats
  order: (p) => [['Verse 1', p.verse], ['Chorus', p.chorus], ...(p.verse2 ? [['Verse 2', p.verse2], ['Chorus', p.chorus]] : [])],
  seconds: (lines) => Math.min(120, Math.round(20 + 2.5 * lines)),
  rest: {keyscale: 'D minor', timesignature: '4', batch_size: 1, use_cot_caption: false, inference_steps: 8, shift: 3, guidance_scale: 1, vocal_language: 'en'},
};
const BAR = RECIPE.beats * 60 / RECIPE.bpm, FIT = 0.5; // FIT: with fewer of its words heard, a part is not worth a listen
const say = (text) => console.log(text);

function sing(song, seed) {
  const order = RECIPE.order(song.parts), name = path.join(d.WORK, `song${seed}`), wav = `${name}0.wav`;
  const ask = {caption: song.style ?? RECIPE.style, lyrics: order.map(([title, lines]) => [`[${title}]`, ...lines].join('\n')).join('\n\n'), bpm: RECIPE.bpm, duration: RECIPE.seconds(order.flatMap((x) => x[1]).length), seed, ...RECIPE.rest};
  fs.writeFileSync(`${name}.json`, JSON.stringify(ask));
  const run = spawnSync(singer(), ['--request', `${name}.json`, '--embedding', file('songWords'), '--dit', file('songSings'), '--vae', file('songSound'), '--wav'], {cwd: d.WORK, stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8', maxBuffer: 1 << 26, timeout: 1800000});
  if (run.error || run.status !== 0 || !fs.existsSync(wav)) throw new Error(`the song maker did not finish (it needs about 4.5 GB of free memory): ${run.error?.message ?? run.stderr.trim().split('\n').pop()}`);
  return d.load(wav);
}

// What the checker hears in short overlapping pieces of the song, as [from, to, text]. It never sees the words that were asked for.
export function listen(sound, from, to, lengths, step) {
  const end = Math.min(to, sound.length / 2 / d.SR), out = [];
  for (const long of lengths) for (let t = Math.max(0, from); t + long <= end + 0.01; t += step) out.push([t, t + long, hear('en', d.mono(sound, t, t + long))]);
  return out;
}

// Finds where a verse or chorus is sung: its lines come at a steady pace, so the start is the one that puts the words where they were heard.
export function place(lines, pieces, long, names) {
  const spots = lines.map((line) => { const {words} = heardIn(line, [], names), all = words.reduce((n, w) => n + 2 + w.length, 0); let t = 0; return words.map((w) => { const mid = (t + 1 + w.length / 2) / all * BAR * 0.85; t += 2 + w.length; return [mid, w.length]; }); });
  const heard = pieces.map(([a, b, text]) => [a, b, lines.map((line) => heardIn(line, [text], names).seen)]);
  const tried = [];
  for (let start = 0; start + lines.length * BAR <= long + 0.5; start += 0.1) {
    let score = 0;
    spots.forEach((words, i) => words.forEach(([mid, size], k) => {
      const at = start + i * BAR + mid;
      let once = 0;
      for (const [a, b, seen] of heard) if (seen[i][k]) { if (at > a && at < b) { score += 0.05 * size; once = 1; } else if (at > a - BAR && at < b + BAR) score -= 0.1 * size; }
      score += once * size;
    }));
    tried.push({start, score});
  }
  // Starts next to each other often do as well: the middle one of the best is taken.
  const top = tried.reduce((a, b) => (b.score > a.score ? b : a)), near = tried.filter((x) => x.score >= 0.97 * top.score && Math.abs(x.start - top.start) < 1);
  return top.score > 0 ? near.reduce((n, x) => n + x.start, 0) / near.length : 0;
}

// The loudness of the range where voices are, every 10 ms, in powers of ten.
function levels(sound) {
  const x = d.filter(sound, 'highpass=f=200,lowpass=f=4000'), out = [];
  for (let i = 0; i + 960 <= x.length; i += 960) { let sum = 0; for (let k = i; k < i + 960; k++) sum += x[k] ** 2; out.push(Math.log10(sum / 480 + 1e-6)); }
  return out;
}
const around = (level, i, wide) => { let sum = 0; for (let k = 0; k < wide; k++) sum += level[i + k] ?? -6; return sum / wide; };
// Moves a start by less than half a beat onto the beat: where the sound rises most at the head of all lines together.
function onBeat(level, start, count) {
  const rise = (t) => { const i = Math.round(t * 100); return i < 4 ? 0 : Math.max(0, around(level, i, 4) - around(level, i - 4, 4)); };
  let best = [start, -1];
  for (let move = -22; move <= 22; move++) {
    const at = start + move / 100, sum = Array.from({length: count}, (_, i) => Math.max(...[-2, -1, 0, 1, 2].map((k) => rise(at + i * BAR + k / 100)))).reduce((n, x) => n + x, 0);
    if (at >= 0 && sum > best[1]) best = [at, sum];
  }
  return best[0];
}
// The quietest moment between two times: there a cut takes least of a word.
function quietest(level, from, to) {
  let best = [Math.max(0, from), Infinity];
  for (let i = Math.max(0, Math.round(from * 100)); i <= to * 100; i++) { const now = around(level, i - 3, 6); if (now < best[1]) best = [i / 100, now]; }
  return best[0];
}

// Listens closely to each line where it is sung, until every word was heard or all pieces are used.
export function readLines(sound, start, lines, names) {
  return lines.map((line, i) => {
    const from = start + i * BAR, texts = [];
    let got;
    for (const long of [4, 4.6, 3.2, 5.2, 2.5]) {
      texts.push(...listen(sound, from - 0.75, from + BAR + 1, [long], 0.25).map((x) => x[2]));
      got = heardIn(line, texts, names);
      if (!got.lost.length) break;
    }
    const heard = texts.map((text) => [heardIn(line, [text], names).lost.length, text]).sort((a, b) => a[0] - b[0])[0]?.[1] ?? '';
    return {...got, heard};
  });
}

// The verse or chorus of a song whose words were heard best, where it starts, and how many of its words were never heard.
export function bestPart(sound, parts, names) {
  const long = sound.length / 2 / d.SR, pieces = listen(sound, 0, long, [3.5, 5], 0.5), share = (read) => read.reduce((n, x) => n + x.words.length - x.lost.length, 0) / read.reduce((n, x) => n + x.words.length, 0);
  const [{part, lines, start: near}] = Object.entries(parts).map(([part, lines]) => {
    const start = place(lines, pieces, long, names);
    return {part, lines, start, share: share(lines.map((line, i) => heardIn(line, pieces.filter(([a, b]) => a > start + i * BAR - 1 && b < start + (i + 1) * BAR + 1.5).map((x) => x[2]), names)))};
  }).sort((a, b) => b.share - a.share);
  const level = levels(sound), start = onBeat(level, near, lines.length), read = readLines(sound, start, lines, names);
  return {part, lines, start, long, level, read, share: share(read), all: read.flatMap((x) => x.words).length, lost: read.flatMap((x) => x.lost).length};
}

// Reads the finished file again and measures it. Gives the number of failed points.
function verify(dir, timing, start) {
  let failed = 0;
  const lost = [], test = (ok, text) => { if (!ok) failed++; say(`${ok ? 'pass' : 'FAIL'}  ${text}`); }, name = path.join(dir, 'mix.wav'), mix = d.load(name), {i, tp} = d.lufs(name);
  test(mix.length === Math.round(timing.seconds * d.SR) * 2, `length ${(mix.length / 2 / d.SR).toFixed(3)} s, planned ${timing.seconds} s`);
  test(Math.abs(i + 14) <= 1 && tp <= -1, `loudness ${i} LUFS (-15 to -13), true peak ${tp} dB (at most -1)`);
  readLines(mix, start, timing.lines.map((x) => x.text), timing.names).forEach((got, n) => {
    const line = timing.lines[n], {wrong, letters} = compare(line.text, got.heard, timing.names);
    Object.assign(line, {heard: got.heard, wrong, letters});
    if (got.lost.length) lost.push(n + 1);
    test(!got.lost.length, `line ${n + 1} ${line.start.toFixed(1)}-${line.end.toFixed(1)} s "${line.text}": ${got.lost.length ? `not heard: ${got.lost.join(', ')}` : 'every word was heard'}`);
  });
  if (lost.length) say(`LISTEN FIRST. The checker did not hear every word of line ${lost.join(', ')}. It is small and also misses words that are there, so only a person can say. Have mix.wav played once before any picture is drawn. If a word is gone, use other words, or the spoken voice.`);
  return failed;
}

function make(name, out) {
  let text;
  try { text = fs.readFileSync(name, 'utf8'); } catch { throw new BadJob(`The song file is not there: ${name}.`); }
  const song = readSong(text, BAR), {seconds, names} = song, seeds = RECIPE.tries.filter((x) => !song.skip.includes(x)).slice(0, TRIES);
  if (!seeds.length) throw new BadJob('"skip" leaves out every try there is; use other words, or the spoken voice.');
  if (noSinging) { say(noSinging); return 3; }
  const missing = parts(true, true).filter((x) => !x[3] && !['fonts', 'voice', 'speaker', 'instruments'].includes(x[0])).map((x) => x[1]);
  if (!hasFfmpeg()) missing.push('ffmpeg');
  if (missing.length) { say(`Missing: ${missing.join(', ')}. This fetches the free parts: node "${path.join(import.meta.dirname, 'setup.mjs')}" get --song`); return 3; }
  const found = [];
  for (const [k, seed] of seeds.entries()) {
    const sound = sing(song, seed), best = bestPart(sound, song.parts, names);
    say(`song: try ${k + 1} of ${seeds.length} (number ${seed}), best part ${best.part} at ${best.start.toFixed(1)} s, ${best.all - best.lost} of ${best.all} words heard`);
    found.push({...best, seed, sound});
    if (!best.lost) break;
  }
  const pick = found.sort((a, b) => b.share - a.share)[0];
  if (pick.share < FIT) { say(`No try is worth a listen: at most ${Math.round(pick.share * 100)}% of the words of a verse or chorus were heard. Nothing was written. Use other words, or the spoken voice.`); return 1; }
  fs.mkdirSync(out, {recursive: true});
  const count = pick.lines.length, from = quietest(pick.level, pick.start - 0.6, pick.start - 0.1), lead = pick.start - from, over = pick.start + count * BAR;
  // After the last sung line the band may play to its end; anywhere else the next line follows, so the part ends in the breath before it.
  const last = pick.part === 'chorus' && pick.long - over < count * BAR * 0.9, stop = Math.min(last ? pick.long : quietest(pick.level, over - 0.1, over + 0.7), from + seconds) - from;
  const x = d.silence(seconds), cut = pick.sound.slice(Math.round(from * d.SR) * 2, Math.round((from + stop) * d.SR) * 2);
  d.add(x, d.ride(cut, [[0, -60], [0.05, 0], [stop - 0.15, 0], [stop - 0.01, -60]]));
  d.save(path.join(out, 'mix.wav'), master(x, seconds).mix);
  const timing = {lang: 'en', seconds, sung: true, disclose: true, names, lines: pick.lines.map((line, i) => {
    const shown = line.replace(/[()]/g, ''), start = lead + i * BAR, end = Math.min(start + BAR * 0.92, seconds);
    return {text: shown, start: +start.toFixed(3), end: +end.toFixed(3), words: wordTimes(wordsOf(shown, 'en'), start, end)};
  })};
  say(`song: took the ${pick.part === 'verse2' ? 'second verse' : pick.part} of try number ${pick.seed}, from ${from.toFixed(1)} s to ${(from + stop).toFixed(1)} s`);
  const failed = verify(out, timing, lead);
  fs.writeFileSync(path.join(out, 'timing.json'), `${JSON.stringify(timing, null, 1)}\n`);
  if (seconds - stop > 1.5) say(`The song ends at ${stop.toFixed(1)} s, so the last ${(seconds - stop).toFixed(1)} s are silent.`);
  say(`Nobody has listened yet. A person must hear it once before it is published: only they can tell whether it is good, and whether the tune sounds like a known song. If it does, put "skip": [${[...song.skip, pick.seed].join(', ')}] in the song file and run this again.`);
  say('Where the film is published, say clearly that the singing is machine-made.');
  say(failed ? `${failed} points failed. Files in ${out}` : `Every measured point passed. Files in ${out}`);
  return failed ? 1 : 0;
}

if (isMain(import.meta.url)) {
  const [name, flag, out] = process.argv.slice(2);
  if (!name || flag !== '--out' || !out) { say('use: song.mjs song.json --out DIR'); process.exit(2); }
  try { process.exit(make(name, path.resolve(out))); } catch (e) {
    say(e instanceof BadJob ? e.message : `Stopped by a fault: ${e.message}`);
    process.exit(e instanceof BadJob ? 2 : 1);
  }
}
