// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// The parts of a film of real clips and photos that only calculate: reads the shots of a job, places the cuts, writes the picture filters. Not run by itself.
import {BadJob, wordsOf} from './job.mjs';

const bad = (text) => { throw new BadJob(text); };
const SHOT = ['file', 'line', 'from', 'keep', 'fit', 'words'];
export const PHOTO = /\.(jpe?g|png|webp|heic|heif)$/i, CLIP = /\.(mp4|mov|m4v|mkv|webm|avi|3gp|mts)$/i;
const LEAD = 0.15; // a cut comes this long before its line is heard
const bare = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

// A job with "shots" is split: what sound.mjs reads, and what the picture needs.
export function readFilm(text) {
  let job;
  try { job = JSON.parse(text); } catch (e) { bad(`The file is not valid JSON: ${e.message}.`); }
  const {shots, name, size = '1920x1080', clipSound = false, ...sound} = job ?? {}, lines = Array.isArray(sound.lines) ? sound.lines : [];
  if (!Array.isArray(shots) || !shots.length) bad('"shots" must list the clips and photos, such as [{"file": "door.mov", "line": 1}].');
  if (!lines.length) bad('"lines" must hold at least one line.');
  if (!['1920x1080', '1080x1920'].includes(size)) bad('"size" must be "1920x1080" (wide) or "1080x1920" (upright).');
  if (typeof clipSound !== 'boolean') bad('"clipSound" must be true (the clips are heard softly under the voice) or false.');
  if (typeof name !== 'string' || !bare(name)) bad('"name" must hold the name that the end card shows.');
  const last = wordsOf(String(lines.at(-1)?.text ?? ''), String(sound.lang).toLowerCase().split('-')[0]);
  if (!last.some((_, i) => bare(last.slice(0, i + 1).join('')) === bare(name))) bad(`The last line must begin with the name "${name}", because the end card shows it large above the rest of that line.`);
  let at = 1;
  shots.forEach((s, i) => {
    const where = `shots[${i}]`;
    if (!s || typeof s.file !== 'string' || !s.file.trim()) bad(`"${where}.file" must name a clip or a photo.`);
    for (const k of Object.keys(s)) if (!SHOT.includes(k)) bad(`${where} has a field "${k}" that is not known; the fields are ${SHOT.join(', ')}.`);
    if (!PHOTO.test(s.file) && !CLIP.test(s.file)) bad(`"${s.file}" is not a kind of clip or photo that works here: use MP4, MOV, JPG, PNG or HEIC.`);
    if (!Number.isInteger(s.line) || s.line < 1 || s.line > lines.length) bad(`"${where}.line" must be the number of the line it shows, from 1 to ${lines.length}.`);
    if (s.line < at || s.line > at + 1 || (!i && s.line !== 1)) bad(`"${where}.line" is ${s.line}: list the shots in the order of the lines, with at least one for every line.`);
    at = s.line;
    if (s.from !== undefined && !(typeof s.from === 'number' && s.from >= 0)) bad(`"${where}.from" must be the second of the clip to start at, 0 or more.`);
    if (s.keep !== undefined && !(Array.isArray(s.keep) && s.keep.length === 2 && s.keep.every((x) => x >= 0 && x <= 100))) bad(`"${where}.keep" must be [left, top] in percent of the picture, such as [50, 30].`);
    if (![undefined, 'fill', 'whole'].includes(s.fit)) bad(`"${where}.fit" must be "fill" (the frame is filled, edges are cut) or "whole" (all of it, over its own blurred copy).`);
    if (![undefined, 'top', 'bottom'].includes(s.words)) bad(`"${where}.words" must be "top" or "bottom".`);
  });
  if (at !== lines.length) bad(`Line ${at + 1} has no shot: add one with "line": ${at + 1}.`);
  return {sound, shots, name, size, clipSound};
}

