// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Checks a finished film file against the timing.json that sound.mjs wrote: picture, length, sound level and spoken words.
// use: check.mjs FILM.mp4 --timing timing.json. Ends with 0: every measured point passed (LOOK marks words to listen to, and every sung line that was not heard in full, and never fails a person's own recording); 1: a point failed; 2: wrong use; 3: a part is missing.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {ffmpeg, load, lufs} from './dsp.mjs';
import {UNDERSTOOD, listen, readBack} from './ear.mjs';
import {moved} from './job.mjs';
import {canHear, hasFfmpeg, isMain, parts} from './setup.mjs';

const EDGE = 0.5, HOLD = 2; // a film may open from and close to black, and no picture stands still for longer than HOLD
const span = ([a, b]) => `${a.toFixed(1)}-${b.toFixed(1)} s`;

const grey = (film, at) => spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-ss', at.toFixed(3), '-i', film, '-frames:v', '1', '-vf', 'format=gray', '-f', 'rawvideo', '-'], {maxBuffer: 1 << 26}).stdout;
// ffmpeg also calls a small, slow movement on a plain background frozen, so every HOLD seconds of such a part are looked at again.
function frozen(film, [a, b]) {
  const last = Math.max(a, b - HOLD);
  for (let t = a; ; t = Math.min(t + HOLD / 2, last)) {
    if (!moved(grey(film, t), grey(film, Math.min(t + HOLD, b) - 0.1))) return true;
    if (t >= last) return false;
  }
}

function check(film, timing) {
  let failed = 0;
  const test = (name, ok, text) => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'}  ${name}: ${text}`); };
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', film], {encoding: 'utf8'});
  const {streams = [], format} = probe.status === 0 ? JSON.parse(probe.stdout) : {}, video = streams.find((s) => s.codec_type === 'video'), audio = streams.find((s) => s.codec_type === 'audio');
  if (!video) { test('picture', false, `this file holds no film: ${film}`); return 1; }
  const {width, height} = video, rate = (x) => { const [a, b] = x.split('/'); return a / b; }, fps = rate(video.avg_frame_rate), long = +(video.duration ?? format.duration), end = timing.seconds;
  test('size', Math.min(width, height) >= 1080 && width % 2 === 0 && height % 2 === 0, `${width}x${height} (short side at least 1080)`);
  test('frame rate', fps >= 23.9 && fps <= 60.1 && Math.abs(fps - rate(video.r_frame_rate)) < 0.05, `${+fps.toFixed(2)} a second (steady, 24 to 60)`);
  test('length', Math.abs(long - end) <= 0.1, `${long.toFixed(2)} s, planned ${end} s`);
  const seen = ffmpeg(['-i', film, '-an', '-vf', `blackdetect=d=0.2:pix_th=0.06,freezedetect=n=0.0005:d=${HOLD}`, '-f', 'null', '-']);
  const black = [...seen.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [+m[1], +m[2]]).filter(([a, b]) => b > EDGE && a < long - EDGE - 0.05);
  test('black', !black.length, black.map(span).join(', ') || 'none');
  const stops = [...seen.matchAll(/freeze_end: ([\d.]+)/g)].map((m) => +m[1]), still = [...seen.matchAll(/freeze_start: ([\d.]+)/g)].map((m, i) => [+m[1], stops[i] ?? long]).filter((part) => frozen(film, part));
  test('frozen', !still.length, still.map(span).join(', ') || `no picture stands still for ${HOLD} s`);
  if (!audio) { test('sound stream', false, 'the film has no sound, so loudness, peak and words cannot be checked'); return failed; }
  test('sound stream', audio.channels === 2 && +audio.sample_rate === 48000, `${audio.codec_name}, ${audio.channels} channels, ${audio.sample_rate} Hz (2 channels, 48000 Hz)`);
  const {i, tp} = lufs(film);
  test('loudness', Math.abs(i + 14) <= 1, `${i} LUFS (-15 to -13)`);
  test('peak', tp <= -1, `${tp} dB (at most -1)`);
  const x = load(film);
  if (timing.spoken === false) return failed;
  if (timing.recorded && !canHear(timing.lang)) { console.log('The words of this recording were not checked by a program: play the film once.'); return failed; }
  let strange = 0;
  for (const [n, line] of timing.lines.entries()) {
    const {verdict, told, letters} = readBack(timing, x, line, n + 1);
    // Doubtful, which only Arabic can be: one line proves nothing there, but most must still sound like the mix of this film.
    if (verdict === 'LOOK') {
      if (line.heard && readBack(timing, x, {start: line.start, end: line.end, text: line.heard}, n + 1).share > 0.5) strange++;
      console.log(`LOOK  words: ${told}`);
    } else if (timing.sung && verdict !== 'pass') {
      // The checker is made for speech and misses sung words that are there: song.mjs and a listener judge those.
      console.log(`LOOK  words: sung, not heard in full: ${told}`);
    } else if (timing.recorded && verdict !== 'pass') {
      console.log(`LOOK  words: ${told}`);
    } else test('words', verdict === 'pass', told + (!timing.recorded && timing.lang === 'ar' && letters && verdict === 'pass' ? `; ${UNDERSTOOD}` : ''));
  }
  if (!timing.recorded && strange * 2 > timing.lines.length) test('words', false, `${strange} of ${timing.lines.length} lines do not sound like the mix this film was made from`);
  if (timing.lines.length) console.log(timing.recorded ? 'A small checker listened, and often mishears a good recording: play the film once.' : listen(timing.lang));
  return failed;
}

if (isMain(import.meta.url)) {
  const [film, flag, file] = process.argv.slice(2);
  const stop = (code, text) => { console.log(text); process.exit(code); };
  if (!film || flag !== '--timing' || !file) stop(2, 'use: check.mjs FILM.mp4 --timing timing.json');
  let timing;
  try { timing = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { stop(2, `This is not a timing.json that sound.mjs wrote: ${file}`); }
  if (!Array.isArray(timing.lines) || !timing.seconds) stop(2, `This is not a timing.json that sound.mjs wrote: ${file}`);
  if (!fs.existsSync(film)) stop(2, `The film is not there: ${film}`);
  const missing = timing.lines.length && timing.spoken !== false && !timing.recorded ? parts().filter((x) => !x[3] && ['programs', 'checker'].includes(x[0])).map((x) => x[1]) : [];
  if (!hasFfmpeg()) missing.push('ffmpeg');
  if (missing.length) stop(3, `Missing: ${missing.join(', ')}. Run setup.mjs get first.`);
  const failed = check(film, timing);
  stop(failed ? 1 : 0, failed ? `${failed} points failed` : 'every measured point passed');
}
