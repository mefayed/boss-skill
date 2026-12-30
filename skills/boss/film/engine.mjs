// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// The voice program of the film kit, behind one function, so that another one can take its place; not run by itself.
//
// speak({lines, lang, voice, seed, folder, name}) reads `lines` (texts) aloud as one take, writes one wav for each line and gives
// [{file, start, end}], the times within the take, or null when it cannot tell the lines apart; the whole take stays in name.wav.
// `voice` describes the speaker in English; the same words and seed give the same take. The program leaves its inaudible
// machine-made mark in the sound.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {load, mono} from './dsp.mjs';
import {asOneText, cutLines} from './job.mjs';
import {file, sherpa, speaker} from './setup.mjs';
import {span} from './span.mjs';

export function speak({lines, lang, voice, seed, folder, name}) {
  const whole = path.join(folder, `${name}.wav`);
  fs.rmSync(whole, {force: true});
  const run = spawnSync(speaker(), ['-m', file('voice'), '--backend', 'voxcpm2', '--seed', String(seed), '-l', lang, '--tts', `(${voice})${asOneText(lines)}`, '--tts-output', whole], {cwd: folder, stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8', maxBuffer: 1 << 26, timeout: 1800000});
  if (run.error || run.status !== 0 || !fs.existsSync(whole)) throw new Error(`the voice program did not finish: ${run.error?.message ?? run.stderr.trim().split('\n').pop()}`);
  const sound = mono(load(whole), 0, Infinity), {samples, sampleRate} = sound, {on, off, pauses} = span(sound), cuts = cutLines(lines, on, off, pauses);
  if (!cuts) return null;
  return lines.map((_, i) => {
    // A line's file runs to the middle of the pause on each side, at most 0.25 s.
    const [a, b] = [cuts[i - 1] ?? [0, on], cuts[i] ?? [off, samples.length / sampleRate]], from = Math.max((a[0] + a[1]) / 2, a[1] - 0.25), to = Math.min((b[0] + b[1]) / 2, b[0] + 0.25);
    const name1 = path.join(folder, `${name}-${i + 1}.wav`);
    sherpa().writeWave(name1, {samples: samples.slice(Math.round(from * sampleRate), Math.round(to * sampleRate)), sampleRate});
    return {file: name1, start: a[1], end: b[0]};
  });
}
