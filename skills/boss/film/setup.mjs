// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Fetches the free parts of a film (the voice, the program that speaks it, a speech checker, instruments, two programs, five fonts, a 3D drawing library) and
// tells what is here.
// use: setup.mjs check|get [--silent: for a film without a voice or with a person's recording | --song: only what a sung film needs, so no speaking voice |
// --photos: also the photo maker, for a real film without clips or photos], or setup.mjs font cairo [--lang ar], which prints the font file to copy beside a page.
// Only `get` goes online. Ends with 0: all here; 1: something is missing or failed; 2: wrong use.
import {spawn, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {Readable, Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {pathToFileURL} from 'node:url';
import {nameOf} from './job.mjs';
import {noPhotosOn} from './photo-job.mjs';

export const HOME = path.resolve(process.env.BOSS_FILM_HOME || (process.platform === 'win32' && process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'boss-film') : path.join(os.homedir(), '.cache', 'boss-film')));

// Who speaks: the voice described in English, and the seed that gives the same speaker again. A listener approved it.
// An Arabic voice plugs in here, as `ar`. Until it does, readJob in job.mjs stops an Arabic film with a voice.
export const CAST = {
  en: {voice: 'A warm American man around forty, close to the microphone, relaxed, friendly and unhurried, with a smile', seed: 11},
};

// The voice program for this computer. On Windows and Linux the plain build, which also starts where there is no graphics card.
const SYSTEM = `${process.platform}-${process.arch}`;
const [BUILD, BUILD_MB, BUILD_SHA] = {
  'darwin-arm64': ['macos-arm64.tar.gz', 19, 'd01952d298a0e9f865b0bb73fb83996acc9e54119445e6582405fdc6068f3e5e'],
  'darwin-x64': ['macos-x86_64.tar.gz', 20, 'd6b3e562658f5e87e3ca7925cce2685f22867e7545665e671523013403de6409'],
  'linux-arm64': ['linux-arm64.tar.gz', 31, 'fb5bf3d8f1e7f31d6975a41fb6d03a27859d27018e195eee296d90b182ffa00c'],
  'linux-x64': ['linux-x86_64.tar.gz', 46, 'f1ada06d9b60820d5367df9b1b4f53aca3197000c2228821a9faa93cc8de474b'],
  'win32-x64': ['windows-x86_64-cpu.zip', 10, '35dcb2920a5b0f8f2f9c4f70245baa3ba02b3ad67658e6415273898bb9ae7dee'],
}[SYSTEM] ?? [null, 0];
// The song maker's program: only for these two kinds of computer.
const [SONG_BUILD, SONG_MB, SONG_SHA] = {
  'darwin-arm64': ['v0.1.1/acestep-macos-arm64-metal.tar.gz', 6, '98740a73af9ca7ebcfa686e1f1b930f791ff201b8f31d9c9c1d09956f914629b'],
  'win32-x64': ['v0.1.0/acestep-windows-x64.zip', 138, '636f1d9bb7b8966f0a0c35dfad0f19edb122cb6e79f7d9a00232f4b51e7b4108'],
}[SYSTEM] ?? [null, 0];
// The photo maker's program: a Mac with an Apple chip, or Windows (the plain build, never tried there).
const [PHOTO_BUILD, PHOTO_MB, PHOTO_SHA] = {
  'darwin-arm64': ['Darwin-macOS-26.7.3-arm64', 50, '102e391f5a3cebfba1c31aa78d00bf3f26a6f5fcb013e5100797234af396a904'],
  'win32-x64': ['win-cpu-x64', 21, '3e33a8c40f7527dcf2a9e0942f44df200529badc1ba7e747c3bc023dcd7e4be0'],
}[SYSTEM] ?? [null, 0];
const photoFile = (what, name, mb, from, sha) => ({what: `photo maker: ${what} (${name})`, mb, url: `https://huggingface.co/${from}/${name}`, sha, dir: name, holds: ['']});
const songFile = (what, name, mb, sha) => ({what: `song maker: ${what} (${name})`, mb, url: `https://huggingface.co/Serveurperso/ACE-Step-1.5-GGUF/resolve/666ac70204440867d8c01ba4b119cc79c95b370a/${name}`, sha, dir: name, holds: ['']});
const FILES = {
  voice: {what: 'English voice (voxcpm2-q4_k.gguf)', mb: 1689, url: 'https://huggingface.co/cstr/voxcpm2-GGUF/resolve/main/voxcpm2-q4_k.gguf', sha: '502efe74f6a59c370b3abf5a3fcfd7c3955ca6c167b411c8aee3977e9e46c079',
    dir: 'voxcpm2-q4_k.gguf', holds: ['']},
  speaker: {what: 'program that speaks it (CrispASR 0.8.61)', mb: BUILD_MB, url: BUILD && `https://github.com/CrispStrobe/CrispASR/releases/download/v0.8.61/crispasr-${BUILD}`, sha: BUILD_SHA,
    dir: 'crispasr-0.8.61', holds: [process.platform === 'win32' ? 'crispasr.exe' : 'crispasr']},
  checker: {what: 'speech checker', mb: 116, url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-tiny.tar.bz2', sha: 'c46116994e539aa165266d96b325252728429c12535eb9d8b6a2b10f129e66b1',
    dir: 'sherpa-onnx-whisper-tiny', holds: ['tiny-encoder.int8.onnx', 'tiny-decoder.int8.onnx', 'tiny-tokens.txt'], skip: ['*/test_wavs', '*/tiny-encoder.onnx', '*/tiny-decoder.onnx']},
  instruments: {what: 'instruments', mb: 40, url: 'https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General.sf3', sha: '5b85b6c2c61d10b2b91cddd41efcce7b25cd31c8271d511c73afafbef20b6fa3',
    dir: 'MuseScore_General.sf3', holds: ['']},
  // ACE-Step 1.5 Turbo, MIT licence. Fetched only with --song.
  singer: {what: 'song maker: its program (ACE-Step 1.5)', mb: SONG_MB, url: SONG_BUILD && `https://github.com/ACE-Music/acestep.vst3/releases/download/${SONG_BUILD}`, sha: SONG_SHA,
    dir: `acestep-${SONG_BUILD?.split('/')[0].slice(1)}`, holds: [process.platform === 'win32' ? 'ace-synth.exe' : 'ace-synth']},
  songWords: songFile('reads the words', 'Qwen3-Embedding-0.6B-Q8_0.gguf', 784, '972f23255e46adfe744a0eb9a0039f3c63988f65753b0968d776e8b27168c321'),
  songSings: songFile('sings them', 'acestep-v15-turbo-Q8_0.gguf', 2550, '288f708a61cfc241013a98a62f98ba331f83fe34d0d3559acdd9b0f6a2f7cd6b'),
  songSound: songFile('makes the sound', 'vae-BF16.gguf', 337, '0599862ac5d15cd308e1d2e368373aea6c02e25ebd1737ad4a4562a0901b0ef8'),
  // The program has the MIT licence, the three models Apache 2.0. Fetched only with --photos.
  photoMaker: {what: 'photo maker: its program (stable-diffusion.cpp)', mb: PHOTO_MB, url: PHOTO_BUILD && `https://github.com/leejet/stable-diffusion.cpp/releases/download/master-1352-400a530/sd-master-400a530-bin-${PHOTO_BUILD}.zip`, sha: PHOTO_SHA,
    dir: 'stable-diffusion-master-1352-400a530', holds: process.platform === 'win32' ? ['sd-cli.exe', 'stable-diffusion.dll'] : ['sd-cli', 'libstable-diffusion.dylib'], skip: ['sd-server*', 'start-server*']},
  photoReads: photoFile('reads the words', 'Qwen3-4B-Instruct-2507-Q4_K_M.gguf', 2497, 'unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/a06e946bb6b655725eafa393f4a9745d460374c9', '3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597'),
  photoDraws: photoFile('draws the photo', 'z_image_turbo-Q4_K.gguf', 3864, 'leejet/Z-Image-Turbo-GGUF/resolve/c61c0e422dc8b541b7548cf33a4ef8302b0f8085', '14b375ab4f226bc5378f68f37e899ef3c2242b8541e61e2bc1aff40976086fbd'),
  photoColours: photoFile('turns it into colours', 'ae.safetensors', 335, 'Comfy-Org/Z-Image-Turbo/resolve/6fc90a3b1b653e935a0d175e260736de25b84df5/split_files/vae', 'afc8e28272cd15db3919bacdb6918ce9c1ed22e96cb12c4d5ed0fba823529e38'),
};
const PHOTO_PARTS = ['photoMaker', 'photoReads', 'photoDraws', 'photoColours'];
// Fonts: npm package, and the ending of the upright file (these keep every weight in one file, Amiri has one file for each).
const FONTS = {
  cairo: ['@fontsource-variable/cairo', '6.0.0', 'wght-normal'], amiri: ['@fontsource/amiri', '6.0.0', '400-normal'], 'amiri-bold': ['@fontsource/amiri', '6.0.0', '700-normal'],
  'el-messiri': ['@fontsource-variable/el-messiri', '6.0.0', 'wght-normal'], fraunces: ['@fontsource-variable/fraunces', '6.0.2', 'opsz-normal'], 'bricolage-grotesque': ['@fontsource-variable/bricolage-grotesque', '6.0.2', 'opsz-normal'],
};
// Languages whose letters are not all in a font's first Latin file, and the second file they need.
const SECOND = {vi: 'vietnamese'};
for (const l of 'cs et hr hu lt lv pl ro sk sl tr'.split(' ')) SECOND[l] = 'latin-ext';
const NO_LETTERS = 'bg el hi ja ko ru uk zh'.split(' ');
const WRITTEN = ['ar', ...'da de en es fi fr id it nl pt sv'.split(' '), ...Object.keys(SECOND), ...NO_LETTERS].sort();
// npm checks each package against the fingerprint its registry gives; these are the ones it must have been.
const PACKAGES = {
  'sherpa-onnx-node': 'VAwp1vsgjFH7k9OyLiAldKujzEGW7fUqXxBLgYfxIA4nQoJL5sHbpuMA+xfT0bo6XIIlOMPQUMTHaVR96++BhA==',
  'spessasynth_core': '2/wq9pcn5ER2/wQxVThX6ARBjL3saMR5SSSD5pGyf5huU/ywbqTRpMWTpNgAtnLtR81OebBQRmInHQZWU2dsSg==',
  'stb-vorbis': 'Ie2aMUt/su9FkfDefNy0Zmbx1U3/UO8MQU0vpdPfrymgGL4DaWXt17aT6KX7ZjrpLHicij4x+e3pTtGQEP3duw==',
  'fflate': 'tbZNuJrLwGUp3zshBtdy4W+ORxZuIh8a5ilyIEQDC5rY1f3U20JMry0Ll3WBzU58EZKsEuJFXhb5gwv8CsPvgA==',
  'three': 'GaivmqgAanchd5Jcw3qV2BY6HwWjkJsYDIuG7MHFNAiVFqrJJjgUtZR+wfCNNIfoWb7pFGcI5nywzfeyvCamYg==',
  'sherpa-onnx-darwin-arm64': 's4NckU2HXB+cdWVELMnSGcTEzPUXB4lHGipESIuCWnUdsLWE68YmGuxczykgaWqci5uHFp2Szd19YRcjsSAv4Q==',
  'sherpa-onnx-darwin-x64': '5xy7EAeHETMxumpvH9XVNCu6ObK9SuSdqgYUoU73Ov3POAh7VM0axUGjPrfenRrdfkoomcs2jaTg48NvHama1Q==',
  'sherpa-onnx-linux-arm64': 'iou2bxfwlEhQ+mx5D44dBL3RtpkZGdPmpFUrNEy2wORZRVJHZKSI4o+GyafWw/IkCpRF9eCGGZtFM0K1Nx6eMA==',
  'sherpa-onnx-linux-x64': 'jN2ZD8zg7WNLJtE9+qBytyQ6okyppEEfnjOZYE2dRQL1fLlfCwpA94y2W1RoF99dI6KxYHanvWILIqs0jsRSBQ==',
  'sherpa-onnx-win-arm64': 'kYLuNMj2Gl+smZhqwrxeVa1t+TyM4Q/flcQ05aAWgt9xZp82augzRZCOozrROZ+Ez/z4teI1d92KmNp5tB/lww==',
  'sherpa-onnx-win-ia32': 'Iv1TkWJw1VAtI8+9mPHvzRFLJiwOnhL+qXlTfvyf/vcbx96saGWGoWD4yiQF/q4OZMg10JZXAtgZsKGFib8Wig==',
  'sherpa-onnx-win-x64': 'Lf1A2KpglbuiGpGDZYmZmsCmo52VzpKJD/3UU2ZGbva1vx2SdrOy6regSTJEJ5+qLS+eyJTYZ6O78gwWNFPR3g==',
  '@fontsource-variable/bricolage-grotesque': 'anH/jB2zlIkEzkBE07wU9T3EwfdQudh3GYjXM2DByU2auQXc/zYytE9rl4rl8hiA/tp060EgmiDY1SodbKJQDg==',
  '@fontsource-variable/cairo': 'djTU1bB8xemupVyVKRxrdzp0YGd4jeCdPOD5hs2Syy1FpFxv/E4ZfzvUERL0rU2uMl4RacORouzmZzafhsKY9g==',
  '@fontsource-variable/el-messiri': '4i0DuS9N73EZ0NTECEvL/iT5K0CjG00rCxUc2lG6pNdOxBYRCoRVsDRjTpefyYxZy/v+9iNbC/jmzVhzFU3a2g==',
  '@fontsource-variable/fraunces': 'XPrCYBSld7FrpOBTETVF52TcdmHpbs0b69ICQTBhzjuGeNMEVECN1BKXeilAOpjdsMXPYdIxzzFq9/4ohxyI4w==',
  '@fontsource/amiri': 'LY447gskiKr+aOMyewjcTxNZ+5/7O89lCmjr3cCs5+3sa7QRre8nhumtCdziHVlZwdqGWR/1gqedd2eiIe3XWw==',
};
const NATIVE = `sherpa-onnx-${SYSTEM.replace('win32', 'win')}`;
// Three parts come from npm: [name@version to ask for], and what must be there afterwards.
const NPM = {
  programs: {what: 'programs that run the checker and the instruments', mb: 14, ask: ['sherpa-onnx-node@2.0.4', 'spessasynth_core@4.4.16', 'stb-vorbis@0.0.8'], holds: ['sherpa-onnx-node', 'spessasynth_core', 'stb-vorbis', 'fflate', NATIVE]},
  fonts: {what: 'fonts', mb: 4, ask: [...new Set(Object.values(FONTS).map(([name, version]) => `${name}@${version}`))], holds: [...new Set(Object.values(FONTS).map((x) => x[0]))]},
  drawing: {what: '3D drawing library (three@0.188.0)', mb: 19, ask: ['three@0.188.0'], holds: ['three']},
};

export const file = (part, name = '') => path.join(HOME, FILES[part].dir, name);
export const speaker = () => file('speaker', FILES.speaker.holds[0]);
export const singer = () => file('singer', FILES.singer.holds[0]);
export const noSinging = SONG_BUILD ? null : `Singing is not possible on this computer (${SYSTEM}): the song maker runs only on a Mac with an Apple chip, or on Windows. Make the film without singing, with the usual voice and music.`;
export const photographer = () => file('photoMaker', FILES.photoMaker.holds[0]);
export const noPhotos = noPhotosOn(SYSTEM, os.release(), os.totalmem());
const once = {};
export const keep = (name, make) => (once[name] ??= make());
export const sherpa = () => keep('sherpa', () => createRequire(path.join(HOME, 'package.json'))('sherpa-onnx-node'));
const say = (text) => console.log(text);
const size = (mb) => (mb < 1000 ? `${mb} MB` : `${(mb / 1000).toFixed(1)} GB`);
// Runs a program without holding up this one: a held-up script does not notice that a server closed its connection.
const run = (name, args, cwd) => new Promise((done) => {
  const child = spawn(name, args, {cwd, stdio: ['ignore', 'ignore', 'pipe']});
  let told = '';
  child.stderr.on('data', (x) => { told += x; });
  child.on('error', (error) => done({error}));
  child.on('close', (status) => done({status, told: told.trim()}));
});

// Which packages of a part have not the pinned fingerprint; null when one is not there at all.
function wrongPackages({holds}) {
  let got;
  try { got = JSON.parse(fs.readFileSync(path.join(HOME, 'node_modules', '.package-lock.json'), 'utf8')).packages; } catch { return null; }
  if (!holds.every((x) => got[`node_modules/${x}`] && fs.existsSync(path.join(HOME, 'node_modules', x, 'package.json')))) return null;
  return holds.filter((x) => got[`node_modules/${x}`].integrity !== `sha512-${PACKAGES[x]}`);
}

// Where the two files of the drawing library are; null while they are not here with the right fingerprint.
export const drawing = () => wrongPackages(NPM.drawing)?.length === 0 ? path.join(HOME, 'node_modules', 'three', 'build') : null;

// What a job needs, as [id, what it is, MB, is it here]. Without spoken words: no voice and no checker.
// Sung: the song maker and the checker; the song brings its own voice and band. With made photos: the photo maker too.
export function parts(spoken = true, sung = false, photos = false) {
  const files = [...(sung ? ['checker', 'singer', 'songWords', 'songSings', 'songSound'] : [...(spoken ? ['voice', 'speaker', 'checker'] : []), 'instruments']), ...(photos ? PHOTO_PARTS : [])].map((id) => [id, FILES[id].what, FILES[id].mb, FILES[id].holds.every((x) => fs.existsSync(file(id, x)))]);
  return [...Object.entries(NPM).map(([id, p]) => [id, p.what, p.mb, wrongPackages(p)?.length === 0]), ...files];
}
// The languages the checker knows; asked for another one, it ends the whole program.
const HEARS = 'af am ar as az ba be bg bn bo br bs ca cs cy da de el en es et eu fa fi fo fr gl gu ha haw he hi hr ht hu hy id is it ja jw ka kk km kn ko la lb ln lo lt lv mg mi mk ml mn mr ms mt my ne nl nn no oc pa pl ps pt ro ru sa sd si sk sl sn so sq sr su sv sw ta te tg th tk tl tr tt uk ur uz vi yi yo yue zh'.split(' ');
export const canHear = (lang) => HEARS.includes(lang) && parts().every(([id, , , here]) => here || !['programs', 'checker'].includes(id));
export const hasFfmpeg = () => ['ffmpeg', 'ffprobe'].every((x) => spawnSync(x, ['-version'], {stdio: 'ignore'}).status === 0);

function check(spoken, sung, photos) {
  const all = parts(spoken, sung, photos), left = all.filter((x) => !x[3]), ffmpeg = hasFfmpeg();
  for (const [, what, mb, here] of all) say(`${here ? 'here   ' : 'missing'}  ${what}, ${size(mb)}`);
  say(ffmpeg ? 'here     ffmpeg' : 'missing  ffmpeg (not fetched by this script: install it the usual way for this computer)');
  say(`still to download: ${size(left.reduce((sum, x) => sum + x[2], 0))}, into ${HOME}`);
  return left.length || !ffmpeg ? 1 : 0;
}

async function fingerprint(name) {
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(name)) hash.update(chunk);
  return hash.digest('hex');
}

