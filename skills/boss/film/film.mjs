// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Makes a folder for a solid (3D) film, takes stills of it, and renders it to a video, all on this computer. stage.js draws; scene.js holds the subject.
// use: film.mjs new DIR --timing timing.json [--size 1080x1920] | stills DIR 1.5,3.6 | render DIR OUT.mp4 [--sound mix.wav] [--no-gpu]
// `new` on a folder that is there takes the new timing and size, and keeps scene.js.
// Ends with 0: done; 1: it failed; 2: wrong use, or the scene is not finished; 3: this computer is too slow for it, so make the drawn (flat) version.
import {spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import vm from 'node:vm';
import {isMain} from './setup.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), WISH = 8, MOST = 16; // minutes a render should take, and may take at most
// What a film may be, best first: pictures a second, most moments laid over each other for the smear of fast movement (0: none), size.
const WAYS = [[60, 32, 1], [60, 8, 1], [30, 8, 1], [30, 0, 1], [30, 0, 0.75], [30, 0, 0.5]];
const CHOICES = {place: 'the place', light: 'the light source', colours: 'the colours', camera: 'the camera move', hero: 'the hero object'};
const stop = (code, text) => { console.error(text); process.exit(code); };
const read = (name, what) => { try { return fs.readFileSync(name, 'utf8'); } catch { return stop(2, `There is no ${what} here: ${name}`); } };

const SCENE = `// What this film shows. The five choices are empty on purpose: make each one for this subject, then write it.
// Shader words ready to use (materials, noise, shapes, joins, signs) are at the top of stage.js. Colours and numbers named here are
// shader words too: colours {shell: '#aabbcc'} gives a vec3 shell, and numbers {lift: 0.2, at: [0, 1, 0]} give float lift, vec3 at.
film({
  // 1. PLACE. Shader code. Must have: vec3 sky(vec3 d), the light and colour seen in direction d (up is +y); it lights the scene too.
  // May have: Mat ground(vec3 p), the floor at y = 0; float relief(vec2 p), small bumps on it; float lightMask(vec3 p, vec3 l), 0 to 1, what cuts the light.
  place: '',

  // 2. LIGHT SOURCE. (t, n) => ({from: [x, y, z], colour: '#rrggbb', power, size: how soft its shadows are, fill: how much the sky and the light off the ground add, about .2 at night, haze})
  light: null,

  // 3. COLOURS. {name: '#rrggbb', ...}
  colours: {},

  // 4. CAMERA MOVE. (t, n) => ({eye: [x, y, z], look: [x, y, z], lens, focus: [x, y, z], sharp: depth that stays sharp, blur: 0 under a starry sky, exposure}).
  // ramp(t, from second, to second, a, b) goes from a to b, softly.
  camera: null,

  // 5. HERO OBJECT. Shader code: float map(vec3 p), the distance to everything that stands here, with put(d, distance, number) for each part,
  // and Mat material(int id, vec3 p, vec3 n), what part number id is made of. Numbers start at 1. Small relief goes behind if (fine). Choose a Mat with if and else, never with ? and :.
  hero: '',

  // What moves: a plain function of the second.
  numbers: (t) => ({}),
  // Balls that hold everything map() draws, [x, y, z, radius] each and always as many: the space outside them costs nothing. Without them nothing farther than 40 from the camera is seen.
  // bounds: (n, t) => [[0, 1, 0, 2]],
  // Drawn outlines, for the square from -1 to 1, y up: shapes {badge: (g) => g.arc(0, 0, 0.9, 0, 7)} gives float badge(vec2 p). See extrude and revolve.
  // A letter: {seen: (g) => { g.scale(1, -1); g.font = '700 1.6px Cairo'; g.textAlign = 'center'; g.fillText('س', 0, 0.4); }}, with its font in fonts.
  // shapes: {},
  // Signs and screens, drawn flat: signs {label: {width: 1024, height: 512, draw: (g, t, n) => {}}}, then ink(label, u).
  // signs: {},
  // Letters: names from the kit ('Cairo', 'Fraunces'), or a file beside this one ('Brand.woff2', used as Brand). The first is the font of the words.
  // fonts: [],
  // specks: 40, adrift in the air
  // The spoken words: one look for all lines, or a list with one for each. Places are percent of the frame, size is percent of its short side.
  // A line comes up whole when its voice starts; byWord: true brings it word by word. name: 'Tern' stands large on its own row
  // over the rest of the last line, which must begin with it; nameSize is percent, like size.
  // words: {at: [left, top], width, size, weight, font, colour, align, shadow, spacing, height, byWord, name, nameSize},
});
`;

// ---- what is on this computer
function hyperframes() {
  const name = process.platform === 'win32' ? 'hyperframes.cmd' : 'hyperframes', at = (process.env.PATH ?? process.env.Path ?? '').split(path.delimiter).map((d) => path.join(d, name)).find((f) => fs.existsSync(f));
  if (!at) stop(1, 'HyperFrames is not on this computer.');
  // Node starts no .cmd file without a shell, so this Node runs the program behind it.
  return process.platform === 'win32' ? path.join(path.dirname(at), 'node_modules', 'hyperframes') : path.dirname(path.dirname(fs.realpathSync(at)));
}
const newest = (list) => list.sort((a, b) => a.localeCompare(b, 'en', {numeric: true})).pop();
const under = (root) => fs.existsSync(root) ? fs.readdirSync(root, {recursive: true, withFileTypes: true}).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name)) : [];
const browser = () => newest(under(path.join(os.homedir(), '.cache', 'hyperframes', 'chrome')).filter((f) => /^chrome-headless-shell(\.exe)?$/.test(path.basename(f)))) ?? stop(1, 'The drawing browser of HyperFrames is not on this computer.');
export function pages(args) {
  const env = {...process.env, HYPERFRAMES_NO_TELEMETRY: '1', HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_NO_AUTO_INSTALL: '1', DO_NOT_TRACK: '1', NODE_USE_ENV_PROXY: '1', HTTPS_PROXY: 'http://127.0.0.1:9', HYPERFRAMES_BROWSER_PATH: browser()};
  const got = spawnSync(process.execPath, [path.join(hyperframes(), 'bin', 'hyperframes.mjs'), ...args], {env, encoding: 'utf8', maxBuffer: 1 << 28});
  if (got.status !== 0) stop(1, `HyperFrames failed:\n${`${got.stdout}\n${got.stderr}`.trim().split('\n').slice(-15).join('\n')}`);
}
export function ffmpeg(args, cwd) {
  const got = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], {cwd, encoding: 'utf8'});
  if (got.status !== 0) stop(1, got.error ? 'ffmpeg is not on this computer.' : `ffmpeg failed: ${got.stderr.trim()}`);
}

