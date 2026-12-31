import { atom, read, update } from 'claude-code'
import type { AgentSpawnResult, EngineInterface, Hook, Register } from 'claude-code'

import type { BossLaneState, BossLiveBoard, BossLiveFilm, BossLiveJob, BossLiveLane, BossLiveProof, BossLiveResult, BossLiveState } from '../types'
import { appsToCount, asksTerminal, COUNT_FIRST, isLookUp, LIGHT_TOOLS, namesMore, NOT_LOOK_UP, outsideRun, readContract, readInspection, readQuestions, readStatus, readTools, sendsOut, short, TERMINAL_ASKED, TERMINAL_FORM, TERMINAL_LOGIN, TERMINAL_MAIN, TERMINAL_OPEN, terminalRun } from './boss-text'
import { CARD_HEIGHT, cardSvg, type CardKind, type CardModel } from './card'
import { fateOf, filmFolder, filmWords, handsStills, isDrawing, isDrawn, lookAt, NAME_FOLDER, PICTURES, stopOf } from './film'
import { bashRule, clean, inRoots, inScratch, parse, scratchRoot, shipsOf, within, type Roots, type Segment } from './guard'
import { AFTER_COMPACT, ASK_NUMBERED, ASK_PICKER, BUILDER_BACK, DETAIL, FILM_BACK, FILM_UNCHECKED, HAND_BACK, HANDOFF_FAILED, hasRepo, INSPECTOR_BRIEF, isInspectorBrief, isLessonFile, isLiveWrite, isNoted, LANE_BACK, LANE_NAMED, LANE_READS, LIVE_WRITE, NEED_REPO, NO_AGENT, NO_PASS, NUDGE, offersShip, OPEN_NUDGE, OWN_BACK, OWN_BIG, PUSH_UNREAD, REWRITE, overBudget, places, readNow, recall, repoLines, replyProblem, resultText, SAVE_FAILED, SAVE_NOTES, SHIP_ASK, SHIP_UNREAD, SHIPPED_UNREAD, SIDE_BY_SIDE, STILL_RUNNING, TIDY_FAILED, TIDY_KEEP, TIDY_TOAST, TRIAGE_DUE, withLessons, withoutCode } from './learn'
import { redact } from './redact'

// Change the tag when the state's fields change: it declines what an earlier
// version stored, which outlives a reload.
const live = atom(
  { plugin: 'boss', key: 'live' } as const,
  { jobs: {}, agents: {}, run: null, proof: null, finished: null, isWaiting: false, inPicker: false, waitingSince: null, questions: [], hadRun: false, task: null, said: null, card: { id: 'work:0', words: '', ask: 0 }, shelf: {}, ask: { count: 0, words: '', isNamed: false } },
  { shape: 'live-9' },
)
const isHidden = atom({ plugin: 'boss', key: 'isHidden' } as const, false)
const learn = atom({ plugin: 'boss', key: 'learn' } as const, { isBoss: false, asked: false, wroteMemory: false, blocked: false }, { shape: 'learn-1' })
// Whether boss was used in this chat, kept in its transcript: a chat opened again is still shortened, and /clear drops it. Every other rule reads `learn`.
const isBossChat = atom({ plugin: 'boss', key: 'isBossChat' } as const, false)
// What runs in the background, on the card or not, each named as the notes name it: Claude Code's own list at the last turn end, and what started or ended since.
const tasks = atom({ plugin: 'boss', key: 'tasks' } as const, {})
// The person's task and the lane it named, apart from `learn`, so a new field never drops a live session's isBoss.
const taskLane = atom(
  { plugin: 'boss', key: 'lane' } as const,
  { lane: null, need: 0, sent: 0, dispatched: false, reads: 0, nudged: false, reminded: false, asking: false },
  { shape: 'lane-1' },
)
// When each repo's last push or merge ran, by its folder ('' when not known); kept over a reload.
const ships = atom({ plugin: 'boss', key: 'ships' } as const, {})
// Hidden stays hidden (across runs and sessions) until /boss-live; the status line says how.
const HIDDEN_HINT = 'boss-live hidden · type /boss-live'
async function setHidden($: $, value: boolean) {
  await update($, isHidden, () => value)
  await $.store.set('isHidden', value).catch(() => undefined)
  $.ui.status(value ? HIDDEN_HINT : undefined)
}

