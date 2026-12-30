// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Writes a quiet piece when a film brings none, and plays notes on sampled instruments; not run by itself.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {SR, filter, inRoom, seedOf, seeded, silence} from './dsp.mjs';
import {BadJob, MOODS, readKey} from './job.mjs';
import {HOME, file} from './setup.mjs';

// Each mood: beats a minute, keys, chord rows (steps of the scale), and who plays the tune, the moving chords, the held chords, the bass.
const STYLE = {
  calm: {tempo: [66, 76], keys: ['F major', 'C major', 'Eb major', 'G major'], rows: [[1, 5, 6, 4], [1, 3, 4, 4], [4, 1, 5, 6], [1, 6, 4, 5]], tune: ['mellow piano', 'vibraphone'], moving: ['guitar', 'harp'], held: ['strings', 'warm pad'], beat: null},
  bright: {tempo: [100, 116], keys: ['G major', 'A major', 'E major', 'C major'], rows: [[1, 4, 1, 5], [1, 5, 4, 5], [1, 6, 4, 5]], tune: ['kalimba', 'glockenspiel', 'flute'], moving: ['steel guitar', 'marimba'], held: ['violas', 'clarinet'], beat: 'pizzicato'},
  bold: {tempo: [84, 96], keys: ['D minor', 'E minor', 'C minor', 'A minor'], rows: [[1, 6, 3, 7], [1, 4, 6, 5], [1, 7, 6, 7]], tune: ['french horns', 'cello'], moving: ['celli fast', 'piano'], held: ['strings', 'french horns'], beat: 'taiko'},
  tender: {tempo: [58, 66], keys: ['Ab major', 'Bb major', 'F major', 'G minor'], rows: [[1, 3, 6, 4], [6, 4, 1, 5], [1, 4, 6, 4]], tune: ['cello', 'mellow piano', 'oboe'], moving: ['mellow piano', 'harp'], held: ['strings'], beat: null},
};
const RHYTHMS = [[1, 1, 2], [1.5, 0.5, 2], [0.5, 0.5, 1, 2], [1, 0.5, 0.5, 2], [2, 1, 1]];

