// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Makes the finished sound of a film from one JSON file: voice, music, small sounds and their mix, then checks the files it wrote.
// use: sound.mjs job.json --out DIR. Ends with 0: made and checked; 1: made, but a check failed; 2: a mistake in the job; 3: a part is missing.
// job: {"lang", "seconds", "lines": [{"text", "at"?, "say"?: spelling for the voice}], "spoken"?: false keeps the lines as words on screen, in any
//   language; a voice speaks only "en", "recording"?: a person reads the lines, in any language: "file" with about two seconds of quiet between the
//   lines, or ["file for line 1", …],
//   "voice"?: the speaker in a few English words, "mood"?, "pace"?: more of them; calm, bright, bold or tender as mood also
//   picks the music, "oneTake"?: false speaks each line by itself, "names"?: [words the checker skips], "music"?: "file" or {"tempo", "key", "parts": [{"instrument", "notes": "D3+A3:2 F#4:1 -", "at"?, "loudness"? 1-100, "seconds"? each note rings}]},
//   "effects"?: [{"name", "at", "pan"? -1..1, "level"? dB more or less, "seconds"? for lasting ones}]}
import fs from 'node:fs';
import path from 'node:path';
import * as d from './dsp.mjs';
import {NAMES, effect} from './fx.mjs';
import {BadJob, layout, readJob, readKey, silentLengths, strayEnd, wordTimes, wordsOf} from './job.mjs';
import {UNDERSTOOD, listen, readBack} from './ear.mjs';
import {band, compose, feelOf} from './music.mjs';
import {readAloud} from './recording.mjs';
import {CAST, canHear, hasFfmpeg, isMain, parts} from './setup.mjs';
import {span} from './span.mjs';
import {takes as takesOf} from './voice.mjs';

const MARGIN = 13; // music and small sounds go this many LU under each spoken line; 12 is what the check asks
const say = (text) => console.log(text);

// Puts every take in its place at one loudness, close and warm, in a small room.
function speak(takes, starts, seconds) {
  const near = d.silence(seconds);
  takes.forEach((t, i) => {
    const pre = Math.min(t.on, 0.12, starts[i]), len = t.off - t.on; // soft first letters stay
    const x = d.load(t.file, {af: `pan=stereo|c0=c0|c1=c0,atrim=start=${t.on - pre},asetpts=N/SR/TB,afade=t=in:d=0.03,apad=pad_dur=0.2`});
    const level = (y, to) => d.scale(y, d.db(to - d.loud(y, pre, pre + len)));
    const warm = d.filter(level(x, -19), 'highpass=f=80,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3500:t=q:w=1:g=2,deesser=i=0.3,acompressor=threshold=-20dB:ratio=3:attack=10:release=150:makeup=2');
    d.add(near, d.filter(level(warm, -17), 'aresample=192000,alimiter=limit=-6.5dB:level=false:attack=4:release=60:latency=1,aresample=48000'), starts[i] - pre);
  });
  return d.inRoom(near, 'booth', 17);
}

// How far music and small sounds step back over time, as [seconds, dB] points: down before a line, up after it, but not
// in the short gap between two lines, where it would pump.
function duck(others, voice, spans) {
  const pts = [[0, 0]];
  spans.forEach(([a, b], i) => {
    const gain = Math.min(0, d.loud(voice, a, b) - MARGIN - d.loud(others, a, b)), gap = (spans[i + 1]?.[0] ?? Infinity) - b;
    if (pts.at(-1)[1] === 0) pts.push([Math.max(pts.at(-1)[0] + 0.01, a - 0.22), 0]);
    pts.push([Math.max(pts.at(-1)[0] + 0.01, a), gain], [b, gain]);
    if (gap > 1.3) pts.push([b + 0.7, 0]);
  });
  return pts;
}

async function music(job, folder, players, spans) {
  const {seconds, music: given} = job;
  let x, level = -20, what;
  if (typeof given === 'string') {
    const file = path.resolve(folder, given);
    if (!fs.existsSync(file)) throw new BadJob(`"music" names a file that is not there: ${file}.`);
    try { x = d.load(file, {before: ['-stream_loop', '-1'], after: ['-t', seconds], af: 'afade=t=in:d=0.05'}); } catch { throw new BadJob(`"music" names a file that holds no sound: ${file}.`); }
    what = 'your file';
  } else {
    const piece = given ?? compose(job.lines.map((l) => l.text).join(' '), job.mood, seconds, spans), played = await players.play(piece, seconds);
    x = played.sound; what = `${given ? 'your notes' : `written for this film, ${feelOf(job.mood)}`}, ${piece.key}, ${Math.round(piece.tempo)} beats a minute`;
    if (given && played.outside) what += `; ${played.outside} of its pitches are outside ${piece.key}, fine if you meant it`;
    if (!given) level = -26;
  }
  const bus = d.add(d.silence(seconds), x);
  say(`music: ${what}`);
  return d.peak(bus) ? d.ride(d.scale(bus, d.db(level - d.loudest(bus))), [[0, 0], [seconds - 0.6, 0], [seconds - 0.05, -80]]) : bus;
}