// The seconds each shot needs at the very least, known before the voice is made: nobody says more than 3.5 words a second.
export function leastLengths(lines, shots) {
  return shots.map((s) => {
    const i = s.line - 1, words = String(lines[i].text).trim().split(/\s+/).length;
    const need = lines[i].at !== undefined && lines[i + 1]?.at !== undefined ? lines[i + 1].at - lines[i].at : words / 3.5 + (i === lines.length - 1 ? 0.3 : 0);
    return Math.max(0.5, need / shots.filter((x) => x.line === s.line).length);
  });
}

// Where each shot starts and how long it is, in whole pictures. Cuts land just before the lines; shots of one line share its time.
export function cuts(lines, seconds, shots, fps) {
  const from = lines.map((l, i) => (i ? Math.max(0, l.start - LEAD) : 0)).concat(seconds);
  const at = shots.map((s, i) => {
    const same = shots.filter((x) => x.line === s.line), k = i - shots.indexOf(same[0]), a = from[s.line - 1], b = from[s.line];
    return Math.round((a + (b - a) * k / same.length) * fps);
  }).concat(Math.round(seconds * fps));
  return shots.map((_, i) => ({start: at[i] / fps, frames: at[i + 1] - at[i]}));
}

// The usual camera rate nearest to most clips; 30 when there are photos only.
export function filmRate(rates) {
  const near = rates.map((r) => [24, 25, 30, 50, 60].reduce((a, b) => (Math.abs(b - r) < Math.abs(a - r) ? b : a)));
  return near.sort((a, b) => near.filter((x) => x === b).length - near.filter((x) => x === a).length || b - a)[0] ?? 30;
}

// Filled when little has to be cut away, else the whole picture over its own blurred copy.
export const fitOf = (w, h, W, H, asked) => asked ?? (Math.min(w / h / (W / H), W / H / (w / h)) >= 0.6 ? 'fill' : 'whole');

const fill = (W, H, [x, y]) => `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H}:'clip(iw*${x / 100}-ow/2,0,iw-ow)':'clip(ih*${y / 100}-oh/2,0,ih-oh)'`;
const whole = (W, H) => {
  const w = W / 8, h = H / 8;
  return `split[b][f];[b]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},gblur=sigma=4,scale=${W}:${H},colorlevels=romax=0.6:gomax=0.6:bomax=0.6[bg];`
    + `[f]scale=${W}:${H}:force_original_aspect_ratio=decrease:flags=lanczos[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2:format=auto`;
};

// The filter that turns one clip or photo into the pictures of its shot. `seen` is what the file holds: {w, h, sar, hdr, untagged}.
export function graph(seen, shot, {W, H, fps, frames, turn = 0}) {
  const keep = shot.keep ?? [50, 50], fit = fitOf(seen.w, seen.h, W, H, shot.fit), photo = PHOTO.test(shot.file);
  const k = photo ? 2 : 1, place = fit === 'fill' ? fill(W * k, H * k, keep) : whole(W * k, H * k);
  const first = [
    ...(photo ? [] : [`fps=${fps}`]),
    ...(seen.hdr ? ['format=gbrp16le', `lut3d=file=${seen.hdr}.cube`, 'setparams=color_primaries=bt709:color_trc=bt709'] : []),
    ...(seen.sar && seen.sar !== 1 ? [`scale=iw*${seen.sar}:ih`, 'setsar=1'] : []),
  ];
  // A slow move in or out, turn by turn, toward what is to be kept.
  const z = turn % 2 ? `1.09-0.09*on/${frames}` : `1+0.09*on/${frames}`, at = fit === 'fill' ? keep : [50, 50];
  const move = photo ? `,zoompan=z='${z}':x='(iw-iw/zoom)*${at[0] / 100}':y='(ih-ih/zoom)*${at[1] / 100}':d=${frames}:s=${W}x${H}:fps=${fps}` : ',tpad=stop_mode=clone:stop_duration=1';
  const colours = `scale=${seen.untagged ? 'in_color_matrix=bt709:' : ''}out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1`;
  return `${first.map((x) => `${x},`).join('')}${place}${move},${colours}`;
}