// The first of the four moods named in the job's words, else calm.
export const feelOf = (mood) => mood.toLowerCase().match(new RegExp(MOODS.join('|')))?.[0] ?? 'calm';
// Composes a bed in the same form a job's own music has. The same words and mood always give the same piece; the tune keeps
// out of the way of the spoken spans [[start, end], …].
export function compose(text, mood, seconds, spans = []) {
  const rnd = seeded(seedOf(`${mood} ${text}`)), pick = (list) => list[Math.floor(rnd() * list.length)], feel = feelOf(mood), style = STYLE[feel];
  const key = pick(style.keys), {root, scale} = readKey(key), row = pick(style.rows), held = pick(style.held), tune = pick(style.tune), moving = pick(style.moving.filter((x) => x !== tune));
  // Whole bars up to the last chord, which rings out over the end.
  const wanted = style.tempo[0] + rnd() * (style.tempo[1] - style.tempo[0]), end = seconds - Math.min(3.2, seconds * 0.2), bars = Math.max(1, Math.round(end / (240 / wanted))), bar = end / bars, beat = bar / 4;
  const parts = [], note = (instrument, at, beats, keys, loudness, seconds) => parts.push({instrument, at, loudness: Math.round(loudness), seconds, notes: [{beat: 0, beats, keys}]});
  const step = (n, low) => { const s = n - 1, k = root + scale[((s % 7) + 7) % 7] + 12 * Math.floor(s / 7); return k + 12 * Math.ceil((low - k) / 12); }; // scale step n as the first such note from `low` up
  const triad = (n) => [n, n + 2, n + 4], talk = (a, b) => spans.reduce((sum, [x, y]) => sum + Math.max(0, Math.min(b, y) - Math.max(a, x)), 0) / (b - a);
  const order = pick([[0, 1, 2, 1, 3, 2, 1, 2], [0, 2, 1, 2, 3, 2, 1, 2], [0, 1, 2, 3, 2, 1, 2, 1]]), rhythm = pick(RHYTHMS), home = {cello: 53, 'french horns': 53, glockenspiel: 77, kalimba: 72, flute: 72}[tune] ?? 65, walk = [0, pick([1, 2, -1]), pick([2, 1, 4]), pick([1, 0, 2])];
  let low = 52;
  for (let b = 0; b < bars; b++) {
    const at = b * bar, place = b / bars, chord = b === bars - 1 && bars > 2 ? (feel === 'calm' || feel === 'tender' ? 4 : 5) : row[b % row.length];
    const swell = b === 0 ? 0 : place < 0.35 ? 0.4 : place < 0.8 ? 1 : 0.6; // begins thin, fills, thins out again
    note(held, at, 4, triad(chord).map((n) => step(n, low)), 40 + 14 * swell, bar * 1.04);
    low = 50 + Math.round(rnd() * 4);
    if (swell) note('double bass', at, 4, [step(chord, 33)], 46 + 10 * swell, bar * 0.95);
    const tones = [step(chord, 48), ...triad(chord).slice(1).map((n) => step(n, 52)), step(chord, 60)];
    for (let i = 0; i < 8; i++) if (swell > 0.5 || i % 2 === 0) note(moving, at + i * beat / 2, 0.5, [tones[order[i]]], 34 + 10 * swell + (i % 4 ? 0 : 7) + rnd() * 5, beat * 1.6);
    if (style.beat && swell > 0.5) for (const [k, v] of style.beat === 'taiko' ? [[0, 52], [2.5, 34]] : [[1, 40], [3, 44]]) note(style.beat, at + k * beat, 1, style.beat === 'taiko' ? [36 + root % 5] : triad(chord).map((n) => step(n, 60)), v, beat);
    // The tune: a short figure, answered on the next bar; while someone speaks only its first note stays.
    const figure = b % 4 === 2 ? [walk[1], walk[0], walk[2], walk[3]] : walk;
    let t = at;
    rhythm.forEach((beats, i) => {
      const n = chord + figure[i] + (i === rhythm.length - 1 && b % 2 ? 2 : 0);
      if (i === 0 ? b > 0 || rhythm.length > 3 : talk(t, t + beats * beat) < 0.3 && place > 0.1) note(tune, t, beats, [step(n, home)], (i ? 50 : 56) + 8 * swell, beats * beat * 1.1);
      t += beats * beat;
    });
  }
  const last = seconds - end;
  note(held, end, 4, [1, 3, 5].map((n) => step(n, 52)), 50, last); note('double bass', end, 4, [step(1, 33)], 50, last);
  [1, 5, 8, 10].forEach((n, i) => note(moving, end + i * 0.045, 4, [step(n, 48 + i * 4)], 50, last)); note(tune, end + 0.1, 4, [step(1, home)], 54, last);
  return {tempo: 60 / beat, key, parts};
}

const ALIAS = {piano: 'grand piano', 'mellow piano': 'mellow grand piano', guitar: 'nylon string guitar', 'steel guitar': 'steel string guitar', strings: 'strings slow', violins: 'violins slow', violas: 'violas slow', celli: 'celli slow', cellos: 'celli slow', 'double bass': 'acoustic bass', bass: 'acoustic bass', pizzicato: 'strings pizzicato', organ: 'church organ', choir: 'choir aahs', horn: 'french horns', horns: 'french horns', saxophone: 'alto sax', taiko: 'taiko drum', chimes: 'tubular bells'};
const LOW = ['acoustic bass', 'taiko drum', 'timpani'];
// Bowed, blown and held sounds, whose loudness moves while a note lasts (numbers from the General MIDI list).
const SUSTAINED = (p) => (p >= 16 && p <= 23) || (p >= 40 && p <= 44) || (p >= 48 && p <= 54) || (p >= 56 && p <= 79) || (p >= 88 && p <= 95);

