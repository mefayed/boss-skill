// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Takes a film's lines from a person's own recording: cleans it a little, finds each line and cuts it out. The files are only read; not run by itself.
import fs from 'node:fs';
import path from 'node:path';
import * as d from './dsp.mjs';
import {BadJob, oddLines, recordedLines} from './job.mjs';
import {span} from './span.mjs';

const bad = (text) => { throw new BadJob(text); };
const s = (x) => `${x.toFixed(1)} s`;
const EDGE = 0.25; // kept round each line, so that soft first and last letters stay
const WRITTEN = ['mix.wav', 'voice.wav', 'music.wav', 'fx.wav', 'film.mp4']; // what the kit writes into its folder

// How strong each stretch of `long` seconds is.
const levels = (x, long) => { const n = Math.round(long * d.SR); return Array.from({length: Math.floor(x.length / n)}, (_, i) => Math.sqrt(x.subarray(i * n, i * n + n).reduce((sum, v) => sum + v * v, 0) / n)); };
const inDb = (x) => 20 * Math.log10(x);
// The level of the quiet between words, and of the voice.
function measure(x) {
  const all = levels(x, 0.1).sort((a, b) => a - b), at = (part) => all[Math.floor(part * all.length)] ?? 0;
  return {quiet: at(0.05), voice: at(0.95)};
}

// The tones of mains hum that stand out in the quiet: 50 or 60 Hz and what lies above them.
function hum(x, quiet) {
  const n = d.SR / 5, still = levels(x, 0.2).flatMap((v, i) => (v < quiet * 1.5 ? [x.subarray(i * n, i * n + n)] : []));
  const tone = (f) => still.reduce((sum, part) => { let a = 0, b = 0; part.forEach((v, i) => { a += v * Math.cos(2 * Math.PI * f * i / d.SR); b += v * Math.sin(2 * Math.PI * f * i / d.SR); }); return sum + a * a + b * b; }, 0);
  return still.length < 2 ? [] : [50, 60].flatMap((base) => [1, 2, 3, 4, 5, 6, 7, 8].map((k) => k * base)).filter((f) => tone(f) > 10 * Math.max(tone(f - 15), tone(f + 15)));
}

// The sound of one file, with hum taken out and steady noise lowered a little.
function clean(file, shown) {
  let x;
  // The first sound track: some phones add another one that few programs can read.
  try { x = d.load(file, {after: ['-map', '0:a:0'], af: 'highpass=f=80'}); } catch { bad(`"recording" names a file that holds no sound: ${shown}.`); }
  if (x.length < 0.3 * d.SR * 2) bad(`"${shown}" is too short to hold a spoken line: record it again.`);
  const one = d.mono(x, 0, Infinity).samples, {quiet, voice} = measure(one);
  if (voice < d.db(-60) || voice < 2.5 * quiet) bad(`No clear voice can be heard in "${shown}", it is almost silent or all noise: record it again in a quiet room, close to the phone.`);
  if (quiet < d.db(-75)) return x;
  const tones = hum(one, quiet).map((f) => `bandreject=f=${f}:t=h:w=6`);
  if (tones.length) x = d.filter(x, tones.join(','));
  // Measured against the same voice without noise: a higher figure here takes away soft letters with the noise.
  const noise = Math.min(inDb(measure(d.mono(x, 0, Infinity).samples).quiet) + 10, inDb(voice) - 12);
  return d.filter(x, `afftdn=nr=12:nf=${Math.max(-80, Math.min(-20, noise)).toFixed(1)}`);
}

// Where the sound begins, ends and pauses. What is not clearly over the noise, or under `least`, counts as silence; a tap louder than the voice is held down.
function heard(x, quiet, top, least = 0) {
  const n = d.SR / 200, out = x.slice();
  levels(x, 1 / 200).forEach((v, i) => { const part = out.subarray(i * n, i * n + n); if (v < Math.max(3 * quiet, least)) part.fill(0); else if (v > top) part.forEach((y, k) => { part[k] = y * top / v; }); });
  return span({samples: out, sampleRate: d.SR});
}

// The takes of all lines, as speak() in sound.mjs places them: [{file, on, off, len, pauses}].
export function readAloud({recording, lines, seconds}, folder, out) {
  const files = [recording].flat().map((name) => path.resolve(folder, name)), names = files.map((file) => path.basename(file));
  files.forEach((file, i) => {
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) bad(`"recording" names a file that is not there: ${file}.`);
    const id = (x) => { const {dev, ino} = fs.statSync(x, {bigint: true}); return `${dev} ${ino}`; };
    if (WRITTEN.some((x) => fs.existsSync(path.join(out, x)) && id(path.join(out, x)) === id(file))) bad(`"${names[i]}" would be written over, because the film's own sound gets that name: give --out another folder.`);
  });
  const again = 'read the lines again with two seconds of quiet between them, or give one file for each line, as a list';
  const found = files.flatMap((file, k) => {
    const x = clean(file, names[k]), one = d.mono(x, 0, Infinity).samples, {quiet, voice} = measure(one), top = Math.min(4 * voice, levels(one, 1 / 200).reduce((a, b) => Math.max(a, b), 0));
    const count = names.length > 1 ? 1 : lines.length, cut = recordedLines(count, heard(one, quiet, top, top / 16));
    if (!cut) bad(count > 1 ? `The pauses between the ${count} lines in "${names[k]}" are not clear enough to cut it safely: ${again}.` : `No spoken line can be found in "${names[k]}": record it again.`);
    return cut.map(([a, b]) => {
      const from = Math.max(0, a - EDGE), piece = x.slice(Math.round(from * d.SR) * 2, Math.round((b + EDGE) * d.SR) * 2), {on, off, pauses} = heard(d.mono(piece, 0, Infinity).samples, quiet, Infinity);
      return {piece, on, off, len: off - on, pauses, name: names[k], from};
    });
  });
  const odd = names.length > 1 ? [] : oddLines(lines.map((l) => l.text), found.map((x) => x.len));
  if (odd.length) bad(`Line ${odd[0] + 1} in "${names[0]}" would last ${s(found[odd[0]].len)}, which does not fit its words, so a line may be missing or cut wrongly: ${again}.`);
  const all = found.reduce((sum, x) => sum + x.len, 0);
  if (all > seconds) bad(`The recorded lines take ${s(all)}, but the film has ${s(seconds)}: make the film longer, or read fewer words.`);
  return found.map(({piece, name, from, ...take}, i) => {
    const file = path.join(d.WORK, `line${i + 1}.wav`), end = piece.length / 2 / d.SR;
    console.log(`line ${i + 1}: ${(from + take.on).toFixed(2)}-${(from + take.off).toFixed(2)} s of ${name}: "${lines[i].text}"`);
    d.save(file, d.ride(piece, [[0, 0], [take.off, 0], [Math.max(end, take.off + 0.01), -60]]));
    return {...take, file};
  });
}
