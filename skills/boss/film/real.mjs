// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Makes a film from a person's own clips and photos, with the voice, music and words of this kit. Their files are only read.
// use: real.mjs look FOLDER --out DIR | real.mjs job.json --out DIR (makes DIR/film.mp4 and checks it)
// job: the job of sound.mjs, and {"name", "size"?: "1920x1080" or "1080x1920", "clipSound"?: true,
//   "shots": [{"file", "line": 1, "from"?: second of the clip, "keep"?: [left, top] in percent, "fit"?: "fill" or "whole", "words"?: "top"}]}
// Ends with 0: made and checked; 1: it failed, or a check did; 2: a mistake in the job or a file; 3: a part is missing.
import {spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {ffmpeg, letters, pages, vendorGsap} from './film.mjs';
import {NAMES} from './fx.mjs';
import {BadJob, nameOf, readJob} from './job.mjs';
import {CAST, hasFfmpeg} from './setup.mjs';
import {CLIP, PHOTO, cube, cuts, filmRate, graph, leastLengths, readFilm, stamp, wordStyles} from './shots.mjs';

const HERE = import.meta.dirname, WORK = 'boss-film-work'; // copies of the person's clips lie only in this folder of --out, and it is always deleted
const say = (text) => console.log(text);
const bad = (text) => { throw new BadJob(text); };
const s = (x) => `${x.toFixed(1)} s`;
const tool = (name, args, cwd) => spawnSync(name, args, {cwd, encoding: 'utf8', maxBuffer: 1 << 26});
const fraction = (x) => { const [a, b] = String(x).split(/[/:]/); return +a / +b || 0; };

// An iPhone photo (HEIC) is made into a JPG copy first: only the Mac's own tool reads all of it.
function readable(file, work, shown) {
  if (!/\.hei[cf]$/i.test(file)) return file;
  const copy = path.join(work, `${path.basename(file)}.jpg`);
  if (process.platform !== 'darwin' || tool('sips', ['-s', 'format', 'jpeg', file, '--out', copy]).status !== 0) bad(`"${shown}" could not be opened: save this photo as JPG and name that file.`);
  return copy;
}

// What a file holds, with its width and height as they are seen (a phone writes "turn me" into the file).
function seen(file, shown) {
  if (!fs.existsSync(file)) bad(`"${shown}" is not there: check the name, or copy the file beside the job file.`);
  // A photo says how it is turned with its picture, not with its stream.
  const got = tool('ffprobe', ['-v', 'error', '-show_streams', '-show_format', ...(PHOTO.test(file) ? ['-show_frames', '-read_intervals', '%+#1'] : []), '-of', 'json', file]);
  const {streams = [], format = {}, frames = []} = got.status === 0 ? JSON.parse(got.stdout) : {}, v = streams.find((x) => x.codec_type === 'video' && x.width);
  if (!v) bad(`"${shown}" is broken or holds no picture: copy it again from the phone, or choose another.`);
  const turned = Math.abs([...(v.side_data_list ?? []), ...(frames[0]?.side_data_list ?? [])].find((x) => x.rotation !== undefined)?.rotation ?? 0) % 180 === 90, sar = fraction(v.sample_aspect_ratio) || 1;
  const w = turned ? v.height : Math.round(v.width * sar), h = turned ? Math.round(v.width * sar) : v.height, fps = fraction(v.avg_frame_rate);
  return {file, w, h, sar, fps, seconds: +(v.duration ?? format.duration) || 0, varying: Math.abs(fps - fraction(v.r_frame_rate)) > 0.5,
    sound: streams.some((x) => x.codec_type === 'audio'), hdr: {'arib-std-b67': 'hlg', smpte2084: 'pq'}[v.color_transfer] ?? null,
    untagged: (v.color_space ?? 'unknown') === 'unknown' && Math.min(w, h) >= 720 && !PHOTO.test(file)};
}
// True when a picture comes out at this second: a file cut off in copying has a good start and nothing after it.
const opens = (file, at) => tool('ffmpeg', ['-v', 'error', ...(at ? ['-ss', String(at)] : []), '-i', file, '-frames:v', '1', '-vf', 'scale=16:16', '-f', 'framemd5', '-']).stdout.includes('\n0,');

function longEnough(shot, clip, need) {
  if (PHOTO.test(shot.file)) return;
  const from = shot.from ?? 0, left = clip.seconds - from;
  if (left < need - 0.05) bad(`"${shot.file}" has only ${s(Math.max(0, left))} from second ${from}, but line ${shot.line} needs ${s(need)}: start earlier, take a longer clip, or add a second shot for that line.`);
  if (!opens(clip.file, Math.max(from, from + need - 0.2))) bad(`"${shot.file}" is broken near second ${Math.round(from + need)}: copy it again from the phone, or choose another.`);
}

function cubes(dir, all) {
  for (const kind of new Set(all.map((x) => x.hdr))) if (kind) fs.writeFileSync(path.join(dir, `${kind}.cube`), cube(kind));
}

// The words, the soft shade behind them and the end card, as a clear film that lies over the clips.
function overlay(dir, timing, styles, parts, [W, H], fps) {
  fs.mkdirSync(dir, {recursive: true});
  vendorGsap(dir);
  fs.copyFileSync(path.join(HERE, 'stage.js'), path.join(dir, 'stage.js'));
  // Where Cairo has no letters for the language, the browser takes a font of this computer.
  const has = spawnSync(process.execPath, [path.join(HERE, 'setup.mjs'), 'font', 'cairo', '--lang', timing.lang]).status === 0;
  letters(dir, ['Cairo'], has ? timing.lang : 'en');
  if (!has) say(`The words are drawn in a font of this computer, because boss has none for ${nameOf(timing.lang)}: look at them in the film.`);
  const shade = parts.map((p) => ({from: p.start, to: p.start + p.seconds, side: styles[p.line - 1].place}));
  const json = (x) => JSON.stringify(x).replaceAll('<', '\\u003c');
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="${timing.lang}"><head><meta charset="utf-8"><link rel="stylesheet" href="fonts.css"><style>
html,body{margin:0;background:transparent}#root{position:relative;width:${W}px;height:${H}px;overflow:hidden}.full{position:absolute;inset:0}#root>div{text-wrap:balance}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-width="${W}" data-height="${H}" data-duration="${timing.seconds}"><div class="full" id="end"></div><div class="full" id="shade"></div></div>
<script src="gsap.min.js"></script>
<script>window.__timelines={main:gsap.timeline({paused:true})};window.__timelines.main.set({},{},${timing.seconds});</script>
<script src="stage.js"></script>
<script>
const T=${json(timing)}, shade=${json(shade)}, root=document.getElementById('root');
const say=film.overlay(root,T,${json(styles)},'"Cairo", sans-serif',${W},${H});
const draw=(t)=>{
  const now=shade.filter((x)=>t>=x.from-.001).pop(), first=T.lines[0].start, end=T.lines.at(-1).start;
  const s=document.getElementById('shade').style;
  s.background='linear-gradient(to '+now.side+', transparent 45%, rgba(0,0,0,.4) 70%, rgba(0,0,0,.55))';
  s.opacity=ramp(t,first-.3,first);
  const e=document.getElementById('end').style; e.background='rgba(0,0,0,.3)'; e.opacity=ramp(t,end-.2,end+.3);
  say(t);
};
addEventListener('hf-seek',(e)=>draw(e.detail.time));
(window.__hf??={}).buildReady={words:Promise.all([...document.fonts].map((f)=>f.load())).then(()=>draw(0))};
</script></body></html>
`);
  const out = path.join(dir, 'words.mov');
  pages(['render', dir, '--format', 'mov', '-q', 'delivery', '-f', String(fps), '-o', out, '--quiet']);
  return out;
}

function make(jobFile, out) {
  let text;
  try { text = fs.readFileSync(jobFile, 'utf8'); } catch { bad(`The job file is not there: ${jobFile}.`); }
  const film = readFilm(text), {sound, shots, size} = film, folder = path.dirname(path.resolve(jobFile)), work = path.join(out, WORK);
  if (typeof sound.music === 'string') sound.music = path.resolve(folder, sound.music);
  const place = (x) => (typeof x === 'string' && x.trim() ? path.resolve(folder, x) : x);
  if (sound.recording !== undefined) sound.recording = Array.isArray(sound.recording) ? sound.recording.map(place) : place(sound.recording);
  const job = readJob(JSON.stringify(sound), Object.keys(CAST), NAMES);
  if (!hasFfmpeg()) { say('Missing: ffmpeg. Install it the usual way for this computer.'); return 3; }
  fs.mkdirSync(work, {recursive: true});
  const inside = fs.realpathSync(out) + path.sep;
  for (const file of [sound.recording ?? []].flat()) if (fs.existsSync(file) && fs.realpathSync(file).startsWith(inside)) bad(`"${path.basename(file)}" lies in the folder the film is made in: give --out another folder.`);
  // Every file is looked at before anything that takes long.
  const least = leastLengths(job.lines, shots);
  const clips = shots.map((shot, i) => {
    const file = path.resolve(folder, shot.file);
    if (fs.existsSync(file) && fs.realpathSync(file).startsWith(inside)) bad(`"${shot.file}" lies in the folder the film is made in: give --out another folder.`);
    if (!fs.existsSync(file)) seen(file, shot.file);
    const clip = seen(readable(file, work, shot.file), shot.file);
    if (PHOTO.test(shot.file) && !opens(clip.file, 0)) bad(`"${shot.file}" is broken: copy it again from the phone, or choose another.`);
    longEnough(shot, clip, least[i]);
    return clip;
  });

  const soundJob = path.join(out, 'sound.json');
  fs.writeFileSync(soundJob, JSON.stringify(sound, null, 1));
  const made = spawnSync(process.execPath, [path.join(HERE, 'sound.mjs'), soundJob, '--out', out], {stdio: 'inherit'});
  if (made.status !== 0) {
    if (made.status === 2) fs.rmSync(soundJob, {force: true});
    return made.status ?? 1;
  }
  const timing = JSON.parse(fs.readFileSync(path.join(out, 'timing.json'), 'utf8'));

  const [W, H] = size.split('x').map(Number), fps = filmRate(clips.filter((_, i) => CLIP.test(shots[i].file)).map((c) => c.fps));
  const parts = cuts(timing.lines, timing.seconds, shots, fps).map((p, i) => ({...p, seconds: p.frames / fps, line: shots[i].line}));
  shots.forEach((shot, i) => longEnough(shot, clips[i], parts[i].seconds));
  cubes(work, clips);
  say(`picture: ${shots.length} shots, ${fps} a second`);
  shots.forEach((shot, i) => {
    const photo = PHOTO.test(shot.file);
    ffmpeg([...(photo ? [] : ['-ss', String(shot.from ?? 0), '-t', String(parts[i].seconds + 0.5)]), '-i', clips[i].file, '-an',
      '-vf', graph(clips[i], shot, {W, H, fps, frames: parts[i].frames, turn: i}), '-frames:v', String(parts[i].frames),
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '14', '-video_track_timescale', '90000', `shot${i}.mp4`], work);
  });
  fs.writeFileSync(path.join(work, 'list.txt'), shots.map((_, i) => `file shot${i}.mp4\n`).join(''));
  const words = overlay(path.join(work, 'words'), timing, wordStyles(timing.lines, shots, film.name, size), parts, [W, H], fps);

  // The clips' own sound, when asked, far under the voice.
  const heard = film.clipSound ? shots.flatMap((shot, i) => (CLIP.test(shot.file) && clips[i].sound ? [i] : [])) : [];
  const inputs = heard.flatMap((i) => ['-ss', String(shots[i].from ?? 0), '-t', String(parts[i].seconds), '-i', clips[i].file]);
  const under = heard.map((i, k) => `[${k + 1}:a]loudnorm=I=-34:TP=-9,aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.1,afade=t=out:st=${Math.max(0, parts[i].seconds - 0.2)}:d=0.2,adelay=${Math.round(parts[i].start * 1000)}:all=1[c${k}];`).join('');
  // The sound is made by itself first: mixed while the picture is drawn, it came out with holes.
  let audio = path.join(out, 'mix.wav');
  if (heard.length) {
    const sum = path.join(work, 'sound.wav');
    ffmpeg(['-i', audio, ...inputs, '-filter_complex', `${under}[0:a]${heard.map((_, k) => `[c${k}]`).join('')}amix=inputs=${heard.length + 1}:normalize=0:duration=first,alimiter=limit=0.79:level=false:latency=1,apad[a]`, '-map', '[a]', '-t', String(timing.seconds), '-ar', '48000', sum]);
    audio = sum;
  }
  const final = path.join(out, 'film.mp4');
  ffmpeg(['-f', 'concat', '-i', path.join(work, 'list.txt'), '-i', words, '-i', audio,
    '-filter_complex', '[0:v][1:v]overlay=format=auto,format=yuv420p[v]', '-map', '[v]', '-map', '2:a',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', String(fps), '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
    '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-t', String(timing.seconds), '-movflags', '+faststart', final]);
  say(final);
  return spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), final, '--timing', path.join(out, 'timing.json'), '--clips'], {stdio: 'inherit'}).status ?? 1;
}

// Tells what each clip and photo of a folder is, and makes one picture sheet for each clip.
function look(folder, out) {
  let names;
  try { names = fs.readdirSync(folder).filter((x) => !x.startsWith('.') && (CLIP.test(x) || PHOTO.test(x))).sort(); } catch { bad(`There is no folder here: ${folder}.`); }
  if (!names.length) bad(`There is no clip or photo in ${folder}.`);
  fs.mkdirSync(out, {recursive: true});
  for (const name of names) {
    try {
      const photo = PHOTO.test(name), c = seen(readable(path.join(folder, name), out, name), name);
      const shape = c.w > c.h ? 'wide' : c.w < c.h ? 'upright' : 'square', problems = [
        !photo && c.seconds < 2 && 'very short', Math.min(c.w, c.h) < 1080 && 'small, so it will look soft when enlarged',
        c.hdr && 'HDR (converted by itself)', !photo && c.varying && 'uneven frame rate (handled by itself)'].filter(Boolean);
      if (photo) { say(`${name}: photo, ${c.w}x${c.h}, ${shape}${c.file.startsWith(out) ? `, readable copy ${c.file}` : ''}; ${problems.join('; ') || 'no problem seen'}`); continue; }
      const step = Math.max(1, Math.ceil(c.seconds / 30)), thumbs = path.join(out, WORK);
      fs.rmSync(thumbs, {recursive: true, force: true});
      fs.mkdirSync(thumbs);
      cubes(thumbs, [c]);
      const fit = c.w >= c.h ? 'scale=384:-2' : 'scale=-2:384';
      let count = 0;
      for (let t = 0; t < c.seconds - 0.05; t += step, count++) {
        const hdr = c.hdr ? `,format=gbrp16le,lut3d=file=${c.hdr}.cube,setparams=color_primaries=bt709:color_trc=bt709` : '';
        const got = tool('ffmpeg', ['-v', 'error', '-y', '-ss', String(t), '-i', path.resolve(c.file), '-frames:v', '1', '-vf', `${fit}${hdr},format=yuv420p,${stamp(t, 6)}`, `${String(count).padStart(3, '0')}.png`], thumbs);
        if (got.status !== 0 || !fs.existsSync(path.join(thumbs, `${String(count).padStart(3, '0')}.png`))) { problems.push(count ? `broken after second ${t - step}` : 'broken from the start'); break; }
      }
      const sheet = path.join(out, `${name}.sheet.jpg`), across = Math.min(c.w >= c.h ? 5 : 8, count || 1);
      if (count) ffmpeg(['-i', '%03d.png', '-vf', `tile=${across}x${Math.ceil(count / across)}:padding=4`, '-frames:v', '1', '-q:v', '3', path.resolve(sheet)], thumbs);
      fs.rmSync(thumbs, {recursive: true, force: true});
      say(`${name}: ${s(c.seconds)}, ${c.w}x${c.h}, ${shape}, ${+c.fps.toFixed(2)} pictures a second, ${c.sound ? 'has sound' : 'no sound'}; ${problems.join('; ') || 'no problem seen'}${count ? `; sheet ${sheet}` : ''}`);
    } catch (e) {
      if (!(e instanceof BadJob)) throw e;
      say(e.message);
    }
  }
  return 0;
}

const args = process.argv.slice(2), looking = args[0] === 'look', [target, flag, out] = looking ? args.slice(1) : args;
if (!target || flag !== '--out' || !out) { say('use: real.mjs look FOLDER --out DIR | real.mjs job.json --out DIR'); process.exit(2); }
const clean = () => fs.rmSync(path.join(path.resolve(out), WORK), {recursive: true, force: true, maxRetries: 10, retryDelay: 200});
clean(); // what a computer that was switched off half way left
process.on('exit', clean);
if (process.env.BOSS_FILM_INSIDE) {
  try {
    const [from, to] = [path.resolve(target), path.resolve(out)];
    if (looking && to === from) bad('Give --out another folder than the one with the clips.');
    process.exit(looking ? look(from, to) : make(from, to));
  } catch (e) {
    say(e instanceof BadJob ? e.message : `Stopped by a fault: ${e.message}`);
    process.exit(e instanceof BadJob ? 2 : 1);
  }
}
// The work waits for one program after another and hears no signal, so it runs as a child, and this one stops it with all its programs and cleans up.
// The sound's own work folder, with a person's cut voice in it, lies in `temp`, so it goes too.
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'boss-film-'));
process.on('exit', () => fs.rmSync(temp, {recursive: true, force: true, maxRetries: 10, retryDelay: 200}));
const group = process.platform !== 'win32', child = spawn(process.execPath, process.argv.slice(1), {stdio: 'inherit', detached: group, env: {...process.env, BOSS_FILM_INSIDE: '1', BOSS_FILM_TEMP: temp}});
let stopped = 0;
for (const [signal, code] of [['SIGHUP', 129], ['SIGINT', 130], ['SIGTERM', 143]]) {
  process.on(signal, () => { stopped = code; try { group ? process.kill(-child.pid, 'SIGTERM') : child.kill(); } catch { /* it has just ended */ } });
}
child.on('exit', (code) => process.exit(stopped || (code ?? 1)));
