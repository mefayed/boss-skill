// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Checks the parts of the film kit that need no sound and no download: placing lines, word times, notes, bad jobs, real clips and photos.
import { expect, test } from 'claude-code/testing'
import { asOneText, compare, cutLines, describe, heardIn, layout, lostLines, moved, oddLines, readJob, readNotes, readSong, readingTime, recordedLines, silentLengths, strayEnd, wordTimes, wordsOf } from './job.mjs'
import { noPhotosOn, readPhotos } from './photo-job.mjs'
import { cube, cuts, filmRate, fitOf, graph, hdrColour, idsOf, isFree, leastLengths, readFilm, slug, stamp, wordStyles } from './shots.mjs'
import './person.js'
import './stage.js'

const read = (job: unknown) => readJob(JSON.stringify(job), ['ar', 'en'], ['tap', 'birds'])
const near = (got: number[], want: number[]) => expect(got.map((x) => Math.round(x * 100) / 100)).toEqual(want)

test('FK1: lines without a time start at 0.4 s, half a second apart, and end 2 s before the film', () => {
  near(layout([{ len: 2 }, { len: 3 }, { len: 1 }], 20), [0.4, 2.9, 6.4])
  near(layout([{ len: 2 }, { len: 2, at: 5 }, { len: 1 }], 12), [0.4, 5, 7.5])
  near(layout([{ len: 2 }, { len: 2 }, { len: 2 }], 9.1), [0.4, 2.7, 5])
})

test('FK2: a line that does not fit is an error with the figures, never a cut tail', () => {
  expect(() => layout([{ len: 3, at: 1 }, { len: 1, at: 3.5 }], 10)).toThrow('Line 1 takes 3.0 s, which leaves less than 0.1 s before line 2 at 3.5 s')
  expect(() => layout([{ len: 5 }, { len: 5 }], 10)).toThrow('would end at 10.7 s, but in a film of 10.0 s it must end by 8.0 s')
})

test('FK3: words get times in order, and a comma takes the pause that is near it', () => {
  const words = wordsOf('Tonight, pick your loaf.', 'en')
  expect(words).toEqual(['Tonight,', 'pick', 'your', 'loaf.'])
  near(wordTimes(words, 1, 3, [[1.7, 2]]).map((x) => x.start), [1, 2, 2.29, 2.59])
  near(wordTimes(words, 1, 3, [[2.8, 2.9]]).map((x) => x.start), [1, 1.64, 2.04, 2.44])
  expect(wordsOf('今晚选好你的面包。', 'zh').at(-1)).toBe('面包。')
})

test('FK7: one take is cut into lines at the pauses that fit their lengths, not at a pause inside a line', () => {
  const lines = ['Tonight, pick your loaf.', 'Then go to sleep.', 'By morning, it is ready.']
  expect(cutLines(lines, 0, 5, [[0.5, 0.7], [1.6, 1.9], [2.9, 3.2], [3.7, 3.9]])).toEqual([[1.6, 1.9], [2.9, 3.2]])
  expect(cutLines(lines, 0, 5, [[1.6, 1.9]])).toBe(null)
  expect(cutLines(lines.slice(0, 1), 0, 5, [])).toEqual([])
})

test('FK8: the lines reach the voice as one text: no space after a sentence, and no bracket that would start another voice', () => {
  expect(asOneText(['Pick your  loaf', 'Is it warm? Yes (very).', 'Open at 7 a.m. every day!'])).toBe('Pick your loaf.Is it warm?Yes very .Open at 7 a.m. every day!')
  expect(asOneText(['تبي خبز حار؟', 'اطلبه الحين.'])).toBe('تبي خبز حار؟اطلبه الحين.')
})

test('FK9: a line that was skipped or dragged out is found by its length against the others', () => {
  const lines = ['Tonight, pick your loaf.', 'Then go to sleep.', 'By morning, it is ready.', 'Come and get it warm.']
  expect(oddLines(lines, [1.2, 0.8, 1.1, 1])).toEqual([])
  expect(oddLines(lines, [1.2, 0.12, 1.1, 1])).toEqual([1])
  expect(oddLines(lines, [1.2, 0.8, 4.4, 1])).toEqual([2])
  expect(oddLines(['We open at 7.', 'Then go to sleep.'], [1, 0.8])).toEqual([])
  expect(oddLines(['Then go to sleep.'], [0.1])).toEqual([0])
})

