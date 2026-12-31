// The boss card as one SVG, for the surfaces that draw images (VS Code,
// Desktop, mobile). One big symbol names the stage, the work's own name stands in
// large words, one short line says what goes on, and a road map says how far it is.
// One calm colour at a time: violet planning, blue building, teal testing, amber your
// turn, green proven, red failed, grey when finished unproven. Light and dark are in
// the same image, switched by the system's setting. Motion rules:
// - A real step of the team's work sends one ripple out of the symbol, once.
// - One loop, only while the team works: the symbol's ground glows softly, phased on
//   the wall clock, so a new image picks it up where the old one left it.
// - Nothing else moves, and with no step for minutes the glow rests too.
// - The markup's own attributes are the resting frame, so reduced motion and late
//   redraws always land on a complete, readable card.

// `still`: finished with nothing to colour (not checked, or a proof gone stale).
export type CardKind = 'working' | 'turn' | 'done' | 'failed' | 'still'

export type CardModel = {
  kind: CardKind
  // The colour and symbol of a working stage; the other kinds have their own.
  hue: 'plan' | 'build' | 'check' | null
  // The stage word: "Testing", "Your turn", "Done".
  stage: string
  // The work's own name, in large words.
  title: string
  // What goes on, in one short line, and the sign before it: a dot for a new step, a clock for a long one.
  line: string
  mark?: 'dot' | 'clock' | null
  // Beside the line, behind a thin rule: what another agent does.
  also?: string | null
  // At the right of the line: "2 of 4 checks passed".
  count?: string | null
  clock: string | null
  // Plan, Build, Check, Done. `open`: reached, not passed.
  steps: { label: string; state: 'done' | 'skipped' | 'current' | 'failed' | 'open' | 'next' }[]
  // When the card first drew the newest real step.
  stepAt: number | null
  // Nothing new for minutes.
  isCalm: boolean
  now: number
}

export const CARD_HEIGHT = 118
const W = 680
// The symbol's column, and where the words start and end.
const CX = 66
const CY = 41
const STAGE_W = 96
const L = 140
const R = 656
const GLOW_MS = 5000
const RIPPLE_MS = 1150

const CSS = `
svg{--bg:#252526;--edge:#39393b;--ink:#f4f4f5;--muted:#b4b4ba;--faint:#939399;
--plan:#b8a5fb;--build:#82baff;--check:#65d5ca;--turn:#e9bc76;--done:#69d9a0;--failed:#f2938f;--still:#b4b4ba}
@media (prefers-color-scheme:light){svg{--bg:#fafafa;--edge:#e4e4e7;--ink:#18181b;--muted:#62626b;--faint:#707078;
--plan:#6446c4;--build:#185fc0;--check:#08736b;--turn:#895608;--done:#137448;--failed:#b3363a;--still:#62626b}}
text{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;font-size:15px;fill:var(--muted)}
.title{font-size:19px;font-weight:560;fill:var(--ink)}
.stage{font-size:14px;font-weight:600;fill:var(--c)}.count{font-size:14px;font-weight:550;fill:var(--c)}
.time{font-size:14px;font-variant-numeric:tabular-nums}
.road{font-size:12.5px}.now{font-weight:600;fill:var(--ink)}.next{fill:var(--faint)}
.card{fill:var(--bg);stroke:var(--edge)}.rule{stroke:var(--edge)}
.c{fill:var(--c)}.bar{fill:var(--edge)}.past{fill:var(--muted)}.open{fill:none;stroke:var(--faint)}
.skip{stroke:var(--edge);stroke-width:3;stroke-dasharray:.5 7;stroke-linecap:round}
.sym{fill:none;stroke:var(--c);stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.tint{fill:var(--c);fill-opacity:.25}
.ground{fill:var(--c);opacity:.12}.ripple{fill:none;stroke:var(--c);stroke-width:1.5;opacity:0}
@keyframes glow{0%,100%{opacity:.09}50%{opacity:.17}}
@keyframes ripple{from{transform:scale(.7);opacity:.55}to{transform:scale(1.48);opacity:0}}
.glow{animation:glow 5s ease-in-out infinite}
.ripple{transform-origin:${CX}px ${CY}px;animation:ripple 1.15s ease-out both}
@media (prefers-reduced-motion:reduce){.glow,.ripple{animation:none}}`.replace(/\n/g, '')

