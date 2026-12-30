// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Small sounds for a film, made by code: grains of filtered noise, damped ringing and moving filters, all slightly random.
// use: fx.mjs --sheet DIR writes every sound with a picture of it. Ends with 0: written; 2: wrong use.
import fs from 'node:fs';
import path from 'node:path';
import {SR, WORK, db, ffmpeg, loudest, peak, save, scale, seeded} from './dsp.mjs';
import {isMain} from './setup.mjs';

const TAU = 2 * Math.PI, blank = (seconds) => new Float32Array(Math.round(seconds * SR));
const noise = (seconds, r) => blank(seconds).map(() => r() * 2 - 1);
const between = (r, a, b) => a + (b - a) * r();
// Often small, now and then big: how loud the grains of real crumpling and crackling are.
const rare = (r, power) => 0.08 + 0.92 * r() ** power;

// A filter of 12 dB per octave whose frequency may move: f is Hz, or a function of seconds. kind: low, high or band.
function sift(x, kind, f, q = 0.7) {
  const out = new Float32Array(x.length), moving = typeof f === 'function';
  let a = 0, b = 0, g = 0, h = 0;
  for (let i = 0; i < x.length; i++) {
    if (i === 0 || (moving && i % 16 === 0)) { g = Math.tan(Math.PI * Math.min(20000, moving ? f(i / SR) : f) / SR); h = 1 / (1 + g * (g + 1 / q)); }
    const high = (x[i] - (g + 1 / q) * a - b) * h, band = g * high + a, low = g * band + b;
    a = g * high + band; b = g * band + low;
    out[i] = kind === 'low' ? low : kind === 'high' ? high : band / q;
  }
  return out;
}
const shape = (x, f) => x.map((v, i) => v * f(i / SR));
const put = (out, x, at, g = 1) => { const o = Math.round(at * SR); for (let i = Math.max(0, -o); i < x.length && o + i < out.length; i++) out[o + i] += x[i] * g; return out; };
// A grain: noise around f that dies away over `long` seconds.
const grain = (out, at, f, q, long, g, r) => put(out, shape(sift(noise(long * 1.5, r), 'band', f, q), (t) => Math.min(1, t / 0.0003) * Math.exp(-6 * t / long)), at, g);
// Something struck: [Hz, loudness, seconds to die away] for each of its tones, never twice quite the same.
function ring(out, at, tones, g, r) {
  for (const [f, loud, long] of tones) {
    const f2 = f * between(r, 0.985, 1.015), l2 = loud * between(r, 0.8, 1.2) * g, o = Math.round(at * SR), n = Math.min(out.length - o, Math.round(long * SR));
    for (let i = 0; i < n; i++) { const t = i / SR; out[o + i] += l2 * Math.sin(TAU * f2 * t) * Math.exp(-6.9 * t / long) * Math.min(1, t / 0.0004); }
  }
  return out;
}
// A slow random curve from 0 to 1 with `rate` turns a second.
function drift(seconds, rate, r) {
  const p = Array.from({length: Math.ceil(seconds * rate) + 3}, r);
  return (t) => { const i = Math.floor(t * rate), u = t * rate - i, w = u * u * (3 - 2 * u); return p[i] + (p[i + 1] - p[i]) * w; };
}
const hill = (t, long, top) => (t < top ? Math.sin(Math.PI / 2 * t / top) ** 2 : Math.max(0, Math.cos(Math.PI / 2 * (t - top) / (long - top))) ** 2);
const note = (key) => 440 * 2 ** ((key - 69) / 12);
const BAR = [[1, 1, 1.9], [2.756, 0.45, 0.9], [5.404, 0.2, 0.35], [8.93, 0.07, 0.15]], BELL = [[0.5, 0.25, 2.2], [1, 1, 2], [1.19, 0.4, 1.4], [1.5, 0.25, 1.2], [2, 0.5, 1.1], [2.74, 0.3, 0.7], [3.76, 0.2, 0.45], [5.2, 0.1, 0.25]];
const tuned = (tones, f) => tones.map(([m, g, long]) => [f * m, g, long]);

