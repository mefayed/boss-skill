// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// A film that is sung must never fetch the speaking voice. Goes nowhere online.
// use: song-parts.mjs. Ends with 0: right; 1: wrong.
import {parts} from '../../skills/boss/film/setup.mjs';

const ids = (...what) => parts(...what).map((x) => x[0]).join(' ');
const want = [
  ['sung', ids(true, true), 'programs fonts checker singer songWords songSings songSound'],
  ['spoken', ids(true), 'programs fonts voice speaker checker instruments'],
  ['silent', ids(false), 'programs fonts instruments'],
];
for (const [name, got, right] of want) console.log(`${got === right ? 'pass' : 'FAIL'}  ${name}: ${got}`);
process.exit(want.every(([, got, right]) => got === right) ? 0 : 1);