test('FK10: a line that is not in what was heard is found, a misheard one is not, and nothing is said when no line was understood', () => {
  const lines = ['Then go to sleep.', 'By morning, it is ready.', 'Come and get it warm.']
  expect(lostLines(lines, 'then go to sheep by morning it is ready come and get it worm')).toEqual([])
  expect(lostLines(lines, 'then go to sleep come and get it worm')).toEqual([1])
  expect(lostLines(lines, 'by morning it is ready come and get it warm', ['sleep'])).toEqual([0])
  expect(lostLines(lines, 'zzzz')).toEqual([])
})

test('FK11: vowel marks are no mistakes for the checker', () => {
  expect(compare('وْنَامْ مِرْتَاحْ.', 'ونام مرتاح')).toEqual({ wrong: 0, letters: 9 })
})

test('FK12: a film without a voice keeps its lines, up for their words at reading speed and a second more', () => {
  expect(read({ lang: 'en', seconds: 20, spoken: false, lines: [{ text: 'Hello.' }] })).toMatchObject({ spoken: false, lines: [{ text: 'Hello.' }] })
  expect(read({ lang: 'fr', seconds: 20, spoken: false, lines: [{ text: 'Bonjour.' }] })).toMatchObject({ lang: 'fr', spoken: false })
  expect(read({ lang: 'en', seconds: 20 })).toMatchObject({ spoken: true })
  near([readingTime('Tonight, pick your loaf.', 'en')], [2.74])
  near(silentLengths([{ text: 'Sleep well.', at: 4.1 }, { text: 'We stay awake.', at: 5.5 }, { text: 'Good morning.', at: 9 }], 'en'), [1.3, 2.3, 1.87])
  near(silentLengths([{ text: 'Sleep well.', at: 4.1 }, { text: 'We stay awake.', at: 4.3 }, { text: 'Good morning.' }], 'en'), [0.87, 2.3, 1.87])
})

test('FK4: notes, chords, lengths and rests are read', () => {
  expect(readNotes('C4+E4:2 - F#4:0.5')).toEqual([{ beat: 0, beats: 2, keys: [60, 64] }, { beat: 4, beats: 0.5, keys: [66] }])
  expect(() => readNotes('H4')).toThrow('"notes" has "H4"')
})