function clack(out, at, tones, g, r) { ring(out, at, tones, g, r); grain(out, at, between(r, 2500, 4500), 0.8, 0.006, g * 1.2, r); }
// Paper: hundreds of tiny snaps in a few bursts, over the hiss of sheets that rub.
function rustle(out, bursts, count, r) {
  for (const [at, long, g] of bursts) {
    for (let k = 0; k < count; k++) grain(out, at + long * (r() + r()) / 2, 450 * 20 ** r(), between(r, 0.7, 2.5), between(r, 0.002, 0.016), g * rare(r, 4) * 1.3, r);
    const move = drift(long, 28, r), rub = sift(sift(noise(long, r), 'band', between(r, 1600, 3200), 0.5), 'high', 350);
    put(out, shape(rub, (t) => hill(t, long, long * 0.4) * move(t) ** 2), at, g * 0.55);
    put(out, shape(sift(noise(long, r), 'low', 260), (t) => hill(t, long, long * 0.4) * move(t)), at, g * 0.5);
  }
}

// name: [loudness, usual seconds (0: it has its own length), how it is made(seconds, random, key note)].
// Loudness is a peak in dB for short sounds and LUFS for lasting ones (those with seconds).
const MAKE = {
  tap: [-17, 0, (_, r) => {
    const x = ring(blank(0.3), 0.002, [[128, 1, 0.12], [205, 0.8, 0.09], [330, 0.4, 0.05], [760, 0.16, 0.025], [1900, 0.07, 0.012], [3500, 0.04, 0.008]], 1, r);
    put(x, shape(sift(noise(0.03, r), 'low', 1300), (t) => Math.exp(-t * 330)), 0.002, 1.5);
    grain(x, 0.002, 4200, 0.4, 0.012, 0.25, r); grain(x, 0.017, 2600, 0.5, 0.03, 0.05, r);
    return x;
  }],
  click: [-22, 0, (_, r) => { const x = blank(0.2); [[0.002, 1], [between(r, 0.075, 0.095), 0.55]].forEach(([at, g], i) => clack(x, at, [[1150 + i * 250, 0.35, 0.012], [2450 + i * 300, 0.6, 0.012], [4200, 0.6, 0.008], [6900, 0.3, 0.005]], g, r)); return x; }],
  switch: [-18, 0, (_, r) => {
    const x = blank(0.3);
    clack(x, 0.002, [[2900, 0.5, 0.01], [5100, 0.3, 0.006]], 0.25, r);
    clack(x, 0.034, [[190, 0.55, 0.06], [620, 0.7, 0.035], [1380, 0.8, 0.022], [2650, 0.55, 0.014], [4700, 0.3, 0.008]], 1, r);
    clack(x, 0.034 + between(r, 0.009, 0.013), [[700, 0.5, 0.025], [1500, 0.6, 0.016], [3100, 0.4, 0.01]], 0.35, r);
    return x;
  }],
  typing: [-23, 0, (_, r) => {
    const x = blank(1.9);
    for (let t = 0.01; t < 1.6; t += r() < 0.15 ? between(r, 0.22, 0.34) : between(r, 0.08, 0.16)) {
      const f = between(r, 0.85, 1.2), g = between(r, 0.55, 1);
      clack(x, t, [[230 * f, 0.9, 0.035], [540 * f, 0.6, 0.02], [1700 * f, 0.4, 0.01], [3600 * f, 0.25, 0.006]], g, r);
      clack(x, t + between(r, 0.055, 0.09), [[900 * f, 0.3, 0.012], [2400 * f, 0.35, 0.008]], g * 0.3, r);
    }
    return x;
  }],
  whoosh: [-18, 0, (_, r) => {
    const long = 0.75, top = 0.36, path1 = (t) => 260 + 1500 * hill(t, long, top) ** 1.5, move = drift(long, 24, r), x = blank(long);
    put(x, shape(sift(noise(long, r), 'band', path1, 1.1), (t) => hill(t, long, top) ** 1.6 * (0.8 + 0.4 * move(t))), 0);
    put(x, shape(sift(noise(long, r), 'band', (t) => 2.7 * path1(t), 0.8), (t) => hill(t, long, top) ** 3), 0, 0.35);
    return put(x, shape(sift(noise(long, r), 'low', 170), (t) => hill(t, long, top) ** 2), 0, 1.2);
  }],
  'whoosh-soft': [-23, 0, (_, r) => {
    const long = 1.3, top = 0.6, move = drift(long, 10, r);
    return shape(sift(sift(noise(long, r), 'band', (t) => 210 + 520 * hill(t, long, top), 0.9), 'low', 2400), (t) => hill(t, long, top) ** 1.4 * (0.75 + 0.5 * move(t)));
  }],
  thud: [-14, 0, (_, r) => {
    const x = ring(blank(0.7), 0.002, [[92, 0.4, 0.2], [148, 0.3, 0.12], [236, 0.15, 0.07]], 1, r);
    let p = 0;
    for (let i = 0; i < x.length; i++) { const t = i / SR; p += TAU * (48 + 55 * Math.exp(-t * 38)) / SR; x[i] += Math.sin(p) * Math.exp(-t * 13) * Math.min(1, t / 0.002); }
    put(x, shape(sift(noise(0.12, r), 'low', 480), (t) => Math.exp(-t * 60)), 0.001, 0.9);
    for (let k = 0; k < 6; k++) grain(x, 0.03 + r() * 0.12, between(r, 700, 2200), 1, 0.01, 0.03 * r(), r);
    return x;
  }],
  rise: [-20, 0, (_, r, key) => {
    const long = 1.7, grow = (t) => Math.min(1, t / 1.5) ** 2.4 * Math.min(1, Math.max(0, (long - t) / 0.18)), x = shape(sift(noise(long, r), 'band', (t) => 350 * 11 ** Math.min(1, t / 1.5), 1.2), grow);
    for (const [semi, g] of [[-24, 0.25], [-17, 0.16], [-12, 0.2], [-5, 0.1]]) for (const off of [0.996, 1, 1.005]) { const f = note(key + semi) * off, a = r() * TAU; for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] += g * grow(t) * (Math.sin(TAU * f * t + a) + 0.4 * Math.sin(2 * TAU * f * t)) / 3; } }
    return x;
  }],
  paper: [-19, 0, (_, r) => { const x = blank(1.1); rustle(x, [[0.01, 0.32, 0.6], [0.2, 0.3, 1], [between(r, 0.42, 0.5), 0.4, 0.6]], 200, r); return x; }],
  page: [-20, 0, (_, r) => {
    const x = blank(0.8), long = 0.42;
    rustle(x, [[0.01, 0.16, 0.45], [0.42, 0.14, 0.7]], 45, r);
    return put(x, shape(sift(noise(long, r), 'band', (t) => 900 + 3300 * hill(t, long, 0.26), 0.8), (t) => hill(t, long, 0.28)), 0.09, 0.8);
  }],
  crackle: [-17, 0, (_, r) => {
    const x = blank(1.3);
    for (let t = 0.01; t < 1.15; t += -Math.log(1 - r()) * 0.05) for (let k = 0, n = 1 + Math.floor(r() * 3), g = rare(r, 4); k < n; k++) {
      grain(x, t + k * between(r, 0.002, 0.008), 1000 * 8 ** (r() ** 1.5), between(r, 0.8, 2.5), between(r, 0.003, 0.014), g, r);
      if (r() < 0.5) ring(x, t, [[between(r, 220, 420), 0.6, 0.03], [between(r, 500, 1300), 0.6, 0.014]], g, r);
    }
    return x;
  }],
  pop: [-17, 0, (_, r) => {
    const x = blank(0.2), base = between(r, 380, 460);
    let p = 0;
    for (let i = 0; i < x.length; i++) { const t = i / SR; p += TAU * base * (1 + 1.5 * Math.min(1, t / 0.05)) / SR; x[i] = Math.sin(p) * Math.min(1, t / 0.002) * Math.exp(-t * 62); }
    grain(x, 0.001, 1500, 0.8, 0.012, 0.35, r);
    return x;
  }],
  chime: [-19, 0, (_, r, key) => { const x = blank(2.4); [[0, 7, 0.8], [0.15, 12, 1]].forEach(([at, semi, g]) => { ring(x, at + 0.002, tuned(BAR, note(key + semi)), g, () => 0.5); grain(x, at, 5200, 0.8, 0.006, 0.25 * g, r); }); return x; }],
  bell: [-19, 0, (_, r, key) => { const x = ring(blank(2.6), 0.002, tuned(BELL, note(key + 12)), 1, () => 0.5); grain(x, 0.001, 4800, 0.7, 0.01, 0.6, r); return x; }],
  pour: [-33, 2.5, (long, r) => {
    const flow = drift(long, 5, r), x = shape(sift(sift(noise(long, r), 'band', (t) => 700 + 900 * t / long, 0.6), 'low', 4500), (t) => 0.12 + 0.12 * flow(t));
    // Bubbles: each a short tone that climbs; the glass fills, so they climb as a whole too.
    for (let t = 0; t < long; t += -Math.log(1 - r()) * 0.007) {
      const f = (320 + 380 * t / long) * 6 ** (r() ** 1.6), life = Math.min(0.09, 14 / f) * between(r, 0.6, 1.4), n = Math.round(life * 4 * SR), o = Math.round(t * SR), g = rare(r, 3) * 0.5;
      let p = 0;
      for (let i = 0; i < n && o + i < x.length; i++) { const u = i / SR; p += TAU * f * (1 + 0.25 * u / life) / SR; x[o + i] += g * Math.sin(p) * Math.exp(-u / life) * Math.min(1, u / 0.001); }
    }
    return x;
  }],
  steam: [-38, 2.5, (long, r) => { const a = drift(long, 9, r), b = drift(long, 2, r); return shape(sift(sift(noise(long, r), 'high', 1800), 'band', (t) => 4200 + 2200 * b(t), 0.5), (t) => 0.35 + 0.35 * a(t) + 0.5 * b(t)); }],
  birds: [-40, 6, (long, r) => {
    const x = blank(long);
    // Each bird has its own phrase of two to six syllables, sung again with small changes, near or far.
    for (let k = 0, n = 2 + Math.floor(long / 5); k < n; k++) {
      const f = between(r, 2600, 5200), far = between(r, 0.12, 1) ** 1.5, song = Array.from({length: 2 + Math.floor(r() * 5)}, () => [between(r, 0.035, 0.13), between(r, 0.8, 1.25), between(r, -0.35, 0.35), r() < 0.3 ? between(r, 22, 45) : 0, between(r, 0.025, 0.09)]);
      const voice = blank(long);
      for (let t = between(r, 0.1, long * 0.5); t < long; t += between(r, 1.6, 5.5)) {
        let at = t;
        for (const [len, step, slide, trill, gap] of song) {
          const l = len * between(r, 0.92, 1.08), off = between(r, 0.98, 1.02), o = Math.round(at * SR);
          let p = 0;
          for (let i = 0; i < l * SR && o + i < voice.length; i++) { const u = i / SR / l; p += TAU * f * step * off * (1 + slide * (u - 0.5) + 0.12 * Math.sin(Math.PI * u) + (trill ? 0.05 * Math.sin(TAU * trill * i / SR) : 0)) / SR; voice[o + i] += (Math.sin(p) + 0.12 * Math.sin(2 * p)) * Math.sin(Math.PI * u) ** 0.8; }
          at += l + gap;
        }
      }
      const heard = sift(voice, 'low', 3000 + 9000 * far);
      put(x, heard, 0, far);
      for (const d of [0.031, 0.057, 0.094, 0.151, 0.213]) put(x, sift(heard, 'low', 4200), d * between(r, 0.9, 1.1), far * 0.22 * (1.3 - far) * Math.exp(-d * 5)); // leaves and walls answer
    }
    return put(x, sift(sift(noise(long, r), 'low', 3200), 'high', 120), 0, 0.09);
  }],
  crickets: [-42, 5, (long, r) => {
    const x = blank(long);
    for (let k = 0; k < 4; k++) {
      const f = between(r, 4100, 5100), g = between(r, 0.15, 1), rate = between(r, 1.7, 2.7), pulses = 3 + Math.floor(r() * 2);
      for (let t = r() / rate; t < long; t += between(r, 0.92, 1.08) / rate) for (let j = 0; j < pulses; j++) {
        const o = Math.round((t + j * 0.032) * SR), n = Math.round(0.019 * SR);
        for (let i = 0; i < n && o + i < x.length; i++) x[o + i] += g * (0.6 + 0.4 * j / pulses) * Math.sin(TAU * f * (1 - 0.012 * i / n) * i / SR) * Math.sin(Math.PI * i / n);
      }
    }
    return put(x, sift(noise(long, r), 'low', 500), 0, 0.02);
  }],
  rain: [-36, 5, (long, r) => {
    const a = drift(long, 1.2, r), x = shape(sift(sift(noise(long, r), 'high', 500), 'low', 7500), (t) => 0.05 + 0.025 * a(t));
    for (let t = 0; t < long; t += -Math.log(1 - r()) * 0.0022) grain(x, t, 900 * 9 ** r(), between(r, 1, 4), between(r, 0.002, 0.009), rare(r, 7) * 0.8, r);
    return x;
  }],
  wind: [-38, 5, (long, r) => {
    const gust = drift(long, 0.8, r), flutter = drift(long, 6, r), x = shape(sift(noise(long, r), 'band', (t) => 180 + 420 * gust(t) + 60 * flutter(t), 1.6), (t) => 0.25 + gust(t) ** 1.5);
    put(x, shape(sift(noise(long, r), 'band', (t) => 700 + 700 * gust(t), 3), (t) => 0.25 * gust(t) ** 2.5), 0);
    return put(x, shape(sift(noise(long, r), 'low', 130), (t) => 0.5 + gust(t)), 0, 0.6);
  }],
  room: [-50, 5, (long, r) => put(sift(sift(noise(long, r), 'low', 190), 'high', 35), sift(noise(long, r), 'band', 900, 0.4), 0, 0.03)],
};
export const NAMES = Object.keys(MAKE);

