// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// The speech checker of the film kit, behind one function, hear(lang, {samples, sampleRate}), which gives the text it understood,
// so that another checker can take its place; not run by itself. It hears whether words are there, never whether they sound right.
import {mono} from './dsp.mjs';
import {TOO_WRONG, compare} from './job.mjs';
import {file, keep, sherpa} from './setup.mjs';

export function hear(lang, {samples, sampleRate}) {
  const f = (x) => file('checker', x);
  const asr = keep(`ear ${lang}`, () => new (sherpa().OfflineRecognizer)({featConfig: {sampleRate: 16000, featureDim: 80}, modelConfig: {whisper: {encoder: f('tiny-encoder.int8.onnx'), decoder: f('tiny-decoder.int8.onnx'), language: lang, task: 'transcribe', tailPaddings: 2500}, tokens: f('tiny-tokens.txt'), numThreads: 4, provider: 'cpu', debug: 0}}));
  const stream = asr.createStream();
  // Quiet edges and a window of nearly 30 s: on short clips the checker otherwise repeats itself or stops half way.
  const padded = new Float32Array(samples.length + 12 * sampleRate);
  padded.set(samples, sampleRate >> 1);
  stream.acceptWaveform({sampleRate: 16000, samples: new (sherpa().LinearResampler)(sampleRate, 16000).flush(padded)});
  asr.decode(stream);
  return asr.getResult(stream).text.trim();
}

// Reads one line of a timing.json back out of finished sound. verdict: pass, LOOK (doubtful, never hidden) or FAIL.
// It mishears clear Arabic, so an Arabic line never fails here.
export function readBack({lang, names}, sound, line, n) {
  const heard = hear(lang, mono(sound, line.start - 0.1, line.end + 0.15)), [{wrong, letters}] = [line.text, line.say ?? line.text].map((x) => compare(x, heard, names)).sort((a, b) => a.wrong - b.wrong), share = letters ? wrong / letters : 0;
  const verdict = share <= TOO_WRONG ? 'pass' : lang === 'ar' ? 'LOOK' : 'FAIL';
  return {heard, wrong, letters, share, verdict, told: `line ${n} is "${line.text}", understood as "${heard}": ${letters ? `${wrong} of ${letters} letters differ` : 'only a name, so not judged'}`};
}
export const listen = (lang) => (lang === 'ar' ? 'A small checker listened. Only a person who speaks it can judge the pronunciation; "say" spells one line another way.' : 'A small checker listened; only a person can judge the pronunciation.');
export const UNDERSTOOD = 'a small checker understood it, which says nothing about the pronunciation';