// The stage's symbol, one drawing style for all.
const SYMBOL = {
  // An unfolded map.
  plan: '<path class="tint" d="M61 29 71 33V53L61 49Z"/><path d="M52 32 61 29 71 33 80 30V50L71 53 61 49 52 52ZM61 29V49M71 33V53"/>',
  // Layers, one on the other.
  build: '<path class="tint" d="M52 37 66 29 80 37 66 45Z"/><path d="M52 43 66 51 80 43M52 49 66 57 80 49"/>',
  // A glass with a tick in it.
  check: '<circle stroke-width="2" cx="63" cy="38" r="11"/><path stroke-width="2" d="M71 46 80 55M58 38 62 42 68 35"/>',
  // A question in a bubble.
  turn: '<path d="M57 29H75Q81 29 81 35V46Q81 52 75 52H65L57 58V52Q51 52 51 46V35Q51 29 57 29Z"/><path d="M62 37C62 32 70 32 70 37C70 40 66 40 66 43M66 47V47.1"/>',
  done: '<circle cx="66" cy="41" r="15"/><path stroke-width="2.5" d="M58 41 64 47 75 35"/>',
  failed: '<circle cx="66" cy="41" r="15"/><path stroke-width="2.5" d="M60.5 35.5 71.5 46.5M71.5 35.5 60.5 46.5"/>',
  // A flag at the end of the road, with no tick: it ended, unproven.
  still: '<path class="tint" d="M58 30H77L72.5 36.5 77 43H58Z"/><path d="M58 27V56"/>',
}

// The words that are too long for the symbol's column.
const STAGE: Record<string, string> = { 'Making your film': 'Filming', 'Reviewing the plan': 'Planning', 'Reviewing the work': 'Reviewing' }