test('FK5: a bad job is one sentence that names the field', () => {
  const line = { text: 'Hello.' }
  for (const [job, part] of [
    [{ lang: 'xx', seconds: 20 }, '"lang" must be the short name of a language'],
    [{ lang: 'fr', seconds: 20, lines: [line] }, 'Boss speaks only English for now, not French, so make the film in English, or put "spoken": false for words on screen with music.'],
    [{ lang: 'en' }, '"seconds" must be a number from 5 to 120, not left out'],
    [{ lang: 'en', seconds: 20, lines: [{ text: '' }] }, '"lines[0].text" must hold the words'],
    [{ lang: 'en', seconds: 20, lines: [{ ...line, at: 4 }, { ...line, at: 2 }] }, '"lines[1].at" is 2, but an earlier line starts at 4'],
    [{ lang: 'en', seconds: 20, musik: 1 }, 'a field "musik" that is not known'],
    [{ lang: 'en', seconds: 20, mood: 7 }, '"mood" must be a few plain words'],
    [{ lang: 'en', seconds: 20, spoken: 'no' }, '"spoken" must be true'],
    [{ lang: 'en', seconds: 20, voice: 3 }, '"voice" must be a few plain words in English'],
    [{ lang: 'en', seconds: 20, voice: 'A man (old)' }, '"voice" must be a few plain words in English'],
    [{ lang: 'ar', seconds: 20, names: { Crumb: 'k r a m' } }, '"names" must be a list'],
    [{ lang: 'en', seconds: 20, pace: 'بطيء' }, '"pace" must be a few plain words in English'],
    [{ lang: 'en', seconds: 20, music: { tempo: 90, key: 'H major', parts: [] } }, '"music.key" must look like'],
    [{ lang: 'en', seconds: 20, effects: [{ name: 'boom', at: 1 }] }, '"effects[0].name" must be one of tap, birds'],
    [{ lang: 'en', seconds: 20, effects: [{ name: 'tap', at: 21 }] }, '"effects[0].at" must be a number from 0 to 20'],
  ] as const) expect(() => read(job)).toThrow(part)
  expect(() => readJob('{', ['en'], [])).toThrow('not valid JSON')
  expect(read({ lang: 'en-US', seconds: 20, lines: [line] })).toMatchObject({ lang: 'en', mood: 'calm', manner: [], effects: [] })
  expect(read({ lang: 'en', seconds: 20, mood: 'bright', pace: 'slow' })).toMatchObject({ mood: 'bright', manner: ['bright', 'slow'] })
  // Until an Arabic voice is plugged in, an Arabic film with a voice stops first of all, also a job from an older boss.
  for (const more of [{}, { voice: 'man', names: { Crumb: 'k r a m' } }, { shade: 'x' }]) expect(() => readJob(JSON.stringify({ lang: 'ar', seconds: 20, lines: [line], ...more }), ['en'], [])).toThrow('The Arabic voice is not ready yet: make the film in English, or put "spoken": false for Arabic words on screen with music.')
  expect(readJob(JSON.stringify({ lang: 'ar', seconds: 20, spoken: false, lines: [line] }), ['en'], [])).toMatchObject({ lang: 'ar', spoken: false })
})

test('FK6: marks and capitals are no mistakes, a name is skipped whatever was heard, a wrong word counts', () => {
  expect(compare('Tonight, pick your loaf.', 'tonight pick your loaf')).toEqual({ wrong: 0, letters: 19 })
  expect(compare('مرتاحًا.', 'مرتاحا')).toEqual({ wrong: 0, letters: 6 })
  expect(compare('Zyntro opens today.', 'Sin throw opens today', ['Zyntro'])).toEqual({ wrong: 0, letters: 10 })
  expect(compare('The red boat.', 'The bed boat.')).toEqual({ wrong: 1, letters: 10 })
  expect(compare("It's five, all twenty-four are warm.", "It's 5, all 24 are warm.").wrong).toBe(0)
  expect(compare('Back in 15 minutes.', 'back in fifteen minutes').wrong).toBe(0)
  expect(compare('Open at six.', 'Open at 7.').wrong).toBe(4)
})

test('FK13: what the voice is told about the speaker holds no sentence end, and a text without one stays as it is', () => {
  expect(describe(['A man. Deep voice.', 'calm.', 'slow'])).toBe('A man, Deep voice, calm, slow')
  expect(describe(['He is old!', 'Hi... there'])).toBe('He is old, Hi, there')
  const usual = 'A warm American man around forty, close to the microphone, relaxed, friendly and unhurried, with a smile'
  expect(describe([usual])).toBe(usual)
})

test('FK14: a short sound after a long silence at the end of a line is found, a long one or a short silence is not', () => {
  expect(strayEnd({ off: 1.81, pauses: [[0.5, 0.6], [0.98, 1.695]] })?.slice(0, 2)).toEqual([1.695, 1.81])
  expect(strayEnd({ off: 1.88, pauses: [[1.35, 1.7]] })?.slice(0, 2)).toEqual([1.7, 1.88])
  expect(strayEnd({ off: 1.89, pauses: [[1.35, 1.7]] })).toBe(null)
  expect(strayEnd({ off: 1.8, pauses: [[1.36, 1.7]] })).toBe(null)
  expect(strayEnd({ off: 1.8, pauses: [] })).toBe(null)
})

