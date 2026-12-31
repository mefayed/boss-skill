// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Audio helpers shared by the film kit; not run by itself. Sound is a Float32Array of interleaved stereo at 48 kHz.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const SR = 48000;
export const WORK = fs.mkdtempSync(path.join(process.env.BOSS_FILM_TEMP ?? os.tmpdir(), 'boss-film-'));
process.on('exit', () => fs.rmSync(WORK, {recursive: true, force: true}));

export const db = (x) => 10 ** (x / 20);
const raw = ['-f', 'f32le', '-ar', SR, '-ac', 2];
const IN = path.join(WORK, 'in.f32'), OUT = path.join(WORK, 'out.f32');
const bytes = (x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength);

export function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-y', ...args.map(String)], {encoding: 'utf8', maxBuffer: 1 << 26, timeout: 300000});
  if (r.error || r.status !== 0) throw new Error(`ffmpeg failed: ${r.error?.message ?? r.stderr.trim().split('\n').slice(-2).join(' ')}`);
  return r.stderr;
}
// Sound goes in and out through files: piping megabytes through ffmpeg hung now and then.
const read = (args) => { ffmpeg([...args, ...raw, OUT]); const b = fs.readFileSync(OUT); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
export const load = (file, {af = 'anull', before = [], after = []} = {}) => read([...before, '-i', file, ...after, '-vn', '-af', `${af},aresample=${SR},aformat=channel_layouts=stereo`]);
export const filter = (x, graph, extra = []) => { fs.writeFileSync(IN, bytes(x)); return read([...raw, '-i', IN, ...extra, '-filter_complex', graph]); };
export const save = (file, x) => { fs.writeFileSync(IN, bytes(x)); ffmpeg([...raw, '-i', IN, '-c:a', 'pcm_s24le', file]); };

export const silence = (seconds) => new Float32Array(Math.round(seconds * SR) * 2);
export const peak = (x) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m; };
export const scale = (x, g) => x.map((v) => v * g);
// A span of stereo sound as one channel.
export const mono = (x, from, to) => { const a = Math.max(0, Math.round(from * SR)), b = Math.min(x.length / 2, Math.round(to * SR)); return {sampleRate: SR, samples: Float32Array.from({length: b - a}, (_, i) => (x[(a + i) * 2] + x[(a + i) * 2 + 1]) / 2)}; };
// Adds a clip to a bus at `at` seconds; pan -1..1 (equal power, 0 leaves the level alone).
export function add(bus, x, at = 0, g = 1, pan = 0) {
  const o = Math.round(at * SR) * 2, a = (pan + 1) * Math.PI / 4, l = g * Math.cos(a) * Math.SQRT2, r = g * Math.sin(a) * Math.SQRT2;
  for (let i = Math.max(0, -o); i + 1 < x.length && o + i + 1 < bus.length; i += 2) { bus[o + i] += x[i] * l; bus[o + i + 1] += x[i + 1] * r; }
  return bus;
}