// A colour table that turns HDR (hlg or pq, wide colours) into ordinary video, as the text of a .cube file.
const toLight = {
  // nits on the screen, from the three coded values
  hlg: (rgb) => {
    const e = rgb.map((v) => (v <= 0.5 ? v * v / 3 : (Math.exp((v - 0.55991073) / 0.17883277) + 0.28466892) / 12));
    const y = 0.2627 * e[0] + 0.678 * e[1] + 0.0593 * e[2];
    return e.map((x) => 1000 * x * y ** 0.2);
  },
  pq: (rgb) => rgb.map((v) => { const p = v ** (32 / 2523); return 10000 * (Math.max(p - 0.8359375, 0) / (18.8515625 - 18.6875 * p)) ** (16384 / 2610); }),
};
export function hdrColour(kind, rgb) {
  const [r, g, b] = toLight[kind](rgb).map((x) => x / 203); // 203 nits is the white of ordinary video
  const c = [1.6605 * r - 0.5876 * g - 0.0728 * b, -0.1246 * r + 1.1329 * g - 0.0083 * b, -0.0182 * r - 0.1006 * g + 1.1187 * b].map((x) => Math.max(0, x));
  // Everything up to the knee stays; brighter light is rolled off toward white instead of burning out.
  const top = Math.max(...c), knee = 0.8, scale = top > knee ? (knee + (1 - knee) * (1 - Math.exp(-(top - knee) / (1 - knee)))) / top : 1;
  return c.map((x) => (x * scale) ** (1 / 2.4));
}
export function cube(kind, n = 33) {
  const out = [`LUT_3D_SIZE ${n}`];
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) out.push(hdrColour(kind, [r, g, b].map((x) => x / (n - 1))).map((x) => x.toFixed(5)).join(' '));
  return `${out.join('\n')}\n`;
}

// How the words of each line look, for overlay() of stage.js: low in the picture unless a shot of the line says "top".
export function wordStyles(lines, shots, name, size) {
  const up = size === '1080x1920';
  return lines.map((_, i) => {
    const place = shots.some((s) => s.line === i + 1 && s.words === 'top') ? 'top' : 'bottom', last = i === lines.length - 1;
    const top = place === 'top' ? (up ? 9 : 7) : last ? (up ? 56 : 58) : up ? 68 : 78;
    return {place, at: [8, top], width: 84, size: up ? 7 : 6, align: 'center', height: 1.3, shadow: '0 2px 14px rgba(0,0,0,.85)', ...(last ? {name, nameSize: up ? 15 : 14} : {})};
  });
}

// The 3 by 5 squares of each digit, for the second written on a picture sheet: this works with every ffmpeg.
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
export function stamp(second, dot = 8) {
  const text = String(second), box = (x, y, w, h, c) => `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${c}:t=fill`;
  return [box(0, 0, (text.length * 4 + 1) * dot, 7 * dot, 'black'), ...[...text].flatMap((d, i) => [...DIGITS[+d]].flatMap((on, k) => (on === '1' ? [box((i * 4 + 1 + (k % 3)) * dot, (1 + Math.floor(k / 3)) * dot, dot, dot, 'yellow')] : [])))].join(',');
}

// ---- free clips from the web (clips.mjs)
// The address name for some words, the clips a list page links to, and whether a clip's own page names the free licence and no other.
export const slug = (words) => words.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const idsOf = (page) => [...new Map([...page.matchAll(/href="\/free-stock-video\/([a-z0-9-]+-(\d+))\/"/g)].map((m) => [m[2], m[1]]))].map(([id, name]) => ({id, name}));
export const isFree = (page) => { const all = [...page.matchAll(/data-license="(\w+)"/g)].map((m) => m[1]); return all.length > 0 && all.every((x) => x === 'videoFree'); };