test('FK15: a sung word counts only when it was heard, in its order and beside another one', () => {
  const line = 'Five more minutes! (Five more what?)'
  expect(heardIn(line, ['5 more minutes, five more more', 'Five more minute']).lost).toEqual(['what'])
  expect(heardIn(line, ['what', 'Five more minutes five more what?']).lost).toEqual([])
  expect(heardIn(line, ['what', 'what']).seen).toEqual([0, 0, 0, 0, 0, 0])
  expect(heardIn('The bread will not bake', ['the bread will not wake']).lost).toEqual(['bake'])
  expect(heardIn('Come to Zyntro today', ['come to sin throw today'], ['Zyntro']).lost).toEqual([])
  expect(heardIn('The cat sat', []).lost).toEqual(['the', 'cat', 'sat'])
})

test('FK16: a song file is checked, and Arabic singing is refused in plain words', () => {
  const four = ['I fed the cat at nine', 'She said it was not fine', 'I fed her once again', 'She ate my sock by ten'], song = { lang: 'en', seconds: 17, verse: four, chorus: four }
  const sung = (x: unknown) => readSong(JSON.stringify(x), 4)
  expect(sung(song)).toEqual({ lang: 'en', seconds: 17, style: undefined, names: [], skip: [], parts: { verse: four, chorus: four } })
  expect(Object.keys(sung({ ...song, verse2: four }).parts)).toEqual(['verse', 'chorus', 'verse2'])
  for (const [change, part] of [
    [{ lang: 'ar' }, 'Boss sings only in English for now, so "lang" must be "en", not "ar"'],
    [{ lang: 'fr' }, 'Boss sings only in English for now'],
    [{ seconds: 16 }, '"verse" takes about 17.0 s to sing, but the film has 16.0 s'],
    [{ seconds: 30 }, 'the rest of its 30.0 s would be silent'],
    [{ chorus: ['One line'] }, '"chorus" must be a list of 2 to 8 lines, not 1'],
    [{ verse2: [...four.slice(1), 'I fed 2 cats'] }, '"verse2[3]" has a number in it'],
    [{ verse: [...four.slice(1), 'one two three four five six seven eight nine ten eleven'] }, 'has 11 words, but only about 10'],
    [{ verse: [...four.slice(1), '[Outro] bye bye'] }, 'in English letters'],
    [{ names: ['Bob'], verse: [...four.slice(1), 'Bob! (Bob!)'] }, 'holds only names'],
    [{ skip: ['7'] }, '"skip" must be a list of the numbers of tries'],
    [{ tune: 'x' }, 'a field "tune" that is not known'],
  ] as const) expect(() => sung({ ...song, ...change })).toThrow(part)
})

test('FK17: a cut is found to the moment, and quick movement is not taken for one', () => {
  const { jump } = (globalThis as unknown as { film: { jump: (from: number, to: number, see: (t: number) => number[], least: number) => number[] | null } }).film
  const cut = jump(1.546, 1.554, (t) => [t * 40, t < 1.55 ? 1 : 2], 1e-4)!
  expect(cut[0] < 1.55 && cut[1] >= 1.55 && cut[1] - cut[0] < 1e-5).toBe(true)
  expect(jump(1.55, 1.554, (t) => [t * 40, t < 1.55 ? 1 : 2], 1e-4)).toBe(null)
  expect(jump(2, 2.008, (t) => [t * 900, Math.sin(t * 80)], 1e-4)).toBe(null)
  expect(jump(2, 2.008, () => [3], 1e-4)).toBe(null)
})

test('FK36: a recording is cut only at pauses clearly longer than those inside lines, and a tap on the phone is no line', () => {
  const comma = [2, 2.7] as const, sound = { on: 0.5, off: 14, pauses: [[...comma], [4, 6], [9, 10.9]] }
  near(recordedLines(3, sound)!.flat(), [0.5, 4, 6, 9, 10.9, 14])
  near(recordedLines(1, sound)!.flat(), [0.5, 14])
  // One line too many or too few, a long comma, and pauses that are too short: not certain, so no cut.
  for (const [count, pauses] of [[4, sound.pauses], [2, sound.pauses], [3, [[2, 3.4], [4, 6], [9, 10.9]]], [3, [[4, 4.8], [9, 9.9]]], [2, []]] as const) expect(recordedLines(count, { ...sound, pauses })).toBe(null)
  near(recordedLines(2, { on: 0.1, off: 9.05, pauses: [[0.15, 1.5], [4, 5], [5.05, 6], [8, 9]] })!.flat(), [1.5, 4, 6, 8])
  expect(recordedLines(1, { on: 1, off: 1.05, pauses: [] })).toBe(null)
})

