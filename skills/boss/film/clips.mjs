// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Finds free clips of real people on mixkit.co, no account needed, and fetches the few that were chosen. real.mjs makes a film of them.
// use: clips.mjs find "coffee shop" barista --out DIR (at most 2 searches: lists clips and makes DIR/found.jpg; fetches no clip)
//      clips.mjs check 224 41856 --out DIR (at most 8 for one film: reads the licence on each clip's own page, tells their size)
//      clips.mjs get --out DIR (fetches the clips that passed check into DIR/clips)
// The site allows no mass download and stops programs that ask often: so few pages, one after the other, and never a way around its stop.
// Ends with 0: done; 1: nothing found, a clip that is not free, or the site said no; 2: a mistake in the command.
import fs from 'node:fs';
import path from 'node:path';
import {ffmpeg} from './film.mjs';
import {idsOf, isFree, slug, stamp} from './shots.mjs';

const SITE = 'https://mixkit.co/free-stock-video/', FILES = 'https://assets.mixkit.co/videos/', SEARCHES = 2, MOST = 8, LISTED = 20;
const say = (text) => console.log(text), mb = (bytes) => `${Math.round(bytes / 1e6)} MB`;
const film = (id) => `${FILES}${id}/${id}-1080.mp4`;
class Refused extends Error {}
// `pages` are what a person opens when the site stops the program, whatever address said no.
async function ask(pages, url, method = 'GET', seconds = 30) {
  const got = await fetch(url, {method, signal: AbortSignal.timeout(seconds * 1000)});
  if ([401, 403, 429, 503].includes(got.status)) throw new Refused(`mixkit.co wants a person now, not a program. Do not try again now. The person can open ${pages.map((p) => `${SITE}${p}/`).join(' and ')} in the browser, download the clips marked "Free License" into one folder, and name that folder; or ask boss again later: the stop goes away by itself.`);
  return got;
}

let before = 0;
async function pageOf(name, pages = [name]) {
  await new Promise((go) => setTimeout(go, Math.max(0, before + 1500 - Date.now())));
  const got = await ask(pages, `${SITE}${name}/`);
  before = Date.now();
  if (got.status === 404) return '';
  if (!got.ok) throw new Refused(`mixkit.co has a fault of its own (${got.status}): try again later.`);
  return got.text();
}

async function find(words, out) {
  const strange = words.filter((w) => !slug(w));
  if (strange.length) { say(`Use plain English words, not "${strange.join('", "')}".`); return 2; }
  if (words.length > SEARCHES) { say(`At most ${SEARCHES} searches.`); return 2; }
  fs.mkdirSync(out, {recursive: true});
  const lists = [], pages = words.map(slug);
  for (const w of words) {
    lists.push(idsOf(await pageOf(slug(w), pages)));
    if (!lists.at(-1).length) say(`Nothing for "${w}": try one plain English word.`);
  }
  // In turns, so every word gets its share of the list.
  const mixed = Array.from({length: LISTED}, (_, k) => lists.map((l) => l[k])).flat().filter(Boolean), wanted = [...new Map(mixed.map((c) => [c.id, c])).values()].slice(0, LISTED);
  let no;
  const got = (await Promise.all(wanted.map(async ({id, name}) => {
    const [head, thumb] = await Promise.all([ask(pages, film(id), 'HEAD'), ask(pages, `${FILES}${id}/${id}-thumb-720-0.jpg`)]).catch((e) => { no = e; return []; }); // one file that says no is only one clip less
    if (!head?.ok || !thumb?.ok) return null;
    return [{id, name, bytes: +head.headers.get('content-length')}, Buffer.from(await thumb.arrayBuffer())];
  }))).filter(Boolean), clips = got.map(([c]) => c), thumbs = clips.map((c) => path.join(out, `thumb-${c.id}.jpg`));
  if (!clips.length && no) throw no;
  if (!clips.length) { say('No clip found.'); return 1; }
  got.forEach(([, picture], i) => fs.writeFileSync(thumbs[i], picture));
  fs.writeFileSync(path.join(out, 'found.json'), JSON.stringify(clips, null, 1));
  const cell = clips.map((c, i) => `[${i}:v]scale=480:270:force_original_aspect_ratio=decrease,pad=480:270:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p,${stamp(+c.id, 5)}[v${i}]`);
  const place = clips.map((_, i) => `${480 * (i % 4)}_${270 * Math.floor(i / 4)}`).join('|');
  const all = clips.length > 1 ? `;${clips.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${clips.length}:layout=${place}:fill=black[o]` : ';[v0]null[o]';
  ffmpeg([...thumbs.flatMap((t) => ['-i', t]), '-filter_complex', cell.join(';') + all, '-map', '[o]', '-frames:v', '1', '-q:v', '3', path.join(out, 'found.jpg')]);
  for (const t of thumbs) fs.rmSync(t);
  for (const c of clips) say(`${c.id}: ${c.name.replace(/-\d+$/, '').replaceAll('-', ' ')}, ${mb(c.bytes)}`);
  say(`Pictures, with the numbers: ${path.join(out, 'found.jpg')}`);
  return 0;
}