// Brings one file to `to`. It has another name until all of it is here and its fingerprint is right.
async function download({what, mb, url, sha}, to) {
  // A whole file that waits here, from a run that stopped while unpacking, is used again.
  const part = `${to}.part`, waiting = fs.existsSync(to);
  if (!waiting) {
    say(`fetching ${what}, ${size(mb)}`);
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`the address answered ${answer.status}: ${url}`);
    const bytes = +answer.headers.get('content-length') || mb * 1e6;
    let got = 0, shown = 0;
    const count = new Transform({transform(chunk, _, next) {
      got += chunk.length;
      if (shown < 75 && got / bytes * 100 >= shown + 25) { shown += 25; say(`  ${shown}%`); }
      next(null, chunk);
    }});
    try { await pipeline(Readable.fromWeb(answer.body), count, fs.createWriteStream(part)); } catch (e) { fs.rmSync(part, {force: true}); throw e; }
  }
  const seen = await fingerprint(waiting ? to : part);
  if (seen !== sha) {
    fs.rmSync(waiting ? to : part);
    throw new Error(`${path.basename(to)} has the wrong fingerprint, so it was deleted (expected ${sha}, got ${seen})`);
  }
  if (!waiting) fs.renameSync(part, to);
}

async function getFile(id) {
  const f = FILES[id], place = file(id);
  if (!f.url) throw new Error(`there is no ready program for this computer (${SYSTEM})`);
  if (!/\.(tar\.\w+|zip)$/.test(f.url)) return download(f, place);
  const archive = path.join(HOME, path.basename(f.url)), box = path.join(HOME, `${id}.unpack`);
  await download(f, archive);
  fs.rmSync(box, {recursive: true, force: true});
  fs.mkdirSync(box);
  // Names without a drive letter: some versions of tar read "C:\..." as the name of another computer. Windows' own tar also opens zip files.
  const tar = await run(process.platform === 'win32' ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar', [...(f.skip ?? []).flatMap((x) => ['--exclude', x]), '-xf', path.join('..', path.basename(archive))], box);
  if (tar.error) throw new Error('this computer has no "tar" program, which unpacks the download. Mac, Linux and Windows 10 or later normally have one');
  if (tar.status !== 0) throw new Error(`tar could not unpack ${path.basename(archive)} (on Linux it also needs the bzip2 package): ${tar.told.split('\n').pop()}`);
  // Some archives hold one folder, others the files themselves.
  const [first, ...more] = fs.readdirSync(box), from = !more.length && fs.statSync(path.join(box, first)).isDirectory() ? path.join(box, first) : box;
  if (!f.holds.every((x) => fs.existsSync(path.join(from, x)))) throw new Error(`${path.basename(archive)} does not hold ${f.holds.join(', ')}`);
  fs.rmSync(place, {recursive: true, force: true});
  fs.renameSync(from, place);
  fs.rmSync(box, {recursive: true, force: true});
  fs.rmSync(archive);
}

async function getPackages(part) {
  say(`fetching ${part.what}, ${part.mb} MB`);
  // Node does not start npm.cmd without a shell, so on Windows this Node runs npm's own script.
  const [name, first] = process.platform === 'win32' ? [process.execPath, [path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')]] : ['npm', []];
  // The real folder: through a link (a cache kept on another disk) npm writes its list with other names, and nothing is found in it.
  const real = fs.realpathSync(HOME);
  const npm = await run(name, [...first, 'i', '--prefix', real, '--ignore-scripts', '--no-audit', '--no-fund', '--save-exact', ...part.ask], real);
  if (npm.error || npm.status !== 0) throw new Error(`npm could not install them: ${(npm.error?.message ?? npm.told).split('\n').slice(0, 3).join(' ')}`);
  const wrong = wrongPackages(part);
  if (wrong === null) throw new Error(part === NPM.programs ? `there is no ready program for this computer (${NATIVE})` : 'npm left some of them out');
  if (wrong.length) { for (const x of wrong) fs.rmSync(path.join(HOME, 'node_modules', x), {recursive: true, force: true}); throw new Error(`wrong fingerprint, so they were deleted: ${wrong.join(', ')}`); }
}

async function get(spoken, sung, photos) {
  fs.mkdirSync(HOME, {recursive: true});
  let failed = false;
  for (const [id, what, , here] of parts(spoken, sung, photos)) {
    if (here) continue;
    try { await (NPM[id] ? getPackages(NPM[id]) : getFile(id)); say(`ready: ${what}`); }
    catch (e) { failed = true; say(`failed: ${what}: ${e.cause?.message || e.message}. Run the same command to try again.`); }
  }
  return check(spoken, sung, photos) || failed ? 1 : 0;
}

// Prints the font files a page needs for a language, one on each line. Arabic files hold no Latin letters or digits: ask again without --lang.
function font(name, lang) {
  const [pack, , ending] = FONTS[name], base = pack.split('/')[1], at = (letters) => path.join(HOME, 'node_modules', pack, 'files', `${base}-${letters}-${ending}.woff2`);
  if (wrongPackages(NPM.fonts)?.length !== 0) { say(`The fonts are not here yet. This fetches them: node "${process.argv[1]}" get --silent`); return 1; }
  const need = lang === 'ar' ? ['arabic'] : ['latin', ...(SECOND[lang] ? [SECOND[lang]] : [])];
  if (NO_LETTERS.includes(lang) || !need.every((x) => fs.existsSync(at(x)))) {
    say(`${name} has no letters for ${nameOf(lang)}${lang === 'ar' ? '; use cairo, amiri or el-messiri' : NO_LETTERS.includes(lang) ? ', and neither has any other font here; use a font of this computer' : ''}.`);
    return 2;
  }
  need.forEach((x) => say(at(x)));
  return 0;
}

export const isMain = (url) => !!process.argv[1] && url === pathToFileURL(fs.realpathSync(process.argv[1])).href;
if (isMain(import.meta.url)) {
  const [what, ...rest] = process.argv.slice(2), name = what === 'font' ? rest.shift() : null, only = !name && ['--silent', '--song', '--photos'].includes(rest[0]) ? rest[0] : null, [flag, given = 'en'] = only ? rest.slice(1) : rest, lang = given.toLowerCase().split('-')[0];
  if (!['check', 'get', 'font'].includes(what) || (what === 'font' && !Object.hasOwn(FONTS, name ?? '')) || (flag && (flag !== '--lang' || what !== 'font')) || !WRITTEN.includes(lang)) {
    say(`use: setup.mjs check|get [--silent|--song|--photos], or setup.mjs font NAME [--lang ar]\nfonts: ${Object.keys(FONTS).join(' ')}\nlanguages of the fonts: ${WRITTEN.join(' ')}`);
    process.exit(2);
  }
  if (only === '--song' && noSinging) { say(noSinging); process.exit(1); }
  if (only === '--photos' && noPhotos) { say(noPhotos); process.exit(1); }
  // Size, licence and address come before anything is fetched.
  if (only === '--photos') say(`The photo maker makes still photos of people who do not exist, on this computer: free, no account, no key. ${size(PHOTO_PARTS.reduce((sum, x) => sum + FILES[x].mb, 0))}; licences: MIT (its program) and Apache 2.0 (its models); from https://github.com/leejet/stable-diffusion.cpp and https://huggingface.co (Z-Image-Turbo, Qwen3).${process.platform === 'win32' ? ' Nobody has tried it on Windows yet, and it may be very slow there.' : ''}`);
  process.exit(what === 'font' ? font(name, lang) : await (what === 'get' ? get : check)(only !== '--silent', only === '--song', only === '--photos'));
}