test('FK37: a job with a recording works in any language, and a mistake in it is one sentence', () => {
  const lines = [{ text: 'أهلا بكم.' }, { text: 'نراكم غدا.' }], job = { lang: 'ar', seconds: 20, lines, recording: 'me.m4a' }
  const own = (over: object = {}) => readJob(JSON.stringify({ ...job, ...over }), ['en'], [])
  expect(own({ mood: 'bright' })).toMatchObject({ lang: 'ar', spoken: true, recording: 'me.m4a', mood: 'bright' })
  expect(own({ lang: 'fr', recording: ['1.ogg', '2.mov'] })).toMatchObject({ lang: 'fr', recording: ['1.ogg', '2.mov'] })
  for (const [over, part] of [
    [{ recording: ['1.ogg'] }, '"recording" lists 1 file, but the film has 2 lines'], [{ recording: ['1.ogg', 2] }, '"recording" must be the path'], [{ recording: null }, '"recording" must be the path'], [{ recording: [] }, '"recording" must be the path'],
    [{ spoken: false }, 'take out "spoken": false'], [{ lines: [] }, '"recording" needs "lines"'], [{ recording: undefined }, 'name the sound file in "recording"'], [{ recording: undefined, lang: 'fr' }, 'name the sound file in "recording"'],
  ] as const) expect(() => own(over)).toThrow(part)
})

const film = (over: object = {}, lines = [{ text: 'We bake before you wake.' }, { text: 'Crumb, see you soon.' }]) => readFilm(JSON.stringify({ lang: 'en', seconds: 12, name: 'Crumb', lines, shots: [{ file: 'a.mov', line: 1 }, { file: 'b.jpg', line: 2 }], ...over }))

test('FK27: a job with shots is split in two, and a mistake in it is one sentence', () => {
  const got = film({ clipSound: true })
  expect(Object.keys(got.sound)).toEqual(['lang', 'seconds', 'lines'])
  expect([got.name, got.size, got.clipSound, got.shots.length]).toEqual(['Crumb', '1920x1080', true, 2])
  for (const [over, part] of [
    [{ shots: [] }, '"shots" must list'], [{ name: undefined }, '"name" must hold'], [{ name: 'Tern' }, 'must begin with the name "Tern"'], [{ size: '4k' }, '"size" must be'],
    [{ shots: [{ file: 'a.mov', line: 2 }] }, 'at least one for every line'], [{ shots: [{ file: 'a.mov', line: 1 }] }, 'Line 2 has no shot'], [{ shots: [{ file: 'a.mov', line: 3 }] }, 'from 1 to 2'],
    [{ shots: [{ file: 'a.txt', line: 1 }] }, 'not a kind of clip or photo'], [{ shots: [{ file: 'a.mov', line: 1, at: 2 }] }, 'a field "at"'], [{ shots: [{ file: 'a.mov', line: 1, keep: [50, 101] }] }, '.keep" must be'],
  ] as const) expect(() => film(over)).toThrow(part)
})

test('FK28: cuts come just before the lines, shots of one line share its time, and every picture is counted', () => {
  const shots = [{ line: 1 }, { line: 2 }, { line: 2 }]
  expect(cuts([{ start: 0.4 }, { start: 4.15 }], 10, shots, 30)).toEqual([{ start: 0, frames: 120 }, { start: 4, frames: 90 }, { start: 7, frames: 90 }])
  near(leastLengths([{ text: 'one two three four five six seven' }, { text: 'Crumb, today' }], [{ line: 1 }, { line: 2 }]), [2, 0.87])
  near(leastLengths([{ text: 'a', at: 1 }, { text: 'b', at: 5 }, { text: 'c' }], [{ line: 1 }, { line: 1 }]), [2, 2])
  expect([filmRate([29.97, 30.02, 60]), filmRate([59.9, 25, 25]), filmRate([])]).toEqual([30, 25, 30])
})

