// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// The parts of the photo maker that only read: checks a job for photo.mjs, and says whether a computer can make photos. Not run by itself.
import {BadJob} from './job.mjs';

const bad = (text) => { throw new BadJob(text); };
const JOB = ['size', 'photos'], ONE = ['name', 'text', 'seeds'], SIZES = ['1280x704', '704x1280'];
// What must not be in a photo, and what to do instead. Only plain English can be checked, so other letters are refused.
const NEVER = [
  [/["“”«»]|\b(logos?|branded|brand names?|trademarks?|sign(board)?s? (that )?(says?|reads?|saying|reading))\b/i, 'asks for writing or a brand, which comes out as nonsense: describe plain blank surfaces, without quote marks'],
  [/\b(famous|celebrit(y|ies)|look-?alikes?|likeness|resembl(es?|ing))\b/i, 'asks for a real person: describe someone who does not exist, by age, hair and clothes'],
  [/\b(police\w*|cops?|soldiers?|army|military)\b/i, 'asks for police or an army: describe ordinary work clothes'],
  [/\b(nude|naked|topless|shirtless|undressed|underwear|lingerie|bikini|sexy|seductive)\b/i, 'must show ordinary clothed people: describe their clothes'],
];
const fields = (x, names, where) => {
  if (!x || typeof x !== 'object' || Array.isArray(x)) bad(`${where} must be written as {…} with these fields: ${names.join(', ')}.`);
  for (const k of Object.keys(x)) if (!names.includes(k)) bad(`${where} has a field "${k}" that is not known; the fields are ${names.join(', ')}.`);
};

// Gives {size: [width, height], pictures: [{file, text, seed}]}, one picture for each seed.
export function readPhotos(text) {
  let job;
  try { job = JSON.parse(text); } catch (e) { bad(`The file is not valid JSON: ${e.message}.`); }
  fields(job, JOB, 'The job');
  const {size = SIZES[0], photos} = job;
  if (!SIZES.includes(size)) bad(`"size" must be "${SIZES[0]}" (wide) or "${SIZES[1]}" (upright), not ${JSON.stringify(size)}.`);
  if (!Array.isArray(photos) || !photos.length) bad('"photos" must list the photos, such as [{"name": "barista", "text": "A candid documentary photograph…", "seeds": [11, 22]}].');
  const names = new Set();
  const pictures = photos.flatMap((p, i) => {
    const where = `photos[${i}]`;
    fields(p, ONE, where);
    if (typeof p.name !== 'string' || !/^[a-z0-9-]{1,40}$/.test(p.name)) bad(`"${where}.name" must be a short file name of small letters, digits and hyphens, such as "barista".`);
    if (names.has(p.name)) bad(`"${where}.name" is "${p.name}" again: give each photo its own name.`);
    names.add(p.name);
    if (typeof p.text !== 'string' || !/\p{L}/u.test(p.text)) bad(`"${where}.text" must say in English what the photo shows.`);
    if (/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(p.text)) bad(`"${where}.text" must be in English.`);
    for (const [found, why] of NEVER) { const m = found.exec(p.text); if (m) bad(`"${where}.text" (at ${JSON.stringify(m[0])}) ${why}.`); }
    if (!Array.isArray(p.seeds) || !p.seeds.length || p.seeds.some((x) => !Number.isInteger(x) || x < 0 || x >= 2 ** 31) || new Set(p.seeds).size < p.seeds.length) bad(`"${where}.seeds" must list different whole numbers, one for each try, such as [11, 22, 33].`);
    return p.seeds.map((seed) => ({file: `${p.name}-${seed}.png`, text: p.text, seed}));
  });
  return {size: size.split('x').map(Number), pictures};
}

// Null when this computer can make photos, else why not. `release` is the system's own number: macOS 26 is Darwin 25.
export function noPhotosOn(system, release, memory) {
  const why = system === 'darwin-arm64' ? (parseInt(release) < 25 ? 'the photo maker needs macOS 26 or newer' : null) : system === 'win32-x64' ? null : 'the photo maker runs only on a Mac with an Apple chip, or on Windows';
  // Windows keeps a little of 8 GB for itself, so 8 billion bytes and not 8 GiB.
  const no = why ?? (memory < 8e9 ? 'the photo maker needs a computer with 8 GB of memory or more' : null);
  return no && `Making photos is not possible on this computer: ${no}. Use the person's own clips or photos, or make the animated film.`;
}