// Highest first: the band names the first phase any running job is in.
const PHASES = ['filming', 'building', 'testing', 'looking with fresh eyes', 'checking the plan', 'looking up']
const LANES: Record<string, { phase: string; who: string; isReadOnly: boolean }> = {
  builder: { phase: 'building', who: 'builders', isReadOnly: false },
  'builder-deep': { phase: 'building', who: 'builders', isReadOnly: false },
  filmmaker: { phase: 'filming', who: 'film makers', isReadOnly: false },
  inspector: { phase: 'testing', who: 'inspectors', isReadOnly: true },
  reader: { phase: 'testing', who: 'readers', isReadOnly: true },
  viewer: { phase: 'looking with fresh eyes', who: 'viewers', isReadOnly: true },
  'fable-advisor': { phase: 'checking the plan', who: 'plan advisors', isReadOnly: true },
  advocate: { phase: 'checking the plan', who: 'advocates', isReadOnly: true },
  errand: { phase: 'looking up', who: 'errand agents', isReadOnly: true },
}
// The companion's verbs that start a Codex job.
const START = new Set(['task', 'adversarial-review'])
const CODEX = /codex-companion\.mjs["']?\s+(task|adversarial-review|result|cancel)\b/
const QUESTION = /Reply ["“]go["”]/
// A lane named for the task, as a command: at a sentence's start, after `; : ,` or a joining word. "use sonnet",
// "use a haiku errand", "two haiku errands: …", "send two haiku errands to …". Never "ask fable", "no haiku",
// "to use opus" or "a haiku builder left …".
const AT = String.raw`(?:^|[;:,]\s*|\b(?:please|and|then|but|just|so)\s+)`
const HOW_MANY = String.raw`(a|an|the|one|two|three|\d+)`
const LANE = new RegExp(
  String.raw`${AT}use\s+(?:${HOW_MANY}\s+)?(haiku|sonnet|opus)\b|(?:${AT}|\b(?:send|run|spawn|dispatch|with)\s+)${HOW_MANY}\s+(haiku|sonnet|opus)\s+(?:errands?|builders?)(?=\s*(?:[:,.]|$)|\s+(?:to|for|on)\b)`,
  'i',
)
// A standing preference names no lane for this task; neither does a quote.
const STANDING = /\b(?:from now on|by default|always|going forward|this session)\b/i
const QUOTED = /"[^"\n]*"|“[^”\n]*”|(?<!\w)'[^'\n]*'(?!\w)/g
// The person's own word to ship without the read.
const SHIP_ANYWAY = /\b(?:push|merge|ship|deploy)\b[^.?!\n]{0,40}\banyway\b/i
const INLINE = /\b(?:do|keep|stay|work|run|fix)\s+(?:(?:it|this|that|them)\s+)?inline\b/i
// A trailing offer ("want me to send it?") is no question to the person: the dispatch is still owed.
const OFFER = /\b(?:want me to|like me to|shall I|should I|do you want|anything else)\b/i
// A reply line that promises an agent; four spaces or a tab in is an indented code block.
const TRIAGE = /^ {0,3}(?:[*_]+[ \t]*)?triage:[ \t]*(?:errand|dispatch)\b/im
const TRIAGED = /^ {0,3}[*_`]*triage:/im
// A subagent's hand-back reaches the prompt hook as a message, but its words are the agent's, never the person's.
const RELAYED = /^\s*(?:<system-reminder[^>\n]*>\s*)?(?:Another Claude session sent a message[^\n]*\n\s*)?<agent-message from=/
// The whole change, said in plain words to be untried: "Not tried.", "I haven't tried it yet", "This is untested." Words
// about a part of it ("I haven't tried Safari", "Safari: not tried") are none.
const UNTRIED = new RegExp(
  [
    String.raw`(?:(?:^|[.!?]\s)[\s>*_-]*|\b(?:built|done|implemented|added|fixed|changed|written|finished|ready)\b[\s,;(–—-]*(?:(?:but|and)\s+)?)(?:still\s+)?(?:not\s+(?:yet\s+)?(?:tried|tested)|untested|untried)`,
    String.raw`\bI\s+(?:still\s+)?(?:have\s+not|haven['’]t|did\s+not|didn['’]t|never)\s+(?:yet\s+)?(?:tried|tested|try|test)\s+(?:it|this|that|the\s+(?:change|fix|feature|work))`,
    String.raw`\b(?:this|it|the\s+(?:change|fix|feature|work))\s+(?:(?:is|was)(?:\s+still)?\s+(?:untested|untried)|(?:is|was|has)(?:\s+still)?(?:\s+not|n['’]t)(?:\s+(?:yet|been))*\s+(?:tried|tested))`,
  ].map(one => `(?:${one})`).join('|').replace(/^/, '(?:').concat(String.raw`)(?:\s+(?:yet|out|myself))*[*_]*(?=\s*(?:$|[.!?,;)]|(?:because|since|as)\b|[:(–—-]\s*(?:because|no|there|I)\b))`),
  'im',
)
// A reply that says plainly the change was not proven. A word inside backticks is a name, not a verdict.
const saysUnproven = (text: string) => /not tried the way you['’]d use it|built, not tried/i.test(text) || /\bNOT CHECKED\b|\bFAIL\b/.test(withoutCode(text)) || UNTRIED.test(withoutCode(text))
// A short yes to what boss's reply offered goes on with the same task, and so does being told to go on.
// "ok now fix the footer" and "continue button is broken" are new asks, so those words take only the ones listed.
const YES = /^\s*(?:(?:yes|yep|yeah|sure|do it)\b\W*(?:\w+(?:\W+|$)){0,4}|(?:ok|okay|go|please)\b\W*(?:(?:yes|sure|go|ahead|do|it|that|so|for|both|all|please|thanks)(?:\W+|$))*)$/i
const GO_ON = /^\s*(?:please\s+)?(?:continue|go on|carry on|keep going|resume|finish)\b\W*(?:(?:with|the|it|this|that|them|on|from|where|you|we|left|off|stopped|rest|work|working|task|job|build|building|change|fix|now|then|please|up|all)(?:\W+|$))*$/i
// A command that is no ask: a bare one, or one that only sets up the chat.
const SETUP = /^\s*\/(?:(?:compact|model|effort|config)(?:\s|$)|(?!boss(?::boss|:mode|:grow)?\s*$)[\w:-]+\s*$)/
// Bash that reads or searches the project; never git (the step-3 baseline) or a check run.
const BASH_READ = /^(?:(?:cat|head|tail|grep|rg|find|ls|wc)\b|sed\s+-n\b)/
const CHECK_TONE: Record<BossLiveResult, string> = { PASS: 'success', FAIL: 'error', 'NOT CHECKED': 'warning' }
const SPIN = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']
const ROLE: Record<string, string> = {
  builder: 'Builder',
  'builder-deep': 'Builder',
  filmmaker: 'Filmmaker',
  inspector: 'Inspector',
  reader: 'Reader',
  viewer: 'Viewer',
  'fable-advisor': 'Plan critic',
  advocate: 'Debater',
  errand: 'Researcher',
  codex: 'Codex',
  local: 'Local model',
  outside: 'Outside model',
  command: 'Background command',
}
const MOOD: Record<string, string> = {
  filming: 'Making your film',
  building: 'Building',
  testing: 'Testing',
  'looking with fresh eyes': 'Reviewing the work',
  'checking the plan': 'Reviewing the plan',
  'looking up': 'Researching',
  'needs your answer': 'Your turn',
  working: 'Working',
}
// The redraw timer; the module's own, so it starts over on a reload.
let ticker: { cancel: () => void } | null = null
// The working line's own clock, only while it shows, and the Codex status check, only while a job can be asked.
let lineTicker: { cancel: () => void } | null = null
let codexPoll: { cancel: () => void } | null = null
const LINE_MS = 20_000
const POLL_MS = 30_000
// What the companion's status says of a job: over once it ended, or when it knows no such job.
const OVER = ['completed', 'failed', 'cancelled', 'unknown']
function codexOver(stdout: string, stderr = ''): boolean {
  if (/No job found/.test(`${stdout}\n${stderr}`)) return true
  // `--json` prints the snapshot; boss's waiter echoes `status=<word>`.
  let status: unknown = /^status=(\w+)/m.exec(stdout)?.[1]
  try {
    const parsed = JSON.parse(stdout) as { job?: { status?: unknown }; status?: unknown }
    status = parsed.job?.status ?? parsed.status
  } catch {
    // Not JSON: the waiter's line, or nothing.
  }
  return typeof status === 'string' && OVER.includes(status)
}
// The companion's script and --cwd as the launch wrote them; null when either is not a plain absolute path
// (a variable, `~`), since the check runs with no shell and a wrong --cwd reads "No job found".
function codexLaunch(command: string): { script: string; cwd: string } | null {
  const word = (m: RegExpExecArray | null) => m?.[1] ?? m?.[2] ?? m?.[3]
  // Also through a variable set in the same command: `C=/x/codex-companion.mjs; node $C task …`.
  const script = word(/(?:^|[\s;&|(])(?:\w+=)?(?:"([^"]*codex-companion\.mjs)"|'([^']*codex-companion\.mjs)'|([^\s"';&|]*codex-companion\.mjs))/.exec(command))
  const cwd = word(/--cwd[=\s]+(?:"([^"]*)"|'([^']*)'|([^\s;&|]+))/.exec(command))
  const plain = (path: string | undefined): path is string => path !== undefined && path.startsWith('/') && !/[$`]/.test(path)
  return plain(script) && plain(cwd) ? { script, cwd } : null
}
// Seconds as "20s" or "1m 20s": the working line moves each second.
function took(seconds: number): string {
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}
// Each boss agent's steps (its tool calls): how many, when the latest began, and its last sign of life. Kept out of
// state: it changes on every call. A `count` of null: the agent began before a reload, so the number is not known.
// `since`: when it was last put to work, so one sent back has no step until it takes one.
const beats = new Map<string, { count: number | null; steps: number[]; last: number; since?: number }>()
// The newest step the card drew, and when it first did: the card's one ripple.
let beat: { step: number; at: number } | null = null
// An open card is drawn again for a new step, at most this often.
const BEAT_MS = 2000
// A step younger than this is new.
const NEW_MS = 30_000
let redrawnAt = 0

// Haiku, given only the person's words and the kinds hidden, never a secret or a report.
// Unsure, failed or slow: hide.
async function judge($: $, text: string, kinds: string[]): Promise<boolean> {
  try {
    const r = await $.model.complete({ model: 'haiku', system: JUDGE, prompt: `Message: ${text}\nHidden: ${kinds.join(', ')}`, maxTokens: 5, timeoutMs: 5000 })
    return r.isAnswered && /^SHOW\.?$/i.test(r.text.trim())
  } catch {
    return false
  }
}

// Whole minutes, so a running clock changes the card once a minute, not every second.
function minutes(seconds: number): string {
  const m = Math.floor(seconds / 60)
  return m < 1 ? '<1m' : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`
}

// The same in words, for the card: "45 min", "2 h 15 min".
function inWords(m: number): string {
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 === 0 ? '' : ` ${m % 60} min`}`
}

// A path or a link: not words for a person.
const PATHLIKE = /:\/\/|(?<![\w./])(?:~[/\\]|[A-Za-z]:[/\\]|\/[^\s/]+\/)/
// An agent's own short name for its work, as boss wrote it; null when it does not read as plain words.
function workName(job: BossLiveJob): string | null {
  const name = short(redact(job.description.split(/(?<=[.!?])\s/)[0] ?? ''), 120)
  // A file in the project goes by its plain name: "Fix hooks/film.ts" is "Fix film".
  return name === '' || PATHLIKE.test(name) ? null : name.replace(/(?:[\w.@-]+\/)+([\w-]+)(?:\.[a-z]\w*)+/gi, '$1')
}

// What each boss agent did last, as one of a few fixed phrases: never a path, a
// command, a URL or a query; '' when the kind of step says nothing about the work. `counts` holds a test run's tally ("5 pass, 2 fail").
const doing = new Map<string, { what: string; at: number; counts?: string }>()
// Builders that make a video: the card speaks of the video, never of code or commands.
const videoMakers = new Set<string>()
// Of each video maker seen from its start: whether it drew a film, and whether check.mjs passed since the last drawing.
// shortcut: a reload forgets them, so a film drawn before it is not sent back.
const films = new Map<string, { isDrawn: boolean; isChecked: boolean }>()
// Those whose film came back unchecked, until boss is told.
const unchecked = new Set<string>()
// Those whose report was stopped once for an unchecked film, until they are asked for something again.
const filmSentBack = new Set<string>()
const FRESH_EYES = 'Looking at it with fresh eyes'
// Every number in a test tally the hooks read this session, from the main session or any agent:
// a reply may quote only these. shortcut: a reload forgets them, so a true count may go back once.
const seenCounts = new Set<number>()
// Files edited this run, only to count them.
let edited = new Set<string>()
// Files the builders edited this run, each with its agent, and those the last pass proved: an edit to one
// of them before a new run makes that proof stale. Paths stay here, never drawn.
let built = new Map<string, string>()
// Builders whose last report was BLOCKED or NEEDS_CONTEXT: waking one clears the card's
// "stuck" only when no other builder is still stuck.
let blockedBuilders = new Set<string>()
// Proven paths with their modified time at the pass (null when unknown).
let proved: Map<string, number | null> | null = null
let isProofStale = false
// The board that pass was for.
let provedOn = ''
// Boss agents waiting on a permission prompt, by agent id: the tool asked for.
const asking = new Map<string, string>()
// The last call of each quiet agent already told about: one toast per quiet spell.
const toldQuiet = new Map<string, number>()
const QUIET_MS = 3 * 60_000
// The right-now phrase on the card, and when it took the place, so it holds 1.5s.
// `isByFilm`: it is about a film's making, so it goes at once when no film is.
let shown: { text: string; at: number; isFilm: boolean; isAct: boolean; isByFilm: boolean } | null = null
const HOLD_MS = 1500
// The order of the main turn's start and the person's last message: an ask whose
// turn began before the person answered is already answered.
let seq = 0
let mainTurnSeq = 0
let personSeq = 0
// When a reply last asked the person something; they answered once personSeq passes it.
let askSeq = 0
// The main loop's turn as its start and end report it; null after a reload, when the band's isWorking stands in.
// `at`: when it started; `hasCall`: it made a tool call in a boss session (the working line waits for one).
let mainTurn: { id: string; running: boolean; at: number; hasCall: boolean } | null = null
// What the person typed over a running main turn, by that turn's id, until the next main turn starts.
const typedOver = new Map<string, string>()
// The person's last message and the judge's word on it, asked at most once a turn: a
// report's secret shows only when their own words ask for it. Secrets live in memory only.
let asked: { text: string; shows?: Promise<boolean> } | null = null
// What they picked or pressed since that message, oldest first: no message of theirs carries it.
let answers: string[] = []
// Their last word (a message or a picked answer) no turn has ended on yet: whether it asked, and the previews that waited
// then. `didWork`: the main turn since did something for them.
let word: { isQuestion: boolean; previews: string[] } | null = null
let didWork = false
// When the last PASS a new ask cleared from the card came: the builds before it stay proven.
let passedAt = -1
// What was hidden since, by value, until "show it" or two more messages of the person's.
let hidden: { secrets: Map<string, string>; turns: number } | null = null
const JUDGE = 'Read the message a person typed. Answer SHOW only if it clearly asks to see the value of a secret of the kind named, else HIDE. One word.'
const REVEAL = /^\s*(?:show(?: me)?(?: it| them| the \w+(?: \w+)?)?|unhide(?: it| them)?)[\s.!]*$/i
// The person's own words for the card: text outside a pasted block, wrappers and tags removed;
// a request that is only a paste shows the paste's first line.
const PASTE = /<pasted_content[^>]*>([\s\S]*?)<\/pasted_content[^>]*>/g
function ownWords(text: string): string {
  const outside = text.replace(PASTE, ' ').replace(/<\/?[a-z_][\w-]*[^>]*>/gi, ' ').replace(/\s+/g, ' ').trim().replace(/[\s:]+$/, '')
  if (outside !== '') return outside
  const pasted = [...text.matchAll(PASTE)].map(m => m[1] ?? '').join('\n')
  return pasted.split('\n').map(line => line.trim()).find(line => line !== '') ?? ''
}
// The finished toast, held while boss still works: shown when the main turn ends, if the run is still over.
// shortcut: lost on a reload, so that toast never shows; move it into `live` if that matters.
let heldToast: string | null = null
// Tool calls still running per boss agent: one long call is not a quiet agent.
const inFlight = new Map<string, number>()
// Agents whose newest step left a command running in the background: any later step, and a silence after it is their own.
// Its end is not told, so it covers a silence for ten minutes at most.
const leftRunning = new Set<string>()
const isLongStep = (id: string, now: number) => (inFlight.get(id) ?? 0) > 0 || (leftRunning.has(id) && now - (beats.get(id)?.last ?? 0) < 600_000)
// The run the day already counted, and whether it counted its pass: a verdict that changes counts once.
let dayRun: { run: number; proven: boolean } | null = null

const READS = ['Read', 'Grep', 'Glob', 'LS', 'NotebookRead']
const EDITS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']
const LOOKUPS = ['WebSearch', 'WebFetch']
// What an approval is for, in plain words: never the command, path or URL.
function askPhrase(tool: string): string {
  return tool === 'Bash' ? 'run a command' : EDITS.includes(tool) ? 'change a file' : LOOKUPS.includes(tool) ? 'open a web page' : 'use a tool'
}
async function modifiedAt($: $, path: string): Promise<number | null> {
  try {
    return (await $.fs.stat(path)).mtimeMs
  } catch {
    return null
  }
}
// A file the pass proved changed since: by any agent, the main session, or a save outside Claude.
function staleIf($: $, path: string) {
  if (proved?.has(path) !== true || isProofStale) return
  isProofStale = true
  $.ui.invalidate('ui.render')
}
function pathOf(e: object): string | undefined {
  const path = (e as { file_path?: unknown }).file_path ?? (e as { notebook_path?: unknown }).notebook_path
  return typeof path === 'string' ? path : undefined
}
const TESTS =
  /(?:^|[\s;&|(])(?:(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?test|bun\s+test|jest|vitest|pytest|py\.test|mocha|rspec|phpunit|playwright\s+test|go\s+test|cargo\s+test|deno\s+test|node\s+--test|claude\s+plugin\s+test|python3?\s+-m\s+(?:pytest|unittest)|make\s+test)\b/
// The tally in a test run's summary, in the common formats; null when there is none.
export function testCounts(out: string): string | null {
  const last = (pattern: RegExp) => {
    const found = [...out.matchAll(pattern)].pop()
    return found === undefined ? null : Number(found[1])
  }
  // Node's own runner says "ℹ pass 20" (or "# pass 20").
  let pass = last(/(\d+)\s+(?:passed|passing|pass)\b/gi) ?? last(/^[ℹ#] pass (\d+)/gm)
  const fail = last(/(\d+)\s+(?:failed|failing|fail|failures?)\b/gi) ?? last(/Failures:\s*(\d+)/g) ?? last(/^[ℹ#] fail (\d+)/gm)
  // rspec counts examples; phpunit says "OK (7 tests" or "Tests: 7".
  const total = last(/(\d+)\s+examples?\b/gi) ?? last(/OK \((\d+) tests?/g) ?? last(/Tests:\s*(\d+),/g)
  if (pass === null && total !== null) pass = total - (fail ?? 0)
  if (pass === null && fail === null) return null
  return [pass === null ? '' : `${pass} pass`, fail === null ? '' : `${fail} fail`].filter(part => part !== '').join(', ')
}

// The run's task: the builder brief's GOAL line.
function readGoal(brief: string): string | null {
  const goal = /^\s*GOAL\b[^:\n]{0,80}:\s*(.+)$/m.exec(brief)?.[1]
  return goal === undefined ? null : short(goal, 200)
}

// The brief's REPO folders (or its PARTS), one per line: the whole line when it is a folder, since paths
// hold spaces, else the line cut at its note (" (", " — ", " - ", " # "), longest cut first.
async function readRepos($: $, brief: string, label?: 'PARTS'): Promise<string[]> {
  const found: string[] = []
  for (const line of repoLines(brief, label)) {
    const cuts = [...line.matchAll(/ \(| — | - | # /g)].map(m => line.slice(0, m.index).trim()).reverse()
    let pick = cuts.at(-1) ?? line
    for (const one of [line, ...cuts]) {
      if (await $.fs.list(one).then(() => true, () => false)) {
        pick = one
        break
      }
    }
    const repo = clean(pick)
    if (repo !== null && !found.includes(repo)) found.push(repo)
  }
  return found
}

const STEPS = ['Plan', 'Build', 'Check', 'Done']
const STOPPED = 'Stopped before the work was done'
// The step a job works on, from what it does: a read-only Codex or outside model reviews the work.
function stepOf(job: BossLiveJob): number {
  // A viewer looks at a film that is still being made.
  if (job.phase === 'building' || job.phase === 'filming' || job.lane === 'viewer') return 1
  if (job.phase === 'testing' || job.lane === 'codex' || job.lane === 'local' || job.lane === 'outside') return 2
  return 0
}
const STEP_WORD = { done: 'done', skipped: 'skipped', current: 'now', next: 'next', failed: 'failed', open: 'open' } as const

// The last card drawn: an unchanged card keeps its picture, so its animations run on
// smoothly instead of restarting every time the band is asked again.
let lastCard: { sig: string; source: string; alt: string } | null = null

// Buttons that wait for something: compact once the handoff is printed; go
// cheaper once per run.
// Turns left to wait for the checkpoint; 0 means no compaction is waiting.
let compactAfterHandoff = 0
// The size at which boss compacts the main chat itself, and whether it did since a model call or turn end last read below it.
// shortcut: a reload forgets it, so one more may run; move it into $.state if that matters.
const TIDY_AT = 300_000
let isTidied = false
// Tries that failed in a row: after three boss leaves the chat as it is, as Claude Code's own compaction does.
let tidyFails = 0
// The turn whose reply went back to save the notes; the turns in a row that ended without them all the same, until good
// notes or a read below the size; and whether a message of the person's allows one more ask past three, until it is sent.
let saveAskedIn: string | null = null
let saveMisses = 0
let isSaveRetry = false
// The main chat was read below the size, whoever shortened it: boss may save and compact again.
function readShort() {
  isTidied = false
  tidyFails = 0
  saveMisses = 0
}
let cheaperForRun: number | null = null

// Your day, kept across chats under one key per local date.
type Day = { runs: number; proven: number; agentMs: number }
function dayKey(now: number): string {
  const d = new Date(now)
  return `day:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
async function addToDay($: $, now: number, add: Partial<Day>) {
  const key = dayKey(now)
  const day = ((await $.store.get(key)) ?? { runs: 0, proven: 0, agentMs: 0 }) as Day
  await $.store.set(key, { runs: day.runs + (add.runs ?? 0), proven: day.proven + (add.proven ?? 0), agentMs: day.agentMs + (add.agentMs ?? 0) })
  // Only today is kept.
  for (const old of (await $.store.keys()).filter(k => k.startsWith('day:') && k !== key)) await $.store.delete(old)
}
async function todayLine($: $, now: number): Promise<string | null> {
  const day = (await $.store.get(dayKey(now)).catch(() => undefined)) as Day | undefined
  if (day === undefined || day.runs === 0) return null
  const minutes = Math.round(day.agentMs / 60_000)
  return `Today ${day.runs} run${day.runs === 1 ? '' : 's'} · ${day.proven} passed${minutes > 0 ? ` · ${minutes}m` : ''}`
}

function clock(seconds: number): string {
  return seconds >= 3600 ? minutes(seconds) : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
const TONE: Record<string, string> = {
  filming: 'claude',
  building: 'claude',
  testing: 'suggestion',
  'checking the plan': 'planMode',
  'looking up': 'subtle',
  'needs your answer': 'warning',
}

type $ = EngineInterface

// Inside the Claude that worker.sh starts in the terminal (terminal.md): it only looks up what it was given, and writes only in
// its own folder. The person's own hooks run in it, but may not add words or send its report back: nobody answers there, so the
// `classic` hooks below end with boss's. Null in every other session.
type Worker = { dir: string; lookups: string[] }
let worker: Promise<Worker | null> | null = null
async function readWorker($: $): Promise<Worker | null> {
  const dir = await $.env.get('BOSS_WORKER_DIR').catch(() => undefined)
  if (dir === undefined) return null
  return { dir, lookups: ((await $.env.get('BOSS_WORKER_LOOKUPS').catch(() => undefined)) ?? '').split(/[\s,]+/).filter(name => name !== '') }
}
const workerOf = ($: $) => (worker ??= readWorker($))
const WORKER_CALLS = 2000
let workerCalls = 0
const refused = new Set<string>()
function workerProblem(own: Worker, e: { tool: unknown }): string | null {
  const tool = String(e.tool)
  if (tool.startsWith('mcp__')) {
    if (!own.lookups.includes(tool) || !isLookUp(tool)) return `${tool} is not one of the look-ups it was given`
    return ++workerCalls > WORKER_CALLS ? `the limit of ${WORKER_CALLS} calls to connected apps was reached` : null
  }
  if (tool === 'Write') return within(clean(pathOf(e) ?? '') ?? '', own.dir) ? null : `it writes only in its own folder, ${own.dir}`
  return ['Read', 'Glob', 'Grep', 'ToolSearch'].includes(tool) ? null : `${tool} is not one of its tools`
}

// A light builder is its full one in every way but the tools and listings it starts with.
const LIGHT = /^(boss:builder(?:-deep)?)-light$/
function laneOf(type: string): BossLiveLane | undefined {
  const name = type.replace(LIGHT, '$1').replace(/^boss:/, '')
  return name in LANES ? (name as BossLiveLane) : undefined
}

function shortModel(model: string | undefined): string {
  return /haiku|sonnet|opus|fable/.exec(model ?? '')?.[0] ?? model ?? 'agent'
}

// The film agent is a builder in every rule: its brief, its limits, its report and the check it is owed.
const isBuilder = (lane: BossLiveLane) => lane === 'builder' || lane === 'builder-deep' || lane === 'filmmaker'
const sends = (lane: BossLiveLane) => isBuilder(lane) || lane === 'errand'

// The model a person's message names for its task, and how many agents; null when none, asked about, a
// standing preference, quoted, or the message says to keep it inline.
function namedLane(prompt: string): { lane: string; need: number } | null {
  const prose = withoutCode(prompt).replace(QUOTED, '').replace(/^\s*\/boss(?::\w+)?\s*/, '')
  if (INLINE.test(prose)) return null
  for (const raw of prose.split(/(?<=[.!?:])\s+|\n+/)) {
    const sentence = raw.trim()
    if (sentence.endsWith('?') || STANDING.test(sentence)) continue
    const m = LANE.exec(sentence)
    if (m === null) continue
    const word = (m[1] ?? m[3] ?? 'a').toLowerCase()
    const need = word === 'two' ? 2 : word === 'three' ? 3 : /^\d+$/.test(word) ? Math.max(1, Number(word)) : 1
    return { lane: (m[2] ?? m[4] ?? '').toLowerCase(), need }
  }
  return null
}

// A dispatch on the named model; haiku named is done by sonnet or opus too (SKILL.md swaps it out for a diagnosis).
const onLane = (lane: string, model: string) => model === lane || (lane === 'haiku' && (model === 'sonnet' || model === 'opus'))
// A builder or errand sent: any one is a dispatch, one on the named model counts toward the lane.
async function credit($: $, lane: BossLiveLane, model: string) {
  if (!sends(lane)) return
  await update($, taskLane, n => ({ ...n, dispatched: true, sent: n.lane !== null && onLane(n.lane, model) ? n.sent + 1 : n.sent }))
}

// Registers a builder's light type from its own agent file; undefined when this Claude Code cannot.
async function registerLight($: $, lane: 'builder' | 'builder-deep'): Promise<string | undefined> {
  try {
    const [, head = '', prompt = ''] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(await $.fs.read(`${$.plugin.root}/agents/${lane}.md`)) ?? []
    if (prompt.trim() === '') return undefined
    const effort = /^effort:\s*(\S+)/m.exec(head)?.[1]
    const description = `Boss starts this one itself; dispatch ${lane} instead.`
    const spec = { description, prompt: prompt.trim(), tools: LIGHT_TOOLS, ...(effort === undefined ? {} : { effort }) }
    return (lane === 'builder' ? await $.agent.register({ name: 'builder-light', ...spec }) : await $.agent.register({ name: 'builder-deep-light', ...spec })).agent
  } catch {
    return undefined
  }
}

// Whether a builder needs every connector and skill: its brief names one, or the session cannot say.
async function needsFull($: $, brief: string): Promise<boolean> {
  const tools = readTools(brief)
  try {
    const commands = await $.command.list()
    const listed = await $.tool.list()
    return sendsOut(brief, listed, commands) || (tools !== '' && namesMore(tools, listed, commands))
  } catch {
    return tools !== '' || sendsOut(brief, [], [])
  }
}

// A reply that asks the person: numbered questions, the Reply "go" line, or a last sentence that asks and is no offer.
function asksPerson(answer: string): boolean {
  const prose = withoutCode(answer)
  const last = prose.trim().split(/(?<=[.!?])\s+/).at(-1) ?? ''
  return /^\s*\d+[.)]\s.*\?/m.test(prose) || QUESTION.test(prose) || (last.endsWith('?') && !OFFER.test(last))
}
// A question anywhere in the last paragraph counts too: "Which colour? I'd pick blue."
const asksAnything = (answer: string) => asksPerson(answer) || /\?(?=[\s"')*_]|$)/.test(withoutCode(answer).trim().split(/\n\s*\n/).pop() ?? '')

// A final reply, once per task and never while the person is asked, when their message named a lane and too few
// agents went out on it, or the reply's own triage line promises an agent and none went out.
function laneProblem(answer: string, n: BossLaneState, isAsking: boolean): string | null {
  if (n.reminded || isAsking) return null
  if (n.lane !== null) return n.sent >= n.need ? null : LANE_BACK(n.lane, n.sent, n.need)
  return !n.dispatched && TRIAGE.test(withoutCode(answer)) ? NO_AGENT : null
}

// A main-session read of the project: a Read, Grep, Glob or LS inside the session folder and outside the
// scratchpad (no memory, skill or plugin file), or Bash that only reads or searches.
async function isProjectRead($: $, e: { tool: unknown; command?: unknown }): Promise<boolean> {
  if (e.tool === 'Bash') {
    const parts = String(e.command ?? '').split(/&&|\|\||[;|\n]/).map(part => part.trim().replace(/^(?:\w+=\S*\s+)+/, ''))
    return !parts.some(part => /^git\b/.test(part)) && parts.some(part => BASH_READ.test(part))
  }
  if (!READS.includes(String(e.tool))) return false
  const cwd = await $.session.cwd().catch(() => null)
  const raw = pathOf(e) ?? (e as { path?: unknown }).path
  const path = cwd === null ? null : typeof raw !== 'string' ? cwd : raw.startsWith('~') ? null : clean(raw, cwd)
  return cwd !== null && path !== null && within(path, cwd) && !inScratch(path, null, await scratchOf($))
}

// Builders that handed back with no inspector sent since.
async function owedBuilders($: $): Promise<string[]> {
  const { agents } = await read($, live)
  const all = Object.entries(agents)
  // A film has had one only when the inspector was sent for it, not for work done beside it.
  const isFor = (id: string, a: BossLiveJob, b: BossLiveJob) => b.lane === 'inspector' && b.startedAt >= a.startedAt && (a.lane === 'filmmaker' ? b.boards?.includes(id) === true : b.boards?.every(one => agents[one]?.lane === 'filmmaker') !== true)
  return all.filter(([id, a]) => isBuilder(a.lane) && a.endedAt !== undefined && a.stopped !== true && a.isMidway !== true && a.isStills !== true && !all.some(([, b]) => isFor(id, a, b))).map(([id]) => id)
}
// Each owed builder is told once.
async function builderBack($: $, told: Set<string>): Promise<string[]> {
  const owed = (await owedBuilders($)).filter(id => !told.has(id))
  owed.forEach(id => told.add(id))
  const back = [...([...unchecked].some(id => films.get(id)?.isChecked !== true) ? [FILM_UNCHECKED] : []), ...(owed.length === 0 ? [] : [BUILDER_BACK])]
  unchecked.clear()
  return back
}

// Builders and film agents at work now: an ended one, a parked preview included, has left the jobs.
async function atWork($: $): Promise<string[]> {
  return Object.entries((await read($, live)).jobs).filter(([, job]) => isBuilder(job.lane)).map(([id]) => id)
}

// What no inspector has passed and no reply has said so: each builder's change, a NOT CHECKED or FAIL verdict, and
// boss's own change past the inline limit, by id. `text` that says NOT CHECKED, FAIL or not tried settles what is due so far.
async function stillDue($: $, text: string, sent: Set<string>): Promise<string[]> {
  const s = await read($, live)
  const { agents } = s
  const proof = workProof(s)
  // A builder is proven only by a verdict that came after it, never by an inspector merely starting, and only by one on
  // its own board while that is kept.
  const cameAt = (one: BossLiveProof | null | undefined) => (one?.verdict != null ? (one.doneAt ?? -1) : -1)
  const doneAt = Math.max(passedAt, isFilmBoard(s, s.card.id) ? -1 : cameAt(s.proof))
  const verdictFor = (id: string, a: BossLiveJob) => (a.lane === 'filmmaker' ? cameAt(boardOf(s, id)?.proof) : hasFilm(s) && a.board !== undefined && s.shelf[a.board] !== undefined ? cameAt(s.shelf[a.board]?.proof) : doneAt)
  const open = Object.entries(agents)
    .filter(([id, a]) => isBuilder(a.lane) && a.endedAt !== undefined && a.stopped !== true && a.isMidway !== true && a.isStills !== true && !sent.has(id) && verdictFor(id, a) < a.endedAt)
    .map(([id]) => id)
  // A stored NOT CHECKED or FAIL verdict counts once, keyed by when it came, so later chat turns are never nagged.
  const verdicts = [s.proof, ...Object.values(s.shelf).filter(board => hasFilm(s) && board.ask === s.ask.count).map(board => board.proof)].filter(one => one?.verdict === 'NOT CHECKED' || one?.verdict === 'FAIL')
  // The verdict alone is also settled by its own plain report: a passed test naming what did not run, or a fail left open.
  for (const one of verdicts) {
    if (!(one?.verdict === 'FAIL' ? /still failing/i : /I didn['’]t check/i).test(text)) continue
    sent.add(`verdict:${one?.doneAt}`)
    if (one === proof && isOwnDue(proof, sent) && (proof?.doneAt ?? -1) >= ownWork.changedAt) sent.add(ownWork.key)
  }
  const due = [...open, ...verdicts.map(one => `verdict:${one?.doneAt}`).filter(key => !sent.has(key)), ...(isOwnDue(proof, sent) ? [ownWork.key] : [])]
  if (!saysUnproven(text)) return due
  due.forEach(id => sent.add(id))
  return []
}
// A final reply, no agent running and nothing asked, with something still due: sent back once for each.
async function unproven($: $, answer: string, asked: boolean, sent: Set<string>): Promise<string | null> {
  const due = await stillDue($, answer, sent)
  // A background command is no agent: it never stands in for the inspector. Nor does a film being made beside this work.
  const { jobs, agents } = await read($, live)
  if (Object.values(jobs).some(job => job.lane !== 'command' && job.lane !== 'filmmaker') || QUESTION.test(withoutCode(answer))) return null
  // A picker answered earlier in the turn excuses no reply about boss's own change, nor a film that landed while it was
  // open; a reply that asks does.
  const now = due.filter(id => (id === ownWork.key ? !asksPerson(answer) && !ownWork.isParked : agents[id]?.lane === 'filmmaker' ? !asksPerson(answer) : !asked))
  if (now.length === 0) return null
  now.forEach(id => sent.add(id))
  return now.every(id => id === ownWork.key) ? OWN_BACK(ownWork.files, ownWork.lines) : NO_PASS
}

const NO_LOCKS = "':(exclude,glob)**/*.lock' ':(exclude,glob)**/*-lock.json' ':(exclude,glob)**/*-lock.yaml'"
// Counts what a push from folder $1 would send, by inspect.md's Release read base: prints the repo's top folder, then the
// lines added and deleted since it, the working tree and untracked text files included, lockfiles left out.
const COUNT_UNSHIPPED = String.raw`
export LC_ALL=C
top=$(git -C "$1" rev-parse --show-toplevel) && cd "$top" || exit 1
base=$(git merge-base HEAD '@{push}' || git -c push.default=current merge-base HEAD '@{push}' || git merge-base HEAD origin/HEAD) || {
  test -z "$(git for-each-ref --count=1 refs/remotes)" && base=$(git hash-object -t tree /dev/null)
} || exit 1
set -- . ${NO_LOCKS}
tracked=$(git -c diff.autoRefreshIndex=false diff --no-ext-diff --numstat "$base" -- "$@") || exit 1
echo "$top"
{ printf '%s\n' "$tracked"; git ls-files -o --exclude-standard -z -- "$@" | xargs -0 grep -hIc '' --; } | awk '{ n += $1 + $2 } END { print n + 0 }'
`
// The same files by name, each ended by a zero byte, the repo's folder first; new files only when $2 is set.
const NAME_UNSHIPPED = `adding=$2${COUNT_UNSHIPPED.slice(0, COUNT_UNSHIPPED.indexOf('tracked='))}` + String.raw`printf '%s\0' "$top"
git -c diff.autoRefreshIndex=false diff --no-ext-diff --name-only -z "$base" -- "$@" || exit 1
test -z "$adding" || git ls-files -o --exclude-standard -z -- "$@"
`
const FREE_LINES = 100
// Null when git cannot say, or takes too long.
async function unshipped($: $, folder: string): Promise<{ repo: string; lines: number } | null> {
  try {
    const ran = await $.process.run(['sh', '-c', COUNT_UNSHIPPED, 'sh', folder], { timeoutMs: 10_000 })
    const [, repo, lines] = /^(\/.*)\n(\d+)\s*$/.exec(ran.stdout) ?? []
    return ran.exitCode !== 0 || repo === undefined ? null : { repo, lines: Number(lines) }
  } catch {
    return null
  }
}

// Measures what the main session itself changed since its task began, in each git repo at or above the folders given:
// prints the store's path, then per repo its files, its lines added and deleted, and 1 when this call changed any.
// It writes only to the store, a temp folder: a copy of each repo's index, and the changed files as git objects.
// $1 `before` a call (what changed since the last one is someone else's), `join` (another call of boss's runs, so it may be
// boss's) or `after` it; $2 whose the call's changes are: `all` boss's, `none`, `named` (only files named in $6), `mixed`
// (as named, if it names any), or `brought` (as named while a merge or rebase is left open); $3 the store; $4 the session's
// scratch folder; $5 starts a new task; $7 the session's folder; $8 the home folder.
// Past 3 seconds it kills its own work, git's children too. A repo that was too slow in two tasks is left alone after that.
// `base` is the tree without boss's work: what others change goes into it, and boss's lines there so far into `done`.
const COUNT_OWN = String.raw`
export LC_ALL=C GIT_OPTIONAL_LOCKS=0 GIT_NO_LAZY_FETCH=1
umask 077
stage=$1 whose=$2 store=$3 scratch=$4 fresh=$5 names=$6 cwd=$7 home=$8
shift 8
slow() { awk -v id="$1" '$0 == id { n++ } END { exit n < 2 }' "$store/slow" 2>/dev/null; }
real() { test -d "$1" && (cd "$1" && pwd -P); }
# Whether the store may be used: a folder of boss's own name, never through a link, and not inside a repo, where it would
# be counted or committed. A home folder kept in git is never counted, so there it may be.
usable() {
  case "$store" in /*/boss-count-?*) ;; *) return 1 ;; esac
  test ! -L "$store" && test ! -L "$store/objects" || return 1
  at=$(dirname "$store") home1=$(real "$home")/ home2=$(real "$HOME")/
  until test -d "$at/"; do at=$(dirname "$at"); done
  (cd -P "$at/" && while test "$PWD" != /; do
    case "$home1" in "$PWD"/*) exit 0 ;; esac
    case "$home2" in "$PWD"/*) exit 0 ;; esac
    test ! -e .git || exit 1
    cd -P .. || exit 1
  done)
}
setup() {
  mkdir -p "$store" && test -O "$store" || return 1
  if test -n "$fresh"; then
    # busy names what the last run was at when it was killed.
    test ! -f "$store/busy" || cat "$store/busy" >> "$store/slow"
    # Nothing copied for the last task stays, only the list of repos that were too slow.
    for one in "$store"/*; do test "$one" = "$store/slow" || rm -rf "$one"; done
  fi
  mkdir -p "$store/objects" || return 1
  echo "$store"
  test "$stage" != before || date +%s > "$store/began"
  test -z "$names" || printf '%s\n' "$names" > "$store/names"
}
# An LFS filter would store objects in the repo, and a hook or a file watcher could write there too.
g() { git -c core.fsmonitor=false -c core.splitIndex=false -c core.hooksPath=/dev/null -c core.quotePath=false -c core.looseCompression=0 -c filter.lfs.clean= -c filter.lfs.process= -c filter.lfs.required=false "$@"; }
trees() { g diff-tree -r --no-renames --ignore-submodules=all "$@"; }
# Prints added, deleted, the old name and the name: a moved file counts only what changed in it.
lines() { trees -M --raw --numstat "$1" "$2" -- . ${NO_LOCKS} ':(exclude,glob)**/go.sum' ':(exclude,glob)**/bun.lockb' ':(exclude,glob)**/packages.lock.json' | awk -F'\t' 'BEGIN { n = m = 0 } /^:/ { was[n] = $2; is[n++] = $NF; next } { print $1 "\t" $2 "\t" was[m] "\t" is[m++] }'; }
only() { awk -F'\t' -v f="$1" 'BEGIN { while ((getline l < f) > 0) k[l] } $NF in k'; }
# HEAD's moves since the last look: a commit keeps what the tree held, anything else brings others' work.
moves() {
  awk -F'\t' -v seen="$(cat seen)" -v none="$none" 'NR > seen { split($1, a, " "); if (a[1] ~ /^0+$/) a[1] = none
    if (a[1] != a[2]) print ($2 ~ /^commit \(merge\)/ ? "merged" : $2 ~ /^commit/ ? "own" : $2 ~ /^reset/ ? "reset" : "theirs"), a[1], a[2] }' "$log" > moves
  test -s moves || test "$head" = "$(cat head)" || echo theirs "$(cat head)" "$head" > moves
}
put() {
  GIT_INDEX_FILE=$r/tmp g read-tree "$(cat "$1")" && awk -F'\t' '{ split($1, a, " "); print a[2] " " a[4] "\t" $2 }' raw | GIT_INDEX_FILE=$r/tmp g update-index --index-info && GIT_INDEX_FILE=$r/tmp g write-tree > new && mv new "$1"
}
# The files in raw are someone else's change over tree $1: boss's own lines in them until then ($2 lists its files) are kept.
theirs() {
  test -s raw || return 0
  cut -f2 raw > paths
  lines "$(cat base)" "$1" | only paths | only "$2" > kept
  cat kept >> done
  # The old name of a file boss moved goes from the base with it.
  awk -F'\t' -v no="$none" 'BEGIN { gsub(/./, "0", no) } $3 != $4 { print ":0 000000 " no " " no " D\t" $3 }' kept >> raw
  put base && put from
}
save() {
  echo "$now" > last; echo "$head" > head; echo "$n" > seen
  trees --name-only "$head" "$now" > dirty
}
count() {
  test "$stage" != join || test ! -f "$r/base" || return 0
  cd "$top" 2>/dev/null || return 1
  gd=$(git rev-parse --absolute-git-dir) && common=$(cd "$(git rev-parse --git-common-dir)" && pwd -P) || return 1
  # A throwaway repo: all of it in the scratch folder, no remote, and not where the session works.
  pad=$(real "$scratch")
  if test -n "$pad"; then
    case "$top/" in "$pad"/*) case "$common/" in "$pad"/*) case "$(real "$cwd")/" in "$top"/*) ;; *) test -n "$(git remote)" || return 0 ;; esac ;; esac ;; esac
  fi
  none=$(git hash-object -t tree /dev/null) && head=$(git rev-parse -q --verify HEAD || echo "$none") || return 1
  export GIT_OBJECT_DIRECTORY="$store/objects" GIT_ALTERNATE_OBJECT_DIRECTORIES="$common/objects"
  # Never makes the store itself again: the session may have ended and deleted it.
  { test -d "$r" || mkdir "$r"; } && echo "$top" > "$r/top" || return 1
  test -f "$r/index" || test ! -f "$gd/index" || { cp "$gd/index" "$r/index.new" && mv "$r/index.new" "$r/index"; }
  GIT_INDEX_FILE=$r/index g add -A --ignore-errors . 2>/dev/null
  now=$(GIT_INDEX_FILE=$r/index g write-tree) && log=$gd/logs/HEAD && test -n "$now" || return 1
  export GIT_DIR="$gd" GIT_WORK_TREE="$top"
  cd "$r" || return 1
  test -f "$log" || log=/dev/null
  n=$(awk 'END { print NR }' "$log")
  if test ! -f base; then
    : > mine; : > done; : > away; echo 0 0 0 > count
    # A clone or worktree this very call made starts at its own first commit; any other repo, as it is now.
    first=$(test "$stage" != after || awk -F'\t' -v since="$(cat ../began)" 'NR == 1 && $2 !~ /^commit/ { k = split($1, a, " "); if (a[k - 1] >= since) print a[2] }' "$log")
    if test -z "$first"; then echo "$now" > base; save; return 0; fi
    g rev-parse "$first^{tree}" > base; cp base last; echo "$first" > head; echo 1 > seen; : > dirty
  fi
  if test "$now" = "$(cat last)" && test "$head" = "$(cat head)"; then
    echo "$n" > seen
    test "$stage" != after || cat count
    return 0
  fi
  moves
  cp last from
  if test "$stage" = before; then
    while read -r kind old new; do test "$kind" != own || trees --name-only "$old" "$new" >> mine; done < moves
    trees "$(cat last)" "$now" > raw
    cat mine dirty > ok
    theirs "$(cat last)" ok
    save
    return 0
  fi
  while read -r kind old new; do
    if test "$kind" = own; then trees --name-only "$old" "$new" >> mine; continue; fi
    trees "$old" "$new" > raw
    # A commit that ends a merge brings only what the tree did not hold before this call.
    if test "$kind" = merged; then
      trees --name-only "$(cat from)" "$new" > kept
      awk -F'\t' 'BEGIN { while ((getline l < "kept") > 0) k[l] } $2 in k' raw > new && mv new raw
    fi
    # A reset is others' work only where the files moved with it; a soft one leaves boss's in the tree.
    if test "$kind" = reset; then
      trees --name-only "$new" "$now" > kept
      awk -F'\t' 'BEGIN { while ((getline l < "kept") > 0) k[l] } !($2 in k)' raw > new && mv new raw
      test ! -s raw || { put base && put from; }
    else theirs "$old" mine; fi
    test "$kind" != merged || trees --name-only "$old" "$new" >> mine
  done < moves
  if test "$whose" = brought; then
    whose=all
    for one in MERGE_HEAD CHERRY_PICK_HEAD REVERT_HEAD rebase-merge rebase-apply; do test ! -e "$gd/$one" || whose=named; done
  fi
  if test "$whose" != all; then
    trees "$(cat from)" "$now" | awk -F'\t' -v whose="$whose" 'BEGIN { while ((getline l < "../names") > 0) k[l]; while ((getline l < "away") > 0) back[l] }
      { b = $2; sub(/.*\//, "", b); if (whose != "none" && b in k) hits++; else if (whose == "none" || !($2 in back)) other[n++] = $0 }
      END { if (whose != "mixed" || hits) for (i = 0; i < n; i++) print other[i] }' > raw
    cat mine dirty > ok
    theirs "$(cat from)" ok
  fi
  # Changes put away, as by a stash: they come back as they were.
  mv dirty before; save
  cat mine dirty > ok
  awk 'BEGIN { while ((getline l < "ok") > 0) k[l] } !($0 in k)' before >> away
  { lines "$(cat base)" "$now" | only ok; cat done; } | awk -F'\t' '{ n += $1 + $2; if (!($4 in s)) { s[$4]; f++ } } END { printf "%d %d ", f, n }' > count
  { cat count; lines "$(cat from)" "$now" | only ok | awk 'END { print (NR > 0) }'; } > new
  echo 0 >> count
  cat new
}
work() {
  usable || exit 3
  setup || exit 1
  slow look && exit 1
  echo look > "$store/busy"
  {
    cat "$store"/*/top 2>/dev/null
    for at; do until test -d "$at/"; do at=$(dirname "$at"); done; echo "$at"; done | sort -u | while IFS= read -r at; do git -C "$at/" rev-parse --show-toplevel 2>/dev/null; done
  } | sort -u | while IFS= read -r top; do
    # Never the home folder's own repo, nor one above it.
    case "$(real "$home")/" in "$top"/*) continue ;; esac
    case "$(real "$HOME")/" in "$top"/*) continue ;; esac
    id=$(printf %s "$top" | cksum | tr ' ' -)
    r=$store/$id
    test "$top" != / && ! slow "$id" || continue
    echo "$id" > "$store/busy"
    # A repo that is gone, or that git cannot read now, keeps its last count; a ? says it is still there.
    (count) || test "$stage" != after || { test ! -e "$top/.git" || echo '0 0 ?'; cat "$r/count" 2>/dev/null; }
  done
  rm -f "$store/busy"
}
work "$@" &
job=$!
tree() { ps -A -o pid= -o ppid= | awk -v top="$job" '{ up[$1] = $2 } END { for (i in up) { p = i; for (d = 0; d < 50 && p != top && p in up; d++) p = up[p]; if (p == top) print i } }'; }
(trap 'kill $nap; exit' TERM; sleep 3 & nap=$!; wait $nap; kill -STOP $job $(tree); kill -STOP $(tree); kill -KILL $job $(tree)) > /dev/null 2>&1 &
guard=$!
wait $job 2>/dev/null
code=$?
kill $guard 2>/dev/null
# The words of the command stay no longer than the look at them; 3 says the store is not boss's to touch.
test $code = 3 || rm -f "$store/names"
exit $code
`
// Deletes the store $1, unless it is a link or not boss's. The delete goes on if the session ends first; a look still
// running may write while it does, so it is tried twice.
const DROP_OWN = String.raw`
case "$1" in /*/boss-count-?*) ;; *) exit 0 ;; esac
test ! -L "$1" && test -d "$1" && test -O "$1" || exit 0
nohup sh -c 'rm -rf "$1" || rm -rf "$1"' sh "$1" > /dev/null 2>&1 &
`
// The main session's own edits in the person's current task. shortcut: a reload forgets them and starts from zero; move
// them into `live` if that matters.
type Own = { key: string; ask: string; files: number; lines: number; changedAt: number; isFresh: boolean; isInline: boolean; isTold: boolean; isTriaged: boolean; isOff: boolean; isParked: boolean; isResent: boolean }
let ownSeq = 0
const newOwn = (ask: string): Own => ({ key: `own:${++ownSeq}`, ask, files: 0, lines: 0, changedAt: -1, isFresh: true, isInline: false, isTold: false, isTriaged: false, isOff: false, isParked: false, isResent: false })
let ownWork = newOwn('')
let ownStore = ''
// One measuring at a time, so calls that run at once are counted as one; `flying` holds what those name.
let counting: Promise<unknown> = Promise.resolve()
const flying = new Map<object, string>()
// Calls of agents that may write, running now and started so far.
let agentWrites = 0
let agentWriteSeq = 0
const FREE_FILES = 3

const isFilmBoard = (s: BossLiveState, id: string) => s.agents[id]?.lane === 'filmmaker'
const boardOf = (s: BossLiveState, id: string): BossLiveBoard | undefined => (id === s.card.id ? { proof: s.proof, task: s.task, said: s.said, words: s.card.words, ask: s.card.ask } : s.shelf[id])
// What was proven of all work that is no film: the card's, else the last pass set beside it.
function workProof(s: BossLiveState): BossLiveProof | null {
  if (!isFilmBoard(s, s.card.id)) return s.proof
  return Object.entries(s.shelf).filter(([id, board]) => !isFilmBoard(s, id) && board.proof?.verdict === 'PASS').map(([, board]) => board.proof).sort((a, b) => (b?.doneAt ?? 0) - (a?.doneAt ?? 0))[0] ?? null
}
const lastPass = (proof: BossLiveProof | null) => Math.max(passedAt, proof?.verdict === 'PASS' ? (proof.doneAt ?? -1) : -1)
// Past the inline limit with no inspector PASS since the last edit, and not yet said or sent back.
function isOwnDue(proof: BossLiveProof | null, sent: Set<string>): boolean {
  return !ownWork.isInline && (ownWork.files > FREE_FILES || ownWork.lines > FREE_LINES) && lastPass(proof) < ownWork.changedAt && !sent.has(ownWork.key)
}

// A command that plainly only reads, pushes or asks GitHub: nothing to measure (what gh pulls in is others' work, taken
// at the next look). Anything else is measured.
const ONLY_READS = /^(?:cat|head|tail|less|grep|egrep|fgrep|rg|ag|find|ls|tree|wc|pwd|cd|pushd|popd|echo|printf|which|type|file|stat|du|df|diff|cmp|jq|sort|uniq|cut|tr|sed|date|sleep|true|false|test|gh|\[)$/
const GIT_READS = /^(?:status|log|diff|show|rev-parse|rev-list|blame|ls-files|ls-tree|ls-remote|grep|cat-file|describe|reflog|merge-base|shortlog|for-each-ref|show-ref|branch|remote|fetch|push|tag)$/
const isRead = ({ words, outs }: Segment): boolean => {
  if (outs.some(to => !to.startsWith('/dev/'))) return false
  const [head, ...args] = words.slice(words.findIndex(w => !/^\w+=/.test(w)))
  if (head === undefined || words.every(w => /^\w+=/.test(w))) return true
  if (head === 'git') return GIT_READS.test(args.find((a, k) => !a.startsWith('-') && !['-C', '-c'].includes(args[k - 1] ?? '')) ?? '') && !args.some(a => a.startsWith('--output'))
  const writes = head === 'sed' ? /^-[a-zA-Z]*i|^--in-place/ : head === 'find' ? /^-(?:exec|ok|delete|fprint|fls)/ : head === 'sort' ? /^-[a-zA-Z]*o|^--output/ : null
  return ONLY_READS.test(head) && (writes === null || !args.some(a => writes.test(a)))
}
const readsOnly = (command: string) => !/\$\(|`|[<>]\(/.test(command) && parse(command).every(isRead)

// A test, lint, type check, build, install or code generator: what it leaves (a report, a snapshot, generated files) is no edit of boss's, unless it
// is told to fix files. Anything not known here is taken for an edit.
const RUNNER = /^(?:(?:\w+=\S*|env|time|command|exec|nohup|npx|bunx|timeout\s+\S+|(?:npm|pnpm|yarn)\s+(?:exec|dlx)|(?:poetry|uv|pipenv|bundle)\s+(?:run|exec))\s+(?:-\S+\s+)*)+/
const CHECK = new RegExp(
  [
    String.raw`(?:npm|pnpm|yarn|bun)\s+(?:(?:-C|-w|-F|--prefix|--filter|--workspace|--cwd)[=\s]\S+\s+|-\S+\s+)*(?:run\s+|run-script\s+)?(?:t|tests?|build|lint|type-?check|tsc|check|coverage|e2e|verify|validate|install|i|ci|add|generate|codegen|gen)(?:[:.-]\S+)?`,
    'vitest|jest|mocha|ava|tsc|vue-tsc|eslint|stylelint|pytest|py\\.test|tox|nox|mypy|pyright|flake8|pylint|rspec|phpunit|phpstan|gradlew?|mvnw?|webpack|rollup|tsup|esbuild|ctest|cypress|playwright|xcodebuild',
    String.raw`(?:go|cargo|deno|swift|dotnet|mix|composer|make|just|rake|next|vite|astro|nuxt|turbo|nx|ng)\s+(?:run\s+)?(?:tests?|build|check|clippy|vet|lint|typecheck|nextest|generate|codegen|gen)`,
    String.raw`prisma\s+generate|graphql-codegen|ruff\s+check|biome\s+check|prettier\s+(?:--check|-c)|claude\s+plugin\s+(?:test|validate)|node\s+--test|python3?\s+-m\s+(?:pytest|unittest|mypy|build|coverage)`,
    String.raw`(?:node|tsx|ts-node|bun|python3?|ruby|bash|sh)\s+(?:\S*[/_.-])?(?:tests?|spec)(?:[/_.-]\S*)?`,
  ].map(one => `(?:${one})`).join('|').replace(/^/, '^(?:').concat(String.raw`)(?=\s|$)`),
)
const FIXES = /\s--(?:fix|write|apply)|:(?:fix|write|format)\b/
const isCheck = ({ words }: Segment) => {
  const text = `${words.join(' ')} `.replace(RUNNER, '').replace(/^\S*\//, '')
  return CHECK.test(text) && !FIXES.test(text)
}
// What stands beside a check and changes no file itself: git (its commits keep what the tree holds), a log, a shell word.
const BESIDE = /^(?:git|tail|head|grep|rg|tee|wc|sort|mkdir|for|done|fi|then|do|else|\}|export|set|source|kill|wait)$/
const LEAVES = /^--?(?:o|out\w*|output[\w.-]*|\S*report\S*|\S*file|\S*xml|log\S*|cov\S*)(?:=(.*))?$/i
// `then npm test` is npm test.
const steps = (command: string) => parse(command).map(one => ({ ...one, words: one.words.slice(one.words.findIndex(w => !/^(?:if|then|do|else|elif|while|until|!|\{|\()$/.test(w))) }))
// Whose changes a command with a check in it makes, and the names it leaves; null when it runs none.
function checkOf(command: string): { whose: 'named' | 'mixed' | 'all'; leaves: string[] } | null {
  const all = steps(command)
  const checks = all.filter(isCheck)
  if (checks.length === 0) return null
  const logs = all.filter(one => !checks.includes(one) && /^(?:tail|head|grep|rg|tee|wc|sort)$/.test(one.words[0] ?? ''))
  const leaves = [
    ...[...checks, ...logs].flatMap(one => one.outs),
    ...logs.filter(one => one.words[0] === 'tee').flatMap(one => one.words.slice(1)),
    ...checks.flatMap(({ words }) => words.flatMap((w, k) => { const m = LEAVES.exec(w); return m === null ? [] : [m[1] ?? words[k + 1] ?? ''] })),
  ].map(path => path.split('/').pop() ?? '')
  const edits = all.filter(one => !checks.includes(one) && !BESIDE.test(one.words[0] ?? '') && !isRead(one))
  // A pattern or a variable names no file, so nothing can be told apart.
  const isOpen = edits.some(one => [...one.words, ...one.outs].some(w => /[*?$]/.test(w)))
  return { whose: edits.length === 0 ? 'named' : isOpen ? 'all' : 'mixed', leaves }
}

// Whether a call that could not be measured may have edited a repo: a file in one, or a command with a step that is no
// read, no check and no git that keeps the tree.
async function mayEdit($: $, command: string, target: string | null): Promise<boolean> {
  if (target === null) return steps(command).some(one => !isCheck(one) && !isRead(one) && (one.words[0] === 'git' ? one.words.some(w => /^(?:apply|mv|rm|restore)$/.test(w)) : one.words[0] === 'tee' || one.outs.some(to => !to.startsWith('/dev/')) || !BESIDE.test(one.words[0] ?? '')))
  for (let at = clean(`${target}/..`); at !== null && at !== '/'; at = clean(`${at}/..`)) if (await $.fs.exists(`${at}/.git`).catch(() => false)) return true
  return false
}

// The folders a command may change: where it runs, each `cd`, and every absolute or ../ path it names, a here-document's too.
// shortcut: a script that names its folder nowhere in the command is seen only in a repo this task already touched.
function foldersOf(command: string, cwd: string, home: string | null): string[] {
  const found = new Set(/^\s*\(/.test(command) ? [cwd] : [])
  let here = cwd
  const go = (path: string) => clean(home === null ? path : path.replace(/^(?:~|\$HOME|\$\{HOME\})(?=\/|$)/, home), here)
  const add = (path: string) => {
    const full = /^(?:\/|~\/|\$HOME\b|\$\{HOME\}|\.\.\/)/.test(path) ? go(path) : null
    if (full !== null && full !== '/' && !/^\/(?:dev|usr|bin|sbin|etc|opt|proc|System)\//.test(full)) found.add(full)
  }
  for (const { words, outs } of parse(command)) {
    if (/^\(*(?:cd|pushd|popd)$/.test(words[0] ?? '')) {
      // A folder that cannot be read here: back to the session's, its value is found where it was set.
      const to = words[1] ?? ''
      here = to === '' || /^-|\$(?!HOME|\{HOME)/.test(to) ? cwd : (go(to.replace(/\)+$/, '')) ?? cwd)
      continue
    }
    if (words.some(w => !/^\w+=/.test(w)) || outs.length > 0) found.add(here)
    for (const word of [...words, ...outs]) add(word.replace(/^[\w-]+=/, ''))
  }
  for (const m of command.matchAll(/(["'])((?:~?|\.\.)\/[^"'\n]+)\1|(?:^|[\s=(])((?:~?|\.\.)\/[^\s"'`;|&<>()]+)/g)) add(m[2] ?? m[3] ?? '')
  return [...found].slice(0, 20)
}

// Git commands that leave others' work in the tree with no commit: always, or only when they stop half way.
const LOOSE = /\bgit\b[^\n;|&]*\b(?:stash\s+(?:pop|apply)|(?:merge|cherry-pick|revert)\b[^\n;|&]*\s(?:--squash|--no-commit|-n)\b|(?:checkout|restore)\b[^\n;|&]*\s(?:--\s|--source|-s\s))/
const BRINGS = /\bgit\b[^\n;|&]*\b(?:merge|pull|rebase|cherry-pick|revert|am)\b/
async function sessionId($: $): Promise<string> {
  try {
    return (await $.session.id()).replace(/[^\w-]/g, '')
  } catch {
    return String(await $.clock.now())
  }
}
// The folder of a session's copies.
async function storeOf($: $, id: string): Promise<string> {
  const known = await scratchOf($)
  const base = known === null || known.endsWith('*') ? ((await $.env.get('TMPDIR').catch(() => undefined)) ?? '/tmp') : known
  return `${base}/boss-count-${id}`
}
// Null when git cannot say or takes too long: that task is measured no more, so the wait is never paid twice.
async function measure($: $, task: Own, stage: 'before' | 'join' | 'after', whose: string, names: string, folders: string[]) {
  const ran = counting.then(async () => {
    if (task.isOff || task !== ownWork) return null
    try {
      const known = await scratchOf($)
      const scratch = known === null || known.endsWith('*') ? '' : known
      // Named before the first run, so one that is killed leaves no second folder behind.
      if (ownStore === '') ownStore = await storeOf($, await sessionId($))
      const cwd = await $.session.cwd().catch(() => '')
      const home = (await $.env.get('HOME').catch(() => undefined)) ?? ''
      const { exitCode, stdout } = await $.process.run(['sh', '-c', COUNT_OWN, 'sh', stage, whose, ownStore, scratch, task.isFresh ? '1' : '', names, cwd, home, ...folders], { timeoutMs: 6000 })
      const [store = '', ...repos] = stdout.trim().split('\n')
      if (exitCode !== 0 || !store.startsWith('/')) throw new Error('not measured')
      task.isFresh = false
      const counts = repos.map(line => line.split(' ').map(Number))
      const sum = (k: number) => counts.reduce((all, one) => all + (one[k] ?? 0), 0)
      return { files: sum(0), lines: sum(1), isChanged: counts.some(one => (one[2] ?? 0) > 0), isUnread: repos.includes('0 0 ?') }
    } catch {
      task.isOff = true
      return null
    }
  })
  counting = ran
  return ran
}

// Measures around one call of the main session that may write; the function it gives back takes the tree after the call
// and says what the main model should be told beside its result.
// shortcut: what a background command writes after its call returned counts as someone else's; watch its end if that matters.
async function watchOwn($: $, e: { tool: unknown; command?: unknown }, target: string | null): Promise<(isDenied: boolean) => Promise<string[]>> {
  const task = ownWork
  const command = e.tool === 'Bash' ? String(e.command ?? '') : ''
  const cwd = await $.session.cwd().catch(() => null)
  const home = (await $.env.get('HOME').catch(() => undefined)) ?? null
  const folders = target !== null ? [clean(`${target}/..`) ?? '/'] : cwd === null ? [] : foldersOf(command, cwd, home)
  const isShared = async () => agentWrites > 0 || Object.values((await read($, live)).jobs).some(job => isBuilder(job.lane) || (job.lane === 'codex' && job.phase === 'building'))
  const wasShared = await isShared()
  const seqThen = agentWriteSeq
  const id = {}
  const stage = flying.size === 0 ? 'before' : 'join'
  flying.set(id, target ?? command)
  await measure($, task, stage, 'all', '', folders)
  return async isDenied => {
    // Each word a path could end in, so a file the call names is known by it.
    const check = checkOf(command)
    const names = [...new Set([...(target === null ? [] : [target.split('/').pop() ?? '']), ...[...flying.values()].join('\n').split(/[\s/"'`;|&<>()[\]{}=:,*?$\\]+/)])].filter(name => check?.leaves.includes(name) !== true).join('\n').slice(0, 60_000)
    flying.delete(id)
    // An Edit or Write with nothing beside it changes the file it names: the rest is the person's, saved while it waited for a yes.
    const isAlone = target !== null && stage === 'before' && flying.size === 0
    const isOthers = (CODEX.exec(command)?.[1] === 'task' && /\s--write\b/.test(command)) || outsideRun(command) !== null
    const whose = isOthers ? 'none' : wasShared || seqThen !== agentWriteSeq || (await isShared()) || isAlone || LOOSE.test(command) ? 'named' : check !== null && check.whose !== 'all' ? check.whose : BRINGS.test(command) ? 'brought' : 'all'
    const now = await measure($, task, 'after', whose, whose === 'all' || whose === 'none' ? '' : names, folders)
    if (now !== null) Object.assign(task, { files: now.files, lines: now.lines })
    // An edit that could not be measured still cancels the PASS that came before it.
    const isUnseen = (now === null || now.isUnread) && !isDenied && whose !== 'none' && lastPass(workProof(await read($, live))) >= task.changedAt && (await mayEdit($, command, target))
    if (now?.isChanged === true || isUnseen) {
      task.changedAt = await $.clock.now()
      // What was said, sent back or refused covered the work until here.
      task.key = `own:${++ownSeq}`
      task.isParked = false
      await takeOver($, target === null)
      // Fixed after a FAIL: another inspector's pass may replace it.
      await update($, live, freeFails)
    }
    if (isDenied || task.isInline) return []
    const told: string[] = []
    // A project with no git still has its first edit.
    const isEdit = now?.isChanged === true || (target !== null && cwd !== null && within(target, cwd) && !inScratch(target, null, await scratchOf($)))
    if (isEdit && !task.isTriaged) {
      task.isTriaged = true
      if (!(await hasTriage($, task.ask))) told.push(TRIAGE_DUE)
    }
    if (!task.isTold && now !== null && (now.files > FREE_FILES || now.lines > FREE_LINES)) {
      task.isTold = true
      told.push(OWN_BIG(now.files, now.lines))
    }
    return told
  }
}
// Whether the main session printed a triage line since the task's ask; false when the chat cannot be read.
async function hasTriage($: $, ask: string): Promise<boolean> {
  const rows = await $.session.messages({ last: 200 }).catch(() => null)
  if (!Array.isArray(rows)) return false
  const words = ask.replace(/^\s*\/boss\S*\s*/, '').trim().slice(0, 100)
  const from = rows.findLastIndex(row => row.role === 'user' && words !== '' && row.text.includes(words))
  return rows.slice(Math.max(0, from)).some(row => row.role === 'assistant' && TRIAGED.test(row.text))
}

// What a push or merge from `repo` (null: not known) would send out unread since its last one: builds (Codex's too)
// that ended after the last full read, and the latest reader when it did not open every part.
// Whether files a push from `folder` would send were changed in the repo between the two times. Unsure is yes. `isAdding`:
// the same command adds new files first.
async function sentSince($: $, folder: string | null, since: number, until: number, isAdding: boolean): Promise<boolean> {
  if (folder === null) return true
  const ran = await $.process.run(['sh', '-c', NAME_UNSHIPPED, 'sh', folder, isAdding ? '1' : ''], { timeoutMs: 10_000 }).catch(() => null)
  const [top = '', ...files] = ran?.exitCode === 0 ? ran.stdout.split('\0').filter(one => one !== '') : []
  if (!top.startsWith('/') || files.length > 2000) return true
  const times = await Promise.all(files.map(file => modifiedAt($, `${top}/${file}`)))
  return times.some(at => at !== null && at > since && at <= until)
}
async function unread($: $, repo: string | null, shippedAt: number, isAdding = false) {
  // An agent whose brief named other repos has no part in this one.
  const all = Object.entries((await read($, live)).agents).filter(([, a]) => repo === null || a.repos === undefined || a.repos.some(one => within(repo, one) || within(one, repo)))
  const isFull = (a: BossLiveJob) => a.endedAt !== undefined && a.stopped !== true && (a.parts?.length ?? 0) > 0 && a.opened?.length === a.parts?.length
  const readers = all.filter(([, a]) => a.lane === 'reader')
  const readAt = Math.max(shippedAt, ...readers.filter(([, a]) => isFull(a)).map(([, a]) => a.partsAt ?? 0))
  const ended = all.filter(([, a]) => (isBuilder(a.lane) || (a.lane === 'codex' && a.phase === 'building')) && (a.endedAt ?? -1) > readAt)
  // A film agent works outside the repo but for the film it lands: a build only when that is among what goes out.
  const isBuild = await Promise.all(ended.map(([, a]) => a.lane !== 'filmmaker' || sentSince($, repo, Math.max(readAt, a.firstAt ?? a.startedAt), a.endedAt ?? 0, isAdding)))
  const builds = ended.filter((_, k) => isBuild[k]).map(([id]) => id)
  const latest = readers.filter(([, a]) => a.startedAt > shippedAt).sort(([, a], [, b]) => a.startedAt - b.startedAt).at(-1)
  const open = latest === undefined || isFull(latest[1]) ? null : { id: latest[0], left: (latest[1].parts?.length ?? 0) - (latest[1].opened?.length ?? 0) }
  return { builds, open, wasRead: readAt > shippedAt }
}

// One push or merge: what its refusal is owed for (`due`, by id), the size when counted, and whether it goes out unread.
async function shipment($: $, ship: { folder: string | null; isPush: boolean }, isAdding: boolean) {
  const size = ship.isPush && ship.folder !== null ? await unshipped($, ship.folder) : null
  const repo = size?.repo ?? ship.folder
  const at = await read($, ships)
  const { builds, open, wasRead } = await unread($, repo, repo === null ? Math.max(-1, ...Object.values(at)) : (at[repo] ?? -1), isAdding)
  const isDue = size === null ? builds.length > 0 || open !== null : size.lines > FREE_LINES && (!wasRead || builds.length > 0)
  const ids = [...(size === null ? [] : [`push:${repo}`]), ...builds, ...(open === null ? [] : [open.id])]
  return { repo, lines: size?.lines ?? null, builds, left: open?.left ?? 0, due: isDue ? ids : [], isUnread: isDue && !wasRead && (size !== null || builds.length > 0) }
}

// A part counts as opened only by a Read of the whole file that worked; /tmp and /private/tmp are one folder.
async function openPart($: $, id: string, path: string) {
  const full = clean(path)
  if (full === null) return
  await update($, live, s => {
    const reader = s.agents[id]
    const part = reader?.parts?.find(one => within(full, one))
    if (reader === undefined || part === undefined || reader.opened?.includes(part)) return s
    return { ...s, agents: { ...s.agents, [id]: { ...reader, opened: [...(reader.opened ?? []), part] } } }
  })
}

// The session's scratch root: its scratchpad, else its claude-N TMPDIR (null: neither).
async function scratchOf($: $): Promise<string | null> {
  const dir = (await $.session.info().catch(() => null))?.scratchpadDir
  return scratchRoot(dir, await $.env.get('TMPDIR').catch(() => undefined))
}

// Where a builder may write. shortcut: no session folder (tests, odd hosts) leaves writes unchecked.
async function writeRoots($: $, agentId?: string): Promise<Roots | null> {
  try {
    const cwd = await $.session.cwd()
    const scratch = await scratchOf($)
    const repos = agentId === undefined ? [] : ((await read($, live)).agents[agentId]?.repos ?? [])
    return { cwd, repos, scratch }
  } catch {
    return null
  }
}

// Why a REPO outside the session folder may not become a write root; null when it may.
async function repoProblem($: $, repo: string): Promise<string | null> {
  const home = clean((await $.env.get('HOME').catch(() => undefined)) ?? '')
  const config = clean((await $.env.get('CLAUDE_CONFIG_DIR').catch(() => undefined)) ?? (home === null ? '' : `${home}/.claude`))
  if (repo === '/') return 'the filesystem root'
  if (home !== null && within(home, repo)) return 'your home folder or above it'
  if (config !== null && within(repo, config)) return 'inside the Claude config folder'
  if (home !== null && within(repo, home) && repo.slice(home.length + 1).startsWith('.')) return 'inside a hidden folder of your home'
  const entries = await $.fs.list(repo).catch(() => null)
  if (entries === null) return 'not a folder'
  if (entries.some(f => f.name === '.git')) return null
  const dirs = entries.filter(f => f.kind === 'dir').map(f => $.fs.exists(`${repo}/${f.name}/.git`).catch(() => false))
  return (await Promise.all(dirs)).some(Boolean) ? null : 'a folder that has no .git in it or a folder just inside it'
}

async function agentLane($: $, agentId: string): Promise<BossLiveLane | undefined> {
  const known = (await read($, live)).agents[agentId]
  if (known !== undefined) return known.lane
  try {
    const agent = (await $.agent.list()).find(one => one.id === agentId)
    return agent === undefined ? undefined : laneOf(agent.type)
  } catch {
    return undefined
  }
}

// One job changed where it is kept: on the card, and in the list a resumed agent is known by.
function withJob(s: BossLiveState, id: string, change: (job: BossLiveJob) => BossLiveJob): BossLiveState {
  const known = s.agents[id]
  if (known === undefined) return s
  const next = change(known)
  return { ...s, agents: { ...s.agents, [id]: next }, jobs: s.jobs[id] === undefined ? s.jobs : { ...s.jobs, [id]: next } }
}
const changeJob = ($: $, id: string, change: (job: BossLiveJob) => BossLiveJob) => update($, live, s => withJob(s, id, change))

const FILM_MS = 5000
// How long a film agent whose turn is over may wait with no picture coming and nothing of its own running.
const FILM_IDLE_MS = 2 * 60_000
let filmPoll: { cancel: () => void } | null = null
// When each waiting film was first seen with nothing coming.
const idleSince = new Map<string, number>()
// Film agents whose commands or files named their folder, and those already told to.
const filmNamed = new Set<string>()
const filmTold = new Set<string>()
let filmSeq = 0
// Films reported finished and not passed since, with how many messages their agent got after. The first may drop the film
// itself; a later one drops the change before it. shortcut: a reload forgets them, and a dropped change takes the film along.
const finishedFilms = new Map<string, number>()
// Finished films a change to was dropped, until their agent goes on.
const keptFilms = new Set<string>()
// A film dropped, or a change to it: the end of its killed drawing is no word to its agent to go on.
const isLetGo = (s: BossLiveState, id: string) => s.agents[id]?.isDropped === true || keptFilms.has(id)
function countWord(id: string, message: string, isNew: boolean) {
  const count = finishedFilms.get(id)
  if (count === undefined) return
  const fate = fateOf(message)
  finishedFilms.set(id, fate === 'stays' ? 2 : fate === 'goes' ? 1 : count + (isNew ? 1 : 0))
}
const look = ($: $, job: BossLiveJob) => (job.film === undefined ? null : lookAt($, job.film, job.film.from ?? job.startedAt))
const isFilming = async ($: $, job: BossLiveJob, now: number) => job.film !== undefined && isDrawing(await look($, job), job.film, now)
// Whether a film agent whose turn just ended with no report goes on: it waits for work of its own, or for a render it started.
async function isUnfinished($: $, id: string, job: BossLiveJob): Promise<boolean> {
  if (await isFilming($, job, await $.clock.now())) return true
  const seen = await look($, job)
  if (job.film?.from !== undefined && (seen === null || seen.done !== seen.total)) return true
  return (await $.agent.list().catch(() => [])).some(one => one.id === id && one.status === 'waiting')
}
// Ends a film nobody is making any more, the card hidden or not; its count is read as the card draws.
function armFilms($: $) {
  if (filmPoll === null) filmPoll = $.clock.every(FILM_MS, () => void pollFilms($).catch(() => undefined))
}
async function pollFilms($: $) {
  const waiting = Object.entries((await read($, live)).jobs).filter(([, job]) => job.isMidway === true)
  if (waiting.length === 0) {
    filmPoll?.cancel()
    filmPoll = null
    idleSince.clear()
    return
  }
  const agents = await $.agent.list().catch(() => [])
  const now = await $.clock.now()
  for (const [id, job] of waiting) {
    const status = agents.find(one => one.id === id)?.status
    const seen = await look($, job)
    const isAlive = status === 'waiting' || status === 'running' || (status === 'completed' && seen === null ? false : await isFilming($, job, now))
    if (isAlive) idleSince.delete(id)
    else if (!idleSince.has(id)) idleSince.set(id, now)
    const idle = now - (idleSince.get(id) ?? now)
    // Claude Code calls it finished, and no picture says otherwise: over, though its last words were no report.
    if (status === 'completed' && (seen === null || seen.done === seen.total) && idle >= FILM_MS) {
      idleSince.delete(id)
      await endJob($, id, '', { timer: true })
    } else if (status === 'killed' || status === 'failed' || idle >= FILM_IDLE_MS) {
      idleSince.delete(id)
      await endJob($, id, '', { stopped: true, timer: true })
    }
  }
}
// A command that only waits for pictures or counts them, run in the background or not.
const isWait = (command: string) => steps(command.replace(/\bkill\s+-0\b/g, 'test')).every(one => isRead(one) || /^(?:for|done|fi|wait|esac|\[\[|pgrep|ps|lsof|jobs|ffprobe)$/.test(one.words[0] ?? ''))
// A command that draws the film: a step that starts the 3D program on a script or a scene, or a script named for drawing.
// What waits, checks, joins or measures only names those, so each step is judged by what it runs.
const WRAPS = /^(?:\w+=.*|nohup|env|time|nice|exec|command|caffeinate|setsid|timeout|-\S*|\d+\w?)$/
const isRender = (command: string): boolean =>
  steps(command).some(({ words: all }) => {
    const words = all.map(one => one.replace(/^\(+/, '')).filter(one => one !== '')
    const at = words.findIndex(one => !WRAPS.test(one))
    const [head = '', ...args] = at < 0 ? [] : words.slice(at)
    const inner = /(?:^|\/)(?:ba|z|da)?sh$/.test(head) ? args[args.findIndex(one => /^-\w*c$/.test(one)) + 1] : undefined
    if (inner !== undefined && args.some(one => /^-\w*c$/.test(one))) return isRender(inner)
    if (/(?:^|\/)blender(?:\.exe)?$/i.test(head) || head.startsWith('$')) return args.some(one => /^(?:-P|--python|-a|--render-anim|-f|--render-frame)$/.test(one))
    const script = /(?:^|\/)(?:python[\d.]*|node|(?:ba|z|da)?sh)$/.test(head) ? (args.find(one => !one.startsWith('-')) ?? '') : /[./]/.test(head) ? head : ''
    const name = script.split('/').pop() ?? ''
    return /render|draw/i.test(name) && !/check|count|measure|probe|test|verify|wait|watch/i.test(name)
  })
// A video maker's command that draws its film whole: film.mjs, HyperFrames, or real.mjs, which also checks it.
const isFilmRender = (command: string) =>
  steps(command).some(({ words }) => {
    const [program = '', what] = words.slice(words.findIndex(one => !WRAPS.test(one) && !/(?:^|[\\/])node(?:\.exe)?$/.test(one)))
    const name = program.split(/[\\/]/).pop() ?? ''
    return what === 'render' ? /^(?:film\.mjs|hyperframes(?:\.cmd)?)$/.test(name) || name.startsWith('$') : name === 'real.mjs' && what !== undefined && what !== 'look'
  })
// check.mjs's own last line, printed or read from a log; never the line of code that prints it.
const isFilmPass = (result: unknown) => /(?:"|\\n|\\t|→)every measured point passed(?:"|\\n|\\r)/.test(JSON.stringify(result) ?? '')
// A finished film handed back that check.mjs did not pass since it was last drawn. A page with no film is none.
function isUncheckedFilm(id: string, answer: string): boolean {
  const film = films.get(id)
  if (film === undefined || film.isChecked || readStatus(answer) !== 'done') return false
  return film.isDrawn || /\.mp4\b/i.test(/^[\s*]*FILES[\s*]*:([\s\S]*?)(?=^[\s*]*[A-Z][A-Z ]+[\s*]*:|(?![\s\S]))/m.exec(answer)?.[1] ?? '')
}
// The film's numbered pictures read into a film file.
const isJoin = (command: string) => /\bffmpeg\b[\s\S]*\s-i\s+(?:"[^"]*(?:%\d*d|\*)|'[^']*(?:%\d*d|\*)|[^\s"']*(?:%\d*d|\*))/.test(command) && !/preview|-f\s+null\b/i.test(command)
// Started by the tool or by a lone `&`, never one inside a quote or a here-document (a script being written).
const inBackground = (e: { command: string }) =>
  (e as { run_in_background?: unknown }).run_in_background === true ||
  /(?:^|[^&>|<])&(?![&>])/.test(e.command.replace(/<<-?\s*["']?(\w+)["']?[\s\S]*?\n\s*\1(?=\s|$)/g, '').replace(/"[^"]*"|'[^']*'/g, ''))
// What a film agent's own command did to its pictures: started a render, stopped it, or cleared them.
async function followFilm($: $, id: string, film: BossLiveFilm, e: { command: string }, result: unknown, calledAt: number) {
  const isLaunch = (inBackground(e) || typeof (result as { backgroundTaskId?: unknown } | undefined)?.backgroundTaskId === 'string') && isRender(e.command)
  const isStop = /\b(?:p?kill|killall|taskkill|Stop-Process)\b(?!\s+-0)/.test(e.command)
  const isCleared = film.dir !== null && /\brm\b|\bfind\b.*\s-delete\b/.test(e.command) && e.command.includes(film.dir.split('/').pop() ?? film.dir)
  if (!isLaunch && !isStop && !isCleared) return
  const now = await $.clock.now()
  await changeJob($, id, job => ({ ...job, film: { dir: film.dir, ...(isLaunch ? { from: calledAt } : isStop ? { ...film, stoppedAt: now } : {}) } }))
}

async function addJob($: $, id: string, started: BossLiveJob, goal: string | null = null) {
  let isNewRun = false
  beats.set(id, { count: 0, steps: [], ...beats.get(id), last: started.startedAt, since: started.startedAt })
  await update($, live, was => {
    // An agent has its board by now; a job of another kind gets one here.
    const placed = started.board !== undefined || started.lane === 'command' ? { s: was, board: was.card.id } : place(was, started.lane)
    const s = placed.s
    const job = { ...started, board: started.board !== undefined && boardOf(s, started.board) !== undefined ? started.board : placed.board, firstAt: started.firstAt ?? started.startedAt }
    // A proof still open means the same run goes on (build, review, then the inspector).
    // So does a start within two minutes of the last finish (a local model, then the builder),
    // and a builder of this session woken again (boss's bounce). A background command always joins the last run.
    const isOpen = s.proof !== null && s.proof.verdict === null
    const isWokenBuilder = isBuilder(job.lane) && s.agents[id] !== undefined
    const isCommand = job.lane === 'command'
    const resumed = s.run === null && s.finished !== null && (isOpen || isWokenBuilder || isCommand || job.startedAt - s.finished.endedAt < 120_000) ? s.finished : null
    isNewRun = s.run === null && resumed === null
    const agents = Object.fromEntries([...Object.entries(s.agents).filter(([key]) => key !== id), [id, job]].slice(-50))
    const run = s.run ?? (resumed === null ? null : { startedAt: resumed.startedAt, count: resumed.count })
    // An agent this run already counted (a resume, the inspector's phase 2) is not one more; a command is none.
    const known = s.agents[id]
    const isCounted = isCommand || (run !== null && known !== undefined && known.startedAt >= run.startedAt)
    return {
      ...s,
      finished: s.run === null ? null : s.finished,
      jobs: { ...s.jobs, [id]: job },
      agents,
      run: { startedAt: run?.startedAt ?? job.startedAt, count: (run?.count ?? 0) + (isCounted ? 0 : 1) },
      hadRun: true,
      // A builder's GOAL names the run from then on (the next unit of a queue).
      ...(job.board !== s.card.id && goal !== null ? { shelf: withBoard(s, job.board, () => ({ task: goal })).shelf } : {}),
      task: job.board !== s.card.id ? s.task : (goal ?? (isNewRun && !isWokenBuilder && !hasFilm(s) ? null : s.task)),
    }
  })
  if (isNewRun) {
    edited = new Set()
    built = new Map()
    blockedBuilders = new Set()
    proved = null
    isProofStale = false
  }
}

const EMPTY: BossLiveProof = { test: null, verdict: null, checks: [], builder: null, doneAt: null, by: null, mayReplace: false, offered: null, kept: null }

// Building again: the verdict no longer stands, the checks wait to be proven again.
function reopened(proof: BossLiveProof): BossLiveProof {
  return { ...proof, verdict: null, by: null, mayReplace: false, doneAt: null, offered: null, kept: null, builder: 'working', checks: proof.checks.map(check => ({ name: check.name, result: null })) }
}
// A FAIL boss reported as another reading of the ask, or one the person kept: true only for this verdict.
const isCurrent = (proof: BossLiveProof | null, at: number | null | undefined) =>
  proof?.verdict === 'FAIL' && proof.doneAt !== null && at === proof.doneAt
// Boss's reply names the inspector's reading once for each failing check: the FAIL is offered to the person.
async function offer($: $, answer: string) {
  const lines = answer.match(/still failing by the inspector['’]s reading:/gi)?.length ?? 0
  if (lines === 0) return
  await update($, live, s => {
    const proof = s.proof
    if (proof?.verdict !== 'FAIL' || lines < Math.max(1, proof.checks.filter(check => check.result === 'FAIL').length)) return s
    return { ...s, proof: { ...proof, offered: proof.doneAt } }
  })
}
// A reopen also forgets what the last pass proved.
function forgetProof() {
  proved = null
  isProofStale = false
}

// A builder's brief opens the proof board, or adds its checks to the open one; one with no
// contract reopens the board it works on.
function withBrief(proof: BossLiveProof | null, brief: string): BossLiveProof | null {
  const { test, checks } = readContract(brief)
  const isOpen = proof !== null && proof.verdict === null
  if (test === null && checks.length === 0) return proof === null ? proof : isOpen ? { ...proof, builder: 'working' } : reopened(proof)
  const base: BossLiveProof = isOpen ? proof : EMPTY
  const names = new Set(base.checks.map(check => check.name))

  return {
    ...base,
    test: base.test ?? test,
    checks: [...base.checks, ...checks.filter(name => !names.has(name)).map(name => ({ name, result: null }))],
    builder: 'working',
  }
}

function withReport(proof: BossLiveProof | null, lane: BossLiveLane, answer: string, isLastBuilder: boolean, now: number, id: string) {
  if (isBuilder(lane)) {
    if (proof === null) return proof
    const status = readStatus(answer)
    if (status === 'blocked' || proof.builder === 'blocked') return { ...proof, builder: 'blocked' as const }
    return isLastBuilder ? { ...proof, builder: status ?? 'done' } : proof
  }
  if (lane !== 'inspector') return proof

  const { test, verdict, rows } = readInspection(answer)
  const base: BossLiveProof = proof ?? EMPTY
  if (verdict === null) return { ...base, test: base.test ?? test }
  // A FAIL stands against another inspector until a counted edit follows it, or the board reopens.
  if (base.verdict === 'FAIL' && verdict !== 'FAIL' && base.by !== id && !base.mayReplace) return { ...base, test: base.test ?? test }
  const shown = rows.filter(row => !/first human test/i.test(row.name)).map(row => ({ ...row, at: now }))
  // Over another inspector's pass, a worse verdict keeps that pass's rows and updates them by name.
  const isMerge = base.verdict === 'PASS' && base.by !== id && verdict !== 'PASS'
  const merged = [...base.checks.map(check => shown.find(row => row.name === check.name) ?? check), ...shown.filter(row => !base.checks.some(check => check.name === row.name))]
  const checks = shown.length === 0 ? base.checks : isMerge ? merged : shown

  return { ...base, test: base.test ?? test, verdict, by: id, mayReplace: false, doneAt: now, checks }
}

// A film whose preview waits for the person: its agent's turn is over, the film still to come.
const isParked = (s: BossLiveState, id: string) => s.agents[id]?.isMidway === true && s.jobs[id] === undefined && s.agents[id]?.isDropped !== true
const readyWords = (job: BossLiveJob) => (job.isLook === true ? 'A first look is ready' : 'The preview is ready')
// Agents at work on a board.
const isLive = (s: BossLiveState, id: string) => Object.values(s.jobs).some(job => job.lane !== 'command' && (job.board === id || job.boards?.includes(id) === true))
const isOver = (proof: BossLiveProof | null) => proof === null || proof.verdict === 'PASS'

const hasFilm = (s: BossLiveState) => Object.keys(s.agents).some(id => isFilmBoard(s, id))
// Another board takes the card. The one it had is kept while an agent may come back to it.
function show(s: BossLiveState, id: string): BossLiveState {
  const board = s.shelf[id]
  if (id === s.card.id || board === undefined) return s
  const { [id]: _, ...rest } = s.shelf
  const used = new Set(Object.values(s.agents).flatMap(job => [job.board, ...(job.boards ?? [])]))
  const last = { proof: s.proof, task: s.task, said: s.said, words: s.card.words, ask: s.card.ask }
  const shelf = Object.fromEntries(Object.entries({ ...rest, [s.card.id]: last }).filter(([one, kept]) => used.has(one) || kept.ask === s.ask.count))
  return { ...s, shelf, card: { id, words: board.words, ask: board.ask }, proof: board.proof, task: board.task, said: board.said }
}
// A board changed wherever it lies.
function withBoard(s: BossLiveState, id: string, change: (board: BossLiveBoard) => Partial<BossLiveBoard>): BossLiveState {
  const was = boardOf(s, id)
  if (was === undefined) return s
  const board = { ...was, ...change(was) }
  if (id !== s.card.id) return { ...s, shelf: { ...s.shelf, [id]: board } }
  return { ...s, card: { id, words: board.words, ask: board.ask }, proof: board.proof, task: board.task, said: board.said }
}
const withProof = (s: BossLiveState, id: string, change: (proof: BossLiveProof | null) => BossLiveProof | null) => withBoard(s, id, board => ({ proof: change(board.proof) }))
// A counted edit came: after a FAIL another inspector's pass may replace it.
const freeFails = (s: BossLiveState): BossLiveState =>
  [s.card.id, ...Object.keys(s.shelf)].reduce((all, id) => (boardOf(all, id)?.proof?.verdict === 'FAIL' ? withProof(all, id, proof => proof && { ...proof, mayReplace: true }) : all), s)
// A new board with nothing proven on it.
function addBoard(s: BossLiveState, own: Partial<BossLiveBoard> = {}): { s: BossLiveState; board: string } {
  let board = `work:${s.ask.count}`
  while (boardOf(s, board) !== undefined) board += '+'
  return { s: { ...s, shelf: { ...s.shelf, [board]: { proof: null, task: null, said: null, words: s.ask.words, ask: s.ask.count, ...own } } }, board }
}
// The board of all work but films for the person's last ask, made when there is none.
function workBoard(s: BossLiveState): { s: BossLiveState; board: string } {
  const board = `work:${s.ask.count}`
  return boardOf(s, board) !== undefined ? { s, board } : addBoard(s, { said: s.ask.isNamed ? s.ask.words : null })
}
// A board with nothing on it takes the card.
function clear(s: BossLiveState): BossLiveState {
  const made = addBoard(s)
  return { ...show(made.s, made.board), finished: null }
}
// How much of one line of a board's words a brief repeats at most, 0 to 1; its folders say nothing of that.
function likeness(brief: string, lines: string): number {
  return Math.max(...lines.split('\n').map(line => lineLike(brief, line)))
}
function lineLike(brief: string, own: string): number {
  const text = brief.replace(/^\s*(?:REPO|SCRATCH|BASELINE|ACCESS)\b.*$/gm, '').toLowerCase()
  const words = [...new Set(own.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? [])]
  return words.length === 0 ? 0 : words.filter(one => text.includes(one)).length / words.length
}
// The boards an inspector tries: of all that is finished and not passed, those its brief repeats the most of. A film still
// being made is never one.
function triedBy(s: BossLiveState, brief: string): { s: BossLiveState; boards: string[] } {
  if (!hasFilm(s)) return { s, boards: [s.card.id] }
  // Work no agent built has a board of its own, the inspector's ASK its task.
  const alone = () => {
    const ask = ownWords(/^\s*ASK\s*:\s*(\S.*)$/im.exec(brief)?.[1] ?? '')
    const made = addBoard(s, ask === '' ? {} : { task: short(ask, 200), words: short(ask, 200) })
    return { s: made.s, boards: [made.board] }
  }
  const isMade = (id: string) => isFilmBoard(s, id) && (s.jobs[id] !== undefined || s.agents[id]?.isMidway === true)
  const all = [s.card.id, ...Object.keys(s.shelf)].map(id => ({ id, like: likeness(brief, boardOf(s, id)?.words ?? ''), proof: boardOf(s, id)?.proof ?? null }))
  const best = Math.max(...all.map(one => one.like))
  // Words of none of them, nor of the last ask: the work on the card, else a film that is finished.
  if (best < 0.5 && likeness(brief, s.ask.words) < 0.5) {
    const one = all.find(({ id, proof }) => !isMade(id) && proof !== null && (id === s.card.id || isFilmBoard(s, id)))
    return one === undefined ? alone() : { s, boards: [one.id] }
  }
  const like = all.filter(one => best >= 0.5 && one.like === best && one.proof !== null && !isMade(one.id))
  const open = like.filter(one => one.proof?.verdict !== 'PASS')
  const boards = (open.length > 0 ? open : like).map(one => one.id)
  return boards.length === 0 ? alone() : { s, boards }
}
// Where a new agent works, the card turned to it. No film: always the board on the card. Work for a newer ask takes the
// card from a film; a builder of the same ask leaves it there.
function place(s: BossLiveState, lane: BossLiveLane, brief = ''): { s: BossLiveState; board: string; boards?: string[] } {
  if (lane === 'inspector') {
    const tried = triedBy(s, brief)
    return { s: show(tried.s, tried.boards[0] ?? s.card.id), board: tried.boards[0] ?? s.card.id, boards: tried.boards }
  }
  const isNewer = s.card.ask !== s.ask.count
  if (!isFilmBoard(s, s.card.id) || (!isNewer && !isBuilder(lane))) return { s, board: s.card.id }
  const made = workBoard(s)
  return { s: !isNewer && isLive(s, s.card.id) ? made.s : show(made.s, made.board), board: made.board }
}
// What a builder is known by: the person's words, its goal and its test.
const wordsOf = (s: BossLiveState, brief: string) => [s.ask.words, readGoal(brief), readContract(brief).test].filter(line => line !== null && line !== '').join('\n')
// A film agent's own board, on the card unless other work is at it.
function placeFilm(s: BossLiveState, id: string, brief: string): BossLiveState {
  const board = { proof: withBrief(null, brief), task: readGoal(brief), said: s.ask.isNamed ? s.ask.words : null, words: wordsOf(s, brief), ask: s.ask.count }
  const next = { ...s, shelf: { ...s.shelf, [id]: board } }
  const isKept = isLive(s, s.card.id) && (!isFilmBoard(s, s.card.id) || s.card.ask === s.ask.count)
  return isKept ? next : show(next, id)
}
// Whether a board shares an ask with the one on the card.
const isOneAsk = (s: BossLiveState, id: string) => {
  const lines = s.card.words.split('\n')
  return boardOf(s, id)?.words.split('\n').some(line => lines.includes(line)) === true
}
// The card goes to what still runs, then to a preview that waits. With boss's turn over, also to a film that ended in the
// time of this ask. Work that was all there is stays.
function settle(s: BossLiveState, isTurnOver: boolean): BossLiveState {
  const { id: front } = s.card
  if (!hasFilm(s) || isLive(s, front)) return s
  const boards = Object.keys(s.shelf)
  const films = boards.filter(id => isFilmBoard(s, id) && s.agents[id]?.isDropped !== true)
  const isSame = (id: string) => isOneAsk(s, id)
  const isOpen = (id: string) => s.shelf[id]?.proof != null && s.shelf[id]?.proof?.verdict !== 'PASS'
  const isEnded = (id: string) => s.agents[id]?.endedAt !== undefined && s.agents[id]?.isMidway !== true
  const next =
    boards.find(id => !isFilmBoard(s, id) && isLive(s, id)) ??
    films.find(id => isLive(s, id)) ??
    (isParked(s, front) ? front : films.find(id => isParked(s, id))) ??
    // One ask's pass never stands for the part of it nobody passed.
    (!isTurnOver ? undefined : isFilmBoard(s, front) ? (s.proof?.verdict === 'PASS' ? boards.find(id => isSame(id) && isOpen(id) && s.shelf[id]?.ask === s.ask.count) : undefined) : films.findLast(id => isEnded(id) && s.shelf[id]?.ask === s.ask.count && (isOpen(id) || !isSame(id))))
  return next === undefined ? s : show(s, next)
}
// The previews are let go: their films leave the card, and beside other work they stand as stopped.
function letGo(s: BossLiveState, films: string[]): BossLiveState {
  const dropped = films.reduce((all, id) => withJob(all, id, job => ({ ...job, stopped: true, isDropped: true })), s)
  return films.includes(s.card.id) ? clear(dropped) : dropped
}
// Boss changed the project itself after a builder got stuck: the work goes on in its hands. A film is no file it can
// edit, so a stuck film agent stays stuck unless a command made the change.
async function takeOver($: $, isCommand: boolean) {
  await update($, live, s =>
    [s.card.id, ...Object.keys(s.shelf)].reduce((all, id) => {
      const proof = boardOf(all, id)?.proof
      if (proof?.verdict !== null || proof.builder !== 'blocked' || (isFilmBoard(s, id) && !(isCommand && id === s.card.id))) return all
      const agents = Object.fromEntries(Object.entries(all.agents).map(([who, { isBlocked, ...job }]) => [who, isBlocked === true && job.board !== id ? { ...job, isBlocked } : job]))
      for (const [who, job] of Object.entries(s.agents)) if (job.board === id) blockedBuilders.delete(who)
      return withProof({ ...all, agents }, id, one => one && { ...one, builder: 'working' })
    }, s),
  )
}

// `stopped`: the run ended with no answer, so it proves nothing. `timer`: a time limit, which
// ends only a job still running (a harvested one stays as it ended). `midway`: a preview handed over, the film still to come.
// `look`: that was a rough look. `stills`: a video maker's stills, for fresh eyes and not the person. `dropped`: boss stopped a film itself.
async function endJob($: $, id: string | undefined, report = '', how: { stopped?: boolean; timer?: boolean; midway?: boolean; look?: boolean; stills?: boolean; dropped?: boolean } = {}) {
  const now = await $.clock.now()
  let toast: string | null = null
  let isHeld = false
  let day: Partial<Day> | null = null
  let verdict: BossLiveResult | null = null
  let counted: typeof dayRun = dayRun
  let boards: string[] = []
  // A command off the card may run on; anything else that ends there is over.
  if (id !== undefined && ((await read($, live)).jobs[id]?.lane ?? 'command') !== 'command') await dropTask($, id)
  await update($, live, s => {
    const job = id === undefined ? undefined : how.timer === true ? s.jobs[id] : (s.jobs[id] ?? s.agents[id])
    if (id === undefined || job === undefined) return s
    const { [id]: _, ...jobs } = s.jobs
    // Its boards; one no longer kept is the card's.
    const kept = (job.boards ?? [job.board ?? '']).filter(one => boardOf(s, one) !== undefined)
    boards = kept.length > 0 ? kept : [s.card.id]
    const [home = s.card.id] = boards
    const isLastBuilder = !Object.values(jobs).some(other => isBuilder(other.lane) && (other.board ?? home) === home)
    const isStopped = how.stopped === true
    const isPreview = (how.midway === true || how.stills === true) && !isStopped
    const isBlocked = isStopped || readStatus(report) === 'blocked'
    const reported = (was: BossLiveProof | null): BossLiveProof | null =>
      isPreview
        ? was
        : isStopped
          ? isBuilder(job.lane) && was !== null ? { ...was, builder: 'blocked' as const } : was
          : job.lane === 'filmmaker' && !isBlocked
            ? // Nobody tries a film that just ended: "not proven yet", never "being proven".
              was && { ...was, builder: null }
            : withReport(was, job.lane, report, isLastBuilder, now, id)
    const was = boardOf(s, home)?.proof ?? null
    const proof = reported(was)
    if (isBuilder(job.lane) && isBlocked) blockedBuilders.add(id)
    if (job.lane === 'filmmaker' && !isPreview && !isBlocked) finishedFilms.set(id, 0)
    if (job.lane === 'inspector' && proof?.verdict === 'PASS') for (const one of boards) finishedFilms.delete(one)
    const isDone = Object.keys(jobs).length === 0
    const known = s.agents[id] === undefined ? undefined : (({ isMidway: _over, isLook: _look, isStills: _stills, ...one }) => one)(s.agents[id])
    // What was drawn before a hand-over is not the film being drawn after it.
    const handed = isPreview && known?.film !== undefined ? { film: { ...(how.look === true ? { dir: known.film.dir } : known.film), stoppedAt: now } } : {}
    const agents = known === undefined ? s.agents : { ...s.agents, [id]: { ...known, endedAt: now, ...(isStopped ? { stopped: true as const } : readStatus(report) === 'blocked' ? { isBlocked: true as const } : {}), ...(isPreview ? (how.stills === true ? { isStills: true as const } : { isMidway: true as const }) : {}), ...(isPreview && how.look === true ? { isLook: true as const } : {}), ...handed, ...(how.dropped === true ? { isDropped: true as const } : {}) } }
    toast = null
    isHeld = false
    if (isStopped) {
      toast = 'Boss: stopped'
    } else if (proof !== null && proof.verdict !== null && was?.verdict !== proof.verdict) {
      const total = proof.checks.length
      const proven = proof.checks.filter(check => check.result === 'PASS').length
      const failedCheck = proof.checks.find(check => check.result === 'FAIL')
      toast =
        proof.verdict === 'PASS'
          ? `Boss: inspector says it passed${total > 0 ? ` (${proven}/${total})` : ''}`
          : proof.verdict === 'FAIL'
            ? `Boss: failed${failedCheck === undefined ? '' : ` — ${short(failedCheck.name, 50)}`}`
            : 'Boss: not checked'
    } else if (!isPreview && s.jobs[id] !== undefined && isDone && s.run !== null && now - s.run.startedAt > 60_000 && (proof === null || proof.verdict !== null)) {
      const n = s.run.count
      toast = `Boss finished: ${n} agent${n === 1 ? '' : 's'}, ${clock(Math.round((now - s.run.startedAt) / 1000))}`
      // Boss still works while its turn runs, or once a Claude agent's hand-back wakes it.
      isHeld = mainTurn !== null && (mainTurn.running || job.lane in LANES)
    }
    const finished = isDone && s.run !== null ? { startedAt: s.run.startedAt, endedAt: now, count: s.run.count } : s.finished
    const isNewVerdict = proof !== null && proof.verdict !== null && was?.verdict !== proof.verdict
    day = s.jobs[id] === undefined ? null : { agentMs: job.lane === 'command' ? 0 : now - job.startedAt }
    // The day counts each run once, and its pass once, however often its verdict changes.
    const runKey = s.run?.startedAt ?? s.finished?.startedAt ?? now
    counted = dayRun?.run === runKey ? dayRun : null
    const runs = counted === null ? 1 : 0
    if (isNewVerdict) verdict = proof.verdict
    if (isNewVerdict) {
      const isFirstPass = proof.verdict === 'PASS' && counted?.proven !== true
      day = { ...day, runs, proven: isFirstPass ? 1 : 0 }
      counted = { run: runKey, proven: counted?.proven === true || isFirstPass }
    } else if (isDone && proof === null && s.jobs[id] !== undefined) {
      day = { ...day, runs }
      counted = { run: runKey, proven: counted?.proven === true }
    }
    const next = boards.reduce((all, one) => withProof(all, one, reported), { ...s, jobs, agents, finished, run: isDone ? null : s.run })
    // A film passed while boss still works, and other work of this ask is not: the card is that one's.
    const open = isFilmBoard(s, home) && proof?.verdict === 'PASS' && mainTurn?.running === true ? Object.keys(next.shelf).find(one => !isFilmBoard(s, one) && next.shelf[one]?.ask === s.ask.count && !isOver(next.shelf[one]?.proof ?? null)) : undefined
    if (open !== undefined && !isLive(next, next.card.id)) return show(next, open)
    if (job.lane !== 'filmmaker') return next
    // A film's time is the ask it ended in. The card is its at once when the work that had it is passed and over.
    const film = withBoard(next, id, () => ({ ask: s.ask.count }))
    return how.dropped !== true && !isLive(film, film.card.id) && isOver(film.proof) && !isFilmBoard(film, film.card.id) ? show(film, id) : film
  })
  dayRun = counted
  if (id !== undefined) {
    asking.delete(id)
    toldQuiet.delete(id)
  }
  // A new verdict starts the proof fresh; a pass remembers what it proved.
  if (verdict !== null) {
    provedOn = boards[0] ?? ''
    proved = null
    isProofStale = false
    if (verdict === 'PASS') {
      const times = new Map<string, number | null>()
      const { agents } = await read($, live)
      for (const [path, who] of built) if (boards.includes(agents[who]?.board ?? provedOn)) times.set(path, await modifiedAt($, path))
      proved = times
    }
  }
  if (isHeld) heldToast = toast
  else if (toast !== null) $.ui.toast(toast)
  if (day !== null) await addToDay($, now, day).catch(() => undefined)
}

// Compacts between turns; false when it was skipped or failed.
async function compactChat($: $, instructions?: string): Promise<boolean> {
  try {
    return (await $.session.compact({ instructions })).skip === undefined
  } catch (error) {
    // A hosted chat (VS Code, the SDK) has it only as the command. Any other refusal (cancelled, failed, a turn runs) stands.
    if (!/not available in a headless|no implementation/i.test(String(error))) return false
    const { text = '' } = await $.command.run({ command: 'compact', args: instructions ?? '' })
    return text === '' || /^\s*compacted\b/i.test(text)
  }
}
// For the button: one that did not run says what to do.
async function compactOr($: $, toast: string, instructions?: string) {
  if (!(await compactChat($, instructions).catch(() => false))) $.ui.toast(toast)
}
// For shortening the chat alone: boss was used in it, before it was closed and opened again too.
const wasBossUsed = async ($: $) => (await read($, learn)).isBoss || (await read($, isBossChat))
async function markBoss($: $) {
  await update($, learn, s => (s.isBoss ? s : { ...s, isBoss: true }))
  if (!(await read($, isBossChat))) await update($, isBossChat, () => true, { lasts: 'transcript' })
}
// Whether the main chat may compact now: its turn over, boss used in it (no run need be on the card), and nothing asked, typed or pending.
// `isRunning`: asked as the turn's reply is checked, just before it is over.
async function mayTidy($: $, turnId: string, isRunning = false): Promise<boolean> {
  const isQuiet = mainTurn?.id === turnId && mainTurn.running === isRunning && !typedOver.has(turnId) && personSeq <= mainTurnSeq && askSeq <= personSeq
  return isQuiet && compactAfterHandoff === 0 && asking.size === 0 && !(await read($, live)).isWaiting && (await wasBossUsed($))
}
const named = ([id, job]: [string, BossLiveJob]) => `${id}: ${ROLE[job.lane] ?? job.lane}, ${job.description}`
// All that runs, each once, for the notes and what comes back after a compaction: the card's agents and jobs, then the rest.
async function running($: $): Promise<string[]> {
  const { jobs } = await read($, live)
  const known = await read($, tasks)
  // A model run in a background command may be over before boss reads its output.
  const onCard = Object.entries(jobs).filter(([id, job]) => job.lane !== 'command' && (!id.startsWith('bg:') || known[id] !== undefined))
  return [...onCard.map(named), ...Object.entries(known).filter(([id]) => (jobs[id]?.lane ?? 'command') === 'command').map(([, line]) => line)]
}
// One task of `tasks`. A command is `bg:<id>` in fixed words, as on the card.
const taskLine = (id: string, type: string, what: string): [string, string] => (type === 'shell' ? [`bg:${id}`, `bg:${id}: Background command`] : [id, `${id}: ${type}, ${short(what)}`])
const dropTask = ($: $, id: string) => update($, tasks, ({ [id]: _, [`bg:${id}`]: _command, ...rest }) => rest)
// The Claude worker.sh runs: a background command by its id, an errand by its lane. It ends with its command, never because
// boss looks at its output; the last limit is the script's longest time and a little more.
const isTerminal = (id: string, job: BossLiveJob) => id.startsWith('bg:') && job.lane === 'errand'
const TERMINAL_MS = 65 * 60_000
// Whether a second Claude signs in as this chat does. It gets no login token of the chat's, and it takes a key the person
// declined here. Only which kind of login each has is looked at, never kept or shown.
async function isSameLogin($: $): Promise<boolean> {
  const mine = await $.session.authorize().then(login => login?.kind, () => undefined)
  const hasToken = (await $.env.get('CLAUDE_CODE_OAUTH_TOKEN').catch(() => undefined)) !== undefined || (await $.env.get('CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR').catch(() => undefined)) !== undefined
  const its = /"authMethod":\s*"([\w.]+)"/.exec(await $.process.run(['claude', 'auth', 'status']).then(ran => ran.stdout, () => ''))?.[1] ?? 'none'
  if (mine === 'bearer' && its.startsWith('api_key')) return false
  return !(hasToken || mine === 'api-key') || (its !== 'claude.ai' && its !== 'none')
}
// A launch under way: two sent in one message are still one at a time.
let isLaunching = false
// The Claude agents at work: Codex, outside models and background commands are no lane of boss's own.
const agentsOf = (jobs: Record<string, BossLiveJob>) => Object.entries(jobs).filter(([, job]) => job.lane in LANES)
// The newest run file in the session's scratch folder, or the one to create (`isNew`). Null when no one folder is known.
async function runFile($: $): Promise<{ path: string; text: string; isNew: boolean } | null> {
  const scratch = await scratchOf($)
  // A bare claude-N temp folder is shared by every chat: its newest run file may be another's.
  if (scratch === null || scratch.endsWith('*') || /\/claude-\d+$/.test(scratch)) return null
  const files = (await $.fs.list(scratch).catch(() => [])).filter(f => f.kind === 'file' && /^boss-run-.*\.md$/.test(f.name)).sort((a, b) => b.mtimeMs - a.mtimeMs)
  const path = `${scratch}/${files[0]?.name ?? 'boss-run-notes.md'}`
  // One that cannot be read holds no good notes.
  return { path, text: files.length === 0 ? '' : String(await $.fs.read(path).catch(() => '')), isNew: files.length === 0 }
}
// The ask to save the notes before the chat compacts; null when it would not compact after this turn, or they are saved.
async function saveDue($: $, answer: string, isAlone: boolean): Promise<string | null> {
  const id = mainTurn?.id
  if (id === undefined || isTidied || saveAskedIn === id || (saveMisses >= 3 && !isSaveRetry) || asksAnything(answer) || !(await mayTidy($, id, true))) return null
  const tokens = (await $.session.usage().catch(() => null))?.context.tokens
  if (tokens === undefined || tokens < TIDY_AT) return null
  if ((await $.session.usage({ breakdown: 'summary' }).catch(() => null))?.context.breakdown?.isAutoCompactEnabled !== true) return null
  const file = await runFile($)
  const { jobs } = await read($, live)
  if (file === null || isNoted(file.text, id, agentsOf(jobs).map(([agent]) => agent))) return null
  saveAskedIn = id
  isSaveRetry = false
  return SAVE_NOTES(file.path, id, await running($), { isNew: file.isNew, isAlone })
}
// What the hooks know after a compaction; null when that is nothing.
async function handBack($: $): Promise<string | null> {
  const file = await runFile($)
  const now = file === null ? null : readNow(file.text)
  const runs = await running($)
  const path = file === null || file.isNew ? null : file.path
  // A typed /compact is no message for boss.
  const said = asked === null || /^\s*\/compact\b/.test(asked.text) ? null : asked.text
  if (path === null && runs.length === 0 && said === null && answers.length === 0) return null
  return HAND_BACK(path, now !== null && now.code === mainTurn?.id ? now.block : null, runs, said, answers.join('; '))
}
// Compacts a long main chat between turns, never on notes not saved in its last turn. A refusal or skip is quiet, and the next turn end tries again.
async function tidy($: $, turnId: string) {
  const { breakdown } = (await $.session.usage({ breakdown: 'summary' })).context
  const file = await runFile($)
  const { jobs } = await read($, live)
  if (breakdown?.isAutoCompactEnabled !== true || isTidied || file === null || !isNoted(file.text, turnId, agentsOf(jobs).map(([id]) => id)) || !(await mayTidy($, turnId))) return
  isTidied = true
  let isTold = false
  const tell = () => {
    if (!isTold) $.ui.toast(TIDY_TOAST)
    isTold = true
  }
  // A refusal comes at once: the toast waits half a second for it.
  const soon = $.clock.after(500, tell)
  const hasRun = await compactChat($, TIDY_KEEP(await running($), file.path)).catch(() => false)
  soon.cancel()
  tidyFails = hasRun ? 0 : tidyFails + 1
  if (hasRun) tell()
  else if (tidyFails < 3) isTidied = false
  else $.ui.toast(TIDY_FAILED)
}

// A boss run still on the card: running, or finished and not yet replaced by a new ask. A background command joins only one.
async function isRunOnCard($: $): Promise<boolean> {
  const s = await read($, live)
  return (await read($, learn)).isBoss && (s.run !== null || s.finished !== null)
}
// A task's own notice that it ended names its id: the command it names leaves the card.
// shortcut: the notice's wording is not typed, so its id is matched as text; the read and the cap still end it.
async function endNoticed($: $, text: string) {
  // Its status stands before its summary; a monitor's event carries none, and the monitor goes on.
  for (const [, id = ''] of text.matchAll(/<task-id>([^<]+)<\/task-id>(?:(?!<summary>|<task-id>)[\s\S])*<status>/g)) await dropTask($, id)
  const ids = Object.entries((await read($, live)).jobs).filter(([id, job]) => (job.lane === 'command' || isTerminal(id, job)) && text.includes(id.slice(3)))
  for (const [id, job] of ids) await endJob($, id, '', { stopped: isTerminal(id, job) && text.includes('<status>killed') })
}

// While a Codex job the card can ask about is live, its status is checked every 30 s: a check
// that cannot run leaves the job as it is, and the 45-minute limit still stands.
function armPoll($: $) {
  if (codexPoll === null) codexPoll = $.clock.every(POLL_MS, () => void pollCodex($).catch(() => undefined))
}
async function pollCodex($: $) {
  const asked = Object.entries((await read($, live)).jobs).filter(([, job]) => job.codex !== undefined)
  if (asked.length === 0) {
    codexPoll?.cancel()
    codexPoll = null
  }
  for (const [id, { codex }] of asked) {
    if (codex === undefined) continue
    try {
      const ran = await $.process.run(['node', codex.script, 'status', id, '--cwd', codex.cwd, '--json'], { timeoutMs: 15_000 })
      // Only a job still on the card ends: a harvest may have come first.
      if (codexOver(ran.stdout, ran.stderr)) await endJob($, id, '', { timer: true })
    } catch {
      // The check did not run: the job stays.
    }
  }
}

function proofState(proof: BossLiveProof, stuck: string): { icon: string; word: string; color: string } {
  if (proof.verdict === 'PASS') return { icon: '✓', word: 'it passed', color: 'success' }
  if (proof.verdict === 'FAIL') return { icon: '✗', word: 'failed', color: 'error' }
  if (proof.verdict === 'NOT CHECKED') return { icon: '?', word: 'not checked', color: 'warning' }
  if (proof.builder === 'blocked') return { icon: '✗', word: stuck, color: 'error' }
  if (proof.builder === 'done') return { icon: '◈', word: 'built, being proven', color: 'suggestion' }
  return { icon: '◇', word: 'not proven yet', color: 'claude' }
}

// An approval was answered: its next call started, or the call ran or was refused.
function answered($: $, id: string | undefined) {
  if (id !== undefined && asking.delete(id)) $.ui.invalidate('ui.render')
}

// A Claude agent with no tool call for 3 minutes gets one toast; its next call starts the count again.
async function tellQuiet($: $) {
  if (await read($, isHidden)) return
  const now = await $.clock.now()
  for (const [id, job] of Object.entries((await read($, live)).jobs)) {
    if (!(job.lane in LANES) || isTerminal(id, job) || asking.has(id) || isLongStep(id, now)) continue
    const last = Math.max(job.startedAt, beats.get(id)?.last ?? 0)
    if (now - last < QUIET_MS || toldQuiet.get(id) === last) continue
    // A film agent waits for its pictures without a word.
    if (job.isMidway === true || (await isFilming($, job, now))) continue
    toldQuiet.set(id, last)
    $.ui.toast(`${ROLE[job.lane] ?? job.lane} has been quiet for ${Math.floor((now - last) / 60_000)} min`)
  }
}

// How the work goes, from the real steps of the agents at work: how fresh the last is, never a guess.
type Life = { text: string; mark: 'dot' | 'clock' | null; step: number | null; isEarly: boolean; isCalm: boolean }
function lifeOf(atWork: string[], now: number): Life {
  const last = Math.max(...atWork.map(id => beats.get(id)?.last ?? -1))
  const step = atWork.flatMap(id => beats.get(id)?.steps ?? []).reduce<number | null>((newest, at) => (newest === null || at > newest ? at : newest), null)
  const age = now - last
  const m = Math.floor(age / 60_000)
  // A command still running is work: the card rests only when nothing runs. The step is as old as itself.
  const long = atWork.filter(id => isLongStep(id, now)).map(id => beats.get(id)?.last ?? now)
  const isLong = m >= 1 && long.length > 0
  const isCalm = last >= 0 && age >= QUIET_MS && !isLong
  const say = (text: string, mark: Life['mark'] = null) => ({ text, mark, step, isEarly: false, isCalm })
  // Nothing is known of an agent from before a reload until its next step.
  if (last < 0) return say('At work')
  if (isLong) return say(`Same step running for ${inWords(Math.floor((now - Math.min(...long)) / 60_000))}`, 'clock')
  if (isCalm) return say(`Quiet for ${inWords(m)}`)
  const hasStep = atWork.some(id => (beats.get(id)?.steps.at(-1) ?? -1) >= (beats.get(id)?.since ?? 0))
  if (!hasStep) return { ...say('Getting started'), isEarly: true }
  // A call that only ended is a sign of life, not a new step.
  if (step !== null && now - step < NEW_MS) return say('New step just now', 'dot')
  return say(m < 1 ? 'Last step a moment ago' : `Last step ${inWords(m)} ago`)
}

// The person's word, from a message or a picker; the main turn it starts has done nothing for them yet.
function heard(s: BossLiveState, text: string) {
  word = { isQuestion: /[?？؟]|^\s*(?:what|how|why|when|where|which|who|is|are|does|did)\b/i.test(text), previews: Object.keys(s.agents).filter(id => isParked(s, id)) }
  didWork = false
}
// A main-session call that does something for the person: never boss's own notes, a lesson, or a look at the film's folder.
async function isWork($: $, e: { tool: unknown; command?: unknown }, target: string | null, isLesson: boolean): Promise<boolean> {
  const tool = String(e.tool)
  if (tool === 'Agent' || tool === 'SendMessage' || LOOKUPS.includes(tool)) return true
  if (EDITS.includes(tool)) return target !== null && !isLesson && !inScratch(target, null, await scratchOf($))
  const scratch = await scratchOf($)
  if (tool === 'Bash') return !(scratch !== null && String(e.command ?? '').includes(scratch.replace(/\*$/, ''))) && !/\/film-\w+/.test(String(e.command ?? ''))
  return READS.includes(tool) && (await isProjectRead($, e))
}

// The boss lanes' guard and what the card learns from each call.
const bossCall: Hook<'tool.call'> = async ($, e, next) => {
  // The main session asks in Claude Code's own picker: in a boss session, your turn until it returns.
  if (e.tool === 'AskUserQuestion' && e.agentId === undefined) {
    await update($, learn, s => ({ ...s, asked: true }))
    const pick = async () => {
      const ran = await next(e)
      const given = ran.result as { answers?: unknown; response?: unknown } | undefined
      for (const [question, answer] of Object.entries(given?.answers ?? {})) answers.push(`${question} ${String(answer)}`)
      if (typeof given?.response === 'string' && given.response !== '') answers.push(given.response)
      return ran
    }
    if (!(await read($, learn)).isBoss) return pick()
    const now = await $.clock.now()
    const asked = (Array.isArray(e.questions) ? e.questions : []).map(q => ({ text: short(String(q.question), 70), pick: null, isLeastSure: false }))
    await update($, live, s => ({ ...s, isWaiting: true, inPicker: true, waitingSince: s.waitingSince ?? now, questions: asked }))
    // The person is asked until the picker returns, answered or refused.
    await update($, taskLane, n => ({ ...n, asking: true }))
    const given = answers.length
    try {
      return await pick()
    } finally {
      // An answer after a preview is the person's word on it, as a message is.
      if (answers.length > given) heard(await read($, live), '')
      await update($, live, s => ({ ...s, isWaiting: false, inPicker: false, waitingSince: null, questions: [] }))
      await update($, taskLane, n => ({ ...n, asking: false }))
    }
  }
  const lane = e.agentId === undefined ? undefined : await agentLane($, e.agentId)
  if (lane !== undefined && e.agentId !== undefined) {
    const now = await $.clock.now()
    const was = beats.get(e.agentId) ?? { count: null, steps: [] }
    leftRunning.delete(e.agentId)
    beats.set(e.agentId, { ...was, count: was.count === null ? null : was.count + 1, steps: [...was.steps, now].slice(-40), last: now })
  }
  const rules = lane === undefined ? undefined : LANES[lane]
  if (rules !== undefined) {
    const roots = lane !== undefined && isBuilder(lane) ? await writeRoots($, e.agentId) : null
    const path = EDITS.includes(String(e.tool)) ? pathOf(e) : undefined
    // Every lane's scratchpad is this session's own; none known, any /tmp/claude-N folder.
    const scratch = roots !== null ? roots.scratch : await scratchOf($)
    const home = (await $.env.get('HOME').catch(() => undefined)) ?? null
    let what: string | null = null
    if (e.tool === 'Bash') what = bashRule(e.command, rules.isReadOnly, roots, { scratch, home, noInstall: lane === 'filmmaker' })
    else if (rules.isReadOnly && (e.tool === 'Write' || e.tool === 'Edit') && !inScratch(e.file_path, null, scratch)) what = 'write files outside the scratchpad'
    else if (rules.isReadOnly && e.tool === 'NotebookEdit' && !inScratch(e.notebook_path, null, scratch)) what = 'write files outside the scratchpad'
    else if (roots !== null && path !== undefined && !inRoots(path, roots)) what = 'write files outside REPO and the scratchpad'
    // A refusal that says what to do instead comes whole.
    if (what?.startsWith('boss-live: ')) return { deny: what }
    const where = scratch !== null && what?.endsWith('outside the scratchpad') ? ` (${scratch})` : ''
    if (what !== null) return { deny: `boss-live: ${rules.who} may not ${what}${where} — report it under OPEN instead` }
  }
  // The count comes from the film's own folder: a render started with that folder named nowhere is told so once.
  const film = lane === 'filmmaker' && e.agentId !== undefined ? (await read($, live)).agents[e.agentId]?.film : undefined
  const calledAt = film === undefined ? 0 : await $.clock.now()
  let nameFolder: string | null = null
  if (film !== undefined && film.dir !== null && e.agentId !== undefined) {
    if (JSON.stringify(e).includes(film.dir.split('/').pop() ?? film.dir)) filmNamed.add(e.agentId)
    if (e.tool === 'Bash' && inBackground(e) && !isWait(e.command) && film.from === undefined && !filmNamed.has(e.agentId) && !filmTold.has(e.agentId)) {
      filmTold.add(e.agentId)
      nameFolder = NAME_FOLDER(film.dir)
    }
  }
  if (film !== undefined && e.agentId !== undefined && e.tool === 'Bash' && isJoin(e.command)) await changeJob($, e.agentId, job => ({ ...job, film: { ...film, isJoined: true } }))
  // Right now, in fixed phrases: what kind of work, never what it touched. An edit counts once it ran.
  const isTestRun = e.tool === 'Bash' && TESTS.test(e.command)
  const isTest = lane !== undefined && isTestRun
  if (lane !== undefined && e.agentId !== undefined) {
    const tool = String(e.tool)
    const isVideo = videoMakers.has(e.agentId)
    const what = lane === 'filmmaker' || isVideo
      ? READS.includes(tool) ? 'Checking how it looks' : LOOKUPS.includes(tool) ? 'Looking things up' : isVideo ? 'Making the video' : 'Setting up the scene'
      : READS.includes(tool)
        ? ''
        : LOOKUPS.includes(tool)
          ? 'Looking things up'
          : tool === 'Bash'
            ? isTest
              ? 'Running tests'
              : ''
            : null
    const now = await $.clock.now()
    if (what !== null) doing.set(e.agentId, { what, at: now })
    if (now - redrawnAt >= BEAT_MS) {
      redrawnAt = now
      $.ui.invalidate('ui.render')
    }
  }

  // Whatever tool takes a command: a Claude in the terminal starts as the main chat's one plain Bash command, or not at all.
  const typed = (e as { command?: unknown }).command
  const sent = typeof typed !== 'string' ? null : terminalRun(String(e.tool) === 'PowerShell' ? typed.replace(/\\/g, '/') : typed)
  if (sent !== null && e.agentId !== undefined) return { deny: TERMINAL_MAIN }
  if (sent !== null && e.tool !== 'Bash') return { deny: TERMINAL_FORM }

  // boss saving its notes names the jobs that run: that reads no output and ends none.
  // shortcut: a command that also harvests a job leaves it on the card until its own end or cap; split them if that shows.
  if (e.tool === 'Bash' && sent === null && /## NOW\b/.test(e.command)) return next(e)

  // A background model run or command ends when boss reads its output or stops it (or after boss's 10-minute cap).
  const looked =
    e.tool === 'Bash' ? e.command : e.tool === 'Read' ? e.file_path : e.tool === 'GetTask' ? e.taskId : e.tool === 'TaskStop' ? (e.task_id ?? e.shell_id ?? '') : ''
  if (looked !== '') {
    const open = Object.entries((await read($, live)).jobs).filter(([id, job]) => id.startsWith('bg:') && looked.includes(id.slice(3)) && (e.tool === 'TaskStop' || !isTerminal(id, job)))
    for (const [id, job] of open) await endJob($, id, '', { stopped: isTerminal(id, job) })
  }

  if (e.tool !== 'Bash') {
    const ran = await next(e)
    const path = EDITS.includes(String(e.tool)) ? pathOf(e) : undefined
    if (lane !== undefined && e.agentId !== undefined && path !== undefined && ran.deny === undefined && ran.isError !== true) {
      edited.add(path)
      if (isBuilder(lane)) built.set(path, e.agentId)
      if (lane !== 'filmmaker' && !videoMakers.has(e.agentId)) doing.set(e.agentId, { what: `Editing ${edited.size} file${edited.size === 1 ? '' : 's'}`, at: await $.clock.now() })
    }
    return ran
  }
  const command = e.command
  // A Claude started in the terminal is an errand sent: the same credit and place on the card.
  if (sent !== null) {
    if (!sent.isPlain || e.run_in_background !== true || !(await $.fs.read(sent.brief).then(() => true, () => false))) return { deny: TERMINAL_FORM }
    const odd = sent.lookups.find(name => !isLookUp(name))
    if (odd !== undefined) return { deny: NOT_LOOK_UP(odd) }
    if (isLaunching) return { deny: TERMINAL_OPEN }
    isLaunching = true
    try {
      if (Object.entries((await read($, live)).jobs).some(([id, job]) => isTerminal(id, job))) return { deny: TERMINAL_OPEN }
      if (!(await isSameLogin($))) return { deny: TERMINAL_LOGIN }
      const ran = await next(e)
      const taskId = (ran.result as { backgroundTaskId?: unknown } | undefined)?.backgroundTaskId
      if (typeof taskId === 'string' && ran.deny === undefined) {
        const model = shortModel(sent.model)
        await markBoss($)
        await credit($, 'errand', model)
        didWork = true
        await addJob($, `bg:${taskId}`, { lane: 'errand', phase: 'looking up', model, description: e.description ?? 'Terminal worker', startedAt: await $.clock.now() })
        $.clock.after(TERMINAL_MS, () => void endJob($, `bg:${taskId}`, '', { timer: true }))
      }
      return ran
    } finally {
      isLaunching = false
    }
  }
  const model = outsideRun(command)
  if (model?.script !== undefined && model.model === 'ollama') {
    // The script names its model: {"model": "llama3.2:3b", ...}.
    const path = model.script.replace(/^\$\{?(\w+)\}?/, (_, name: string) => new RegExp(`(?:^|[;&\\s])${name}=["']?([^\\s;"']+)`).exec(command)?.[1] ?? '')
    try {
      model.model = /"model"\s*:\s*"([^"]+)"/.exec(await $.fs.read(path))?.[1] ?? 'ollama'
    } catch {
      // The script is gone or unreadable: the card says "ollama".
    }
  }
  if (model !== null) {
    await addJob($, e.tool_use_id, {
      lane: model.lane,
      phase: 'checking the plan',
      model: model.model,
      description: model.lane === 'local' ? 'Local model' : 'Outside model',
      startedAt: await $.clock.now(),
    })
    const ran = await next(e)
    const taskId = (ran.result as { backgroundTaskId?: unknown } | undefined)?.backgroundTaskId
    if (typeof taskId === 'string' && ran.deny === undefined) {
      if (await renameJob($, e.tool_use_id, `bg:${taskId}`)) $.clock.after(600_000, () => void endJob($, `bg:${taskId}`, '', { timer: true }))
    } else {
      await endJob($, e.tool_use_id)
    }
    return ran
  }
  const state = await read($, live)
  const known = Object.entries(state.jobs).filter(([, job]) => job.lane === 'codex')
  // A harvest or cancel that names a job id ends that job.
  const named = /\b(result|cancel)\b/.test(command) ? known.find(([id]) => command.includes(id)) : undefined
  // One that names a job already off the card (its status said done) ends no other.
  const isGone = Object.entries(state.agents).some(([id, job]) => job.lane === 'codex' && state.jobs[id] === undefined && command.includes(id))
  const codex = CODEX.exec(command)
  const verb = codex?.[1] ?? ''
  if (named !== undefined) await endJob($, named[0])
  else if (codex !== null && !START.has(verb) && !isGone) {
    // shortcut: a harvest or cancel with no job id ends the oldest Codex job.
    await endJob($, known.sort(([, a], [, b]) => a.startedAt - b.startedAt)[0]?.[0])
  }

  const isTask = START.has(verb)
  const isWrite = /\s--write\b/.test(command)
  const job = async (id: string) =>
    addJob($, id, {
      lane: 'codex',
      phase: isWrite ? 'building' : 'checking the plan',
      model: /--model[=\s]+["']?([^\s"']+)/.exec(command)?.[1] ?? 'codex',
      description: isWrite ? 'Codex build' : 'Codex review',
      startedAt: await $.clock.now(),
    })
  if (isTask) await job(e.tool_use_id)
  let ran = await next(e)
  if (nameFolder !== null && ran.deny === undefined) ran = { ...ran, context: [...(ran.context ?? []), nameFolder] }
  if (film !== undefined && e.agentId !== undefined && ran.deny === undefined) await followFilm($, e.agentId, film, e, ran.result, calledAt)
  // A Codex build that launched is a dispatch for the reply's triage line (never for a named Claude lane).
  if (e.agentId === undefined && verb === 'task' && isWrite && ran.deny === undefined && ran.isError !== true) await update($, taskLane, n => ({ ...n, dispatched: true }))
  // A finished test run adds its tally.
  const output = ran.result as { stdout?: unknown; stderr?: unknown } | undefined
  const counts = isTestRun ? testCounts(`${typeof output?.stdout === 'string' ? output.stdout : ''}\n${typeof output?.stderr === 'string' ? output.stderr : ''}`) : null
  // Each number in the tally, their sum ("7 pass, 1 fail" is also 8 tests), and 0: a clean run often prints no fail line.
  const tally = (counts ?? '').match(/\d+/g)?.map(Number) ?? []
  if (tally.length > 0) for (const n of [...tally, tally.reduce((sum, n) => sum + n, 0), 0]) seenCounts.add(n)
  if (counts !== null && isTest && lane !== 'filmmaker' && e.agentId !== undefined) doing.set(e.agentId, { what: `Running tests · ${counts}`, at: await $.clock.now(), counts })
  // A job sent to the background says so, whatever path or variable launched it: Codex
  // prints the line on its own. Text that only quotes it (a test file read, a grep) does not count.
  const stdout = (ran.result as { stdout?: unknown } | undefined)?.stdout
  const started = typeof stdout === 'string' ? /^Codex Task started in the background as ([\w-]+)/im.exec(stdout)?.[1] : undefined
  // Run in the background by Bash, the job is known by its task id until boss reads its output.
  const taskId = (ran.result as { backgroundTaskId?: unknown } | undefined)?.backgroundTaskId
  if (e.agentId !== undefined && typeof taskId === 'string' && ran.deny === undefined) leftRunning.add(e.agentId)
  const isCodexWaiter = /codex-companion\.mjs/.test(command) || known.some(([id]) => command.includes(id))
  const later = isTask && ran.deny === undefined && typeof taskId === 'string' ? `bg:${taskId}` : started !== undefined && ran.deny === undefined && !known.some(([id]) => id === started) ? started : null
  if (later !== null) {
    // The launch's own job becomes the background one: one job, not two.
    if (!isTask || !(await renameJob($, e.tool_use_id, later))) await job(later)
    // A job never harvested still leaves the card (the longest Codex run boss waits for).
    $.clock.after(45 * 60_000, () => void endJob($, later, '', { timer: true }))
    // Known by its Codex id, the job can be asked how it goes.
    const launch = later === started ? codexLaunch(command) : null
    if (launch !== null) {
      await update($, live, s => (s.jobs[later] === undefined ? s : { ...s, jobs: { ...s.jobs, [later]: { ...s.jobs[later], codex: launch } } }))
      armPoll($)
    }
  } else if (isTask) {
    await endJob($, e.tool_use_id)
  } else if (e.agentId === undefined && typeof taskId === 'string' && ran.deny === undefined && !isCodexWaiter && (await isRunOnCard($))) {
    // Any other command boss sent to the background in a run: on the card, in fixed words, until it ends.
    // A Codex waiter is not one: its job is on the card already.
    await addJob($, `bg:${taskId}`, { lane: 'command', phase: 'working', model: 'shell', description: 'Background command', startedAt: await $.clock.now() })
    $.clock.after(600_000, () => void endJob($, `bg:${taskId}`, '', { timer: true }))
  }
  // A status check boss ran itself (`status <id> --json`) that shows the job over ends it.
  const checked = /\bstatus\b/.test(command) && /\s--json\b/.test(command) ? known.find(([id]) => command.includes(id)) : undefined
  if (checked !== undefined && ran.deny === undefined && typeof stdout === 'string' && codexOver(stdout, typeof output?.stderr === 'string' ? output.stderr : '')) {
    await endJob($, checked[0], '', { timer: true })
  }

  return ran
}

// An edit to the project by a builder or boss itself (never the scratchpad or a lesson file):
// after a FAIL it lets another inspector's pass replace it; a builder's after a PASS makes it stale.
async function countEdit($: $, path: string, agentId: string | undefined) {
  const lane = agentId === undefined ? undefined : await agentLane($, agentId)
  if ((agentId !== undefined && (lane === undefined || !isBuilder(lane))) || inScratch(path, null, await scratchOf($))) return
  const s = await read($, live)
  const root = await $.session.root().catch(() => null)
  const roots = [root, ...Object.values(s.agents).flatMap(job => job.repos ?? [])].filter((one): one is string => typeof one === 'string')
  if (!roots.some(one => within(path, one))) return
  if (agentId === undefined) await takeOver($, false)
  // An agent's edit says something of its own board only.
  const board = agentId === undefined ? undefined : s.agents[agentId]?.board
  if ([s.proof, ...Object.values(s.shelf).map(one => one.proof)].some(proof => proof?.verdict === 'FAIL' && !proof.mayReplace)) await update($, live, freeFails)
  if (s.proof?.verdict === 'PASS' && agentId !== undefined && (board === undefined || board === s.card.id) && !isProofStale) {
    provedOn = s.card.id
    isProofStale = true
    $.ui.invalidate('ui.render')
  }
}

// A launch's job, known from now on by the id its output carries; false when it already ended.
async function renameJob($: $, from: string, to: string): Promise<boolean> {
  let isRenamed = false
  await update($, live, s => {
    const { [from]: started, ...jobs } = s.jobs
    const { [from]: _, ...agents } = s.agents
    isRenamed = started !== undefined
    return started === undefined ? s : { ...s, jobs: { ...jobs, [to]: started }, agents: { ...agents, [to]: started } }
  })
  return isRenamed
}

// A builder woken (boss's bounce) reopens a board that has a verdict; a stuck one is working
// again, unless another builder is still stuck.
async function wake($: $, id: string) {
  const known = (await read($, live)).agents[id]
  if (known === undefined || (!isBuilder(known.lane) && known.lane !== 'inspector')) return
  blockedBuilders.delete(id)
  let home = ''
  // Its own board comes back to the card with it, unless other work is at the one there; one no longer kept is the card's.
  await update($, live, s => {
    const job = s.agents[id]
    // With no film all work is one: what the last ask cleared stays cleared.
    const mine = !hasFilm(s) ? s.card.id : [job?.board, ...(job?.boards ?? [])].find(one => one !== undefined && boardOf(s, one) !== undefined)
    const made = mine !== undefined ? { s, board: mine } : isFilmBoard(s, s.card.id) ? addBoard(s) : { s, board: s.card.id }
    home = made.board
    const isKept = isLive(s, s.card.id) && (isFilmBoard(s, home) || !isFilmBoard(s, s.card.id))
    const next = withJob(made.s, id, ({ isDropped: _, ...one }) => ({ ...one, board: home, ...(one.boards === undefined ? {} : { boards: hasFilm(s) && one.boards.some(at => boardOf(s, at) !== undefined) ? one.boards : [home] }) }))
    const card = isKept ? next : show(next, home)
    // A film started again belongs to the ask of now.
    return isFilmBoard(s, home) ? withBoard(card, home, () => ({ ask: s.ask.count })) : card
  })
  if (!isBuilder(known.lane)) return
  const { agents } = await read($, live)
  const isStuck = [...blockedBuilders].some(one => (agents[one]?.board ?? home) === home)
  let isReopened = false
  await update($, live, now => {
    const was = boardOf(now, home)?.proof ?? null
    isReopened = home === now.card.id && was !== null && was.verdict !== null
    if (was === null || (was.verdict === null && isStuck)) return now
    return withProof(now, home, proof => proof && { ...(proof.verdict === null ? proof : reopened(proof)), builder: isStuck ? 'blocked' : 'working' })
  })
  if (isReopened) forgetProof()
}
// An agent whose turn was over is at work again. `owed`: who was told of, or sent back, already.
async function goesOn($: $, id: string, known: BossLiveJob, owed: Set<string>[]) {
  const { endedAt: _, stopped: _stopped, isBlocked: _blocked, isMidway: _midway, isStills: _stills, ...again } = known
  if (again.film !== undefined) again.film = (({ isJoined: _joined, ...film }) => film)(again.film)
  keptFilms.delete(id)
  await addJob($, id, { ...again, startedAt: await $.clock.now() })
  await wake($, id)
  // A film that goes on is owed an inspector again when it lands, a reload in between or not.
  if (known.lane === 'filmmaker') for (const one of owed) one.delete(id)
}

export const register: Register = on => {
  // Builders already reminded (or ended before this load); it starts over on each load.
  const told = new Set<string>()
  // Builders whose final reply was already sent back, apart from `told`.
  const sentBack = new Set<string>()
  const sayAgain = [told, sentBack]
  // An inspector brief's shape is refused once per owed builder, or once a turn when none is owed.
  const shaped = new Set<string>()
  let isShapedThisTurn = false
  // What a push was already refused for (a repo's size, builds, readers), and whether a reply still owes the word
  // that it went out unread. shortcut: a reload forgets them, so a push may be refused once more.
  const shipTold = new Set<string>()
  // What a picker that offers to ship was already refused for.
  const heldAsks = new Set<string>()
  let owesShipWord = false
  // The connected apps the main chat looked in for this ask, and the errands stopped once for sending a helper through all of one uncounted.
  const lookedIn = new Set<string>()
  const countTold = new Set<string>()
  // The live-write reminder goes beside one main-session call a turn.
  let isWriteToldThisTurn = false
  // The light types registered, and those the running turn can start: a type is known from the next turn on.
  const registered = new Map<BossLiveLane, string>()
  let startable = new Map<BossLiveLane, string>()
  on('session.start', async ($, e, next) => {
    // The file tells worker.sh that these limits hold; without it the worker is ended.
    const own = await workerOf($)
    if (own !== null) {
      if (own.lookups.every(isLookUp)) await $.fs.write(`${own.dir}/ready`, 'ready\n')
      return next(e)
    }
    // A builder that ended before this load (a reload or a resumed session) is history, never owed.
    for (const [id, a] of Object.entries((await read($, live)).agents)) {
      if (isBuilder(a.lane) && a.endedAt !== undefined) {
        told.add(id)
        sentBack.add(id)
      }
      if (a.isVideo === true) videoMakers.add(id)
    }
    await $.command.register({
      name: 'boss-live',
      description: 'Show or hide the boss-live card',
      // Typed while boss works, it runs at once instead of waiting for the turn to end.
      immediate: true,
    })
    for (const lane of ['builder', 'builder-deep'] as const) {
      const type = await registerLight($, lane)
      if (type !== undefined) registered.set(lane, type)
    }
    if ((await $.store.get('isHidden').catch(() => undefined)) === true) await setHidden($, true)
    // A reload forgets the timers: a Codex job still on the card gets its 45-minute limit again,
    // a background outside model its 10 minutes.
    const now = await $.clock.now()
    for (const [id, job] of Object.entries((await read($, live)).jobs)) {
      if (job.lane === 'codex') $.clock.after(Math.max(0, job.startedAt + 45 * 60_000 - now), () => void endJob($, id, '', { timer: true }))
      else if (id.startsWith('bg:')) $.clock.after(Math.max(0, job.startedAt + (isTerminal(id, job) ? TERMINAL_MS : 600_000) - now), () => void endJob($, id, '', { timer: true }))
      if (job.codex !== undefined) armPoll($)
      if (job.isMidway === true) armFilms($)
    }
    return next(e)
  })

  // The copies go with the session, a /clear included. The store is found by its name after a reload.
  on('session.end', async ($, e, next) => {
    if (ownStore !== '' || (await read($, learn)).isBoss) {
      const store = ownStore === '' ? await storeOf($, e.sessionId.replace(/[^\w-]/g, '')) : ownStore
      ownStore = ''
      ownWork = newOwn('')
      await $.process.run(['sh', '-c', DROP_OWN, 'sh', store]).catch(() => null)
    }
    return next(e)
  })

  // One word, one toggle: /boss-live shows the card if hidden, hides it if showing.
  on('command.run', { command: 'boss-live' }, async $ => {
    const willHide = !(await read($, isHidden))
    await setHidden($, willHide)
    return { text: willHide ? 'boss-live is hidden. Type /boss-live to show it again.' : 'boss-live is showing. It appears while boss works.' }
  })

  on('agent.spawn', async ($, e, next) => {
    const lane = laneOf(e.subagentType)
    // A resume (boss's bounce, the inspector's phase 2) is a message to an agent that has
    // its brief already: no REPO line to ask for, no lessons to add, no new builder.
    if (e.resume !== undefined) {
      const { agentId } = e.resume
      const ran = await next(e)
      // The end of its killed drawing is no word to a dropped film to go on.
      const isNotice = e.prompt.includes('<task-notification>') && isLetGo(await read($, live), agentId)
      if (ran.agentId !== undefined && !isNotice) {
        didWork = true
        await wake($, agentId)
      }
      // Credited as the agent it wakes, whatever type the call names.
      const { agents, jobs } = await read($, live)
      const woken = agents[agentId]
      // Boss's reply may come before a film agent's turn starts: until then the film as it was is owed nothing.
      if (ran.agentId !== undefined && !isNotice && woken?.lane === 'filmmaker' && jobs[agentId] === undefined) for (const one of sayAgain) one.add(agentId)
      if (ran.agentId !== undefined && woken !== undefined) await credit($, woken.lane, woken.model)
      return ran
    }
    if (lane === 'errand' && e.parentAgentId === undefined && !countTold.has(e.prompt) && (await read($, learn)).isBoss) {
      const apps = appsToCount(e.prompt, (await $.tool.list().catch(() => [])).map(tool => tool.name))
      if (apps[0] !== undefined && !apps.some(one => lookedIn.has(one.server))) {
        countTold.add(e.prompt)
        return { deny: COUNT_FIRST(apps[0].app) }
      }
    }
    // A builder may write in its REPO too, so one outside the session folder must be a project's own.
    const roots = lane !== undefined && isBuilder(lane) ? await writeRoots($) : null
    // Kept for every boss agent: an edit inside a REPO is an edit to the project.
    const repos = lane === undefined ? [] : await readRepos($, e.prompt)
    for (const repo of roots === null ? [] : repos.filter(one => !within(one, roots.cwd))) {
      const why = await repoProblem($, repo)
      if (why !== null) return { deny: `boss-live: REPO ${repo} is ${why} — brief the project's own folder` }
    }
    // An agent that writes, reads a release or tests must know which repo: one once inspected the wrong one.
    if (lane !== undefined && (isBuilder(lane) || lane === 'reader') && !hasRepo(e.prompt)) return { deny: NEED_REPO }
    // An inspector's first brief is the person's words only: a missing REPO is refused every time, the
    // shape once, so the next try passes even if still mis-shaped. Either refusal uses up the shape's.
    if (lane === 'inspector') {
      const owed = await owedBuilders($)
      const isFirst = owed.length === 0 ? !isShapedThisTurn : owed.some(id => !shaped.has(id))
      if (!hasRepo(e.prompt) || (isFirst && !isInspectorBrief(e.prompt))) {
        owed.forEach(id => shaped.add(id))
        isShapedThisTurn = true
        return { deny: INSPECTOR_BRIEF }
      }
    }
    const folders = lane === 'reader' ? await readRepos($, e.prompt, 'PARTS') : []
    const lists = await Promise.all(folders.map(async dir => (await $.fs.list(dir).catch(() => [])).filter(f => f.name.endsWith('.txt')).map(f => ({ path: `${dir}/${f.name}`, at: f.mtimeMs }))))
    const parts = lists.flat()
    // The owner's lessons, read from disk at each dispatch, so one learned mid-run reaches the next agent.
    // A film agent is told where its pictures go: the card counts them there.
    const dir = lane === 'filmmaker' ? await filmFolder($, e.prompt, await scratchOf($), `${(await $.clock.now()).toString(36)}${++filmSeq}`) : null
    const brief = dir === null ? e.prompt : `${e.prompt}\n\n${PICTURES(dir)}`
    const prompt = lane === undefined ? e.prompt : withLessons(brief, await recall($, lane, e.prompt))
    // Boss's own builder starts light unless its brief names a connector or skill. A workflow's or a team's keeps its type.
    // A provider is named with its source: `boss@synced`.
    const isBoss = lane !== undefined && e.provider.plugin.split('@')[0] === $.plugin.name && !e.fork && e.workflow === undefined && e.isTeammate === undefined
    const isOurs = isBoss && isBuilder(lane)
    // The main session's own builder or look-up never holds its call: boss could not speak or hear the person until it ended.
    const full = { ...e, prompt: lane === 'builder' || lane === 'builder-deep' ? `${prompt}\n\n${SIDE_BY_SIDE}` : prompt, subagentType: e.subagentType.replace(LIGHT, '$1'), ...((isOurs || (isBoss && lane === 'errand')) && e.parentAgentId === undefined ? { background: true } : {}) }
    const light = isOurs && !(await needsFull($, prompt)) ? startable.get(lane) : undefined
    const isUnknown = (why: string) => /names no agent|agent type .* not found/i.test(why)
    const refused = (error: unknown): AgentSpawnResult => {
      if (isUnknown(String(error))) return { deny: String(error) }
      throw error
    }
    let ran = light === undefined ? await next(full) : await next({ ...full, subagentType: light }).catch(refused)
    if (light !== undefined && lane !== undefined && ran.deny !== undefined && isUnknown(ran.deny)) {
      // Not known to this session: full now, and for every later builder.
      registered.delete(lane)
      startable.delete(lane)
      ran = await next(full)
    }
    if (lane !== undefined && ran.agentId !== undefined) {
      // A boss agent makes this a boss session; a builder or errand on the named model does the lane's work.
      await markBoss($)
      await credit($, lane, shortModel(e.model ?? ran.model))
      // A new builder resets "stuck" (withBrief), so the stuck list starts over with it.
      const id = ran.agentId
      const isVideo = isBuilder(lane) && lane !== 'filmmaker' && /Before the first edit, read .*[\\/](video|real)\.md/.test(e.prompt)
      if (isVideo) {
        videoMakers.add(id)
        films.set(id, { isDrawn: false, isChecked: false })
      }
      const at = await $.clock.now()
      didWork = true
      let home: { board: string; boards?: string[] } = { board: id }
      await update($, live, was => {
        const placed = lane === 'filmmaker' ? { s: placeFilm(was, id, e.prompt), board: id } : place(was, lane, e.prompt)
        home = { board: placed.board, ...(placed.boards === undefined ? {} : { boards: placed.boards }) }
        // An agent the card does not know yet: its lane is what tells a film's board.
        return lane === 'filmmaker' ? { ...placed.s, agents: { ...placed.s.agents, [id]: { lane, phase: 'filming', model: '', description: e.description, startedAt: at, board: id } } } : placed.s
      })
      if (isBuilder(lane) && lane !== 'filmmaker') {
        const { agents } = await read($, live)
        for (const one of [...blockedBuilders]) if ((agents[one]?.board ?? home.board) === home.board) blockedBuilders.delete(one)
        let isReopened = false
        await update($, live, s => {
          const was = boardOf(s, home.board)?.proof ?? null
          const proof = withBrief(was, e.prompt)
          isReopened = home.board === s.card.id && was?.verdict != null && proof?.verdict == null
          return withBoard(s, home.board, board => ({ proof, words: [...new Set(`${board.words}\n${wordsOf(s, e.prompt)}`.split('\n'))].filter(line => line !== '').join('\n') }))
        })
        if (isReopened) forgetProof()
      }
      await addJob($, ran.agentId, {
        lane,
        phase: LANES[lane]?.phase ?? 'building',
        model: shortModel(e.model ?? ran.model),
        description: e.description,
        startedAt: await $.clock.now(),
        ...(repos.length === 0 ? {} : { repos }),
        ...(lane === 'filmmaker' ? { film: { dir } } : {}),
        ...(isVideo ? { isVideo } : {}),
        ...home,
        ...(parts.length === 0 ? {} : { parts: parts.map(p => p.path), partsAt: Math.min(...parts.map(p => p.at)) }),
      }, isBuilder(lane) ? readGoal(e.prompt) : null)
    }

    return ran
  })

  // Every agent's report, foreground, background or resumed, in any session: secrets leak in all of them.
  on('agent.report', async ($, e, next) => {
    const ran = await next(e)
    if (ran.consumed !== undefined) return ran
    const found: { kind: string; value: string }[] = []
    const text = redact(ran.text, found)
    // No message of the person's yet (or a reload since): nothing to judge, nothing to ask back.
    if (found.length === 0 || asked === null) return { ...ran, text }
    const kinds = [...new Set(found.map(secret => secret.kind))]
    asked.shows ??= judge($, asked.text, kinds)
    if (await asked.shows) return ran
    hidden ??= { secrets: new Map(), turns: 0 }
    for (const secret of found) hidden.secrets.set(secret.value, secret.kind)
    hidden.turns = 0
    const one = found.length === 1
    return { ...ran, text: `${text}\n\n(boss: hid ${found.length} secret${one ? '' : 's'} (${kinds.join(', ')}); say "show it" to see ${one ? 'it' : 'them'})` }
  })

  // The main turn runs; a boss agent woken again (the inspector's second phase) runs once more.
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      mainTurnSeq = ++seq
      // No call outlives its turn, an interrupted one included.
      flying.clear()
      startable = new Map(registered)
      mainTurn = { id: e.turnId, running: true, at: await $.clock.now(), hasCall: false }
      // A turn with words of its own starts the reply checks over; a continuation does not.
      if (e.text !== '') {
        await update($, learn, s => ({ ...s, asked: false, wroteMemory: false, blocked: false }))
        isShapedThisTurn = false
        isWriteToldThisTurn = false
      }
      // A message typed over the last turn, now run as this one, answers the wait.
      const text = e.text.trim()
      const isAnswer = text !== '' && [...typedOver.values()].some(typed => typed.trim() !== '' && text.includes(typed.trim()))
      typedOver.clear()
      if (isAnswer) await update($, live, s => ({ ...s, isWaiting: false, inPicker: false, waitingSince: null, questions: [] }))
    }
    if (e.agentId !== undefined) {
      leftRunning.delete(e.agentId)
      const isWord = e.text !== '' && !e.text.includes('<task-notification>')
      if (isWord) {
        countWord(e.agentId, e.text, true)
        filmSentBack.delete(e.agentId)
      }
      const s = await read($, live)
      const known = s.agents[e.agentId]
      if (known !== undefined && s.jobs[e.agentId] === undefined) {
        // The turn may start before the message that woke it returns, so its own words say whether a dropped film goes on.
        if (isWord || !isLetGo(s, e.agentId)) await goesOn($, e.agentId, known, sayAgain)
      } else if (known?.isMidway === true) await changeJob($, e.agentId, ({ isMidway: _, ...job }) => job)
    }
    return next(e)
  })

  // A turn may start short after a compaction and end past the size, so each main model call's own count is read too.
  // Not the compaction's `tokensAfter`: it leaves out the system prompt and tools.
  on('turn.step', async function* (_, e, next) {
    const ran = yield* next(e)
    if (e.agentId === undefined && ran.usage !== null) {
      const { input_tokens, cache_creation_input_tokens, cache_read_input_tokens } = ran.usage
      const tokens = input_tokens + cache_creation_input_tokens + cache_read_input_tokens
      // A count of 0 is no reading.
      if (tokens > 0 && tokens < TIDY_AT) readShort()
    }
    return ran
  })

  on('turn.complete', async ($, e, next) => {
    const own = await workerOf($)
    if (own !== null) {
      // worker.sh prints it; with none, the run did not finish.
      if (e.agentId === undefined && e.reason === 'answer' && e.answer.trim() !== '') await $.fs.write(`${own.dir}/report.md`, `${redact(e.answer)}\n`)
      return next(e)
    }
    const isCheckpointDue = compactAfterHandoff > 0
    // Compact only after the reply that holds the checkpoint (its Goal: and Next: lines).
    const isCheckpoint = /^\s*Goal:/m.test(e.answer) && /^\s*Next:/m.test(e.answer)
    if (e.agentId === undefined && compactAfterHandoff > 0 && !isCheckpoint) {
      compactAfterHandoff -= 1
      if (compactAfterHandoff === 0) $.ui.toast('Boss: no checkpoint came; run /compact yourself')
    }
    if (e.agentId === undefined && compactAfterHandoff > 0 && isCheckpoint) {
      compactAfterHandoff = 0
      // Compaction waits for the turn to end; the checkpoint is now in the chat.
      $.clock.after(1500, () => {
        void compactOr($, 'Boss: the checkpoint is saved; run /compact to finish', 'Keep the boss checkpoint printed just before this compaction, word for word.')
      })
    }
    if (e.agentId !== undefined) {
      const { agentId } = e
      const s = await read($, live)
      const job = s.jobs[agentId]
      const stop = job?.lane === 'filmmaker' && readStatus(e.answer) === null ? stopOf(e.answer) : null
      // The person dropped a change to a finished film: that film ends its turn as it did when it landed.
      const isKept = stop === 'DROPPED' && (finishedFilms.get(agentId) ?? 0) > 1
      const isStills = videoMakers.has(agentId) && readStatus(e.answer) === null && handsStills(e.answer)
      if (e.reason === 'answer' && isUncheckedFilm(agentId, e.answer)) unchecked.add(agentId)
      else if (readStatus(e.answer) === null && stopOf(e.answer) === 'DROPPED') unchecked.delete(agentId)
      // A film agent that ends its turn with no report may only wait for its pictures: the film goes on.
      if (job?.lane === 'filmmaker' && e.reason === 'answer' && stop === null && readStatus(e.answer) === null && (await isUnfinished($, e.agentId, job))) {
        await changeJob($, e.agentId, one => ({ ...one, isMidway: true }))
        armFilms($)
      } else if (job !== undefined || !isLetGo(s, agentId)) {
        // Interrupted, refused or cut off by an error: stopped, not done.
        await endJob($, e.agentId, e.answer, { stopped: e.reason !== 'answer', midway: stop !== null && !isKept, look: stop === 'LOOK', stills: isStills })
        // The person dropped the film, and its agent has stopped the drawing.
        if (stop === 'DROPPED' && e.reason === 'answer') {
          if (isKept) keptFilms.add(agentId)
          else {
            finishedFilms.delete(agentId)
            await update($, live, s => settle(letGo(s, [agentId]), false))
          }
        }
        await dropTask($, e.agentId)
      }
    } else {
      // Aborted or answered, the main turn is over: the card stops looking busy.
      mainTurn = { id: e.turnId, running: false, at: mainTurn?.at ?? 0, hasCall: false }
      // A held finished toast shows now, unless the run went on meanwhile.
      const held = heldToast
      heldToast = null
      if (held !== null && (await read($, live)).run === null) $.ui.toast(held)
      lineTicker?.cancel()
      lineTicker = null
      // The person's word after a preview is let go of with it when the turn did nothing for them and nobody asks.
      const isHeard = word !== null && !typedOver.has(e.turnId) && e.reason === 'answer'
      const gone = isHeard && word?.isQuestion === false && !didWork && !asksPerson(e.answer) ? word.previews : []
      if (isHeard) word = null
      const isAsk = QUESTION.test(withoutCode(e.answer))
      await update($, live, s => {
        const rest = letGo(s, gone.filter(id => isParked(s, id)))
        // Questions on the work at hand keep the card on it.
        return isAsk && !Object.keys(s.agents).some(id => isParked(s, id)) ? rest : settle(rest, true)
      })
      $.ui.invalidate('ui.render')
    }
    if (e.agentId === undefined && QUESTION.test(withoutCode(e.answer)) && !(mainTurnSeq > 0 && personSeq > mainTurnSeq)) {
      // Waits on the person, unless they answered after this turn began (Go pressed before it ended).
      let isNew = false
      const questions = readQuestions(e.answer)
      const now = await $.clock.now()
      await update($, live, s => {
        isNew = !s.isWaiting && s.hadRun
        return { ...s, isWaiting: true, inPicker: false, waitingSince: s.waitingSince ?? now, questions, hadRun: isNew ? false : s.hadRun }
      })
      // A message typed over this turn is already on its way: no toast to chase it.
      if (isNew && !typedOver.has(e.turnId)) $.ui.toast('Boss needs your answer')
    }
    if (e.agentId === undefined && (await wasBossUsed($))) {
      const isAsk = asksAnything(e.answer)
      // Answered already when the person wrote over this turn.
      if (isAsk && !typedOver.has(e.turnId) && personSeq <= mainTurnSeq) askSeq = ++seq
      const tokens = (await $.session.usage().catch(() => null))?.context.tokens
      if (tokens !== undefined && tokens < TIDY_AT) readShort()
      else {
        const file = await runFile($)
        const isSaved = file !== null && isNoted(file.text, e.turnId, agentsOf((await read($, live)).jobs).map(([id]) => id))
        // A miss counts only in a turn that was asked to save and ran to its end.
        if (isSaved) saveMisses = 0
        else if (saveAskedIn === e.turnId && e.reason === 'answer' && ++saveMisses === 3) $.ui.toast(SAVE_FAILED)
        // Compaction waits for the turn to end.
        if (isSaved && tokens !== undefined && !isTidied && !isCheckpointDue && e.reason === 'answer' && (await mayTidy($, e.turnId))) $.clock.after(1500, () => void tidy($, e.turnId).catch(() => undefined))
      }
    }

    return next(e)
  })

  // An answer ends the wait; a new ask after a finished run clears the board.
  on('prompt.submit', async ($, e, next) => {
    // A terminal worker's brief gets the lessons an errand's gets on its way.
    if ((await workerOf($)) !== null) return next({ ...e, text: withLessons(e.text, await recall($, 'errand', e.text)) })
    // Only a person's message counts: an agent-finished notice or a continuation
    // the engine sends must not end the wait or clear the board.
    const MACHINE = ['task-notification', 'auto-continuation', 'observer', 'observer-activity', 'coordinator', 'scheduled-trigger', 'peer', 'peer-send-message', 'projects-relay']
    if (e.origin.kind === 'task-notification') await endNoticed($, e.text)
    if (MACHINE.includes(e.origin.kind) || e.isMeta === true) return next(e)
    // A plugin's prompt (this card's Go, Go cheaper) did its own bookkeeping.
    if (e.origin.kind === 'plugin') return next(e)
    asked = { text: e.text }
    answers = []
    const isInline = INLINE.test(withoutCode(e.text))
    isSaveRetry = true
    if (hidden !== null && REVEAL.test(e.text)) {
      const lines = [...hidden.secrets].map(([value, kind]) => `- ${kind}: ${value}`)
      hidden = null
      e = { ...e, text: `${e.text}\n\n(boss: the secrets hidden from agent reports, as you asked)\n${lines.join('\n')}` }
    } else if (hidden !== null && ++hidden.turns >= 2) hidden = null
    const command = e.command
    const words = command === undefined ? /^\s*\/boss(?::boss|:mode|:grow)?(?![\w:-])([\s\S]*)$/.exec(e.text)?.[1] : /^boss(?::boss|:mode|:grow)?$/.test(command.name) ? command.args : undefined
    const own = words === undefined ? '' : ownWords(words)
    // Whether it may ask for other work than what is at hand: after a preview every word but a yes may.
    const before = await read($, live)
    const hasPreview = Object.keys(before.agents).some(id => isParked(before, id))
    const isOther = own !== '' || !(((await read($, taskLane)).asking && !hasPreview) || YES.test(e.text) || GO_ON.test(e.text) || SETUP.test(e.text))
    const withAsk = (s: BossLiveState): BossLiveState => (isOther ? { ...s, ask: { count: s.ask.count + 1, words: short(own === '' ? ownWords(e.text) : own, 200), isNamed: own !== '' } } : s)
    heard(before, e.text)
    // Typed over a running turn: it answers a wait but starts no new ask.
    if (e.turnId !== undefined) {
      typedOver.set(e.turnId, e.text)
      askSeq = 0
      if (isInline) ownWork.isInline = true
      await update($, live, s => ({ ...withAsk(s), isWaiting: false, inPicker: false, waitingSince: null, questions: [] }))
      return next(e)
    }
    // An answer to boss's question, a yes to its offer, or another command (/compact) goes on with the same task.
    const isReply = ((await read($, taskLane)).asking && !(hasPreview && isOther)) || (askSeq > personSeq && YES.test(e.text)) || GO_ON.test(e.text) || SETUP.test(e.text)
    personSeq = ++seq
    if (!isReply) for (const one of [lookedIn, countTold]) one.clear()
    // A new ask while only background commands are left ends that run: they leave the card with it.
    const left = await read($, live)
    // A film goes on beside whatever they ask.
    const jobs = Object.entries(left.jobs).filter(([, job]) => !isFilmBoard(left, job.board ?? ''))
    if (!left.isWaiting && jobs.length > 0 && jobs.every(([, job]) => job.lane === 'command')) for (const [id] of jobs) await endJob($, id)
    let isNewAsk = false
    await update($, live, was => {
      isNewAsk = !was.isWaiting && Object.values(was.jobs).every(job => isFilmBoard(was, job.board ?? ''))
      const s = { ...withAsk(was), isWaiting: false, inPicker: false, waitingSince: null, questions: [] }
      const front = s.card.id
      // A film still being made, or whose preview waits, keeps the card until the new work starts.
      if (!isNewAsk || (isFilmBoard(s, front) && (isLive(s, front) || isParked(s, front)))) return s
      const named = own === '' ? null : short(own, 200)
      if (!isFilmBoard(s, front) && s.proof?.verdict === 'PASS') passedAt = s.proof.doneAt ?? passedAt
      // A new ask names the run: in the person's words when it is a /boss prompt, else by the brief's GOAL.
      return settle({ ...clear(s), said: named }, false)
    })
    // Its own edits are counted from zero. Those past the limit and not yet told stay owed, but the answer to an unrelated
    // ask is not sent back for them: the next edit or offer to ship is.
    if (isNewAsk && !isReply) {
      if (isOwnDue(workProof(await read($, live)), sentBack)) Object.assign(ownWork, { ask: e.text, isParked: true, isTriaged: false })
      else ownWork = newOwn(e.text)
    }
    if (isInline) ownWork.isInline = true

    return next(e)
  })

  // In a boss session, each message of the person's reminds the main model to keep what it teaches
// and to print its opening lines.
  on('classic.UserPromptSubmit', async ($, e, next) => {
    if ((await workerOf($)) !== null) return {}
    const ran = await next(e)
    if (e.agent_id !== undefined) return ran
    const isNotice = e.source === 'system' || RELAYED.test(e.prompt)
    const isPerson = !isNotice && (e.source === undefined || e.source === 'user' || e.source === 'sdk')
    // A background builder's notice arrives as a system message: it gets the builder reminder only.
    if (!isPerson && !isNotice) return ran
    if (isPerson && /^\s*\/boss(?![\w-])/.test(e.prompt)) await markBoss($)
    // Only the person's message starts a task over: a notice neither clears nor names a lane. An answer to boss's
    // own question keeps the lane still owed, unless it says inline.
    let lane: string | null = null
    if (isPerson) {
      const said = namedLane(e.prompt)
      await update($, taskLane, n => {
        const isCarried = said === null && n.asking && n.lane !== null && n.sent < n.need && !INLINE.test(withoutCode(e.prompt))
        lane = isCarried ? n.lane : (said?.lane ?? null)
        return isCarried ? { ...taskLane.initial, lane: n.lane, need: n.need, sent: n.sent, dispatched: n.dispatched } : { ...taskLane.initial, lane, need: said?.need ?? 0 }
      })
    }
    if (!(await read($, learn)).isBoss) return ran
    const back = await builderBack($, told)
    // A hand-back notice can beat its agent being marked ended: the one it names is not at work.
    const isRunning = (await atWork($)).some(id => isPerson || !e.prompt.includes(id))
    const nudges = isPerson ? [NUDGE, OPEN_NUDGE, ...(asksTerminal(withoutCode(e.prompt)) ? [TERMINAL_ASKED] : []), ...(lane === null ? [] : [LANE_NAMED(lane)])] : []
    return { ...ran, additionalContext: [...(ran.additionalContext ?? []), ...nudges, ...back, ...(isRunning ? [STILL_RUNNING] : [])] }
  })
  // A foreground builder's result, or the next tool after a background hand-back (whose notice can
  // arrive before the builder is marked ended), reaches the main model with this beside it.
  // A picker's answers are the person's words too: the opening lines come back with them.
  on('classic.PostToolUse', async ($, e, next) => {
    const ran = await next(e)
    if ((await workerOf($)) !== null) return (({ block: _block, preventContinuation: _end, additionalContext: _words, ...hidden }) => hidden)(ran)
    if (e.agent_id !== undefined || !(await read($, learn)).isBoss) return ran
    const back = [...(e.tool_name === 'AskUserQuestion' ? [OPEN_NUDGE] : []), ...(await builderBack($, told))]
    // Not beside an agent's own start: there it sent a second builder before the person had answered (2026-12-28).
    if (e.tool_name === 'AskUserQuestion' && (await atWork($)).length > 0) back.push(STILL_RUNNING)
    return back.length === 0 ? ran : { ...ran, additionalContext: [...(ran.additionalContext ?? []), ...back] }
  })
  // A reply that asks in prose, says it learned with nothing written, or hides an unproven build goes back once per turn.
  // So does one before a compaction with the notes not saved, whatever went back before it in the same task.
  on('classic.Stop', async ($, e, next) => {
    if ((await workerOf($)) !== null) return {}
    const ran = await next(e)
    const s = await read($, learn)
    if (e.agent_id !== undefined || !(await wasBossUsed($))) return ran
    // Claude Code's own list replaces what was known, so a task whose end sent no notice goes too; an older version sends none.
    const list = e.background_tasks
    if (list !== undefined) {
      await update($, tasks, () => Object.fromEntries(list.map(task => taskLine(task.id, task.agent_type ?? task.type, task.description))))
      for (const [id, job] of Object.entries((await read($, live)).jobs)) if (isTerminal(id, job) && !list.some(task => `bg:${task.id}` === id)) await endJob($, id)
    }
    const answer = e.last_assistant_message ?? ''
    // Opened again and boss not used since: its notes are asked for, nothing else is checked.
    if (!s.isBoss) {
      const save = e.stop_hook_active ? null : await saveDue($, answer, true)
      return save === null ? ran : { ...ran, block: save }
    }
    // Read even on a reply after a send-back: the offer is the reply's, not the check's.
    await offer($, answer)
    // A question waits for the person's next message, which then keeps the lane.
    const isAsking = asksPerson(answer)
    if (isAsking) await update($, taskLane, n => ({ ...n, asking: true }))
    // Unread work went out: read on a reply after a send-back too, since the push may have come after it.
    if (/not read before the push/i.test(answer)) owesShipWord = false
    const isLast = !isAsking && Object.values((await read($, live)).jobs).every(job => job.lane === 'command')
    const ship = owesShipWord && isLast ? [SHIPPED_UNREAD] : []
    if (ship.length > 0) owesShipWord = false
    if (e.stop_hook_active) {
      // Edits made after a send-back go back once more a task, then the turn may end.
      const isOwed = s.blocked && !ownWork.isResent && isOwnDue(workProof(await read($, live)), sentBack)
      const again = isOwed ? await unproven($, answer, s.asked, sentBack) : null
      if (again !== null) ownWork.isResent = true
      const block = [...(again === null ? [] : [again]), ...ship].join('\n')
      return block === '' ? ran : { ...ran, block }
    }
    const hasPicker = await $.tool.list().then(tools => tools.some(t => t.name === 'AskUserQuestion'), () => false)
    const sendBack = async (problems: string[]) => {
      const save = await saveDue($, answer, problems.length === 0)
      const block = [...problems, ...(save === null ? [] : [save])].join('\n')
      return block === '' ? ran : { ...ran, block }
    }
    if (s.blocked) {
      // Boss's own edits since the send-back are new work, so they are owed again.
      const isOwed = isOwnDue(workProof(await read($, live)), sentBack)
      const again = isOwed ? await unproven($, answer, s.asked, sentBack) : null
      return sendBack([...(again === null ? [] : [again]), ...ship])
    }
    const detail = asked !== null && DETAIL.test(asked.text)
    const reply = replyProblem(answer, { ...s, seen: seenCounts, detail }, hasPicker)
    // Runs even when the reply check wins, so a reply that settles the build still settles it; a reply that asks owes no proof yet.
    const asks = s.asked || reply.includes(ASK_PICKER) || reply.includes(ASK_NUMBERED)
    const owed = await unproven($, answer, asks, sentBack)
    const n = await read($, taskLane)
    const lane = laneProblem(answer, n, n.asking || reply.includes(ASK_PICKER) || reply.includes(ASK_NUMBERED))
    // Every problem goes back in one message.
    const problems = [...reply, ...(owed === null ? [] : [owed]), ...(lane === null ? [] : [lane]), ...ship]
    if (problems.length > 0) await update($, learn, now => ({ ...now, blocked: true }))
    // A lane or triage line goes back once for its task, so a later notice's reply is not sent back for it again.
    if (lane !== null) await update($, taskLane, now => ({ ...now, reminded: true }))
    return sendBack(problems)
  })

  // A video maker's finished film that check.mjs did not pass goes back to it once, as boss's own reply does.
  on('classic.SubagentStop', async ($, e, next) => {
    const ran = await next(e)
    if (e.stop_hook_active || filmSentBack.has(e.agent_id) || !isUncheckedFilm(e.agent_id, e.last_assistant_message ?? '')) return ran
    filmSentBack.add(e.agent_id)
    return { ...ran, block: FILM_BACK }
  })

  // Observed only, the answer stays the person's: a boss agent's permission prompt is your turn.
  on('classic.PermissionRequest', async ($, e, next) => {
    if (e.agent_id !== undefined && (await read($, live)).jobs[e.agent_id] !== undefined) {
      asking.set(e.agent_id, e.tool_name)
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })
  // Claude Code watches the proven files only from a session start (the one place a hook adds
  // watch paths); its change events then mark the proof stale.
  on('classic.SessionStart', async ($, e, next) => {
    if ((await workerOf($)) !== null) return {}
    const ran = await next(e)
    const isReread = e.source === 'compact' && (await wasBossUsed($))
    const back = isReread ? await handBack($).catch(() => null) : null
    const started = isReread ? { ...ran, additionalContext: [...(ran.additionalContext ?? []), AFTER_COMPACT, ...(back === null ? [] : [back])] } : ran
    if (proved === null || proved.size === 0) return started
    return { ...started, watchPaths: [...new Set([...(started.watchPaths ?? []), ...proved.keys()])] }
  })
  on('classic.FileChanged', ($, e, next) => {
    staleIf($, e.file_path)
    return next(e)
  })
  on('classic.PermissionDenied', ($, e, next) => {
    answered($, e.agent_id)
    return next(e)
  })
  on('tool.run', ($, e, next) => {
    answered($, e.agentId)
    return next(e)
  })
  // Every call answers its agent's ask, as it starts and once it ran or was refused; an edit
  // to a file the last pass proved makes that proof stale.
  on('tool.call', async ($, e, next) => {
    const own = await workerOf($)
    if (own !== null) {
      const why = workerProblem(own, e)
      if (why === null) return next(e)
      // Each reason once, for worker.sh to print; kept as it goes, since a run may be cut off.
      if (!refused.has(why)) await $.fs.write(`${own.dir}/refused.txt`, `${[...refused.add(why)].join('\n')}\n`).catch(() => undefined)
      return { deny: `boss-live: refused in a terminal worker: ${why} — report it under OPEN instead` }
    }
    answered($, e.agentId)
    const agentId = e.agentId
    if (agentId !== undefined) inFlight.set(agentId, (inFlight.get(agentId) ?? 0) + 1)
    const isAgentWrite = agentId !== undefined && (e.tool === 'Bash' || EDITS.includes(String(e.tool))) && LANES[(await agentLane($, agentId)) ?? '']?.isReadOnly !== true
    if (isAgentWrite) {
      agentWrites += 1
      agentWriteSeq += 1
    }
    try {
      if (e.agentId === undefined && e.tool === 'Skill' && /^(boss:)?boss$/.test(e.skill)) await markBoss($)
      // An agent's report counts as handed over the moment it is sent, and only one is taken: an unchecked film is
      // stopped here, before that. SubagentStop below is for an agent that ends with plain words.
      if (agentId !== undefined && String(e.tool) === 'SubagentHandback' && !filmSentBack.has(agentId) && isUncheckedFilm(agentId, String((e as { message?: unknown }).message ?? ''))) {
        filmSentBack.add(agentId)
        return { deny: FILM_BACK }
      }
      // A boss turn's first call starts the 20 s wait for the working line; the timer checks it is still that turn.
      if (e.agentId === undefined && mainTurn?.running === true && !mainTurn.hasCall && (await read($, learn)).isBoss) {
        const turn = (mainTurn = { ...mainTurn, hasCall: true })
        $.clock.after(Math.max(0, turn.at + LINE_MS - (await $.clock.now())), () => {
          if (mainTurn?.id === turn.id && mainTurn.running) $.ui.invalidate('ui.render')
        })
      }
      const path = EDITS.includes(String(e.tool)) ? pathOf(e) : undefined
      const at = path === undefined ? null : await places($)
      const target = path === undefined ? null : clean(path)
      const isLesson = at !== null && target !== null && isLessonFile(target, at)
      if (at !== null && target !== null && isLesson && (e.tool === 'Write' || e.tool === 'Edit')) {
        // Sessions share these files: a whole-file Write would drop a lesson another one just added.
        if (e.tool === 'Write' && (await $.fs.exists(target).catch(() => false))) return { deny: REWRITE }
        // In a boss session a lesson file stays within its budget, so memory stays small enough to read.
        const text = (await read($, learn)).isBoss ? await resultText($, e, target) : null
        // Over budget only counts when it is worse than the file is now: a trim always lands.
        const over = text === null ? null : overBudget(target, text, at, String(await $.fs.read(target).catch(() => '')))
        if (over !== null) return { deny: `boss-live: ${over} — trim or merge lessons, then write` }
      }
      // The main session ships: refused once for what no reader read, unless the person said to ship anyway.
      const isMainBash = e.agentId === undefined && e.tool === 'Bash' && (await read($, learn)).isBoss
      const found = !isMainBash ? [] : shipsOf(e.command, await $.session.cwd().catch(() => null), (await $.env.get('HOME').catch(() => undefined)) ?? null)
      const going = await Promise.all(found.map(ship => shipment($, ship, isMainBash && /\bgit\b[^\n;|&]*\sadd\b/.test(String((e as { command?: unknown }).command)))))
      if (!SHIP_ANYWAY.test(asked?.text ?? '')) {
        const owed = going.filter(one => one.due.some(id => !shipTold.has(id)))
        owed.forEach(one => one.due.forEach(id => shipTold.add(id)))
        const lines = owed.reduce((sum, one) => sum + (one.lines ?? 0), 0)
        if (owed.length > 0) return { deny: lines > 0 ? PUSH_UNREAD(lines) : SHIP_UNREAD(new Set(owed.flatMap(one => one.builds)).size, owed[0]?.left ?? 0) }
      }
      // A picker that offers to ship what no inspector passed is refused once; any other is never touched.
      if (e.agentId === undefined && e.tool === 'AskUserQuestion' && (await read($, learn)).isBoss) {
        const owed = async (text: string) => (await stillDue($, text, sentBack)).filter(id => !heldAsks.has(id))
        const asks = (Array.isArray(e.questions) ? e.questions : []).map(q => ({ question: String(q.question ?? ''), options: (q.options ?? []).flatMap(o => [String(o.label ?? ''), String(o.description ?? '')]) }))
        const isOffer = (await owed('')).length > 0 && asks.some(one => offersShip(one.question, one.options))
        const due = isOffer ? await owed(asks.flatMap(one => [one.question, ...one.options]).join('\n')) : []
        due.forEach(id => heldAsks.add(id))
        if (due.length > 0) return { deny: SHIP_ASK }
      }
      const isOwn = e.agentId === undefined && !ownWork.isInline && (e.tool === 'Bash' ? !readsOnly(e.command) : target !== null && !isLesson) && (await read($, learn)).isBoss
      // A count that fails never touches the call.
      const measured = isOwn ? await watchOwn($, e, target).catch(() => null) : null
      const after = async (isDenied: boolean) => (measured === null ? [] : measured(isDenied).catch(() => []))
      let ran: Awaited<ReturnType<typeof bossCall>>
      try {
        ran = await bossCall($, e, next)
      } catch (error) {
        await after(true)
        throw error
      }
      const told: string[] = await after(ran.deny !== undefined)
      const isDone = ran.deny === undefined && ran.isError !== true
      // A drawing makes the last check old, and may bring its own.
      if (agentId !== undefined && videoMakers.has(agentId) && ran.deny === undefined) {
        if (e.tool === 'Bash' && isFilmRender(e.command)) films.set(agentId, { isDrawn: true, isChecked: false })
        if (isFilmPass(ran.result)) films.set(agentId, { isDrawn: films.get(agentId)?.isDrawn === true, isChecked: true })
      }
      if (isDone && e.agentId === undefined && !didWork && (await isWork($, e, target, isLesson))) didWork = true
      if (isDone && e.agentId === undefined) {
        // A task this turn starts or stops: a compaction may come before Claude Code's next list.
        if (e.tool === 'TaskStop') {
          const id = e.task_id ?? e.shell_id ?? ''
          await dropTask($, id)
          unchecked.delete(id)
          // A film agent between turns has none left to end it.
          if ((await read($, live)).jobs[id]?.isMidway === true) await endJob($, id, '', { stopped: true, dropped: true })
          else if ((await agentLane($, id)) === 'filmmaker') await changeJob($, id, job => ({ ...job, isDropped: true }))
        }
        // A dropped film's agent still at its last turn takes the message in that turn: no run starts to tell of it.
        if (e.tool === 'SendMessage') {
          const id = String((e as { to?: unknown }).to)
          const s = await read($, live)
          const known = s.agents[id]
          // The drop of a change may come in the turn that makes it.
          if (s.jobs[id] !== undefined) countWord(id, String((e as { message?: unknown }).message), false)
          if (known !== undefined && isLetGo(s, id) && s.jobs[id] === undefined) await goesOn($, id, known, sayAgain)
        }
        const { backgroundTaskId, taskId, agentId, status } = (ran.result ?? {}) as Record<string, unknown>
        const id = e.tool === 'Bash' ? backgroundTaskId : e.tool === 'Monitor' || e.tool === 'Workflow' ? taskId : status === 'async_launched' ? agentId : undefined
        const { description = '' } = e as { description?: unknown }
        const line = typeof id === 'string' ? taskLine(id, e.tool === 'Bash' ? 'shell' : String(e.tool).toLowerCase(), String(description)) : null
        if (line !== null) await update($, tasks, all => ({ ...all, [line[0]]: line[1] }))
      }
      // A task's first agent owes the triage line as its first edit does: asked once, whichever comes first.
      if (isDone && e.agentId === undefined && (e.tool === 'Agent' || (e.tool === 'Bash' && terminalRun(e.command) !== null)) && !ownWork.isTriaged && (await read($, learn)).isBoss) {
        ownWork.isTriaged = true
        if (!(await hasTriage($, ownWork.ask))) told.push(TRIAGE_DUE)
      }
      if (told.length > 0 && ran.deny === undefined) ran = { ...ran, context: [...(ran.context ?? []), ...told] }
      if (isDone && going.length > 0) {
        if (going.some(one => one.isUnread)) owesShipWord = true
        const now = await $.clock.now()
        await update($, ships, at => ({ ...at, ...Object.fromEntries(going.map(one => [one.repo ?? '', now])) }))
        for (const one of going) shipTold.delete(`push:${one.repo}`)
      }
      if (isDone && e.agentId !== undefined && e.tool === 'Read' && e.offset === undefined && e.limit === undefined) await openPart($, e.agentId, e.file_path)
      if (isDone && e.agentId === undefined && String(e.tool).startsWith('mcp__')) lookedIn.add(String(e.tool).split('__')[1] ?? '')
      if (ran.deny === undefined && path !== undefined) staleIf($, path)
      if (isDone && isLesson && e.agentId === undefined) await update($, learn, s => ({ ...s, wroteMemory: true }))
      if (isDone && target !== null && !isLesson) await countEdit($, target, e.agentId)
      // A hook sees a main-session call with its agent only here, so the reminder rides with its result.
      if (e.agentId === undefined && ran.deny === undefined && !isWriteToldThisTurn && isLiveWrite(e) && (await read($, learn)).isBoss) {
        isWriteToldThisTurn = true
        return { ...ran, context: [...(ran.context ?? []), LIVE_WRITE] }
      }
      // A named lane with no agent sent on it: the third project read that ran gets one reminder; a refused call is no read.
      if (e.agentId === undefined && ran.deny === undefined && (await read($, learn)).isBoss && (await isProjectRead($, e))) {
        let lane: string | null = null
        await update($, taskLane, n => {
          if (n.lane === null || n.sent > 0 || n.nudged) return n
          const reads = n.reads + 1
          if (reads >= 3) lane = n.lane
          return { ...n, reads, nudged: reads >= 3 }
        })
        if (lane !== null) return { ...ran, context: [...(ran.context ?? []), LANE_READS(lane)] }
      }
      return ran
    } finally {
      answered($, e.agentId)
      if (isAgentWrite) agentWrites -= 1
      if (agentId !== undefined) {
        const left = (inFlight.get(agentId) ?? 1) - 1
        if (left > 0) inFlight.set(agentId, left)
        else inFlight.delete(agentId)
        // A call that just ended is the agent's latest sign of life.
        const was = beats.get(agentId)
        if (was !== undefined) beats.set(agentId, { ...was, last: await $.clock.now() })
      }
    }
  }).catch(async ($, e, next) =>
    next.called || (e.agentId === undefined && (await workerOf($)) === null) ? next(e) : { deny: 'boss-live: the safety check failed, so this call was stopped' },
  )

  // Claude Code's own picker keeps its look; while boss works, one quiet line above it.
  on('ui.render', { component: 'AskUserQuestion' }, async ($, e, next) => {
    const picker = await next(e)
    const s = await read($, live)
    const jobs = Object.values(s.jobs)
    if (jobs.length === 0 && s.run === null && (s.proof === null || s.proof.verdict !== null)) return picker
    try {
      const { Box, Text } = $.ui.resolve(e)
      const n = e.props.questions.length
      const stage = MOOD[PHASES.find(p => jobs.some(job => job.phase === p)) ?? 'working'] ?? 'Working'
      return (
        <Box flexDirection="column">
          <Text dimColor>{`${n} question${n === 1 ? '' : 's'} from your team · ${stage}`}</Text>
          {picker}
        </Box>
      )
    } catch {
      return picker
    }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const s: BossLiveState = await read($, live)
    const jobs = Object.values(s.jobs).sort((a, b) => a.startedAt - b.startedAt)
    // Hidden: no card, so nothing to redraw and no quiet toasts.
    if (await read($, isHidden)) {
      ticker?.cancel()
      ticker = null
      lineTicker?.cancel()
      lineTicker = null
      return next(e)
    }
    // The main turn as its events report it; after a reload, the band's own word.
    const mainRunning = mainTurn?.running ?? e.props.isWorking
    // The redraw timer runs only while someone is working.
    // Between agents: the builder is done and boss reads its work before the inspector. After a
    // verdict too, while a main turn seen running goes on (pushing, opening pull requests).
    // Beside a film: other work has the card and nobody is at it.
    const isFront = !hasFilm(s) || isLive(s, s.card.id)
    const isBeside = !isFront && !isFilmBoard(s, s.card.id) && jobs.some(job => job.lane !== 'command')
    const now = await $.clock.now()
    // A video maker's stills on the card, being looked at: its film is still to come. With nobody at work and boss's
    // turn over, only for the minute boss needs to come back to a report.
    const stills = s.isWaiting ? undefined : Object.entries(s.agents).find(([id, job]) => job.isStills === true && s.jobs[id] === undefined && job.board === s.card.id)?.[1]
    const isLooked = stills !== undefined && (mainRunning || jobs.length > 0 || (mainTurn !== null && Object.values(s.agents).some(job => now - (job.endedAt ?? 0) < 60_000)))
    // Nobody came back to them: the film goes on at the person's next message, unless a builder sent after them ended.
    const isReady =
      stills !== undefined && !isLooked && (s.proof?.verdict ?? null) === null && s.proof?.builder !== 'blocked' &&
      !Object.values(s.agents).some(job => isBuilder(job.lane) && job.board === s.card.id && job.isStills !== true && job.endedAt !== undefined && job.startedAt >= (stills.endedAt ?? 0))
    const isBetween = (isLooked && jobs.length === 0) || ((jobs.length === 0 || isBeside) && !s.isWaiting && s.proof !== null && (s.finished !== null || isBeside) && (s.proof.verdict === null ? mainRunning : mainTurn?.running === true))
    // A preview handed over and boss's turn over: the film waits for the person's word.
    const preview = !mainRunning && jobs.every(job => job.lane === 'command') && !s.isWaiting && isParked(s, s.card.id) ? s.agents[s.card.id] : undefined
    const isAsked = s.isWaiting || preview !== undefined
    const askedAt = preview?.endedAt ?? s.waitingSince
    const isTicking = jobs.length > 0 || isAsked || isBetween
    if (isTicking && ticker === null) {
      ticker = $.clock.every(5000, () => {
        $.ui.invalidate('ui.render')
        void tellQuiet($).catch(() => undefined)
      })
    }
    if (!isTicking && ticker !== null) {
      ticker.cancel()
      ticker = null
    }
    // Nothing for the card, and boss on a boss turn of its own for 20 s with a call made: one line,
    // its own clock each second. Seen only from this turn's start, so never after a reload.
    const turn = mainTurn
    // An agent's brief is read a moment before the agent is on the card: nothing ran yet, so nothing is finished.
    const isStarting = s.run === null && s.finished === null && s.proof?.verdict === null
    const isEmpty = jobs.length === 0 && !isAsked && !isLooked && !isReady && (s.proof === null || isStarting)
    const working = !e.props.hasSurvey && isEmpty && turn?.running === true && turn.hasCall && now - turn.at >= LINE_MS ? turn : null
    if (working === null) {
      lineTicker?.cancel()
      lineTicker = null
    } else if (lineTicker === null) {
      const tick = $.clock.every(1000, () => {
        if (mainTurn?.id === working.id && mainTurn.running) return $.ui.invalidate('ui.render')
        tick.cancel()
        if (lineTicker === tick) lineTicker = null
      })
      lineTicker = tick
    }
    if (e.props.hasSurvey || isEmpty) {
      if (working === null) return next(e)
      const { Text } = $.ui.resolve(e)
      return <Text dimColor wrap="truncate-end">{`boss · working on your task · ${took(Math.floor((now - working.at) / 1000))}`}</Text>
    }

    const { Box, Button, Text } = $.ui.resolve(e)
    // A builder that could not finish, and nobody at work since: neither done nor "not checked".
    const isStuck = jobs.length === 0 && !isAsked && !isBetween && s.proof?.verdict === null && s.proof.builder === 'blocked'
    // Boss's turn ended with the team done and no verdict: drawn as not checked, never stored,
    // so an inspector that comes later still joins this run.
    const overlay: BossLiveProof | null =
      jobs.length === 0 && !isAsked && s.finished !== null && s.proof?.verdict === null && !mainRunning && !isStuck && !isReady ? { ...s.proof, verdict: 'NOT CHECKED' } : s.proof
    const proof = overlay
    // A save no event reported: the proven files' modified times, checked as the card draws.
    if (proved !== null && provedOn === s.card.id && !isProofStale && proof?.verdict === 'PASS') {
      for (const [path, at] of proved) {
        if (at !== null && (await modifiedAt($, path)) !== at) {
          isProofStale = true
          break
        }
      }
    }
    const isStale = isProofStale && provedOn === s.card.id && proof?.verdict === 'PASS'
    // A FAIL the person kept is finished and unproven, like not checked; one boss offered waits on their press.
    const isKept = isCurrent(proof, proof?.kept)
    const isOffered = !isKept && isCurrent(proof, proof?.offered)
    const isFailed = proof?.verdict === 'FAIL' && !isKept
    // A boss agent waiting on your approval: what for, in plain words, and who asks.
    const asker = Object.entries(s.jobs).find(([id]) => asking.has(id))
    const askText = asker === undefined ? null : `Asking you to ${askPhrase(asking.get(asker[0]) ?? '')} · ${ROLE[asker[1].lane] ?? asker[1].lane}`
    // The work on the card names the stage and its steps; what else runs does once nobody is at that work. With no film all
    // of it is one work.
    const isOwn = (job: BossLiveJob) => !hasFilm(s) || job.board === undefined || job.board === s.card.id || job.boards?.includes(s.card.id) === true
    const staged = isFront ? jobs.filter(isOwn) : isBeside && isBetween ? [] : jobs
    const phase = isAsked || askText !== null
      ? 'needs your answer'
      : (PHASES.find(p => staged.some(job => job.phase === p)) ?? (jobs.length > 0 ? 'working' : isReady ? 'building' : 'done'))
    const accent =
      proof?.verdict === 'PASS' && jobs.length === 0 && !isStale
        ? 'success'
        : isFailed || (proof?.verdict === null && proof.builder === 'blocked')
          ? 'error'
          : (TONE[phase] ?? 'claude')
    const mood = isBetween
      ? 'Reviewing the work'
      : phase !== 'done'
        ? (isReady ? 'Paused' : (MOOD[phase] ?? 'Working'))
        : proof?.verdict === 'PASS'
          ? 'Done'
          : isFailed
            ? 'Failed'
            : isStuck
              ? 'Not finished'
              : 'Done'

    // The team of this run: who is working now, and who already finished. A command shows only
    // while it runs: one ended by the cap may still run, so it is never "done".
    const since = s.run?.startedAt ?? s.finished?.startedAt ?? Number.POSITIVE_INFINITY
    const running = new Set(Object.keys(s.jobs))
    const everyone = [
      ...Object.entries(s.jobs),
      ...Object.entries(s.agents).filter(([id, job]) => !running.has(id) && (job.startedAt >= since || (id === s.card.id && job.isDropped !== true)) && job.lane !== 'command'),
    ].sort(([, a], [, b]) => a.startedAt - b.startedAt)
    const own = everyone.filter(([, job]) => isOwn(job))
    // Beside the work on the card, who else is at work or waits: never how work for another ask ended.
    const team = everyone.filter(([id, job]) => isOwn(job) || running.has(id) || isParked(s, id) || isOneAsk(s, job.board ?? ''))
    const frame = Math.floor(now / 1000)
    const runStart = s.run?.startedAt ?? (isBetween ? s.finished?.startedAt : undefined)
    const elapsed = runStart === undefined ? null : Math.max(0, Math.floor((now - runStart) / 1000))

    // What's happening, in plain words. The task: the person's /boss words, else the brief's GOAL when it is
    // short enough to be read, else the first agent's own name for its work.
    const first = own.find(([, job]) => job.lane !== 'command')?.[1]
    const goal = s.task !== null && s.task.length <= 80 && !PATHLIKE.test(s.task) ? s.task : null
    const task = s.said ?? goal ?? (first === undefined ? null : workName(first))
    // A film's count stands before what any other agent does. Two films take turns, each by its number.
    const films = everyone.filter(([, job]) => job.lane === 'filmmaker')
    const counted: string[] = []
    const drawn = new Map<string, string>()
    for (const [k, [id, job]] of films.entries()) {
      const seen = running.has(id) ? await look($, job) : null
      if (seen !== null && isDrawn(seen)) drawn.set(id, seen.isPreview ? 'Checking the preview' : 'Checking the film')
      const words = running.has(id) && job.film !== undefined ? filmWords(seen, job.film, now, job.startedAt) : isFront && !mainRunning && isParked(s, id) && boardOf(s, id)?.ask === s.ask.count ? readyWords(job) : null
      if (words !== null) counted.push(films.length === 1 ? (id !== s.card.id ? `Film · ${words}` : words) : `Film ${k + 1}: ${words.replace(/^Picture (?=\d)/, '').replace(/^[A-Z]/, first => first.toLowerCase())}`)
    }
    const filmText = counted[Math.floor(now / 10_000) % Math.max(1, counted.length)] ?? null
    // Right now: the latest thing any working agent did; the run's state when none works.
    const acts = jobs.length === 0 ? [] : Object.entries(s.jobs).map(([id, job]) => {
      const role = ROLE[job.lane] ?? job.lane
      const last = doing.get(id)
      const fresh = last !== undefined && last.at >= job.startedAt ? last : undefined
      const what =
        job.lane === 'inspector'
          ? `Trying it the way you would${fresh?.counts === undefined ? '' : ` · ${fresh.counts}`}`
          : job.lane === 'codex' || job.lane === 'local' || job.lane === 'outside'
            ? `${role} thinking`
            : job.lane === 'command'
              ? `${role} running`
              : isTerminal(id, job)
                ? `${role} working in the terminal`
                : job.isMidway === true
                  ? (drawn.get(id) ?? 'Waiting for the pictures')
                  : job.lane === 'viewer'
                    ? FRESH_EYES
                    : null
      // An agent known from before a reload is long past its start.
      const isEarly = fresh === undefined && beats.get(id)?.count === 0
      const isFixed = what !== null || job.lane === 'filmmaker' || videoMakers.has(id)
      const name = isFixed ? null : (workName(job) ?? 'Working on it')
      return {
        id,
        about: what ?? name ?? (isEarly || fresh === undefined || fresh.what === '' ? 'Getting started' : fresh.what),
        text: what ?? (isEarly || (isFixed && fresh === undefined) ? 'Getting started' : (name ?? fresh?.what ?? 'Getting started')),
        name,
        act: isFixed || fresh === undefined || fresh.what === '' ? null : fresh.what,
        lane: job.lane,
        startedAt: job.startedAt,
      }
    }).sort((a, b) => a.startedAt - b.startedAt)
    // Several agents take turns, ten seconds each; a background command has none while an agent works.
    const turns = acts.some(act => act.lane !== 'command') ? acts.filter(act => act.lane !== 'command') : acts
    const round = Math.floor(now / 10_000)
    const lead = turns[round % Math.max(1, turns.length)]
    // Named already as somebody's work: the task is not said twice.
    const isTaskNamed = lead?.name != null && acts.some(act => act.name === task)
    // The sign of life: the real steps of every agent at work that can be followed.
    const atWork = everyone.filter(([id, job]) => running.has(id) && job.lane in LANES && job.lane !== 'filmmaker' && !isTerminal(id, job))
    const life = atWork.length === 0 || isAsked || askText !== null ? null : lifeOf(atWork.map(([id]) => id), now)
    // Beside "Quiet for 13 min" the last act would read as still going on.
    const act = life?.isCalm === true ? null : (lead?.act ?? null)
    const verdict = proof?.verdict ?? null
    const candidate =
      askText ??
      filmText ??
      (preview !== undefined ? `${readyWords(preview)}. Waiting for your answer` : null) ??
      (isReady ? 'The look is ready. Boss goes on when you write' : null) ??
      lead?.text ??
      (s.isWaiting
        ? 'Waiting for your answer'
        : isBetween
          ? isLooked ? FRESH_EYES : 'Boss is looking over the work'
          : verdict === 'PASS'
            ? isProofStale
              ? 'Finished: a checked file changed since'
              : 'Finished: it passed your test'
            : isOffered
              ? 'Read your ask differently. Your call'
              : isKept
                ? 'Kept as you decided'
                : verdict === 'FAIL'
                  ? 'Stopped: your test failed'
                  : verdict === 'NOT CHECKED'
                    ? 'Finished, not checked'
                    : isStuck
                      ? STOPPED
                      : 'Finished')
    // A new phrase waits until the shown one has held 1.5s; a settled run, an agent's first after one, or an ask coming or going, shows at once.
    const isAskChange = askText !== null || shown?.text.startsWith('Asking you to ') === true
    const isFilmOver = shown?.isByFilm === true && !jobs.some(job => job.lane === 'filmmaker')
    if (shown === null || (shown.text !== candidate && (acts.length === 0 || !shown.isAct || isAskChange || isFilmOver || (shown.isFilm && candidate === filmText) || now - shown.at >= HOLD_MS))) {
      // A count that moves is the same phrase: it does not fade in again with each picture.
      const isFilm = filmText !== null && candidate === filmText
      shown = { text: candidate, at: isFilm && shown?.isFilm === true ? shown.at : now, isFilm, isAct: acts.length > 0, isByFilm: isFilm || lead?.lane === 'filmmaker' }
    }
    const rightNow = shown.text
    // Plan › Build › Check › Done: steps the run passed are done, or skipped if no agent did them.
    // A background command reaches no step; alone, it holds the run at Check.
    const reached = new Set(own.filter(([, job]) => job.lane !== 'command').map(([, job]) => stepOf(job)))
    const agentSteps = staged.filter(job => job.lane !== 'command').map(stepOf)
    const current =
      agentSteps.length > 0
        ? Math.max(...agentSteps)
        : preview !== undefined || isReady
          ? 1
          : jobs.length > 0 && !isBetween
            ? 2
            : verdict !== null && !isBetween
              ? 3
              : reached.size > 0
                ? Math.max(...reached)
                : 0
    // A step whose every agent reported it could not finish was reached, not passed; so is a film still being made.
    const isMaking = (id: string, job: BossLiveJob) => job.isStills === true || (job.lane === 'filmmaker' && (running.has(id) || job.isMidway === true))
    const isPassed = (k: number) => own.some(([id, job]) => job.lane !== 'command' && stepOf(job) === k && job.isBlocked !== true && !isMaking(id, job))
    const steps = STEPS.map((label, k) => ({
      label,
      state: k === current ? ('current' as const) : k > current ? ('next' as const) : !reached.has(k) ? ('skipped' as const) : isPassed(k) ? ('done' as const) : ('open' as const),
    }))
    const proven = proof === null ? 0 : proof.checks.filter(check => check.result === 'PASS').length
    const total = proof?.checks.length ?? 0
    // Before someone tries it, a count of nothing passed reads as a failure.
    const isTested = proof !== null && (proof.verdict !== null || proof.checks.some(check => check.result !== null) || jobs.some(job => job.lane === 'inspector' && isOwn(job)))
    const hasTest = isTested || (proof !== null && (proof.test !== null || proof.builder === 'blocked'))
    // The inspector's word until boss reconciles it, so never "proven".
    const passedCount = isTested && proven > 0 ? `${proven} of ${total} checks passed` : null
    const failed = proof?.verdict === 'FAIL' ? proof.checks.filter(check => check.result === 'FAIL') : []
    const usage = await $.session.usage().catch(() => null)
    const limitNow = usage?.rateLimits.find(l => l.kind === 'five_hour') ?? usage?.rateLimits.find(l => l.kind === 'seven_day') ?? usage?.rateLimits[0]
    const contextLeftNow = usage?.context.percent === undefined ? null : Math.max(0, 100 - usage.context.percent)
    const runKey = s.run?.startedAt ?? null
    // A press has 10s, and these start a whole turn: start it and return, never await it.
    const saveAndCompact = () => {
      compactAfterHandoff = 3
      $.command.run({ command: 'boss:handoff' }).catch(() => {
        // Nothing was saved, so nothing is compacted.
        compactAfterHandoff = 0
        $.ui.toast(HANDOFF_FAILED)
      })
    }
    const goCheaper = async () => {
      cheaperForRun = runKey
      answers.push('careful with tokens')
      $.prompt.submit({ text: 'careful with tokens', asUser: true }).catch(() => undefined)
    }
    const go = async () => {
      personSeq = ++seq
      answers.push('go')
      await update($, live, now => ({ ...now, isWaiting: false, inPicker: false, waitingSince: null, questions: [] }))
      $.prompt.submit({ text: 'go', asUser: true }).catch(() => undefined)
    }
    const stuckWord = isFilmBoard(s, s.card.id) ? 'film not finished' : 'got stuck'
    const state = proof === null ? null : proofState(proof, stuckWord)
    const isCompact = (await $.store.get('isCompact').catch(() => undefined)) === true
    const toggleSize = async () => {
      await $.store.set('isCompact', !isCompact)
      $.ui.invalidate('ui.render')
    }

    // One colour at most: amber while you are asked, green once proven, red when failed.
    const kind: CardKind =
      phase === 'needs your answer'
        ? 'turn'
        : jobs.length > 0 || isReady
          ? 'working'
          : proof?.verdict === 'PASS'
            ? isStale
              ? 'still'
              : 'done'
            : isFailed || (proof?.verdict === null && proof.builder === 'blocked')
              ? 'failed'
              : isBetween
                ? 'working'
                : 'still'
    // The stage's colour while the team works: violet planning or researching, blue building, teal testing.
    const HUES = { 'checking the plan': 'plan', 'looking up': 'plan', filming: 'build', building: 'build', testing: 'check' } as const
    const hue = kind !== 'working' ? null : phase in HUES ? HUES[phase as keyof typeof HUES] : (['plan', 'build', 'check', 'check'] as const)[current] ?? 'build'
    // A failed test stops the run at Check, with Done still ahead; a run not checked, or a
    // proof gone stale, is done with Check left open, so the bar agrees with the "Done" header.
    // Not while someone works again. Every surface draws these.
    const isUnproven = verdict === 'NOT CHECKED' || isStale
    // A kept FAIL draws its steps as not checked, and keeps its failed pips.
    const drawnSteps =
      jobs.length > 0 || !(isFailed || isUnproven || isKept)
        ? steps
        : steps.map((step, k) =>
            k === 2
              ? { ...step, state: isFailed ? ('failed' as const) : step.state === 'done' ? ('open' as const) : step.state }
              : k === 3 && isFailed
                ? { ...step, state: 'next' as const }
                : step,
          )
    const stepsText = drawnSteps.map(step => `${step.label} ${STEP_WORD[step.state]}`).join(', ')
    // The same colours for the compact line's dot: one tone each that reads on dark and on light.
    const DOT = { plan: '#8f77f0', build: '#3f8ae6', check: '#1f9aa6', turn: '#bf7a00', done: '#23a05a', failed: '#e5484d' } as const
    const dotColor = kind === 'working' ? DOT[hue ?? 'build'] : kind === 'still' ? undefined : DOT[kind]
    // What did not pass, by its name.
    const notPassed = (max: number) => (kind === 'failed' && failed[0] !== undefined && !isOffered ? `“${short(failed[0].name, max)}” did not pass` : null)
    // The compact line's facts in the fewest words: how many questions and where, that the test proved it, or the check that failed.
    const asked = s.questions.length
    const headline =
      askText === null && s.isWaiting && asked > 0
        ? `${asked} question${asked === 1 ? '' : 's'} in ${s.inPicker ? 'the picker' : 'the chat'}`
        : kind === 'done'
          ? 'It passed your test'
          : (notPassed(50) ?? rightNow)
    // One clock, the same as the picture card's: the run's time, else how long you were asked, else how long the run took.
    const done = s.finished
    const length = done === null ? 0 : Math.round((done.endedAt - done.startedAt) / 1000)
    const clockText =
      elapsed !== null
        ? minutes(elapsed)
        : isAsked
          ? minutes(Math.max(0, Math.floor((now - (askedAt ?? now)) / 1000)))
          : done === null
            ? null
            : minutes(length)

    // Only the person settles a FAIL boss offered as another reading; the press sends nothing.
    const keep = () =>
      update($, live, now => (isCurrent(now.proof, now.proof?.offered) && now.proof !== null ? { ...now, proof: { ...now.proof, kept: now.proof.doneAt } } : now))
    // Questions are answered in Claude Code's picker; a plain-text ask keeps one press.
    // What the moment needs comes first, so Show less and Hide never move.
    const buttons = [
      isOffered ? <Button key="keep" label="Keep it as it is" onPress={keep} /> : null,
      s.isWaiting && !s.inPicker ? <Button key="go" label="Go with my picks" variant="primary" hotkey="1" onPress={go} /> : null,
      contextLeftNow !== null && contextLeftNow <= 15 ? (
        <Button key="compact" label="Save & make room" variant={s.isWaiting ? undefined : 'primary'} onPress={saveAndCompact} />
      ) : null,
      limitNow !== undefined && limitNow.percentUsed >= 85 && runKey !== null && cheaperForRun !== runKey ? (
        <Button key="cheaper" label="Go cheaper" onPress={goCheaper} />
      ) : null,
      <Button key="size" label={isCompact ? 'Show more' : 'Show less'} dimColor onPress={toggleSize} />,
      <Button key="hide" label="Hide" dimColor onPress={() => setHidden($, true)} />,
    ].filter(button => button !== null)
    // Context and the usage limit, quiet and to the left of the buttons; the terminal band has its own line.
    const LIMIT_LABEL: Record<string, string> = { five_hour: '5h limit', seven_day: 'Week limit', spend_limit: 'Spend limit' }
    const resetMs = limitNow?.resetsAt === undefined ? NaN : Date.parse(limitNow.resetsAt) - now
    const resetMinutes = Number.isFinite(resetMs) && resetMs > 0 ? Math.max(1, Math.floor(resetMs / 60_000)) : null
    const resetIn = resetMinutes === null ? null : resetMinutes >= 60 ? `${Math.floor(resetMinutes / 60)}h ${resetMinutes % 60}m` : `${resetMinutes}m`
    const usageText = [
      contextLeftNow === null ? null : `Context ${Math.round(100 - contextLeftNow)}%`,
      limitNow === undefined ? null : `${LIMIT_LABEL[limitNow.kind] ?? 'Limit'} ${Math.round(limitNow.percentUsed)}%`,
      resetIn === null ? null : `resets in ${resetIn}`,
    ].filter(part => part !== null).join(' · ')
    const buttonRow = (
      <Box justifyContent="flex-end" gap={1}>
        {e.surface !== 'terminal' && usageText !== '' && (
          <Box flexGrow={1}>
            <Text dimColor>{usageText}</Text>
          </Box>
        )}
        {buttons}
      </Box>
    )

    // Compact: one quiet line on every surface, the buttons at its right end. The dot takes
    // the stage's colour, grey when finished unproven; a line too long loses its end first.
    if (isCompact) {
      const proofWord = isStale && total > 0 ? 'Re-check needed' : passedCount
      const rest = [team.length > 0 || s.isWaiting ? short(headline, 60) : null, life === null || life.isEarly ? null : life.text, proofWord, clockText].filter(part => part !== null)
      return (
        <Box gap={1}>
          <Box flexGrow={1}>
            <Text wrap="truncate-end">
              <Text color={dotColor} dimColor={dotColor === undefined}>●</Text>
              {' '}
              <Text weight="semibold">{mood}</Text>
              <Text dimColor>{rest.map(part => ` · ${part}`).join('')}</Text>
            </Text>
          </Box>
          {buttons}
        </Box>
      )
    }

    if (e.surface !== 'terminal') {
      const { Svg } = $.ui.resolve(e)
      const working = team.filter(([id]) => running.has(id)).length
      type ProofKind = 'pending' | 'built' | 'pass' | 'fail' | 'unchecked' | 'stuck'
      const proofKind: ProofKind =
        proof === null
          ? 'pending'
          : proof.verdict === 'PASS'
            ? 'pass'
            : proof.verdict === 'FAIL'
              ? 'fail'
              : proof.verdict === 'NOT CHECKED'
                ? 'unchecked'
                : proof.builder === 'blocked'
                  ? 'stuck'
                  : proof.builder === 'done'
                    ? 'built'
                    : 'pending'
      const WORD: Record<ProofKind, string> = {
        pending: 'not proven yet',
        built: 'proving',
        pass: 'it passed',
        fail: 'failed',
        unchecked: 'not checked',
        stuck: stuckWord,
      }
      const agentsText = (n: number) => `${n} agent${n === 1 ? '' : 's'}`
      const receipt =
        done === null || jobs.length > 0 || isBetween
          ? null
          : // The test row carries the verdict; the subline keeps time and team.
            [isStuck ? 'Team stopped' : isReady ? '' : proof?.verdict === undefined || proof?.verdict === null ? 'Team finished' : '', clock(length), agentsText(done.count)]
              .filter(part => part !== '')
              .join(' · ')
      const note = s.isWaiting && s.questions.length > 0 ? `${s.questions.length} question${s.questions.length === 1 ? '' : 's'}` : null
      const subline = isAsked
        ? `${s.inPicker ? 'Answer in the picker below' : 'Answer in chat'} · waiting ${minutes(Math.max(0, Math.floor((now - (askedAt ?? now)) / 1000)))}`
        : // While the team row shows who works, the subline stays quiet.
          (receipt ?? (working > 0 ? (team.length > 0 ? '' : `${agentsText(working)} working`) : isBetween ? 'Checking what the team built' : 'Team finished'))
      const testText = proof === null || !hasTest ? null : (proof.test ?? '')
      const proofWord = isStale ? 're-check needed' : WORD[proofKind]
      // Drawn again long after it came, a step is no news.
      const newest = life?.step ?? null
      if (newest !== null && newest > (beat?.step ?? -1)) beat = { step: newest, at: now - newest < NEW_MS ? now : newest }
      // The large words: the work's own name, the first builder's, else the first other agent's that does the work. An
      // agent woken in this run keeps its place, so the words stay from building to done.
      const bornAt = (job: BossLiveJob) => (job.firstAt !== undefined && job.firstAt >= since ? job.firstAt : job.startedAt)
      const doers = own.filter(([id, job]) => job.lane in LANES && job.lane !== 'inspector' && !isTerminal(id, job)).sort(([, a], [, b]) => bornAt(a) - bornAt(b))
      const main = doers.find(([, job]) => isBuilder(job.lane)) ?? doers[0]
      const title = (main === undefined ? null : workName(main[1])) ?? task ?? 'Your task'
      // The short line under it: the first of these that applies.
      const agents = acts.filter(act => act.lane !== 'command')
      const others = agents.filter(act => act.id !== main?.[0])
      const other = agents.length > 1 ? others[round % others.length] : undefined
      const isTrying = agents.some(act => act.lane === 'inspector')
      const aboutOf = (act: (typeof acts)[number]) => (act.lane === 'inspector' ? 'Trying it the way you would' : act.about)
      const says: { line: string; mark?: CardModel['mark']; also?: string } =
        kind === 'turn'
          ? {
              line:
                asker !== undefined
                  ? `Asking you to ${askPhrase(asking.get(asker[0]) ?? '')}`
                  : asked > 0
                    ? `${asked === 1 ? 'One question is' : `${asked} questions are`} waiting for you`
                    : preview !== undefined
                      ? `${readyWords(preview)}. Waiting for your answer`
                      : 'Waiting for your answer',
            }
          : kind === 'done'
            ? { line: 'It passed your test' }
            : kind !== 'working' || lead === undefined
              ? // Room for the whole sentence, whatever the check is called.
                { line: notPassed(36) ?? (kind === 'failed' && verdict === null ? STOPPED : rightNow) }
              : filmText !== null
                ? { line: filmText }
                : life?.isCalm === true
                  ? { line: life.text }
                  : other !== undefined
                    ? { line: `${agents.length} agents`, also: aboutOf(other) }
                    : life === null || ((isTrying || lead.lane === 'viewer') && life.mark !== 'clock')
                      ? { line: aboutOf(lead) }
                      : { line: life.text, mark: life.mark }
      // The run's whole time; none while it waits for the person.
      const whole = kind === 'turn' ? null : (elapsed ?? (jobs.length === 0 && done !== null ? length : null))
      const card: CardModel = {
        kind,
        hue,
        // A failed test is named as that, also while boss still looks at it.
        stage: kind === 'failed' && isBetween ? 'Failed' : mood,
        title: short(title, 140),
        ...says,
        count: kind === 'working' && isTrying && proven > 0 ? `${proven} of ${total} checks passed` : null,
        clock: whole === null ? null : whole < 60 ? '<1 min' : inWords(Math.floor(whole / 60)),
        steps: drawnSteps,
        stepAt: beat?.at ?? null,
        isCalm: isReady || (life?.isCalm === true && filmText === null),
        now,
      }
      // The team in counts by role and state, in order of first start: "3 researchers done, 1 inspector working".
      const counts = new Map<string, number>()
      for (const [id, job] of team) {
        const key = `${ROLE[job.lane] ?? job.lane}|${running.has(id) && asking.has(id) ? 'asking you' : running.has(id) ? 'working' : job.stopped === true ? 'stopped' : job.isBlocked === true ? 'stuck' : job.isMidway === true || job.isStills === true ? 'waiting' : 'done'}`
        counts.set(key, (counts.get(key) ?? 0) + 1)
      }
      const teamText = [...counts]
        .map(([key, n]) => {
          const [role = '', state] = key.split('|')
          return `${n} ${role === 'Codex' ? role : role.toLowerCase()}${n === 1 || role === 'Codex' ? '' : 's'} ${state}`
        })
        .join(', ')
      const alt = [
        `Boss: ${mood}${note === null ? '' : ` · ${note}`}`,
        subline,
        teamText,
        testText === null ? '' : testText === '' ? proofWord : `Your test: ${testText}, ${proofWord}`,
        passedCount !== null ? `${passedCount}${isProofStale && proof?.verdict === 'PASS' ? ' before the change' : ''}` : '',
        team.length === 0 || task === null || (isTaskNamed && rightNow === task) ? '' : `Task: ${task}`,
        team.length === 0 ? '' : `Now: ${rightNow}`,
        team.length === 0 ? '' : `Steps: ${stepsText}`,
        life === null || life.isEarly ? '' : [life.text, act].filter(part => part !== null).join('. '),
      ]
        .filter(part => part !== '')
        .join('. ')
      // The picture is kept until what it shows, or what its alt says, changes.
      const { now: _drawnAt, ...still } = card
      const sig = JSON.stringify([still, alt])
      if (lastCard === null || lastCard.sig !== sig) lastCard = { sig, source: cardSvg(card), alt }
      const drawn = lastCard

      // As wide as the card, so the buttons end at its right edge.
      return (
        <Box flexDirection="column" gap="xs" alignSelf="flex-start">
          <Svg source={drawn.source} alt={drawn.alt} height={CARD_HEIGHT} />
          {buttonRow}
        </Box>
      )
    }

    const fiveHour = usage?.rateLimits.find(l => l.kind === 'five_hour')
    const today = await todayLine($, now)
    const terminalStats =
      usage === null
        ? today
        : [
            fiveHour === undefined ? '' : `5-hour limit ${Math.round(fiveHour.percentUsed)}% used`,
            contextLeftNow === null ? '' : `context ${100 - contextLeftNow}% used`,
            today ?? '',
          ]
            .filter(part => part !== '')
            .join(' · ') || null
    return (
      <Box flexDirection="column" borderStyle="round" borderColor={accent} paddingX={1}>
        <Box justifyContent="space-between">
          <Box gap={1}>
            <Text backgroundColor={accent} color="inverseText" weight="bold">{' BOSS '}</Text>
            {kind === 'working' && !isReady && life?.isCalm !== true && <Text color={accent}>{SPIN[frame % SPIN.length] ?? '•'}</Text>}
            <Text color={accent} weight="bold">{mood}</Text>
          </Box>
          {elapsed !== null && <Text dimColor>{clock(elapsed)}</Text>}
        </Box>
        {team.length > 0 && task !== null && !(turns.length === 1 && rightNow === task) && (
          <Text>
            <Text dimColor>{'Task '}</Text>
            {short(task, 90)}
          </Text>
        )}
        {team.length > 0 && (
          <Text>
            {drawnSteps.map((step, k) => (
              <Text
                color={step.state === 'current' ? accent : step.state === 'done' ? 'success' : step.state === 'failed' ? 'error' : undefined}
                dimColor={step.state === 'next' || step.state === 'skipped'}
                weight={step.state === 'current' || step.state === 'failed' ? 'bold' : 'regular'}
              >
                {`${k === 0 ? '' : ' › '}${step.state === 'done' ? '✓ ' : step.state === 'failed' ? '✗ ' : ''}${step.label}`}
              </Text>
            ))}
            <Text dimColor>{'  ·  '}</Text>
            {rightNow}
          </Text>
        )}
        {life !== null && !life.isEarly && (
          <Text>
            {life.text}
            <Text dimColor>{act === null ? '' : `  ·  ${act}`}</Text>
          </Text>
        )}
        {proof !== null && state !== null && hasTest && (
          <Box gap={1}>
            <Text color={isStale ? undefined : state.color} dimColor={isStale} weight="bold">{state.icon}</Text>
            {proof.test !== null && <Text weight="semibold">Your test</Text>}
            {proof.test !== null && <Text dimColor>{short(proof.test, 56)}</Text>}
            <Text color={isStale ? undefined : state.color} dimColor={isStale}>{isStale ? 'Re-check needed' : state.word}</Text>
          </Box>
        )}
        {proof !== null && passedCount !== null && (
          <Text>
            {proof.checks.map(check => (
              <Text color={check.result === null || isStale ? undefined : CHECK_TONE[check.result]} dimColor={check.result === null || isStale}>
                {check.result === null ? '▱' : '▰'}
              </Text>
            ))}
            <Text dimColor>{` ${passedCount}${isStale ? ' before the change' : ''}`}</Text>
          </Text>
        )}
        {terminalStats !== null && <Text dimColor>{terminalStats}</Text>}
        {failed.length > 0 && (
          <Text color="error">{`✗ failed: ${failed.slice(0, 2).map(check => short(check.name, 40)).join(' · ')}`}</Text>
        )}
        {buttonRow}
      </Box>
    )
  })
}