test('FK29: a shape that differs much is shown whole over its blur, and a photo moves', () => {
  expect([fitOf(1080, 1920, 1920, 1080), fitOf(4032, 3024, 1920, 1080), fitOf(1920, 1080, 1080, 1920), fitOf(1920, 1080, 1080, 1920, 'fill')]).toEqual(['whole', 'fill', 'whole', 'fill'])
  const at = { W: 1920, H: 1080, fps: 30, frames: 90 }, clip = graph({ w: 1080, h: 1920, hdr: 'hlg' }, { file: 'a.mov' }, at), photo = graph({ w: 4032, h: 2268 }, { file: 'a.jpg', keep: [20, 50] }, at)
  for (const part of ['fps=30,', 'lut3d=file=hlg.cube', 'gblur', 'out_color_matrix=bt709']) expect(clip).toContain(part)
  for (const part of ['scale=3840:2160', 'zoompan', 'd=90:s=1920x1080', 'iw*0.2-']) expect(photo).toContain(part)
  expect(photo.startsWith('scale') || photo.startsWith('split')).toBe(true)
})

test('FK30: HDR becomes ordinary colour: black stays black, its white stays near white, grey stays grey', () => {
  near(hdrColour('hlg', [0, 0, 0]), [0, 0, 0])
  // 75% HLG and 58% PQ are both the 203-nit white of HDR video.
  near(hdrColour('hlg', [0.75, 0.75, 0.75]), [0.97, 0.97, 0.97])
  near(hdrColour('pq', [0.5807, 0.5807, 0.5807]), [0.97, 0.97, 0.97])
  near(hdrColour('pq', [1, 1, 1]), [1, 1, 1])
  expect(cube('hlg', 2).split('\n').slice(0, 2)).toEqual(['LUT_3D_SIZE 2', '0.00000 0.00000 0.00000'])
})

test('FK31: the words sit low unless a shot says top, the last line carries the name, and a second is drawn as squares', () => {
  const styles = wordStyles([{}, {}], [{ line: 1, words: 'top' }, { line: 2 }], 'Crumb', '1080x1920')
  expect(wordStyles([{}, {}], [{ line: 1 }, { line: 1, words: 'top' }, { line: 2 }], 'Crumb', '1080x1920')).toEqual(styles)
  expect(styles.map((x) => [x.at[1], x.name])).toEqual([[9, undefined], [56, 'Crumb']])
  expect(stamp(1).split('drawbox').length - 1).toBe(9)
})