// Loads the instruments. The answer plays music: {find(name), play(music, seconds)}.
export async function band() {
  const {SpessaSynthProcessor, SoundBankLoader} = await import(pathToFileURL(path.join(HOME, 'node_modules', 'spessasynth_core', 'dist', 'index.js')).href);
  const bank = SoundBankLoader.fromArrayBuffer(new Uint8Array(fs.readFileSync(file('instruments'))).buffer);
  const known = bank.presets.filter((p) => !p.isGMGSDrum && !/expr\./i.test(p.name));
  const find = (name) => {
    const want = ALIAS[name.trim().toLowerCase()] ?? name.trim().toLowerCase();
    return known.find((p) => p.name.toLowerCase() === want) ?? known.find((p) => p.name.toLowerCase().includes(want))
      ?? (() => { throw new BadJob(`There is no instrument "${name}"; try piano, mellow piano, guitar, harp, strings, cello, violins, double bass, flute, clarinet, french horns, celesta, marimba, music box, choir or warm pad.`); })();
  };
  const play = async ({tempo, key, parts}, seconds) => {
    const presets = [...new Set(parts.map((p) => find(p.instrument)))], length = Math.round(seconds * SR), rnd = seeded(7), human = () => rnd() + rnd() - 1;
    if (presets.length > 15) throw new BadJob('"music.parts" uses more than 15 different instruments; use fewer.');
    const synth = new SpessaSynthProcessor(SR, {effectsEnabled: false, eventsEnabled: false});
    await synth.ready;
    synth.soundBankManager.addSoundBank(bank, 'main');
    const channel = (preset) => { const c = presets.indexOf(preset); return c < 9 ? c : c + 1; }; // the tenth channel is for drums
    presets.forEach((p, i) => {
      const c = channel(p), side = LOW.includes(p.name.toLowerCase()) || i === 0 ? 0 : (i % 2 ? -1 : 1) * Math.min(26, 12 + i * 3);
      synth.controllerChange(c, 0, p.bankMSB); synth.programChange(c, p.program); synth.controllerChange(c, 7, 92); synth.controllerChange(c, 10, 64 + side);
    });
    const events = [], swells = new Map(), beat = 60 / tempo, scale = readKey(key), outside = new Set();
    for (const part of parts) {
      const preset = find(part.instrument), c = channel(preset), soft = SUSTAINED(preset.program), last = part.notes.at(-1), to = part.at + (last.beat * beat) + (part.seconds ?? last.beats * beat);
      if (soft) swells.set(c, [...(swells.get(c) ?? []), [part.at, to]]);
      for (const {beat: b, beats, keys} of part.notes) keys.forEach((k, i) => {
        if (!scale.scale.includes((k - scale.root + 12) % 12)) outside.add(k);
        // Chords on plucked and struck instruments are rolled a little, and nobody plays exactly on the beat.
        const on = Math.max(0, part.at + b * beat + (soft ? 0 : i * 0.022) + human() * (soft ? 0.02 : 0.01));
        events.push([on, true, c, k, Math.max(1, Math.min(127, Math.round(part.loudness * 1.27 + human() * 6)))], [on + (part.seconds ?? beats * beat), false, c, k]);
      });
    }
    events.sort((a, b) => a[0] - b[0]);
    const L = new Float32Array(length), R = new Float32Array(length), out = silence(seconds);
    for (let i = 0, k = 0; i < length; i += 128) {
      const t = i / SR;
      if (i % 512 === 0) for (const [c, spans] of swells) {
        // Bow and breath: each part swells to two thirds of its length and falls away.
        const now = spans.filter(([a, b]) => t >= a - 0.05 && t <= b + 0.4).map(([a, b]) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u < 0.65 ? 84 + 36 * u / 0.65 : 120 - 40 * (u - 0.65) / 0.35; });
        if (now.length) synth.controllerChange(c, 11, Math.round(Math.max(...now)));
      }
      while (k < events.length && events[k][0] <= t) { const [, on, c, key2, v] = events[k++]; if (on) synth.noteOn(c, key2, v); else synth.noteOff(c, key2); }
      synth.process(L, R, i, Math.min(128, length - i));
    }
    for (let i = 0; i < length; i++) { out[i * 2] = L[i]; out[i * 2 + 1] = R[i]; }
    return {sound: inRoom(filter(out, 'highpass=f=35,equalizer=f=300:t=q:w=0.9:g=-1.5,equalizer=f=2600:t=q:w=1:g=-3,highshelf=f=7000:g=-2'), 'hall', 9), outside: outside.size};
  };
  return {find, play};
}
