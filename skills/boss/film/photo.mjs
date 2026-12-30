// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Makes still photos of people who do not exist, from words only, on this computer. real.mjs makes a film of them.
// use: photo.mjs job.json --out DIR (makes DIR/NAME-SEED.png for each seed; the same text and seed give the same picture)
// job: {"size"?: "1280x704" or "704x1280", "photos": [{"name": "barista", "text": what it shows, in English, "seeds": [11, 22]}]}
// Ends with 0: all made; 1: a mistake in the job, a missing part, a computer that cannot do it, or a picture that failed.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {BadJob} from './job.mjs';
import {readPhotos} from './photo-job.mjs';
import {HOME, file, noPhotos, parts, photographer} from './setup.mjs';

const say = (text) => console.log(text);
const bad = (text) => { throw new BadJob(text); };

function draw({text, seed}, [w, h], to) {
  // A picture carries the names of the models inside it: run from HOME, they hold no folder of this computer.
  const run = spawnSync(photographer(), ['--diffusion-model', path.relative(HOME, file('photoDraws')), '--vae', path.relative(HOME, file('photoColours')), '--llm', path.relative(HOME, file('photoReads')),
    '--cfg-scale', '1.0', '--steps', '8', '--diffusion-fa', '-W', String(w), '-H', String(h), '-s', String(seed), '-p', text, '-o', to], {cwd: HOME, stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8', maxBuffer: 1 << 26});
  const png = run.status === 0 && fs.existsSync(to) ? fs.readFileSync(to) : null;
  if (!png || png.toString('latin1', 1, 4) !== 'PNG' || png.readUInt32BE(16) !== w || png.readUInt32BE(20) !== h || !png.includes('IEND', -12)) {
    fs.rmSync(to, {force: true});
    throw new Error(`the photo maker did not finish (it needs about 5 GB of free memory): ${run.error?.message ?? (run.stderr?.trim().split('\n').pop() || run.signal || `it ended with ${run.status}`)}`);
  }
}

function make(name, out) {
  let text;
  try { text = fs.readFileSync(name, 'utf8'); } catch { bad(`The job file is not there: ${name}.`); }
  const {size, pictures} = readPhotos(text);
  for (const p of pictures) if (fs.existsSync(path.join(out, p.file))) bad(`"${p.file}" is already in ${out}: give a seed number that is not used yet, or another --out folder.`);
  if (noPhotos) bad(noPhotos);
  const missing = parts(false, false, true).filter((x) => !x[3] && x[0].startsWith('photo')).map((x) => x[1]);
  if (missing.length) bad(`Missing: ${missing.join(', ')}. This fetches the free parts: node "${path.join(import.meta.dirname, 'setup.mjs')}" get --photos`);
  fs.mkdirSync(out, {recursive: true});
  for (const [i, p] of pictures.entries()) {
    const done = path.join(out, p.file), part = path.join(out, `unfinished-${p.file}`), start = Date.now();
    draw(p, size, part);
    fs.renameSync(part, done);
    say(`photo ${i + 1} of ${pictures.length}, ${Math.round((Date.now() - start) / 1000)} s: ${done}`);
  }
  say('Open every photo at full size. Throw away any with wrong eyes, hands or writing, and try other seeds. These people do not exist: say "Made with AI" where the film is published.');
}

const [name, flag, out] = process.argv.slice(2);
if (!name || flag !== '--out' || !out) { say('use: photo.mjs job.json --out DIR'); process.exit(1); }
try { make(name, path.resolve(out)); } catch (e) {
  say(e instanceof BadJob ? e.message : `Stopped by a fault: ${e.message}`);
  process.exit(1);
}