test('FK32: a person is drawn from plain settings, every pose number is a number, and two people share no name', () => {
  const { person } = globalThis as any, ann = person('ann', { soft: true, head: 'scarf', from: 100 }), bo = person('bo', { age: 'child', from: 120 })
  const look = ann.look({ at: [1, 0, 2], turn: 0.4, look: [0, 1.5, 5], smile: 1 })
  expect(Object.keys(look).length > 10 && Object.values(look).flat().every(Number.isFinite)).toBe(true)
  const names = (code: string) => [...code.matchAll(/\b(?:void|float|vec[234]|Mat)\s+(\w+)\s*\(/g)].map((m) => m[1])
  expect(names(ann.code).filter((x) => names(bo.code).includes(x))).toEqual([])
})

const shoot = (over: object = {}, one: object = {}) => readPhotos(JSON.stringify({ photos: [{ name: 'barista', text: 'A candid documentary photograph of a barista in a plain brown apron.', seeds: [11, 22], ...one }], ...over }))

test('FK33: a photo job gives one picture for each seed, wide unless it says upright', () => {
  const text = 'A candid documentary photograph of a barista in a plain brown apron.'
  expect(shoot()).toEqual({ size: [1280, 704], pictures: [{ file: 'barista-11.png', text, seed: 11 }, { file: 'barista-22.png', text, seed: 22 }] })
  expect(shoot({ size: '704x1280' }).size).toEqual([704, 1280])
})

test('FK34: a mistake in a photo job is one sentence, and what must not be in a photo is refused', () => {
  expect(() => readPhotos('{"photos": [')).toThrow('The file is not valid JSON')
  for (const [over, one, part] of [
    [{ size: '1920x1080' }, {}, '"size" must be "1280x704" (wide) or "704x1280" (upright), not "1920x1080"'], [{ photos: [] }, {}, '"photos" must list'], [{ photos: [null] }, {}, 'photos[0] must be written as {'], [{ image: 'me.jpg' }, {}, 'a field "image" that is not known'],
    [{}, { photo: 'me.jpg' }, 'a field "photo" that is not known'], [{}, { name: '../a' }, '"photos[0].name" must be a short file name'], [{}, { text: undefined }, '"photos[0].text" must say in English'], [{}, { text: ' ' }, '"photos[0].text" must say in English'], [{}, { text: 'رجل' }, 'must be in English'],
    [{}, { seeds: undefined }, '"photos[0].seeds" must list'], [{}, { seeds: [] }, '"photos[0].seeds" must list'], [{}, { seeds: [1.5] }, '"photos[0].seeds" must list'], [{}, { seeds: [-1] }, '"photos[0].seeds" must list'], [{}, { seeds: [7, 7] }, 'different whole numbers'],
    [{}, { text: 'A sign that says OPEN' }, 'writing or a brand'], [{}, { text: 'A cup with "Crumb" on it' }, 'writing or a brand'], [{}, { text: 'A famous actor' }, 'a real person'], [{}, { text: 'Two policemen' }, 'police or an army'], [{}, { text: 'A shirtless man' }, 'ordinary clothed people'],
  ] as const) expect(() => shoot(over, one)).toThrow(part)
  const p = { name: 'a', text: 'A brand new cup', seeds: [1] }
  expect(() => shoot({ photos: [p, p] })).toThrow('give each photo its own name')
  expect(shoot({ photos: [p] }).pictures.length).toBe(1)
})

test('FK35: a computer that cannot make photos is told so, with the two other ways', () => {
  const gb = 2 ** 30
  expect([noPhotosOn('darwin-arm64', '25.0.0', 8 * gb), noPhotosOn('win32-x64', '10.0.26100', 7.6 * gb)]).toEqual([null, null])
  for (const [system, release, memory, why] of [
    ['darwin-arm64', '24.6.0', 16, 'macOS 26 or newer'], ['darwin-x64', '25.0.0', 16, 'an Apple chip'], ['linux-x64', '6.8.0', 64, 'an Apple chip'], ['darwin-arm64', '25.0.0', 7, '8 GB of memory'],
  ] as const) { const told = noPhotosOn(system, release, memory * gb); expect(told).toContain(why); expect(told).toContain("own clips or photos, or make the animated film.") }
})

test('FK: a slow logo counts as moving, and a still picture squeezed again does not', () => {
  const size = 100000, still = new Uint8Array(size).fill(200), logo = still.slice(), noisy = still.slice()
  for (let i = 0; i < 160; i++) logo[i * 7] = 40
  for (let i = 0; i < size; i++) noisy[i] += i % 9
  for (let i = 0; i < 10; i++) noisy[i * 7] = 150
  expect(moved(still, logo)).toBe(true)
  expect(moved(still, noisy)).toBe(false)
  expect(moved(new Uint8Array(0), new Uint8Array(0))).toBe(false)
})

test('FL: a free clip is taken only when its page names the free licence and no other', () => {
  expect(isFree('<a data-license="videoFree">')).toBe(true)
  expect(isFree('<a data-license="videoRestricted">')).toBe(false)
  expect(isFree('<a data-license="videoFree"><a data-license="videoRestricted">')).toBe(false)
  expect(isFree('Too many requests')).toBe(false)
  expect(idsOf('<a href="/free-stock-video/a-cup-12/"><a href="/free-stock-video/a-cup-12/"><a href="/free-stock-video/coffee/"><a href="//other.example/free-stock-video/x-9/">')).toEqual([{ id: '12', name: 'a-cup-12' }])
  expect(slug(' Coffee  Shop! ')).toBe('coffee-shop')
  expect(slug('قهوة')).toBe('')
})
