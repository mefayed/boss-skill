// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Runs clips.mjs against a made-up site, no internet: finds, checks and fetches a clip, then has every address say no in turn.
// use: clips-stop.mjs (needs ffmpeg). Ends with 0: all as it should be; 1: not.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const clips = path.join(import.meta.dirname, '../../skills/boss/film/clips.mjs'), home = fs.mkdtempSync(path.join(os.tmpdir(), 'boss-clips-')), at = (x) => path.join(home, x), out = at('out');
process.on('exit', () => fs.rmSync(home, {recursive: true, force: true}));
for (const [name, extra] of [['a.mp4', ['-pix_fmt', 'yuv420p']], ['a.jpg', ['-frames:v', '1']]]) spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=720x404:d=1', ...extra, at(name)]);
// NO: which address says no (list, file, clip) and with what; PAPER: the licence the clip's page names.
fs.writeFileSync(at('site.mjs'), `import fs from 'node:fs';
const [who, status] = (process.env.NO ?? '').split(' '), send = (name) => { const b = fs.readFileSync(new URL(name, import.meta.url)); return new Response(b, {headers: {'content-length': String(b.length)}}); };
globalThis.fetch = async (url) => {
  const kind = url.includes('assets.') ? 'file' : /-\\d+\\/$/.test(url) ? 'clip' : 'list';
  fs.appendFileSync(new URL('asked', import.meta.url), url + '\\n');
  if (kind === who || who === 'one' && url.includes('/11/')) return new Response(null, {status: +status});
  if (kind === 'file') return send(url.endsWith('.jpg') ? 'a.jpg' : 'a.mp4');
  return new Response(kind === 'list' ? '<a href="/free-stock-video/a-clip-11/">x</a><a href="/free-stock-video/b-clip-12/">x</a>' : '<div data-license="' + (process.env.PAPER ?? 'videoFree') + '"></div>');
};`);
let bad = 0;
const has = (name) => fs.existsSync(path.join(out, name));
function run(label, env, args, code, words, also = () => true) {
  fs.rmSync(at('asked'), {force: true});
  const got = spawnSync(process.execPath, ['--import', at('site.mjs'), clips, ...args, '--out', out], {encoding: 'utf8', env: {...process.env, ...env}});
  const ok = got.status === code && words.every((w) => got.stdout.includes(w)) && also(fs.readFileSync(at('asked'), 'utf8').trim().split('\n').length);
  if (!ok) bad++;
  console.log(`${ok ? 'pass' : 'FAIL'}  ${label}${ok ? '' : `: ended with ${got.status}: ${got.stdout}${got.stderr}`}`);
}
const stop = 'wants a person now', page = (x) => `https://mixkit.co/free-stock-video/${x}/`;
for (const no of ['list 403', 'list 429', 'file 403', 'file 429']) run(`find, ${no}`, {NO: no}, ['find', 'coffee shop'], 1, [stop, page('coffee-shop')], () => !has('found.json'));
run('find', {}, ['find', 'coffee shop'], 0, ['11: a clip', '12: b clip'], () => has('found.jpg') && !has('clips'));
run('one clip whose files are not there', {NO: 'one 403'}, ['find', 'coffee shop'], 0, ['12: b clip'], () => has('found.jpg'));
run('find again', {}, ['find', 'coffee shop'], 0, ['11: a clip'], () => true);
run('check', {}, ['check', '11', '12'], 0, ['2 clips, all under the free licence'], () => has('chosen.json'));
for (const no of ['file 403', 'file 429']) run(`get, ${no}`, {NO: no}, ['get'], 1, [stop, page('a-clip-11'), page('b-clip-12')], (asked) => asked === 1 && !has('clips/a-clip-11.mp4'));
run('get', {}, ['get'], 0, ['a-clip-11.mp4', 'b-clip-12.mp4'], () => fs.readFileSync(path.join(out, 'clips/b-clip-12.mp4')).equals(fs.readFileSync(at('a.mp4'))));
run('check, not free, after a good one', {PAPER: 'videoRestricted'}, ['check', '11'], 1, ['11 has no free licence'], () => !has('chosen.json'));
run('check, clip 429', {NO: 'clip 429'}, ['check', '11', '12'], 1, [stop, page('a-clip-11'), page('b-clip-12')], (asked) => asked === 1);
process.exit(bad ? 1 : 0);