// Loudness of a span in LUFS (K-weighted, without the gate that skips quiet parts).
export function loud(x, from = 0, to = x.length / 2 / SR) {
  const a = Math.round(from * SR), b = Math.min(Math.round(to * SR), x.length / 2);
  let sum = 0;
  for (const c of [0, 1]) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
    for (let i = a; i < b; i++) {
      const v = x[i * 2 + c], y = 1.53512485958697 * v - 2.69169618940638 * x1 + 1.19839281085285 * x2 + 1.69065929318241 * y1 - 0.73248077421585 * y2;
      const z = y - 2 * y1 + y2 + 1.99004745483398 * z1 - 0.99007225036621 * z2;
      x2 = x1; x1 = v; y2 = y1; y1 = y; z2 = z1; z1 = z; sum += z * z;
    }
  }
  return -0.691 + 10 * Math.log10(sum / Math.max(1, b - a) + 1e-12);
}
// The loudest two seconds: what a listener takes for the level of a piece.
export function loudest(x) {
  const end = x.length / 2 / SR;
  let top = -120;
  for (let t = 0; t === 0 || t + 2 <= end; t++) top = Math.max(top, loud(x, t, Math.min(end, t + 2)));
  return top;
}
// The seconds where pictures drop to dark for up to MOST seconds and come straight back: a drawing that failed, never a cut, a fade or lightning.
export function dropped(film, MOST = 0.2) {
  const seen = ffmpeg(['-i', film, '-an', '-vf', 'scale=160:90,signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-f', 'null', '-']);
  const all = [...seen.matchAll(/pts_time:([\d.]+)[^=]*YAVG=([\d.]+)/g)].map((m) => ({t: +m[1], y: +m[2] - 16}));
  return all.filter(({t, y}, i) => {
    const near = all.slice(Math.max(0, i - 60), i + 61).filter((p) => Math.abs(p.t - t) <= 1).map((p) => p.y).sort((a, b) => a - b), usual = near[Math.floor(near.length * 0.75)];
    const back = (step) => { let k = i; while (all[k] && all[k].y < 0.4 * usual) k += step; return all[k] && all[k].y >= 0.75 * usual && Math.abs(all[k].t - t) <= MOST; };
    return usual > 4 && y < 0.4 * usual && back(-1) && back(1);
  }).map((p) => p.t);
}
// Loudness and true peak of a file, measured by ffmpeg.
export function lufs(file, ss, t) {
  const o = ffmpeg([...(ss === undefined ? [] : ['-ss', ss, '-t', t]), '-i', file, '-vn', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']);
  const j = JSON.parse(o.slice(o.lastIndexOf('{'), o.lastIndexOf('}') + 1));
  return {i: +j.input_i, tp: +j.input_tp};
}

// Multiplies by a gain curve given as [seconds, dB] points.
export function ride(x, pts) {
  const out = new Float32Array(x.length);
  let k = 0;
  for (let i = 0; i < x.length / 2; i++) {
    const t = i / SR;
    while (k < pts.length - 1 && t >= pts[k + 1][0]) k++;
    const [t0, a] = pts[k], [t1, b] = pts[k + 1] ?? [t0 + 1, a], u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0 || 1))), g = db(a + (b - a) * u);
    out[i * 2] = x[i * 2] * g; out[i * 2 + 1] = x[i * 2 + 1] * g;
  }
  return out;
}

// Seeded random numbers, so every build is the same.
export const seeded = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const seedOf = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };

// A room: a few early reflections, then a tail whose top fades faster than its body. Gives the file's name.
function room(name, rt, size, seed) {
  const rnd = seeded(seed), n = Math.round(rt * 1.2 * SR), ir = new Float32Array(n * 2), file = path.join(WORK, `${name}.wav`), start = Math.round(size * 2.2 * SR);
  for (const c of [0, 1]) {
    for (let k = 0; k < 7; k++) ir[Math.round((size * (1 + k * 0.7 + rnd() * 0.6)) * SR) * 2 + c] += 0.5 * 0.72 ** k * (rnd() < 0.5 ? -1 : 1);
    let lp = 0;
    for (let i = start; i < n; i++) { const t = (i - start) / SR; lp += (rnd() * 2 - 1 - lp) * (0.12 + 0.6 * Math.exp(-t * 5 / rt)); ir[i * 2 + c] += lp * 0.16 * Math.min(1, t / 0.02) * 10 ** (-3 * t / rt); }
  }
  save(file, ir);
  return file;
}
const ROOMS = {hall: [1.5, 0.013, 3], booth: [0.32, 0.004, 5]}, made = {};
// Adds a room's sound to a dry one, `below` dB under it.
// afir's dry is what goes into the room, not the dry sound: 0 gives silence.
export function inRoom(x, name, below) {
  if (peak(x) === 0) return x;
  made[name] ??= room(name, ...ROOMS[name]);
  const w = filter(x, '[0:a][1:a]afir=dry=1:wet=1,highpass=f=180,lowpass=f=7500,apad', ['-i', made[name], '-t', x.length / 2 / SR]).slice(0, x.length);
  return add(x.slice(), w, 0, db(loud(x) - below - loud(w)));
}
