// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Has a film's lines spoken as one take, tries again when a line is missing or not understood, and keeps the good take; not run by itself.
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {WORK, load, mono} from './dsp.mjs';
import {hear} from './ear.mjs';
import {speak} from './engine.mjs';
import {BadJob, TOO_WRONG, compare, describe, lostLines, oddLines, plain, strayEnd} from './job.mjs';
import {span} from './span.mjs';

const TRIES = 6;
const forVoice = (line) => (line.say ?? line.text).replace(/[’‘]/g, "'");
const named = (list) => `line ${list.map((i) => i + 1).join(', ')}`;

// The line with a stand-in for music about 13 dB under it: a take that is clear alone can still drown a little in music.
function overChords({samples, sampleRate}) {
  const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length) * 0.11;
  return {sampleRate, samples: samples.map((v, i) => v + level * [98, 147, 196, 247, 294, 370, 440, 587].reduce((sum, f, k) => sum + Math.sin(2 * Math.PI * f * i / sampleRate + k), 0))};
}

// What the checker hears in the whole take, in stretches of lines of at most about 15 s: it hears more in whole sentences.
function hearWhole(lang, file, cut) {
  const sound = load(file), stretches = [];
  for (const {start, end} of cut) { if (end - stretches.at(-1)?.[0] < 15) stretches.at(-1)[1] = end; else stretches.push([start, end]); }
  return stretches.map(([a, b]) => hear(lang, mono(sound, a - 0.2, b + 0.2)));
}

// Speaks some lines as one take, with the next seed each time until every line is there, fits its room and is understood.
// Else the best take that has every line, or null when none has. Gives [{file, on, off, len, pauses, gap, heard, miss}].
// `rooms` are the longest times the lines may last, `which` names the lines in what is printed.
function spoken(lines, job, cast, rooms, which) {
  const said = lines.map(forVoice), whole = [], letters = lines.map((x) => compare(x.text, '', job.names).letters);
  for (let k = 0; k < TRIES; k++) {
    const name = `try${lines.length}-${k}`, cut = speak({...cast, lines: said, lang: job.lang, seed: cast.seed + k, folder: WORK, name});
    const take = cut?.map((x, i) => {
      const sound = mono(load(x.file), 0, Infinity), {on, off, pauses} = span(sound), heard = hear(job.lang, sound);
      const miss = (text) => Math.min(...[lines[i].text, said[i]].map((y) => compare(y, text, job.names).wrong));
      return {...x, on, off, len: off - on, pauses, gap: i ? x.start - cut[i - 1].end : undefined, heard, miss: Math.max(miss(heard), miss(hear(job.lang, overChords(sound))))};
    });
    const pick = (test) => (take ?? []).flatMap((x, i) => (test(x, i) ? [i] : [])), odd = take ? oddLines(said, take.map((x) => x.len)) : [];
    const lost = take ? [take.map((x) => x.heard), hearWhole(job.lang, path.join(WORK, `${name}.wav`), cut)].flatMap((x) => lostLines(said, x.join(' '), job.names)) : [], gone = pick((x, i) => odd.includes(i) || lost.includes(i) || (letters[i] && !plain(x.heard))), long = pick((x, i) => x.len > rooms[i]), unclear = pick((x, i) => x.miss > TOO_WRONG * letters[i] || strayEnd(x));
    const wrong = !take ? 'leaves out a line: it has too few pauses' : gone.length ? `leaves out or breaks ${named(gone)}` : [long.length && `is too slow for the room of ${named(long)} (use fewer words or move the "at" times apart)`, unclear.length && `was not clear in ${named(unclear)}`].filter(Boolean).join(' and ');
    if (take && !gone.length) whole.push({take, bad: long.length + unclear.length, miss: take.reduce((sum, x) => sum + x.miss, 0)});
    if (!wrong) return take;
    console.log(`voice: take ${k + 1} of ${which} ${wrong}${k + 1 < TRIES ? '; trying another' : ''}`);
  }
  if (whole.length) console.log(`voice: the best take of ${which} is used; fewer words or another spelling in "say" often helps`);
  return whole.sort((a, b) => a.bad - b.bad || a.miss - b.miss)[0]?.take;
}

// The takes of all lines, and how they were spoken. Chosen takes stay in `folder`, so the same words keep the same voice.
export function takes(job, given, rooms, folder) {
  const {lines, lang} = job, cast = {...given, voice: describe([job.voice ?? given.voice, ...job.manner])};
  const chosen = (some, room, which) => {
    // null holds the place of an old field, so that takes made earlier are still found.
    const words = some.map(({text, say}) => ({text, say})), id = createHash('sha256').update(JSON.stringify([words, lang, null, job.names, cast])).digest('hex').slice(0, 12);
    const note = path.join(folder, `${lang}-${id}.json`), named = (take) => take.map((x, i) => ({...x, file: path.join(folder, `${lang}-${id}-${i + 1}.wav`)}));
    if (fs.existsSync(note)) { const old = JSON.parse(fs.readFileSync(note, 'utf8')); if (old.every((x, i) => x.len <= room[i])) return named(old); }
    const got = spoken(some, job, cast, room, which);
    if (!got) throw new BadJob(`The voice left out a line in each of ${TRIES} takes of ${which}, so no film sound was made; use other words, or another spelling in "say".`);
    const kept = named(got);
    got.forEach((x, i) => fs.copyFileSync(x.file, kept[i].file));
    fs.writeFileSync(note, JSON.stringify(got));
    return kept;
  };
  // A line spoken again by itself came out as another person, so a take is kept or dropped whole.
  if (job.oneTake !== false && lines.length > 1) return {takes: chosen(lines, rooms, 'all lines'), how: 'spoken in one take'};
  return {takes: lines.map((line, i) => chosen([line], [rooms[i]], `line ${i + 1}`)[0]), how: lines.length < 2 ? null : 'each line spoken by itself'};
}
