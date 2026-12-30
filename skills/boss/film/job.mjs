// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// The parts of the film kit that need no sound: reads a job, places its lines, times its words, reads notes. Not run by itself.

// A mistake in the job file: its message is one plain sentence for the person who wrote it.
export class BadJob extends Error {}
const bad = (text) => { throw new BadJob(text); };

export const MOODS = ['calm', 'bright', 'bold', 'tender'];
export const nameOf = (lang) => new Intl.DisplayNames('en', {type: 'language'}).of(lang);
const SEMITONES = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
const semitone = (name) => (SEMITONES[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0) + 12) % 12;
export const midi = (note) => { const m = /^([A-G][#b]?)(-?\d)$/.exec(note); return m ? SEMITONES[m[1][0]] + (m[1][1] === '#' ? 1 : m[1][1] === 'b' ? -1 : 0) + 12 * (+m[2] + 1) : null; };

// "D major" gives {root: 2, scale: [0, 2, 4, …]}.
export function readKey(text, field = 'key') {
  const m = /^([A-G][#b]?) (major|minor)$/.exec(text);
  return m ? {root: semitone(m[1]), scale: m[2] === 'major' ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10]} : bad(`"${field}" must look like "D major" or "F# minor", not ${JSON.stringify(text)}.`);
}

// "D3+A3:2 F#4 -:1" gives [{beat, beats, keys}]: + joins notes, :2 is the length in beats (kept until it changes), - is a rest.
export function readNotes(text, field = 'notes') {
  const out = [];
  let beat = 0, beats = 1;
  for (const token of String(text).trim().split(/\s+/)) {
    const [names, length] = token.split(':'), keys = names === '-' ? [] : names.split('+').map(midi);
    if (length !== undefined) beats = +length;
    if (!(beats > 0) || keys.some((k) => k === null || k < 12 || k > 120)) bad(`"${field}" has "${token}"; a note looks like F#4, F#4:2 for two beats, D3+A3 for two notes at once, or - for a rest.`);
    if (keys.length) out.push({beat, beats, keys});
    beat += beats;
  }
  return out.length ? out : bad(`"${field}" has no note in it.`);
}

const FIELDS = {
  job: ['lang', 'seconds', 'spoken', 'recording', 'voice', 'mood', 'pace', 'oneTake', 'names', 'lines', 'music', 'effects'],
  line: ['text', 'at', 'say'], music: ['tempo', 'key', 'parts'], part: ['instrument', 'notes', 'at', 'loudness', 'seconds'], effect: ['name', 'at', 'pan', 'level', 'seconds'],
  song: ['lang', 'seconds', 'verse', 'chorus', 'verse2', 'style', 'names', 'skip'],
};
const known = (x, kind, where) => {
  if (!x || typeof x !== 'object' || Array.isArray(x)) bad(`${where} must be written as {…} with these fields: ${FIELDS[kind].join(', ')}.`);
  for (const k of Object.keys(x)) if (!FIELDS[kind].includes(k)) bad(`${where} has a field "${k}" that is not known; the fields are ${FIELDS[kind].join(', ')}.`);
};
const number = (v, field, low, high, needed) => {
  if (v === undefined && !needed) return;
  if (typeof v !== 'number' || !(v >= low && v <= high)) bad(`"${field}" must be a number from ${low} to ${high}, not ${JSON.stringify(v) ?? 'left out'}.`);
};
// These words reach the voice, which speaks any other script aloud, and ends its description at a bracket.
const words = (v, field, example, most = 200) => { if (v !== undefined && (typeof v !== 'string' || !/^[ -'*-~]*[a-z][ -'*-~]*$/i.test(v) || v.length > most)) bad(`"${field}" must be a few plain words in English without brackets, such as "${example}".`); };
const list = (v, field) => (v === undefined ? [] : Array.isArray(v) ? v : bad(`"${field}" must be a list in [ ].`));

// Checks a job and fills in what was left out. `languages` and `effects` are the known names.
export function readJob(text, languages, effects) {
  let job;
  try { job = JSON.parse(text); } catch (e) { bad(`The file is not valid JSON: ${e.message}.`); }
  const own = job?.recording !== undefined, orRead = 'Or let a person read the lines and name the sound file in "recording".';
  if (!own && /^ar\b/i.test(job?.lang) && !languages.includes('ar') && job.spoken !== false && job.lines?.length) bad('The Arabic voice is not ready yet: make the film in English, or put "spoken": false for Arabic words on screen with music. ' + orRead);
  known(job, 'job', 'The job');
  const lang = typeof job.lang === 'string' ? job.lang.toLowerCase().split('-')[0] : '';
  if (!/^[a-z]{2,3}$/.test(lang) || nameOf(lang) === lang) bad(`"lang" must be the short name of a language, such as "en" or "ar", not ${JSON.stringify(job.lang) ?? 'left out'}.`);
  const spoken = job.spoken !== false && list(job.lines, 'lines').length > 0, silent = 'put "spoken": false for words on screen with music';
  if (spoken && !own && !languages.includes(lang)) bad(`Boss speaks only English for now, not ${nameOf(lang)}, so make the film in English, or ${silent}. ${orRead}`);
  if (job.oneTake !== undefined && typeof job.oneTake !== 'boolean') bad('"oneTake" must be true (all lines in one flow, the usual way) or false (each line by itself).');
  if (job.spoken !== undefined && typeof job.spoken !== 'boolean') bad('"spoken" must be true (a voice reads the lines, the usual way) or false (the lines are words on screen only).');
  number(job.seconds, 'seconds', 5, 120, true);
  words(job.voice, 'voice', 'A cheerful young British woman'); words(job.mood, 'mood', 'calm and warm'); words(job.pace, 'pace', 'slow and unhurried');
  const {seconds} = job, lines = list(job.lines, 'lines'), names = list(job.names, 'names');
  if (names.some((n) => typeof n !== 'string' || !n.trim())) bad('"names" must be a list of words in quotes.');
  if (own) {
    const files = [job.recording].flat();
    if (!files.length || files.some((x) => typeof x !== 'string' || !x.trim())) bad('"recording" must be the path of a sound file with all lines, or a list with one file for each line.');
    if (job.spoken === false) bad('"recording" is a voice, so take out "spoken": false.');
    if (!lines.length) bad('"recording" needs "lines" with the words that are read in it.');
    if (Array.isArray(job.recording) && files.length !== lines.length) bad(`"recording" lists ${files.length} file${files.length > 1 ? 's' : ''}, but the film has ${lines.length} line${lines.length > 1 ? 's' : ''}: give one file for each line, in their order.`);
  }
  let last = -1;
  lines.forEach((line, i) => {
    const where = `lines[${i}]`;
    known(line, 'line', where);
    if (typeof line.text !== 'string' || !/[\p{L}\p{N}]/u.test(line.text)) bad(`"${where}.text" must hold the words of the line.`);
    if (line.say !== undefined && (typeof line.say !== 'string' || !/[\p{L}\p{N}]/u.test(line.say))) bad(`"${where}.say" must hold the spelling for the voice, or be left out.`);
    number(line.at, `${where}.at`, 0, seconds);
    if (line.at !== undefined) { if (line.at <= last) bad(`"${where}.at" is ${line.at}, but an earlier line starts at ${last}; put the lines in the order they are spoken.`); last = line.at; }
  });
  let {music} = job;
  if (typeof music === 'object') {
    known(music, 'music', '"music"');
    number(music.tempo, 'music.tempo', 30, 240, true);
    readKey(music.key, 'music.key');
    if (!list(music.parts, 'music.parts').length) bad('"music.parts" needs at least one part.');
    music = {...music, parts: music.parts.map((part, i) => {
      const where = `music.parts[${i}]`;
      known(part, 'part', where);
      if (typeof part.instrument !== 'string' || !part.instrument.trim()) bad(`"${where}.instrument" must name an instrument, such as "piano".`);
      number(part.at, `${where}.at`, 0, seconds); number(part.loudness, `${where}.loudness`, 1, 100); number(part.seconds, `${where}.seconds`, 0.05, seconds);
      return {at: 0, loudness: 60, ...part, notes: readNotes(part.notes ?? '', `${where}.notes`)};
    })};
  } else if (music !== undefined && (typeof music !== 'string' || !music.trim())) bad('"music" must be the path of a sound file, or {tempo, key, parts}, or be left out.');
  const sounds = list(job.effects, 'effects');
  sounds.forEach((e, i) => {
    const where = `effects[${i}]`;
    known(e, 'effect', where);
    if (!effects.includes(e.name)) bad(`"${where}.name" must be one of ${effects.join(', ')}, not ${JSON.stringify(e.name) ?? 'left out'}.`);
    number(e.at, `${where}.at`, 0, seconds, true); number(e.pan, `${where}.pan`, -1, 1); number(e.level, `${where}.level`, -30, 12); number(e.seconds, `${where}.seconds`, 0.3, seconds);
  });
  return {...job, spoken: job.spoken !== false, lang, seconds, lines, names, mood: job.mood ?? 'calm', manner: [job.mood, job.pace].filter(Boolean), music, effects: sounds};
}

// Checks a song file: {lang, seconds, verse, chorus, verse2?, style?, names?, skip?}. `bar` is how long one line is sung. One part, a verse or a
// chorus, is what the film gets, so each of them must fit the film and none may leave it silent for long.
const SPARE = 1, QUIET = 6;
export function readSong(text, bar) {
  let song;
  try { song = JSON.parse(text); } catch (e) { bad(`The file is not valid JSON: ${e.message}.`); }
  known(song, 'song', 'The song');
  const lang = typeof song.lang === 'string' ? song.lang.toLowerCase().split('-')[0] : '';
  if (lang !== 'en') bad(`Boss sings only in English for now, so "lang" must be "en", not ${JSON.stringify(song.lang) ?? 'left out'}; for another language make the film without singing.`);
  number(song.seconds, 'seconds', 6, 60, true); words(song.style, 'style', 'Jolly pub song, warm male singer, accordion and claps', 400);
  const names = list(song.names, 'names'), skip = list(song.skip, 'skip'), parts = ['verse', 'chorus', 'verse2'].filter((x) => x !== 'verse2' || song.verse2 !== undefined);
  if (names.some((n) => typeof n !== 'string' || !n.trim())) bad('"names" must be a list of words in quotes.');
  if (skip.some((n) => !Number.isInteger(n))) bad('"skip" must be a list of the numbers of tries to leave out, such as [7].');
  for (const part of parts) {
    const lines = list(song[part], part);
    if (lines.length < 2 || lines.length > 8) bad(`"${part}" must be a list of 2 to 8 lines, not ${lines.length}.`);
    lines.forEach((line, i) => {
      const where = `${part}[${i}]`;
      if (typeof line !== 'string' || !/[a-z]/i.test(line) || /[^ -~‘’“”…–—]|[[\]{}<>]/.test(line)) bad(`"${where}" must hold the words of one line, in English letters.`);
      if (/\d/.test(line)) bad(`"${where}" has a number in it; write it as it is sung, such as "seven".`);
      if (sungWords(line).length > 10) bad(`"${where}" has ${sungWords(line).length} words, but only about 10 can be sung in one line; make it shorter.`);
      if (!heardIn(line, [], names).lost.length) bad(`"${where}" holds only names, which the checker skips, so nothing could show that it is sung; add another word.`);
    });
    const long = lines.length * bar + SPARE;
    if (long > song.seconds) bad(`"${part}" takes about ${s(long)} to sing, but the film has ${s(song.seconds)}; use fewer lines or a longer film.`);
    if (song.seconds > long + QUIET) bad(`"${part}" takes only about ${s(long)} to sing, and the film gets one part of the song, so the rest of its ${s(song.seconds)} would be silent; use more lines or a shorter film.`);
  }
  return {lang, seconds: song.seconds, style: song.style, names, skip, parts: Object.fromEntries(parts.map((x) => [x, song[x].map((line) => line.trim())]))};
}

// A checker writes "5" where "five" was said, so numbers up to 99 are compared as words.
const SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const inWords = (text) => text.replace(/\d+/g, (d) => (d < 20 ? ` ${SMALL[+d]} ` : d < 100 ? ` ${TENS[Math.floor(d / 10) - 2]} ${d % 10 ? `${SMALL[d % 10]} ` : ''}` : d));
// The words of a line as they are compared.
export const sungWords = (text) => inWords(text).toLowerCase().replace(/[’‘']/g, '').match(/\p{L}+/gu) ?? [];
// Which words of a sung line are in what was heard, from several listenings: a word counts only in its order beside another word of the
// line, and with at most a fifth of its letters wrong. Gives {words, seen: how often each was heard, lost: the words never heard}. Names are left out.
export function heardIn(line, heard, names = []) {
  const skipped = names.flatMap(sungWords), all = sungWords(line).filter((w) => !skipped.includes(w)), seen = all.map(() => 0);
  const same = (a, b) => compare(a, b).wrong <= TOO_WRONG * a.length;
  for (const text of heard) {
    const got = sungWords(text), most = Array.from({length: all.length + 1}, () => Array(got.length + 1).fill(0)), found = [];
    for (let i = all.length - 1; i >= 0; i--) for (let j = got.length - 1; j >= 0; j--) most[i][j] = same(all[i], got[j]) ? 1 + most[i + 1][j + 1] : Math.max(most[i + 1][j], most[i][j + 1]);
    for (let i = 0, j = 0; i < all.length && j < got.length;) if (same(all[i], got[j])) { found.push(i++); j++; } else if (most[i + 1][j] >= most[i][j + 1]) i++; else j++;
    if (found.length > 1 || all.length === 1) for (const i of found) seen[i]++;
  }
  return {words: all, seen, lost: all.filter((_, i) => !seen[i])};
}

const LEAD = 0.4, GAP = 0.5, LEAST = 0.1;
const s = (x) => `${x.toFixed(1)} s`;
// Gives each line its start, from how long each is spoken and the pause the speaker made before it ([{len, at?, gap?}]). A line that does not fit is an error, never cut.
export function layout(lines, seconds) {
  const place = (gap) => {
    let free = 0;
    return lines.map(({len, at, gap: own = GAP}, i) => {
      const start = at ?? (i ? free + Math.min(gap, Math.max(0.35, own)) : LEAD);
      if (i && start < free + LEAST - 1e-6) bad(`Line ${i} takes ${s(lines[i - 1].len)}, which leaves less than ${LEAST} s before line ${i + 1} at ${s(start)}; shorten line ${i} or move line ${i + 1} to ${s(free + LEAST + 0.05)} or later.`);
      free = start + len;
      return start;
    });
  };
  if (!lines.length) return [];
  const last = lines.at(-1), tail = last.at === undefined ? 2 : 0.3, end = (starts) => starts.at(-1) + last.len;
  // Tight films get slightly shorter gaps before they are refused.
  for (const gap of [0.7, GAP, 0.4, 0.3]) { const starts = place(gap); if (end(starts) <= seconds - tail + 1e-6) return starts; }
  return bad(`The last line would end at ${s(end(place(0.3)))}, but in a film of ${s(seconds)} it must end by ${s(seconds - tail)}; use fewer words or a longer film.`);
}

// The words as shown on screen, with their punctuation. Chinese and Japanese write no spaces, so the system's word list splits them.
export function wordsOf(text, lang) {
  const pieces = ['zh', 'ja'].includes(lang) ? [...new Intl.Segmenter(lang, {granularity: 'word'}).segment(text)].map((x) => x.segment) : text.trim().split(/\s+/);
  const out = [];
  for (const p of pieces) if (/[\p{L}\p{N}]/u.test(p) || !out.length) out.push(p.trim()); else out[out.length - 1] += p.trim();
  return out;
}

// How long a line that nobody speaks stays on screen: its words at reading speed, and a second more. The system's word list
// counts them, as some scripts write no spaces.
export const readingTime = (text, lang) => [...new Intl.Segmenter(lang, {granularity: 'word'}).segment(text)].filter((x) => x.isWordLike).length / 2.3 + 1;
// Before a line with its own time, that second more may shrink: the words still stay for their reading.
export const silentLengths = (lines, lang) => lines.map((l, i) => {
  const long = readingTime(l.text, lang), room = (lines[i + 1]?.at ?? Infinity) - (l.at ?? NaN) - LEAST;
  return room < long ? Math.max(room, long - 1) : long;
});

// Estimates when each word starts: time is shared out by length, and where a comma or full stop stands, the longest pause in
// the voice near that place is used. The last word before a pause is always drawn out.
const FINAL = 2;
export function wordTimes(words, start, end, pauses = []) {
  const share = (group, a, b) => {
    const weight = group.map((w, i) => 1 + w.replace(/[^\p{L}\p{N}]/gu, '').length + (i === group.length - 1 ? FINAL : 0)), all = weight.reduce((x, y) => x + y, 0);
    let t = a;
    return group.map((text, i) => { const at = t; t += (b - a) * weight[i] / all; return {text, start: +at.toFixed(3)}; });
  };
  const rough = share(words, start, end), out = [];
  let from = 0, a = start;
  words.forEach((w, i) => {
    if (i === words.length - 1 || !/[.,;:!?…،؛؟。、，！？।]["'»”’)]*$/u.test(w)) return;
    const near = pauses.filter((p) => p[0] > a && Math.abs((p[0] + p[1]) / 2 - rough[i + 1].start) < 0.15 * (end - start)).sort((p, q) => q[1] - q[0] - p[1] + p[0])[0];
    if (!near) return;
    out.push(...share(words.slice(from, i + 1), a, near[0]));
    from = i + 1; a = near[1];
  });
  return [...out, ...share(words.slice(from), a, end)];
}

// The lines as one text for the voice program. It speaks each sentence that a space follows by itself, and only the first with the
// described voice: the others often came out as other people. Without those spaces it is one take by one speaker. A bracket would
// start a new description.
export const asOneText = (lines) => lines.map((x) => x.replace(/[()[\]{}<>]/g, ' ').replace(/\s+/g, ' ').trim()).map((x) => (/[.!?…؟]["'»”’]*$/u.test(x) ? x : `${x}.`)).join('').replace(/([.!?…؟]["'»”’]*) (?!\p{Ll})/gu, '$1');

// What the voice program is told about the speaker. It reads aloud what follows a full stop there, so sentence ends become commas.
export const describe = (some) => some.join(', ').replace(/[\s,]*[.!?]+[\s,]*/g, ', ').replace(/^, |, $/g, '');

// The short last sound of a line that comes after a long silence, as [from, to, silence before it], or null: it may be a click,
// a breath or a word nobody wrote. Takes what span.mjs gives; a real short last word can look the same, so it is only a sign.
export function strayEnd({off, pauses}) {
  const gap = pauses.filter(([a, b]) => b - a >= 0.35 - 1e-6).at(-1);
  return gap && off > gap[1] && off - gap[1] <= 0.18 + 1e-6 ? [gap[1], off, gap[1] - gap[0]] : null;
}

// How long a line takes to say, in letters; a digit is said as a word.
const weigh = (line) => 3 + plain(line).length + 3 * (line.match(/\p{N}/gu)?.length ?? 0);
// The lines that are far shorter or longer than the others of the take make likely, from how long each was spoken.
export function oddLines(lines, lens) {
  const rate = lens.map((len, i) => len / weigh(lines[i]));
  return rate.flatMap((r, i) => { const rest = rate.filter((_, k) => k !== i).sort((a, b) => a - b), usual = rest[rest.length >> 1] ?? r; return r < 0.02 || r < 0.45 * usual || r > 3.5 * usual ? [i] : []; });
}

// The lines that are not in what was heard of a whole take: without them the script fits it better by nearly all their letters.
// Measured: 0.8 or more for a line that was left out, at most 0.3 for one that was only misheard. Nothing is said when no line fits.
export function lostLines(lines, heard, names = []) {
  const wrong = (some) => compare(some.join(' '), heard, names).wrong, all = wrong(lines);
  const lost = lines.map((line, i) => { const {letters} = compare(line, '', names); return letters ? (all - wrong(lines.filter((_, k) => k !== i))) / letters : 0; });
  return lines.length > 1 && lost.some((x, i) => x < 0.5 && compare(lines[i], '', names).letters) ? lost.flatMap((x, i) => (x >= 0.85 ? [i] : [])) : [];
}

// Finds the pauses that part the lines of one take: [[from, to], …], one fewer than the lines, or null. Long pauses are
// preferred, and lines whose lengths go with their number of letters.
export function cutLines(lines, on, off, pauses) {
  if (lines.length === 1) return [];
  const weight = lines.map(weigh), all = weight.reduce((a, b) => a + b, 0), odd = (len, i) => (len <= 0.1 ? Infinity : Math.log(len / ((off - on) * weight[i] / all)) ** 2);
  let ways = pauses.map((p) => ({cost: odd(p[0] - on, 0) - 3 * Math.min(0.6, p[1] - p[0]), cuts: [p]}));
  for (let i = 1; i < lines.length - 1; i++) ways = pauses.map((p) => ways.filter((w) => w.cuts.at(-1)[1] < p[0]).map((w) => ({cost: w.cost + odd(p[0] - w.cuts.at(-1)[1], i) - 3 * Math.min(0.6, p[1] - p[0]), cuts: [...w.cuts, p]})).sort((a, b) => a.cost - b.cost)[0]).filter(Boolean);
  const [found] = ways.map((w) => ({cost: w.cost + odd(off - w.cuts.at(-1)[1], lines.length - 1), cuts: w.cuts})).sort((a, b) => a.cost - b.cost);
  return found && found.cost < Infinity ? found.cuts : null;
}

// Finds the lines in a person's recording from its pauses: [[from, to], …], or null when it is not certain. The pauses between lines must
// last a second or more, and half as long again as any pause inside a line. A tap on the phone, alone in silence, is no part of a line.
export function recordedLines(count, {on, off, pauses}) {
  const quiet = [[-Infinity, on], ...pauses, [off, Infinity]], long = ([a, b]) => b - a;
  for (let i = 1; i < quiet.length;) if (quiet[i][0] - quiet[i - 1][1] < 0.12 && long(quiet[i]) >= 0.3 && long(quiet[i - 1]) >= 0.3) quiet.splice(i - 1, 2, [quiet[i - 1][0], quiet[i][1]]); else i++;
  const inner = quiet.slice(1, -1).sort((a, b) => long(b) - long(a)), cut = inner.slice(0, count - 1);
  if (quiet.length < 2 || cut.length < count - 1 || (cut.length && long(cut.at(-1)) < Math.max(1, 1.5 * (inner[count - 1] ? long(inner[count - 1]) : 0)))) return null;
  const parts = [quiet[0], ...cut.sort((a, b) => a[0] - b[0]), quiet.at(-1)];
  return parts.slice(1).map((p, i) => [parts[i][1], p[0]]);
}

// Letters only, so that marks, capitals and look-alike Arabic letters do not count as mistakes.
export const plain = (x) => x.normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\p{L}\p{M}\p{N}]/gu, '');
// How many letters of the script were heard wrong: {wrong, letters}. A name counts for nothing, whatever was heard in its place.
export function compare(script, heard, names = []) {
  let text = script;
  for (const n of [...names].sort((x, y) => y.length - x.length)) text = text.replaceAll(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'), '\u0001');
  const a = text.split('\u0001').flatMap((x, i) => [...(i ? ['\u0001'] : []), ...plain(inWords(x))]), b = [...plain(inWords(heard))], letters = a.filter((c) => c !== '\u0001').length;
  let row = b.map((_, j) => j + 1);
  row.unshift(0);
  for (const c of a) {
    const next = [c === '\u0001' ? row[0] : row[0] + 1];
    for (let j = 1; j <= b.length; j++) next[j] = c === '\u0001' ? Math.min(row[j], next[j - 1]) : Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (c === b[j - 1] ? 0 : 1));
    row = next;
  }
  return {wrong: letters ? row[b.length] : 0, letters};
}
export const TOO_WRONG = 0.2;

// Whether two grey pictures of one film show a movement. A slow logo changes few points but changes them clearly; a still picture, squeezed again, changes many a little.
export function moved(a, b) {
  let clear = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 24) clear++;
  return a.length > 0 && a.length === b.length && clear > a.length * 0.0005;
}