const read = (out, name) => { try { return JSON.parse(fs.readFileSync(path.join(out, name), 'utf8')); } catch { return null; } };

async function check(ids, out) {
  if (ids.length > MOST) { say(`At most ${MOST} clips for one film.`); return 2; }
  const known = read(out, 'found.json');
  if (!known) { say(`First: clips.mjs find WORDS --out ${out}`); return 2; }
  const chosen = [...new Set(ids)].map((id) => known.find((c) => c.id === id) ?? id), strange = chosen.filter((c) => typeof c === 'string');
  if (strange.length) { say(`Not in the list that find made: ${strange.join(', ')}.`); return 2; }
  fs.rmSync(path.join(out, 'chosen.json'), {force: true}); // an older choice must not be fetched after a no
  const free = [];
  for (const c of chosen) if (isFree(await pageOf(c.name, chosen.map((x) => x.name)))) free.push(c); else say(`${c.id} has no free licence: choose another.`);
  if (free.length < chosen.length) return 1;
  fs.writeFileSync(path.join(out, 'chosen.json'), JSON.stringify(free, null, 1));
  say(`${free.length} clips, all under the free licence of mixkit.co, ${mb(free.reduce((sum, c) => sum + c.bytes, 0))} together.`);
  return 0;
}

async function get(out) {
  const chosen = read(out, 'chosen.json');
  if (!chosen) { say(`First: clips.mjs check NUMBERS --out ${out}`); return 2; }
  const folder = path.join(out, 'clips');
  fs.mkdirSync(folder, {recursive: true});
  for (const [i, {id, name, bytes}] of chosen.entries()) {
    const to = path.join(folder, `${name}.mp4`), part = `${to}.part`;
    if (!fs.existsSync(to) || fs.statSync(to).size !== bytes) {
      const got = await ask(chosen.slice(i).map((c) => c.name), film(id), 'GET', 600), data = Buffer.from(await got.arrayBuffer());
      if (!got.ok) { say(`${id} cannot be fetched (${got.status}): check the others with another one in its place.`); return 1; }
      if (data.length !== bytes || data.toString('latin1', 4, 8) !== 'ftyp') { say(`${id} did not arrive whole: run it again.`); return 1; }
      fs.writeFileSync(part, data);
      fs.renameSync(part, to);
    }
    say(to);
  }
  return 0;
}

const args = process.argv.slice(2), at = args.indexOf('--out'), out = at > 0 && args[at + 1] ? path.resolve(args[at + 1]) : '', [verb, ...what] = args.slice(0, Math.max(at, 0));
if (!out || !(verb === 'get' ? !what.length : ['find', 'check'].includes(verb) && what.length)) { say('use: clips.mjs find WORDS… --out DIR | clips.mjs check NUMBERS… --out DIR | clips.mjs get --out DIR'); process.exit(2); }
try { process.exitCode = verb === 'get' ? await get(out) : await (verb === 'find' ? find : check)(what, out); } catch (e) { say(e instanceof Refused ? e.message : `The clips could not be fetched: ${e.message}. Is the internet there?`); process.exitCode = 1; }