// One sound in stereo at its usual loudness. `key` is a note (MIDI number) that the ringing ones are tuned to.
export function effect(name, {seconds, seed = 1, key = 74} = {}) {
  const [level, usual, make] = MAKE[name], long = usual ? seconds ?? usual : 0;
  const one = make(long, seeded(seed), key), two = usual ? make(long, seeded(seed + 1), key) : one, out = new Float32Array(one.length * 2);
  // Lasting sounds are made twice and mixed across the ears, which gives them width.
  for (let i = 0; i < one.length; i++) { out[i * 2] = one[i] + (usual ? 0.35 * two[i] : 0); out[i * 2 + 1] = usual ? two[i] + 0.35 * one[i] : one[i]; }
  const edge = Math.min(0.6, long / 4), n = one.length;
  for (let i = 0; i < n; i++) { const g = usual ? Math.min(1, i / SR / edge, (n - i) / SR / edge) : Math.min(1, (n - i) / SR / 0.01); out[i * 2] *= g; out[i * 2 + 1] *= g; }
  return scale(out, usual ? db(level - loudest(out)) : db(level) / peak(out));
}

if (isMain(import.meta.url)) {
  const [flag, dir] = process.argv.slice(2);
  if (flag !== '--sheet' || !dir) { console.log(`use: fx.mjs --sheet DIR\nsounds: ${NAMES.join(' ')}`); process.exit(2); }
  fs.mkdirSync(dir, {recursive: true});
  for (const name of NAMES) {
    const x = effect(name), wav = path.join(dir, `${name}.wav`), loudCopy = path.join(WORK, 'loud.wav');
    save(wav, x);
    save(loudCopy, scale(x, 0.7 / peak(x)));
    ffmpeg(['-i', loudCopy, '-lavfi', 'aformat=channel_layouts=mono,showspectrumpic=s=560x300:legend=0:scale=log:drange=90', path.join(dir, `${name}.png`)]);
    console.log(`${name}: ${(x.length / 2 / SR).toFixed(2)} s, peak ${(20 * Math.log10(peak(x))).toFixed(1)} dB`);
  }
}