function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// A cautious guess at a string's width in the system font, in px: an image cannot measure
// its text. About a tenth over the real width in SF Pro, so a sentence cut to it stays clear.
export function widthOf(text: string, size: number): number {
  let em = 0
  for (const ch of text) {
    em += (ch.codePointAt(0) ?? 0) > 0x2e7f ? 1.1 : /[ijl.,:;'!| ]/.test(ch) ? 0.33 : /[ftr()[\]{}/\\"*-]/.test(ch) ? 0.44 : /[mwMW@%—…✓]/.test(ch) ? 1 : /[A-Z0-9<>=+~#$&?_]/.test(ch) ? 0.76 : 0.63
  }
  return em * size
}

// The sentence whole if it fits `px`; else cut after a whole word, ending in an ellipsis.
function fit(text: string, px: number, size: number): string {
  if (widthOf(text, size) <= px) return text
  let end = text.length
  // Never inside a letter that is written in several parts.
  const isSplit = () => /^[\p{M}\p{EMod}\u200d\udc00-\udfff]/u.test(text.slice(end)) || text[end - 1] === '\u200d'
  while (end > 0 && (widthOf(`${text.slice(0, end)}…`, size) > px || isSplit())) end -= 1
  // Back to the last whole word, unless one long word is most of the line.
  const space = text.lastIndexOf(' ', end - 1)
  if (text[end] !== ' ' && space > end * 0.6) end = space
  const cut = text.slice(0, end).replace(/[\s,.;:-]+$/, '')
  return cut === '' ? '' : `${cut}…`
}

// Words that a person or an agent wrote, cut to their room; those written from the right start at its right edge.
function words(cls: string, text: string, x: number, y: number, end: number, size: number): string {
  const isRight = /^\P{L}*[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/u.test(text)
  const id = `room${x}`
  return (
    `<clipPath id="${id}"><rect x="${x - 4}" y="${y - 22}" width="${end - x + 8}" height="32"/></clipPath>` +
    `<text${cls} x="${isRight ? end : x}" y="${y}"${isRight ? ' direction="rtl"' : ''} clip-path="url(#${id})">${esc(fit(text, end - x, size))}</text>`
  )
}

// The room that what stands at the right takes, with a gap before it.
const besides = (text: string) => (text === '' ? 0 : Math.ceil(widthOf(text, 14)) + 16)

// The card: what stands at the right is one end-anchored text, and the words at its left
// are cut to the room it leaves, so the two never touch.
export function cardSvg(model: CardModel): string {
  const { kind, now, steps } = model
  // The stage's colour and symbol: every part drawn in the colour reads --c, which the root sets.
  const tone = kind === 'working' ? (model.hue ?? 'build') : kind
  const isMoving = kind === 'working' && !model.isCalm
  const o: string[] = []

  o.push(`<rect class="card" x=".5" y=".5" width="${W - 1}" height="${CARD_HEIGHT - 1}" rx="16"/><path class="rule" d="M116 22V96"/>`)

  // The phase comes from the wall clock, so a new image picks the glow up where the old one left it.
  o.push(`<circle class="ground${isMoving ? ' glow' : ''}"${isMoving ? ` style="animation-delay:-${now % GLOW_MS}ms"` : ''} cx="${CX}" cy="${CY}" r="25"/>`)
  // A step's ripple, picked up where it was too; an old one is not drawn again.
  const age = model.stepAt === null ? RIPPLE_MS : Math.max(0, now - model.stepAt)
  if (isMoving && age < RIPPLE_MS) o.push(`<circle class="ripple" style="animation-delay:${-age}ms" cx="${CX}" cy="${CY}" r="22"/>`)
  o.push(`<g class="sym">${SYMBOL[tone]}</g>`)
  o.push(`<text class="stage" x="${CX}" y="87" text-anchor="middle">${esc(fit(STAGE[model.stage] ?? model.stage, STAGE_W, 14))}</text>`)

  const clock = model.clock ?? ''
  o.push(words(' class="title"', model.title, L, 36, R - besides(clock), 19))
  if (clock !== '') o.push(`<text class="time" x="${R}" y="35" text-anchor="end">${esc(clock)}</text>`)

  // The short line: its sign, its words, another agent's work, and the count at the right.
  const count = model.count ?? ''
  const end = R - besides(count)
  if (model.mark === 'dot') o.push(`<circle class="c" cx="${L + 4}" cy="59" r="3"/>`)
  if (model.mark === 'clock') o.push(`<g class="sym" style="stroke-width:1.5"><circle cx="${L + 7}" cy="59" r="6.5"/><path d="M147 55V59L150 61"/></g>`)
  const x = L + (model.mark === 'dot' ? 16 : model.mark === 'clock' ? 23 : 0)
  o.push(`<text x="${x}" y="64">${esc(fit(model.line, end - x, 15))}</text>`)
  if (model.also != null) {
    const rule = Math.round(x + widthOf(model.line, 15)) + 5
    o.push(`<path class="rule" stroke-width="1.5" d="M${rule} 52V66"/>${words('', model.also, rule + 17, 64, end, 15)}`)
  }
  if (count !== '') o.push(`<text class="count" x="${R}" y="64" text-anchor="end">${esc(count)}</text>`)

  // The road map: one bar per step, the current one in the stage's colour.
  const barW = (R - L - 6 * (steps.length - 1)) / steps.length
  steps.forEach((step, i) => {
    const at = L + i * (barW + 6)
    const isCurrent = step.state === 'current' || step.state === 'failed'
    o.push(`<text class="road${isCurrent ? ' now' : step.state === 'done' ? '' : ' next'}" x="${at}" y="93">${esc(step.label)}</text>`)
    // Skipped: faint dots. Reached but not passed: a hollow bar, so it never reads as done.
    if (step.state === 'skipped') o.push(`<line class="skip" x1="${at + 2}" x2="${at + barW - 2}" y1="102.5" y2="102.5"/>`)
    else if (step.state === 'open') o.push(`<rect class="open" x="${at + 0.5}" y="101.5" width="${barW - 1}" height="2" rx="1"/>`)
    else o.push(`<rect class="${isCurrent ? 'c' : step.state === 'done' ? 'past' : 'bar'}" x="${at}" y="101" width="${barW}" height="3" rx="1.5"/>`)
  })

  const label = [model.stage, model.title, model.line, model.also ?? '', count, clock].filter(part => part !== '').join('. ')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${CARD_HEIGHT}" viewBox="0 0 ${W} ${CARD_HEIGHT}" role="img" aria-label="${esc(label)}" style="--c:var(--${tone})">` +
    `<style>${CSS}</style>${o.join('')}</svg>`
  )
}