function sounds(job) {
  const bus = d.silence(job.seconds), root = typeof job.music === 'object' ? readKey(job.music.key).root : 2;
  job.effects.forEach((e, i) => d.add(bus, effect(e.name, {seconds: e.seconds, seed: d.seedOf(`${e.name} ${i}`), key: 72 + root}), e.at, d.db(e.level ?? 0), e.pan ?? 0));
  return d.ride(d.inRoom(bus, 'booth', 14), [[0, 0], [job.seconds - 0.4, 0], [job.seconds - 0.05, -80]]);
}

// Brings the sum to -14 LUFS under a peak limit; the limiter takes a little away, so it is measured and corrected.
export function master(sum, seconds) {
  const file = path.join(d.WORK, 'try.wav');
  let gain = -14 - d.loud(sum), mix;
  for (let k = 0; k < 5; k++) {
    mix = d.filter(d.scale(sum, d.db(gain)), 'aresample=192000,alimiter=limit=0.79:level=false:attack=3:release=80:latency=1,aresample=48000,apad', ['-t', seconds]).slice(0, sum.length);
    d.save(file, mix);
    const off = -14 - d.lufs(file).i;
    if (!Number.isFinite(off) || Math.abs(off) < 0.1) break;
    gain += off;
  }
  return {mix, gain};
}

// Reads the finished files again and measures them; nothing is taken from the build. Gives the number of failed points.
function verify(dir, timing) {
  let failed = 0;
  const doubtful = [], judged = !timing.recorded || canHear(timing.lang), test = (ok, text) => { if (!ok) failed++; say(`${ok ? 'pass' : 'FAIL'}  ${text}`); };
  const [mix, voice, bed, fx] = ['mix', 'voice', 'music', 'fx'].map((n) => d.load(path.join(dir, `${n}.wav`))), others = d.add(bed, fx), {i, tp} = d.lufs(path.join(dir, 'mix.wav'));
  test([mix, voice, bed, fx].every((x) => x.length === Math.round(timing.seconds * d.SR) * 2), `length ${(mix.length / 2 / d.SR).toFixed(3)} s, planned ${timing.seconds} s`);
  test(Math.abs(i + 14) <= 1 && tp <= -1, `loudness ${i} LUFS (-15 to -13), true peak ${tp} dB (at most -1)`);
  for (const [n, line] of timing.spoken === false ? [] : timing.lines.entries()) {
    const sound = span(d.mono(voice, line.start - 0.05, line.end + 0.05)), from = line.start - 0.05 + sound.on, to = line.start - 0.05 + sound.off, stray = strayEnd(sound);
    const over = d.loud(voice, from, to) - d.loud(others, from, to), {heard, wrong, letters, verdict, told} = judged ? readBack(timing, mix, line, n + 1) : {};
    if (judged) Object.assign(line, {heard, wrong, letters});
    const bad = [!(Math.abs(from - line.start) < 0.06) && `start (planned ${line.start.toFixed(2)} s)`, !(Math.abs(to - line.end) < 0.12) && `end (planned ${line.end.toFixed(2)} s)`, !(over >= 12) && 'loudness'].filter(Boolean);
    test(!bad.length, `line ${n + 1} ${from.toFixed(2)}-${to.toFixed(2)} s, ${Math.min(99, over).toFixed(1)} LU over the rest (at least 12)${bad.length ? `; failed: ${bad.join(', ')}` : ''}`);
    if (stray) say(`LOOK  line ${n + 1} ends with a sound of ${(stray[1] - stray[0]).toFixed(2)} s after ${stray[2].toFixed(2)} s of silence, at ${(line.start - 0.05 + stray[0]).toFixed(1)} s. It may be an extra sound, so listen to it.`);
    if (!judged) continue;
    const more = !timing.recorded && timing.lang === 'ar' && letters && verdict === 'pass' ? `; ${UNDERSTOOD}` : '';
    if (verdict === 'LOOK' || (timing.recorded && verdict !== 'pass')) { doubtful.push(n + 1); say(`LOOK  ${told}`); } else test(verdict === 'pass', told + more);
  }
  if (doubtful.length) say(`Not well understood: line ${doubtful.join(', ')}. Listen to ${doubtful.length > 1 ? 'these' : 'this one'} first; ${timing.recorded ? 'the checker often mishears a good recording' : 'another spelling in "say" often helps'}.`);
  return failed;
}

