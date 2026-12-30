// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Finds where speech begins, ends and pauses in {samples, sampleRate}; not run by itself. Times are in seconds.
export function span({samples, sampleRate}) {
  // Blocks of 5 ms, held against the loudest one.
  const n = Math.round(sampleRate / 200), levels = [], pauses = [];
  for (let i = 0; i < samples.length; i += n) { let e = 0; for (let j = i; j < Math.min(i + n, samples.length); j++) e += samples[j] ** 2; levels.push(Math.sqrt(e / n)); }
  const top = levels.reduce((a, b) => Math.max(a, b), 0), first = Math.max(0, levels.findIndex((x) => x > top / 31.6)), last = levels.findLastIndex((x) => x > top / 100);
  for (let i = first, from = -1; i <= last; i++) {
    if (levels[i] < top / 31.6) { if (from < 0) from = i; continue; }
    if (from >= 0 && i - from >= 12) pauses.push([from * n / sampleRate, i * n / sampleRate]);
    from = -1;
  }
  return {on: first * n / sampleRate, off: Math.min((last + 1) * n, samples.length) / sampleRate, pauses};
}
