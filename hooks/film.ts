// How far a film is, read from the picture files its agent draws: they are the one thing that is
// true whether the agent works, waits or has been reloaded. Each film has a folder of its own in
// the session's scratchpad or temp folder, so two films never mix and nothing is left in the person's project.

import type { EngineInterface } from 'claude-code'

import type { BossLiveFilm } from '../types'

type $ = EngineInterface

export type FilmLook = {
  done: number
  // Null when the folder's name does not say.
  total: number | null
  isPreview: boolean
  newestAt: number
  // How long a picture takes lately: those of this render, and any; null with fewer than two.
  paceMs: number | null
  anyPaceMs: number | null
}

const PICTURE = /\.(?:png|jpe?g|exr|tiff?|webp|bmp|tga|hdr|dpx)$/i
const RECENT = 10
const MINUTE = 60_000
// A first picture may take long; after it, a film with no new picture for a few pictures' time has stopped.
const FIRST_MS = 10 * MINUTE

// Told to the film agent with its brief. The folder's name carries the count, so no other file is needed.
export const PICTURES = (dir: string) =>
  `PICTURES: ${dir}\nDraw the film's pictures into full-<how many>/ inside that folder (full-192 for 192 pictures) and the preview's into preview-<how many>/. Scripts, stills and logs go beside those two. The person sees how far the film is from there.`
export const NAME_FOLDER = (dir: string) =>
  `Boss: the person follows the film by its pictures, and nothing you ran or wrote names their folder. If this draws them somewhere else, stop it and start it again into ${dir}/full-<how many>/ (a preview: ${dir}/preview-<how many>/).`

// A new folder for this film, or the one its brief carries on with. With no scratchpad known (`*`: a plain terminal) it
// lies in Claude Code's own temp folder for this user, where the guard lets every agent write. Null when neither is known.
export async function filmFolder($: $, brief: string, scratch: string | null, id: string): Promise<string | null> {
  const isKnown = scratch !== null && !scratch.endsWith('*')
  const uid = isKnown ? '' : await $.process.run(['id', '-u'], { timeoutMs: 2000 }).then(ran => ran.stdout.trim(), () => '')
  const base = isKnown ? scratch : /^\d+$/.test(uid) ? `/tmp/claude-${uid}` : ''
  if (!base.startsWith('/')) return null
  const at = brief.indexOf(`${base}/film-`)
  const given = at < 0 ? null : (/^film-[\w-]+/.exec(brief.slice(at + base.length + 1))?.[0] ?? null)
  return `${base}/${given ?? `film-${id}`}`
}

// The count a folder's name gives: "full-192", "frames_0192", "192 pictures"; never a size (1920x1080, 1080p) or a version (v2).
function totalOf(name: string): number | null {
  const all = [...name.matchAll(/(?<![\dxv])(\d{1,6})(?![\dxpk]|\s*fps)/gi)].map(m => Number(m[1]))
  return all.length === 0 ? null : Math.max(...all)
}

function pace(times: number[]): number | null {
  const last = times.slice(-RECENT - 1)
  const span = (last.at(-1) ?? 0) - (last[0] ?? 0)
  return span <= 0 ? null : span / (last.length - 1)
}

// The folder being drawn now: the one with the newest picture, or an empty one a render was just started for.
// `since`: pictures from before it were kept from an earlier render; they are done, but say nothing about the speed.
export async function lookAt($: $, film: BossLiveFilm, since: number): Promise<FilmLook | null> {
  if (film.dir === null) return null
  const list = (path: string) => $.fs.list(path).catch(() => [])
  let best: FilmLook | null = null
  let bestAt = -1
  const folders = [{ name: '', depth: 0 }]
  for (const { name, depth } of folders) {
    const entries = await list(`${film.dir}${name}`)
    // The pictures may lie one folder deeper than asked.
    if (depth < 3) for (const one of entries) if (one.kind === 'dir' && folders.length < 12) folders.push({ name: `${name}/${one.name}`, depth: depth + 1 })
    const times = entries.filter(one => one.kind === 'file' && PICTURE.test(one.name)).map(one => one.mtimeMs).sort((a, b) => a - b)
    const named = totalOf(name)
    if (times.length === 0 && named === null) continue
    const total = named !== null && named > 0 && named >= times.length ? named : null
    const newestAt = times.at(-1) ?? 0
    const isPreview = /preview/i.test(name)
    // Stills and a preview from before this render are not what is drawn now.
    if (film.from !== undefined && times.length > 0 && newestAt < film.from && (isPreview || total === null)) continue
    const at = times.length === 0 ? (film.from ?? 0) : newestAt
    if (at < bestAt) continue
    bestAt = at
    best = { done: times.length, total, isPreview, newestAt, paceMs: pace(times.filter(time => time >= since)), anyPaceMs: pace(times) }
  }
  return best
}

// Whether pictures are being drawn now, as far as the files can say.
export function isDrawing(look: FilmLook | null, film: BossLiveFilm, now: number): boolean {
  if (film.stoppedAt !== undefined && (look?.newestAt ?? 0) <= film.stoppedAt) return false
  if (look === null || look.done === 0) return film.from !== undefined && now - film.from <= FIRST_MS
  if (look.done === look.total) return false
  const limit = look.paceMs !== null ? Math.max(MINUTE, 4 * look.paceMs) : look.anyPaceMs !== null ? Math.max(3 * MINUTE, 4 * look.anyPaceMs) : FIRST_MS
  return now - Math.max(look.newestAt, film.from ?? 0) <= limit
}

function left(ms: number): string {
  if (ms < MINUTE) return 'under a minute left'
  const minutes = Math.round(ms / MINUTE)
  const hours = Math.floor(minutes / 60)
  return `about ${[hours === 0 ? '' : `${hours} h`, minutes % 60 === 0 ? '' : `${minutes % 60} min`].filter(part => part !== '').join(' ')} left`
}

// All its pictures are there.
export const isDrawn = (look: FilmLook | null) => look !== null && look.done > 0 && look.done === look.total

// The card's words for it; null when the files say nothing true about now. `since`: when its agent last started, so a
// folder left full by an earlier run is not taken for a film being put together.
export function filmWords(look: FilmLook | null, film: BossLiveFilm, now: number, since: number): string | null {
  if (look !== null && isDrawn(look)) return !look.isPreview && (film.isJoined === true || look.newestAt >= since) ? 'Putting the film together' : null
  if (!isDrawing(look, film, now)) return null
  if (look === null || look.done === 0) return look?.isPreview === true ? 'Drawing a quick preview' : 'Drawing the pictures'
  if (look.total === null) return `${look.done} picture${look.done === 1 ? '' : 's'} drawn`
  const count = `${look.isPreview ? 'Preview' : 'Picture'} ${look.done} of ${look.total}`
  return look.paceMs === null ? count : `${count} · ${left((look.total - look.done) * look.paceMs)}`
}

// A film agent's reply that hands the preview over: a planned stop, not a finished film. The caller reads a STATUS line first.
export const isPreviewStop = (answer: string) => /^[\s*#>_-]*PREVIEW\b[\s*_]*:/m.test(answer)