// ---- the folder
export function vendorGsap(dir) {
  const vendor = path.join(hyperframes(), 'dist', 'vendor', 'npm'), gsap = newest(fs.readdirSync(vendor).filter((d) => d.startsWith('gsap@')));
  fs.copyFileSync(path.join(vendor, gsap, 'dist', 'gsap.min.js'), path.join(dir, 'gsap.min.js'));
}
function make(dir, timingFile, size) {
  let timing;
  try { timing = JSON.parse(read(timingFile, 'timing file')); } catch { stop(2, `This is not a timing file: ${timingFile}`); }
  if (!(timing.seconds > 0) || !/^[\w-]+$/.test(timing.lang) || !Array.isArray(timing.lines) || !timing.lines.every((l) => l.start >= 0 && l.end >= l.start && Array.isArray(l.words))) stop(2, `This timing file has no language, length or timed words: ${timingFile}`);
  const [w, h] = /^\d+x\d+$/.test(size) ? size.split('x').map(Number) : [];
  if (!w || !h || w % 2 || h % 2) stop(2, 'The size must be two even numbers, like 1920x1080 or 1080x1920.');
  fs.mkdirSync(dir, {recursive: true});
  vendorGsap(dir);
  for (const f of ['stage.js', 'person.js']) fs.copyFileSync(path.join(HERE, f), path.join(dir, f));
  fs.writeFileSync(path.join(dir, 'fonts.css'), '');
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="${timing.lang}" data-composition-variables='[{"id":"scale","type":"number","label":"Picture scale","default":1}]'><head><meta charset="utf-8"><link rel="stylesheet" href="fonts.css"><style>
html,body{margin:0;background:#000}#root{position:relative;width:${w}px;height:${h}px;overflow:hidden}#c{position:absolute;inset:0;width:${w}px;height:${h}px}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-width="${w}" data-height="${h}" data-duration="${timing.seconds}"><canvas id="c" width="${w}" height="${h}"></canvas></div>
<script src="gsap.min.js"></script>
<script>window.__timelines={main:gsap.timeline({paused:true})};window.__timelines.main.set({},{},${timing.seconds});window.TIMING=${JSON.stringify(timing).replaceAll('<', '\\u003c')};</script>
<script src="stage.js"></script>
<script src="person.js"></script>
<script src="scene.js"></script>
</body></html>
`);
  const scene = path.join(dir, 'scene.js'), kept = fs.existsSync(scene);
  if (!kept) fs.writeFileSync(scene, SCENE);
  console.log(`${kept ? 'Took the new timing and size, and kept' : 'Ready. Now make the five choices in'} ${scene}`);
}
// Puts the files of the named fonts beside the page. A font has one file for each alphabet, and Amiri one for each weight.
const ALPHABETS = {arabic: 'U+0600-06FF,U+0750-077F,U+0870-08FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFC', 'latin-ext': 'U+0100-02FF,U+1E00-1EFF,U+20A0-20C0,U+2C60-2C7F,U+A720-A7FF', vietnamese: 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'};
export function letters(dir, names, lang) {
  const css = [];
  for (const name of names) {
    let files = [path.join(dir, name)];
    if (!/\.(woff2?|ttf|otf)$/i.test(name)) {
      const id = name.toLowerCase().replaceAll(' ', '-'), ask = (...args) => { const got = spawnSync(process.execPath, [path.join(HERE, 'setup.mjs'), 'font', ...args], {encoding: 'utf8'}); return got.status === 0 ? got.stdout.trim().split(/\r?\n/) : stop(got.status, got.stdout.trim()); };
      // Arabic files hold no Latin letters or digits, so the Latin file comes along.
      files = [id, ...(id === 'amiri' ? ['amiri-bold'] : [])].flatMap((x) => [...(lang.startsWith('ar') ? ask(x) : []), ...ask(x, '--lang', lang)]);
    }
    for (const f of files) {
      if (!fs.existsSync(f)) stop(2, `There is no font file here: ${f}`);
      const file = path.basename(f), range = Object.keys(ALPHABETS).find((x) => file.includes(`-${x}-`));
      if (path.dirname(path.resolve(f)) !== path.resolve(dir)) fs.copyFileSync(f, path.join(dir, file));
      css.push(`@font-face{font-family:"${name.replace(/\.\w+$/, '')}";src:url("${encodeURI(file)}");font-weight:${/-(\d00)-/.exec(file)?.[1] ?? '100 1000'};${range ? `unicode-range:${ALPHABETS[range]};` : ''}}\n`);
    }
  }
  fs.writeFileSync(path.join(dir, 'fonts.css'), css.join(''));
}
function open(dir) {
  const page = read(path.join(dir, 'index.html'), 'film folder'), source = read(path.join(dir, 'scene.js'), 'scene.js');
  let scene;
  const room = vm.createContext({film: (s) => { scene = s; }});
  vm.runInContext(fs.readFileSync(path.join(HERE, 'person.js'), 'utf8'), room);
  try { vm.runInContext(source, room, {filename: 'scene.js'}); } catch (e) { stop(1, `scene.js line ${/scene\.js:(\d+)/.exec(e.stack)?.[1] ?? '?'}: ${e.message}`); }
  if (!scene) stop(1, 'scene.js never calls film({...}).');
  const bare = (x) => !x || (typeof x === 'string' ? !x.trim() : typeof x === 'object' && !Object.keys(x).length), empty = Object.keys(CHOICES).filter((k) => bare(scene[k])).map((k) => `${CHOICES[k]} (${k})`);
  if (empty.length) stop(2, `scene.js is not finished. Still empty: ${empty.join(', ')}.`);
  letters(dir, scene.fonts ?? [], /lang="([\w-]+)"/.exec(page)[1]);
  for (const f of ['stage.js', 'person.js']) fs.copyFileSync(path.join(HERE, f), path.join(dir, f));
  return {scene, source, seconds: +/data-duration="([\d.]+)"/.exec(page)[1]};
}

// ---- drawing a few pictures straight in the browser: tells mistakes with their line, and how long a picture takes
// A name of the scene that the stage has already, when that is what broke the shader.
function clash(error, {scene}) {
  const own = [...`${scene.place}\n${scene.hero}`.matchAll(/\b(?:void|bool|int|float|vec[234]|mat[234]|Mat)\s+(\w+)\s*\(/g)].map((m) => m[1]), stage = fs.readFileSync(path.join(HERE, 'stage.js'), 'utf8').split('const LENS')[0];
  const twice = [...error.matchAll(/ERROR: (\d+):\d+: '(\w+)' : (?:redefinition|function already|function must have the same)/g)].find(([, part, name]) => (part === '0' || own.includes(name)) && new RegExp(`\\b${name}\\b`).test(stage));
  return twice?.[2] ?? own.find((name) => stage.includes(`#define ${name}(`));
}
function told(error, {scene, source}) {
  if (!error.startsWith('GLSL')) return `${/scene\.js:\d+/.test(error) ? `scene.js line ${/scene\.js:(\d+)/.exec(error)[1]}: ` : ''}${error.split('\n')[0]}`;
  const name = clash(error, {scene});
  if (name) return `scene.js uses the name "${name}", which the stage already has: give yours another name.`;
  return [...new Set([...error.matchAll(/ERROR: (\d+):(\d+): ([^\n]*)/g)].map(([, part, n, text]) => {
    const code = {1: scene.place, 2: scene.hero}[part], line = code?.split('\n')[n - 1];
    if (line === undefined) return `a name or function this scene gives does not fit the stage (${part}:${n}): ${text}`;
    const whole = source.indexOf(code), row = source.slice(0, whole < 0 ? source.indexOf(line) : whole).split('\n').length + (whole < 0 ? 0 : n - 1);
    return `scene.js line ${row}: ${text}\n    ${line.trim().slice(0, 160)}`;
  }))].slice(0, 8).join('\n') || error.split('\n').slice(0, 3).join('\n');
}
// The middle time of one picture in milliseconds.
async function probe(dir, film, times, scale, gpu = true, fps = 60, smear = 32) {
  const angle = gpu ? {darwin: 'metal', win32: 'd3d11', linux: 'gl-egl'}[process.platform] ?? 'default' : 'swiftshader', url = pathToFileURL(path.join(dir, 'index.html'));
  url.search = `probe=${times.join(',')}&scale=${scale}&fps=${fps}&smear=${smear}`;
  const child = spawn(browser(), ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', `--use-angle=${angle}`, ...(gpu ? ['--ignore-gpu-blocklist'] : ['--enable-unsafe-swiftshader']), '--enable-logging=stderr', '--remote-debugging-port=0', url.href], {stdio: ['ignore', 'ignore', 'pipe']});
  const got = await new Promise((done) => {
    let log = '';
    const late = setTimeout(() => done({took: [Infinity]}), 240e3);
    child.stderr.on('data', (x) => { log += x; const said = /"STAGE (\{.*\})", source:/.exec(log); if (said) { clearTimeout(late); done(JSON.parse(said[1])); } });
    child.on('error', (e) => done({error: e.message}));
    child.on('close', () => { clearTimeout(late); done({error: `the browser stopped: ${log.trim().split('\n').pop()}`}); });
  });
  child.kill();
  if (got.error?.includes('drawn (flat) version')) stop(3, got.error.split('\n')[0]);
  if (got.error) stop(1, told(got.error, film));
  return got.took.reduce((a, b) => a + b, 0) / got.took.length;
}

async function stills(dir, list) {
  const film = open(dir), times = [...new Set(list.split(',').map((t) => +(+t).toFixed(3)))]; // as the stills are named: 8.0 and 8 both give at-8s.png
  if (times.some((t) => !(t >= 0 && t <= film.seconds))) stop(2, `Give the seconds of the stills, from 0 to ${film.seconds}, like 1.5,3.6`);
  await probe(dir, film, times, 0.25);
  const out = path.join(dir, 'stills');
  pages(['snapshot', dir, '--no-end', '--keep', '--at', times.join(','), '-o', out]);
  for (const t of times) console.log(path.join(out, `at-${t}s.png`));
}
async function render(dir, out, sound, gpu) {
  const film = open(dir), {seconds} = film, spread = (n) => Array.from({length: n}, (_, i) => +((i + 0.5) / n * seconds).toFixed(2));
  if (sound) read(sound, 'sound file');
  const plain = await probe(dir, film, [0.1, 0.35, 0.6, 0.9].map((k) => +(k * seconds).toFixed(2)), 0.5, gpu, 30, 0);
  const minutes = ([fps, , scale], whole) => (15 + seconds * fps * (whole * scale * scale + 55) / 1000) / 60; // whole: a picture at full size
  let way, need;
  for (way of WAYS) { // the smear is measured only where the plain picture is quick enough, so a slow computer waits no longer
    need = minutes(way, plain * 4);
    if (need <= WISH && way[1]) need = minutes(way, await probe(dir, film, spread(20), 1, gpu, way[0], way[1]));
    if (need <= WISH) break;
  }
  const [fps, smear, scale] = way, frames = Math.round(seconds * fps), about = need < 1 ? 'under a minute' : `about ${Math.ceil(need)} minutes`;
  if (need > MOST) stop(3, `This computer is too slow for the solid picture (${need === Infinity ? 'the first pictures took over 4 minutes' : `${about} even at half size`}): make the drawn (flat) version of this film instead.`);
  const less = [fps < 60 && 'only 30 pictures a second', smear < 32 && (smear ? 'a simpler smear on fast movement' : 'no smear on fast movement'), scale < 1 && `drawn at ${scale * 100}% size and enlarged`].filter(Boolean).join(', ');
  console.log(`Rendering ${frames} pictures, ${fps} a second, ${about}${less ? `. To keep it that short: ${less}` : ''}.`);
  const silent = path.join(dir, 'picture.mp4');
  // Named, never left to HyperFrames: its own choice also times drawing without the graphics chip, and a heavy scene hangs there. probe() has drawn on this chip already.
  pages(['render', dir, '-q', 'delivery', '-f', String(fps), '-o', silent, '--variables', JSON.stringify({scale, fps, smear}), '--quiet', gpu ? '--browser-gpu' : '--no-browser-gpu']);
  fs.mkdirSync(path.dirname(path.resolve(out)), {recursive: true});
  ffmpeg(['-i', silent, ...(sound ? ['-i', sound, '-map', '0:v', '-map', '1:a', '-af', 'apad', '-c:a', 'aac', '-b:a', '256k'] : ['-an']), '-c:v', 'copy', '-t', String(seconds), '-movflags', '+faststart', out]);
  fs.rmSync(silent);
  console.log(out);
}

if (isMain(import.meta.url)) {
  const [what, dir, ...rest] = process.argv.slice(2), plain = [], flags = {};
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--no-gpu') flags.slow = true;
    else if (rest[i].startsWith('--')) flags[rest[i].slice(2)] = rest[++i] ?? '';
    else plain.push(rest[i]);
  }
  const allowed = {new: ['timing', 'size'], stills: [], render: ['sound', 'slow']}[what];
  if (!allowed || !dir || Object.keys(flags).some((f) => !allowed.includes(f)) || Object.values(flags).includes('') || plain.length !== (what === 'new' ? 0 : 1) || (what === 'new' && !flags.timing)) stop(2, 'use: film.mjs new DIR --timing timing.json [--size 1080x1920] | stills DIR 1.5,3.6 | render DIR OUT.mp4 [--sound mix.wav] [--no-gpu]');
  if (what === 'new') make(dir, flags.timing, flags.size ?? '1920x1080');
  if (what === 'stills') await stills(dir, plain[0]);
  if (what === 'render') await render(dir, plain[0], flags.sound, !flags.slow);
}