async function make(file, out) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { throw new BadJob(`The job file is not there: ${file}.`); }
  const job = readJob(text, Object.keys(CAST), NAMES), {lang, seconds, lines} = job, spoken = job.spoken && lines.length > 0, recorded = job.recording !== undefined, missing = parts(spoken && !recorded).filter((x) => !x[3] && x[0] !== 'fonts').map((x) => x[1]);
  if (!hasFfmpeg()) missing.push('ffmpeg');
  if (missing.length) { say(`Missing: ${missing.join(', ')}. This fetches the free parts: node "${path.join(import.meta.dirname, 'setup.mjs')}" get${spoken && !recorded ? '' : ' --silent'}`); return 3; }
  const players = await band();
  if (typeof job.music === 'object') job.music.parts.forEach((p) => players.find(p.instrument));
  const folder = path.join(out, 'takes'), cast = CAST[lang];
  if (!recorded) fs.mkdirSync(folder, {recursive: true});
  const rooms = lines.map((line, i) => (line.at === undefined ? seconds : (lines[i + 1] ? lines[i + 1].at ?? seconds : seconds - 0.2) - 0.1 - line.at));
  const timed = rooms.flatMap((r, i) => (lines[i].at === undefined ? [] : `line ${i + 1} ${r.toFixed(1)} s`));
  if (spoken && timed.length) say(`room before the next line or the end: ${timed.join(', ')}`);
  const idle = recorded ? [...['voice', 'pace', 'oneTake'].filter((x) => job[x] !== undefined), ...(lines.some((l) => l.say) ? ['say'] : [])] : [];
  if (idle.length) say(`Not used, because a person reads the lines: ${idle.map((x) => `"${x}"`).join(', ')}.`);
  const {takes, how} = recorded ? {takes: readAloud(job, path.dirname(path.resolve(file)), out), how: "a person's recording"} : spoken ? takesOf(job, cast, rooms, folder) : {takes: silentLengths(lines, lang).map((len) => ({len, pauses: []})), how: lines.length ? 'none, the lines are words on screen' : null};
  if (how) say(`voice: ${how}`);
  const starts = layout(lines.map((l, i) => ({len: takes[i].len, at: l.at, gap: takes[i].gap})), seconds), spans = starts.map((a, i) => [a, a + takes[i].len]);
  const voice = spoken ? speak(takes, starts, seconds) : d.silence(seconds), bed = await music(job, path.dirname(path.resolve(file)), players, spoken ? spans : []), fx = sounds(job);
  const pts = duck(d.add(bed.slice(), fx), voice, spoken ? spans : []), stems = {voice, music: d.ride(bed, pts), fx: d.ride(fx, pts)}, sum = d.silence(seconds);
  for (const x of Object.values(stems)) d.add(sum, x);
  const {mix, gain} = master(sum, seconds);
  fs.mkdirSync(out, {recursive: true});
  d.save(path.join(out, 'mix.wav'), mix);
  for (const [name, x] of Object.entries(stems)) d.save(path.join(out, `${name}.wav`), d.scale(x, d.db(gain)));
  const disclose = spoken && !recorded;
  const timing = {lang, seconds, ...(job.spoken ? {} : {spoken: false}), ...(recorded ? {recorded} : {}), disclose, names: job.names, lines: lines.map((l, i) => {
    const [start, end] = spans[i];
    return {text: l.text, ...(l.say ? {say: l.say} : {}), start: +start.toFixed(3), end: +end.toFixed(3), words: wordTimes(wordsOf(l.text, lang), start, spoken ? end : end - 1, takes[i].pauses.map((p) => p.map((t) => t - takes[i].on + start)))};
  })};
  const failed = verify(out, timing);
  fs.writeFileSync(path.join(out, 'timing.json'), `${JSON.stringify(timing, null, 1)}\n`);
  const quiet = seconds - (spans.at(-1)?.[1] ?? seconds);
  if (quiet > 5) say(`The words end at ${spans.at(-1)[1].toFixed(1)} s, so the last ${quiet.toFixed(1)} s have music only.`);
  if (recorded) say('Use only your own voice, or the voice of someone who agreed to it.'); else if (spoken) say(listen(lang));
  if (disclose) say('This voice is free to use, but where the film is published, say clearly that the voice is machine-made.');
  say(failed ? `${failed} points failed. Files in ${out}` : `Every measured point passed. Files in ${out}`);
  return failed ? 1 : 0;
}

if (isMain(import.meta.url)) {
  const [file, flag, out] = process.argv.slice(2);
  if (!file || flag !== '--out' || !out) { say(`use: sound.mjs job.json --out DIR\neffects: ${NAMES.join(' ')}`); process.exit(2); }
  try { process.exit(await make(file, path.resolve(out))); } catch (e) {
    say(e instanceof BadJob ? e.message : `Stopped by a fault: ${e.message}`);
    process.exit(e instanceof BadJob ? 2 : 1);
  }
}
