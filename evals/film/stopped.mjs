// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Stops a film of a person's own clips half way, in every way a computer can ask, while the sound and while the clips are made, and looks for copies of the clips and of the voice.
// use: stopped.mjs (needs the parts of `setup.mjs get --silent`). Ends with 0: no copy left; 1: a copy was left, or the film did not stop.
import {spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const real = path.join(import.meta.dirname, '../../skills/boss/film/real.mjs'), home = fs.mkdtempSync(path.join(os.tmpdir(), 'boss-stopped-'));
process.on('exit', () => fs.rmSync(home, {recursive: true, force: true}));
spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=1080x1920:r=30:d=9', '-pix_fmt', 'yuv420p', path.join(home, 'a.mp4')]);
fs.writeFileSync(path.join(home, 'job.json'), JSON.stringify({lang: 'en', seconds: 14, spoken: false, name: 'Test', size: '1080x1920',
  lines: [{text: 'One line here.', at: 0.5}, {text: 'Test, and one more.', at: 7}], shots: [{file: 'a.mp4', line: 1}, {file: 'a.mp4', line: 2}]}));
const stop = ([signal, when]) => new Promise((done) => {
  const out = path.join(home, signal + when), temp = path.join(home, `temp-${signal}${when}`), work = path.join(out, 'boss-film-work'), run = spawn(process.execPath, [real, path.join(home, 'job.json'), '--out', out], {env: {...process.env, TMPDIR: (fs.mkdirSync(temp), temp), TEMP: temp, TMP: temp}});
  const left = () => fs.readdirSync(temp, {recursive: true}).filter((x) => x.includes('boss-film-'));
  let text = '', seen = false;
  run.stdout.on('data', (x) => { text += x; });
  const wait = setInterval(() => { if (!seen && (when === 'clips' ? fs.existsSync(path.join(work, 'shot0.mp4')) : left().some((x) => x.endsWith('.f32')))) { seen = true; run.kill(signal); } }, 20);
  run.on('exit', (code) => { clearInterval(wait); const ok = seen && code > 128 && !fs.existsSync(work) && !left().length; console.log(`${ok ? 'pass' : 'FAIL'}  ${signal} during the ${when}: ended with ${code}, ${fs.existsSync(work) || left().length ? 'copies left' : 'no copy left'}${seen ? '' : `; never got there: ${text.trim()}`}`); done(ok); });
});
process.exit((await Promise.all(['SIGTERM', 'SIGINT', 'SIGHUP'].flatMap((x) => [[x, 'sound'], [x, 'clips']]).map(stop))).every(Boolean) ? 0 : 1);
