// Boss's learning: where the user's lessons live, the lessons a brief gets, the
// memory budgets, and the reply checks. Reads only; the model writes the lessons.

import type { EngineInterface } from 'claude-code'

import type { BossLiveLane } from '../types'

type $ = EngineInterface

export const NUDGE =
  'Boss: if this message corrects you or states a like, dislike or standing preference, save or sharpen the lesson (global or project) and read it back before saying learned.'
// The opening lines boss prints before it acts. A reminder beside the person's message, never a
// refusal: refusing edits until they appeared made live runs stall or give up (2026-11-28).
export const OPEN_NUDGE =
  'Boss: before this turn\'s first edit or agent, start a line with exactly `triage: dispatch`, `triage: inline` or `triage: errand`. Dispatch and errand mean an agent does that work, never you; a live write is never inline. For a build, add a line with `adding:` naming the expert steps you add (or `adding: nothing beyond what you asked`).'
// Reminders to the main model, like the two above: never a refusal.
export const BUILDER_BACK =
  "Boss: builder back. List every changed file, new ones too, and open each; name any you did not. Your own re-read is not the independent check. A live write waits for the person's yes, and you run only the reviewed command. Once the piece the person can try is finished (until then the report says `built, not tried`), send the inspector with only ASK (the person's messages, verbatim, from the run file), REPO, SCRATCH and the READ-ONLY line; only after its FIRST HUMAN TEST comes back, send CONTRACT, BASELINE, ACCESS and REQUIRED (inspect.md). The report says in plain words whether it was tried the way the person would, and if not, why and what ran instead."
// To a video maker whose film never passed check.mjs since its last drawing: its hand-back goes back once. Then to boss, which says so.
export const FILM_BACK =
  'Boss: this film was never checked after you last drew it. Run `node "KIT/check.mjs" <the film> --timing <its timing.json>` (made with real.mjs: add `--clips`), read what it prints, fix what fails and draw again, until its last line is `every measured point passed`. Then hand back again. If it cannot pass, say what fails and why under OPEN.'
export const FILM_UNCHECKED =
  'Boss: the video that came back did not pass the film check after it was last drawn. Say so in plain words in your report: `I could not check this film, so please watch it once from start to end before you use it.`'
export const AFTER_COMPACT =
  "Boss: compaction kept only the start of the boss skill. Before the next dispatch or report, read SKILL.md from `## Protocol` (in the boss skill's base directory) and your run file. A build not yet inspected: read inspect.md before the inspector."
export const STILL_RUNNING =
  "Boss: an agent is still building. Before you wait, look at what is left: a sizeable part whose questions are all answered, that touches none of its files and needs none of its results, starts now. If it needs only the look or shape of a result, agree that, build on a stand-in, and swap the real one in last. A small part keeps its usual route and gets no agent of its own: an extra agent must save more waiting than it costs."
// A final reply sent back once (a reminder, never a refusal): the build has no inspector PASS and the reply hides it.
export const NO_PASS =
  "Boss: a builder's change has no inspector PASS and this reply does not say so. Send the inspector (inspect.md), or say what happened in plain words: `Not tried the way you'd use it, because <reason>. What I ran instead: <check> → <result>`, `Still failing: <what> → <result>`, or, if the inspector's own test passed and another check did not run, `I didn't check <X> because <Y>` for what did not run."
// A lane the person named for the task ("use sonnet: …"): told at the prompt, again past two reads, and a
// final reply with too few builders or errands sent on that model goes back once. Reminders, never refusals.
export const LANE_NAMED = (model: string) =>
  `Boss: the person named ${model} for this task. Print the triage line before any read; at most two quick reads, then send the ${model} lane with what you suspect in FACTS.`
export const LANE_READS = (model: string) =>
  `Boss: the person named ${model} for this task and you are past two reads. Send the ${model} lane now (a no-edit ask: an errand on ${model}); what you suspect, a dead end included, goes in its FACTS for it to confirm by running it.`
export const LANE_BACK = (model: string, sent = 0, need = 1) =>
  `Boss: the person named ${model} for this task, but ${sent === 0 ? `no ${model} agent ran` : `${sent} of the ${need} ${model} agents they named ran`}. Send the ${model} lane now with what you found in FACTS, and let it confirm or report WHY FAILED.`
export const NO_AGENT =
  'Boss: this reply says `triage: errand` or `triage: dispatch`, but no agent ran this turn. Those mean an agent does the work, never you: send it now.'
// The main session's own edits past the inline limit: told beside the call that passed it, sent back once in a final reply,
// and an offer to ship them (or a builder's change) refused once in the picker.
const filesText = (n: number) => `${n} file${n === 1 ? '' : 's'}`
export const OWN_BIG = (files: number, lines: number) =>
  `Boss: your own edits in this task are now ${filesText(files)} and ${lines} changed lines, past the inline limit (3 files, 100 lines). Pause editing. If work remains, your next step is a builder: put the current diff in FACTS and say what is left. Then send the inspector (inspect.md) over the whole change before you say it is done. If only a few mechanical lines are left, finish them, then send the inspector.`
export const OWN_BACK = (files: number, lines: number) =>
  `Boss: your own change (${filesText(files)}, ${lines} changed lines) is past the inline limit, has no inspector PASS since its last edit, and this reply does not say so. Send the inspector (inspect.md), or say in plain words: \`Not tried the way you'd use it, because <reason>. What I ran instead: <check> → <result>\`.`
export const SHIP_ASK =
  'boss-live: this question offers to ship a change no inspector has passed. Send the inspector first (inspect.md), or say `built, not tried` and why in the question. The same question sent again goes through.'
// Beside a task's first edit or agent when the chat shows no triage line: the model tends to write it in its thinking.
export const TRIAGE_DUE =
  'Boss: no `triage:` line found in your reply text for this task. One in your thinking does not count: the person never sees it. Write it now as plain reply text, before your next call: `triage: dispatch`, `triage: inline` or `triage: errand`. For a build, add the `adding:` line.'
// Said in the brief, because the same words in the builder's own rules were not followed. It gives the command:
// a builder's own tries hit the macOS `xargs -I` limit and the guard's refusal of files named in a loop. No `sh -c`,
// so the guard still reads the check itself.
export const SIDE_BY_SIDE_SHAPE = `set -o pipefail; for d in FOLDERS; do (cd "$d" && CHECK 2>&1 | tail -20 | sed "s|^|$d: |"; echo "$d exit $?") & done; wait`
export const SIDE_BY_SIDE = `CHECKS: run independent checks at the same time, not one after another, and collect every result. This shape does it, with at most 8 folders in one loop and no log file per check: \`${SIDE_BY_SIDE_SHAPE}\`. Checks that share a port, a database or a build folder run one by one.`
export const NEED_REPO = 'boss-live: add REPO: <absolute path> to the brief'
export const INSPECTOR_BRIEF =
  "boss-live: inspector brief needs REPO: <absolute path> and ASK: (the person's messages, verbatim, from the run file), plus SCRATCH: and the READ-ONLY line, nothing else; CONTRACT, BASELINE and REQUIRED go in the second message (inspect.md)"
export const REWRITE = 'boss: edit memory files with Edit, never rewrite them with Write — another session may have just added a lesson'
export const ASK_NUMBERED = "Ask as numbered questions (`1. Q? — I'd pick X`) or the picker."
export const ASK_PICKER = 'Ask these choices through the AskUserQuestion picker (your pick first, marked Recommended), not as text lines.'
const SAVE_FIRST = 'Write the lesson and read it back before saying it is saved.'
const UNSEEN_COUNT = 'Quote only test counts you saw run this session; otherwise write "the builder reports N, not re-run" or leave the count out.'
const TOO_LONG = 'Cut this to the plain report in about 150 words: what changed, how to try it, what was not checked.'
// Beside a main-session call, never a refusal: the call still runs.
export const LIVE_WRITE =
  "Boss: this tool call looks like a live write. A live write needs a builder to prepare it with a backup and a dry run, and the person's yes; then only that reviewed call runs."

// A push over 100 unshipped lines no reader read in full is refused once, then runs; with the size unknown, agent-built work is.
export const PUSH_UNREAD = (lines: number) =>
  `boss-live: this push sends ${lines} unshipped lines no reader has read in full. Run inspect.md's Release read first. If the new lines only fix its findings, send the same command again and it runs.`
export const SHIP_UNREAD = (builds: number, parts: number) =>
  `boss-live: this ships agent-built work no reader has read in full (${builds} builds, ${parts} parts unopened). Run inspect.md's Release read first. If these builds only fix its findings, send the same command again and it runs.`
// Once such work went out, a final reply that hides it goes back once.
export const SHIPPED_UNREAD =
  'Boss: work no reader read in full went out and this reply does not say so. Say `not read before the push`.'

// A long chat compacts by itself: what the summary must keep, and what the person sees.
export const TIDY_KEEP = (agents: string[], path: string | null) =>
  `Keep word for word: the boss run file's full path${path === null ? '' : ` (${path})`}, the person's messages for the open task, and the contract with its FIRST HUMAN TEST. Keep too: each running agent's id with what it does${agents.length === 0 ? '' : ` (${agents.join('; ')})`}, decisions and their reasons, approaches that failed, open questions, and the next step.`
export const TIDY_TOAST = 'Boss is tidying up this long chat to save tokens. Nothing to do.'
export const TIDY_FAILED = 'Boss could not shorten this long chat. It goes on as it is.'

// Before boss compacts: the reply goes back once so its notes are saved first. `isAlone`: no other problem goes back with it.
export const SAVE_NOTES = (path: string, code: string, agents: string[], how: { isNew: boolean; isAlone: boolean }) =>
  [
    `Boss: save your notes now, before this long chat is shortened.${how.isAlone ? '' : ' Settle the points above first.'} Append this block to the end of \`${path}\`${how.isNew ? ' (create it)' : ''}, the heading exactly as it stands and each part filled in:`,
    `## NOW ${code}`,
    'NEXT: <the next step, and what is still open>',
    `RUNNING: ${agents.length === 0 ? 'none' : agents.join('; ')}`,
    "ASK: <the person's open request and every later correction, word for word, newest first, each line after `> `, secrets as ***>",
    `Change nothing else in the file and do no other work${how.isAlone ? '' : ' beyond the points above; an agent you start for them goes in RUNNING too'}. Then send your last reply again, word for word${how.isAlone ? '' : ', corrected as the points above ask'}, with nothing about the notes: it is the only message the person still sees once the chat is shortened.`,
  ].join('\n')
export const SAVE_FAILED = 'Boss could not save its notes, so it did not shorten this long chat. It goes on as it is.'
export const HANDOFF_FAILED = 'Boss: the save failed, so nothing was compacted. Try /boss:handoff, or /compact to shorten the chat without it.'

// The last `## NOW <code>` block of a run file: what boss saved, and the code of the turn it saved it in.
export function readNow(text: string): { code: string; block: string } | null {
  const lines = text.split(/\r?\n/)
  const at = lines.findLastIndex(line => /^##\s+NOW\b/.test(line))
  if (at < 0) return null
  const end = lines.findIndex((line, k) => k > at && /^##\s/.test(line))
  return { code: (lines[at] ?? '').replace(/^##\s+NOW\b/, '').trim(), block: lines.slice(at + 1, end < 0 ? undefined : end).join('\n').trim() }
}

// Good notes: saved in this very turn, with a next step, the ask, and what runs: every running agent's id, or some word (`none`, or one that just ended).
export function isNoted(text: string, code: string, ids: string[]): boolean {
  const now = readNow(text)
  if (now === null || now.code !== code) return false
  const part = (label: string) => new RegExp(`^[ \\t*-]*${label}[ \\t*]*:([\\s\\S]*?)(?=^[ \\t*-]*(?:NEXT|RUNNING|ASK)[ \\t*]*:|(?![\\s\\S]))`, 'm').exec(now.block)?.[1] ?? ''
  return ['NEXT', 'RUNNING', 'ASK'].every(label => /[\p{L}\p{N}]/u.test(part(label))) && ids.every(id => part('RUNNING').includes(id))
}

// Given back beside AFTER_COMPACT: what the hooks know, so nothing rests on the summary alone. `block` null: saved before the last turn.
export const HAND_BACK = (path: string | null, block: string | null, running: string[], said: string | null, since: string) =>
  [
    'Boss: from the hooks, after the compaction.',
    ...(path === null ? [] : [`Your run file: ${path}`]),
    `Running now: ${running.length === 0 ? 'none' : running.join('; ')}`,
    ...(said === null ? [] : [`The person's last message, word for word${said.length > 1000 ? ' (its start; it was longer)' : ''}:\n${said.slice(0, 1000)}`]),
    ...(since === '' ? [] : [`Answered since, oldest first: ${since.slice(-1000)}`]),
    ...(path === null ? [] : [block === null ? 'The notes in the run file are older than the last work: trust the summary for anything newer.' : `Your notes from the end of the last turn${block.length > 4000 ? ' (their start; the rest is in the run file)' : ''}:\n${block.slice(0, 4000)}`]),
  ].join('\n')

// The global CLAUDE.md and this project's auto-memory folder.
export type Places = { claudeMd: string; memory: string }

export async function places($: $): Promise<Places | null> {
  try {
    const home = await $.env.get('HOME')
    const dir = (await $.env.get('CLAUDE_CONFIG_DIR')) ?? (home === undefined ? undefined : `${home}/.claude`)
    if (dir === undefined) return null
    // Claude Code names a project's folder after its root, every other character a dash; a shell cd moves no root.
    const project = (await $.session.root()).replace(/[^a-zA-Z0-9]/g, '-')
    return { claudeMd: `${dir}/CLAUDE.md`, memory: `${dir}/projects/${project}/memory` }
  } catch {
    return null
  }
}

export function isLessonFile(path: string, at: Places): boolean {
  return path === at.claudeMd || (path.startsWith(`${at.memory}/`) && path.endsWith('.md'))
}

// The "## Boss lessons" section of CLAUDE.md, up to the next heading of its level or higher.
function section(text: string): string | null {
  const lines = text.split('\n')
  const at = lines.findIndex(line => /^##\s+Boss lessons\s*$/i.test(line))
  if (at < 0) return null
  const end = lines.findIndex((line, k) => k > at && /^#{1,2}\s/.test(line))
  return lines.slice(at + 1, end < 0 ? undefined : end).join('\n')
}

const lessonLines = (text: string) =>
  text.split('\n').map(line => line.trim().replace(/^[-*]\s+/, '')).filter(line => /^[Ww]hen\s/.test(line))

// Untagged and [all] lessons reach every lane; [builder] reaches both builder lanes and the film agent.
function isForLane(line: string, lane: BossLiveLane): boolean {
  const tags = [...line.matchAll(/\[(builder|inspector|errand|all)\]/g)].map(match => match[1])
  return tags.length === 0 || tags.includes('all') || tags.includes(lane === 'builder-deep' || lane === 'filmmaker' ? 'builder' : lane)
}

// Words that say nothing about a brief's subject, its own labels included.
const single = (word: string) => (word.length > 3 ? word.replace(/(?<!s)s$/, '') : word)
const COMMON = new Set(('a all also an and any are as at ask be been before but by can do does done each every first for from has have he her his how if in into is it its more must never no none not now of on one only or other our out per she so than that the their them then there these they this those to two up use was we what when where which who why will with you your ' +
  'add change new work repo goal files contract lessons verify facts tools untouched scratch required baseline report gates parts').split(' ').map(single))
// The one family of words matched as each other: a UI lesson rarely names the part a brief is about.
const SCREEN_WORDS = new Set(['ui', 'screen', 'page', 'button', 'css', 'tailwind', 'layout', 'popup', 'menu', 'tooltip', 'icon', 'modal', 'dialog', 'dropdown', 'theme'])

// The distinct words of a text, plural "s" off; REPO-style lines and file paths are left out.
function words(text: string): Set<string> {
  const plain = text.replace(/^.*\b(?:REPO|PARTS|SCRATCH)\**:.*$/gm, ' ').replace(/\[(?:builder|inspector|errand|all)\]/g, ' ').replace(/(?:[~.]*\/\S+|\S+\/\S+\.\w+)/g, ' ')
  const found = (plain.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).map(single)
  return new Set(found.filter(word => !COMMON.has(word)).map(word => (SCREEN_WORDS.has(word) ? 'ui' : word)))
}

// Lessons whose trigger shares words with the brief come first, by the share of the trigger matched, so
// long triggers and long briefs gain little by length; then body-only matches; then the order given.
export function rank(lines: string[], brief: string): string[] {
  const asked = words(brief)
  const score = (line: string) => {
    const [, trigger = '', body = ''] = /^([^:]*)(.*)$/s.exec(line) ?? []
    const head = words(trigger)
    const hits = (set: Set<string>) => [...set].filter(word => asked.has(word)).length
    return hits(head) > 0 ? 1 + hits(head) / head.size : Math.min(2, hits(words(body))) / 10
  }
  return lines.map(line => ({ line, score: score(line) })).sort((a, b) => b.score - a.score).map(one => one.line)
}

// Up to 10 lessons for this lane, the ones that match the brief first; then CLAUDE.md's, then project memory, newest file first.
export async function recall($: $, lane: BossLiveLane, brief: string): Promise<string[]> {
  const at = await places($)
  if (at === null) return []
  const found: string[] = []
  try {
    found.push(...lessonLines(section(String(await $.fs.read(at.claudeMd))) ?? ''))
  } catch {
    // No CLAUDE.md: nothing global yet.
  }
  try {
    const files = (await $.fs.list(at.memory)).filter(f => f.kind === 'file' && f.name.endsWith('.md')).sort((a, b) => b.mtimeMs - a.mtimeMs)
    for (const file of files) found.push(...lessonLines(String(await $.fs.read(`${at.memory}/${file.name}`).catch(() => ''))))
  } catch {
    // No memory folder for this project.
  }
  return rank([...new Set(found)].filter(line => isForLane(line, lane)), brief).slice(0, 10)
}

export function withLessons(brief: string, lessons: string[]): string {
  // A LESSONS line the supervisor already filled (anything but "none") stays as written.
  const isFilled = /^\s*LESSONS\b[^:\n]*:[ \t]*(?!none\b)\S/im.test(brief)
  if (isFilled || lessons.length === 0) return brief
  return `${brief.trimEnd()}\n\nLESSONS (the user's standing rules, binding):\n${lessons.map(line => `- ${line}`).join('\n')}`
}

// Each REPO (or PARTS) line's absolute path as written, note included: `REPO: /a`, `**REPO:** \`/a\``.
export const repoLines = (brief: string, label: 'REPO' | 'PARTS' = 'REPO') =>
  [...brief.matchAll(new RegExp(`^\\s*(?:\\*\\*)?${label}(?:\\*\\*)?\\s*:(?:\\*\\*)?(.*)$`, 'gm'))].map(m => (m[1] ?? '').replace(/`/g, '').trim()).filter(line => line.startsWith('/'))
export const hasRepo = (brief: string) => repoLines(brief).length > 0
// A line that starts with the label, bold or not: `ASK: x`, `**ASK:** x`.
const hasLine = (brief: string, label: string) => new RegExp(`^\\s*(?:\\*\\*)?${label}(?:\\*\\*)?\\s*:`, 'm').test(brief)
// An inspector's first brief has ASK, and nothing of the second message unless its FIRST HUMAN TEST is there too.
export const isInspectorBrief = (brief: string) =>
  hasLine(brief, 'ASK') && (hasLine(brief, 'FIRST HUMAN TEST') || !['CONTRACT', 'REQUIRED', 'BASELINE'].some(label => hasLine(brief, label)))

// The file a Write or Edit would leave; null when it can't be known (the tool then decides).
export async function resultText($: $, call: object, path: string): Promise<string | null> {
  const e = call as { tool?: unknown; content?: unknown; old_string?: unknown; new_string?: unknown; replace_all?: unknown }
  if (e.tool === 'Write') return typeof e.content === 'string' ? e.content : null
  if (e.tool !== 'Edit' || typeof e.old_string !== 'string' || typeof e.new_string !== 'string') return null
  const from = e.old_string
  const to = e.new_string
  const now = String(await $.fs.read(path).catch(() => ''))
  if (!now.includes(from)) return null
  return e.replace_all === true ? now.split(from).join(to) : now.replace(from, () => to)
}

const size = (text: string) => ({ lines: text.trim() === '' ? 0 : text.trim().split('\n').length, chars: text.length })

// Which budget the new text breaks and makes worse than `before` (the file now, '' when new), in
// words; null within budget, or when it shrinks a file already over.
export function overBudget(path: string, text: string, at: Places, before = ''): string | null {
  const worse = (now: { lines: number; chars: number }, was: { lines: number; chars: number }, maxLines: number, maxChars: number) =>
    (now.lines > maxLines && now.lines > was.lines) || (now.chars > maxChars && now.chars > was.chars)
  if (path === at.claudeMd) {
    const lessons = section(text)
    if (lessons === null) return null
    const { lines, chars } = size(lessons.trim())
    const was = size((section(before) ?? '').trim())
    return worse({ lines, chars }, was, 40, 3000) ? `the Boss lessons section of CLAUDE.md may hold 40 lines and 3000 characters; this makes ${lines} lines, ${chars} characters` : null
  }
  if (path === `${at.memory}/MEMORY.md`) {
    const { lines, chars } = size(text)
    // A long line already in the file is not this write's: only a new one is refused.
    const had = new Set(before.split('\n'))
    const long = text.split('\n').find(line => !had.has(line) && /\]\([^)]*\)/.test(line) && line.replace(/^.*?\]\([^)]*\)\s*/, '').length > 80)
    if (worse({ lines, chars }, size(before), 50, 6000)) return `MEMORY.md may hold 50 lines and 6000 characters; this makes ${lines} lines, ${chars} characters`
    return long === undefined ? null : 'each MEMORY.md line may hold 80 characters after its link'
  }
  const body = (one: string) => one.replace(/^---\n[\s\S]*?\n---\n?/, '')
  const { lines, chars } = size(body(text))
  return worse({ lines, chars }, size(body(before)), 25, 1500)
    ? `a memory topic file may hold 25 lines and 1500 characters, frontmatter not counted; this makes ${lines} lines, ${chars} characters`
    : null
}

// What this turn did, and what the session saw, that the reply checks need.
// `seen`: every number in a test tally the hooks read; `detail`: the person's last message asked for detail.
type Turn = { asked: boolean; wroteMemory: boolean; seen: ReadonlySet<number>; detail: boolean }

// A reply with its fenced and inline code left out: a quoted rule is not an ask.
export const withoutCode = (answer: string) => answer.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')

// A test count the reply states ("331 pass", "331 tests passed", "all 42 tests pass"), not "step 3 passed"
// or "5 failed logins": a word after it other than tests or a small joining word makes it no test count.
const COUNT =
  /(?<!\b(?:step|steps|check|phase|stage|round|case|item|part|task|attempt|try)\s)\b(\d+)\s+(?:tests?\s+)?(?:pass|passed|passing|fail|failed|failing)\b(?!\s+(?!(?:tests?|specs?|cases?|checks?|and|or|in|of|from|on|with|out|so|now|too)\b)[a-z]{3,})/gi
// An MCP tool's own name, split into words: `update-many`, `insertOne`, `executeCOQLQuery`.
const WRITE_WORDS = ['insert', 'update', 'delete', 'drop', 'create', 'write', 'set', 'put', 'patch', 'remove', 'upsert', 'rename']
// A SQL or Mongo write statement, by its shape, so "please update the doc" is none.
const SQL_WRITE =
  /\b(?:INSERT\s+INTO|UPDATE\s+\S+\s+SET|DELETE\s+FROM|DROP\s+(?:TABLE|DATABASE|SCHEMA|INDEX|VIEW|COLLECTION|USER|ROLE)|ALTER\s+(?:TABLE|DATABASE|SCHEMA|INDEX|VIEW|USER|ROLE)|TRUNCATE\b|CREATE\s+(?:OR\s+REPLACE\s+)?(?:TEMP\w*\s+)?(?:UNIQUE\s+)?(?:TABLE|DATABASE|SCHEMA|INDEX|VIEW|FUNCTION|TRIGGER|USER|ROLE|EXTENSION)|REPLACE\s+INTO|MERGE\s+INTO|GRANT\s+[\s\S]+?\sON\s)/i
const MONGO_WRITE = /\b(?:insertOne|insertMany|updateOne|updateMany|replaceOne|deleteOne|deleteMany|drop|dropDatabase|bulkWrite|findOneAndUpdate|findOneAndDelete|createIndex)\s*\(/
const REDIS_WRITE = /(?:^|\s)(?:SET|DEL|HSET|FLUSHALL|FLUSHDB|EXPIRE)(?:\s|$)/i
const DB_CLIENTS = ['psql', 'mysql', 'mariadb', 'sqlite3', 'mongosh', 'mongo', 'redis-cli', 'sqlcmd', 'clickhouse-client', 'cqlsh']
// Commands that only read what they name: a write statement in their arguments changes nothing.
const READERS = ['grep', 'egrep', 'rg', 'ag', 'cat', 'less', 'more', 'head', 'tail', 'bat', 'wc', 'find', 'ls', 'git', 'diff']
const writesData = (text: string) => SQL_WRITE.test(text) || MONGO_WRITE.test(text)
// Every string in a call's input, nested ones too.
const strings = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : typeof value === 'object' && value !== null ? Object.values(value).flatMap(strings) : []

// A shell command that runs a database client with a write: `psql -c "UPDATE …"`, `echo "DELETE …" | psql`, a heredoc.
// shortcut: SQL read from a file (`psql -f x.sql`, `cat x.sql | psql`) is not seen; parse the file if that matters.
function shellWrite(command: string): boolean {
  const word = (segment: string) =>
    segment.trim().replace(/^[($`{]+/, '').split(/\s+/).find(w => !/^\w+=/.test(w) && !['sudo', 'time', 'env', 'command', 'exec'].includes(w))?.split('/').pop() ?? ''
  const live = command.split(/\n|;|&&|\|\||\|/).filter(segment => !READERS.includes(word(segment)))
  const client = live
    .flatMap(segment => segment.replace(/"[^"]*"|'[^']*'/g, ' ').split(/\s+/))
    .map(w => w.split('/').pop() ?? '')
    .find(w => DB_CLIENTS.includes(w))
  if (client === undefined) return false
  const text = live.join('\n')
  return writesData(text) || (client === 'redis-cli' && REDIS_WRITE.test(text))
}

// A call that may change live data: an MCP tool named for a write or carrying a write statement, or a
// database client run with one from the shell.
export function isLiveWrite(call: object): boolean {
  const { tool, tool_use_id: _id, agentId: _agent, requestMeta: _meta, ...input } = call as { tool?: unknown; tool_use_id?: unknown; agentId?: unknown; requestMeta?: unknown; command?: unknown }
  if (tool === 'Bash') return typeof input.command === 'string' && shellWrite(input.command)
  if (typeof tool !== 'string' || !tool.startsWith('mcp__')) return false
  const name = tool.split('__').slice(2).join(' ')
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/)
  const has = (list: string[]) => words.some(word => list.includes(word))
  return has(WRITE_WORDS) || (has(['execute', 'exec', 'run']) && has(['sql', 'query'])) || strings(input).some(writesData)
}

// The reasons to send the reply back once, in order; empty when none.
// With the picker in the session, a choice asked as text lines goes back too.
export function replyProblem(answer: string, turn: Turn, hasPicker = false): string[] {
  const prose = withoutCode(answer)
  const found: string[] = []
  const choice = /^\s*\d+[.)]\s.*\?.*\bI['’]d pick\b/m.test(prose) || /Reply\s+["“]?go\b/.test(prose)
  if (hasPicker && choice && !turn.asked) found.push(ASK_PICKER)
  else if (/Reply\s+["“]?go\b/.test(prose) && !/^\s*1\.\s.*\?/m.test(prose) && !turn.asked) found.push(ASK_NUMBERED)
  const claims = /\((?:learned|noted)\s*:(?!\s*(?:none|nothing)\b)|saved (?:it |this |that )?to memory|I['’]ve saved\b[^.\n]{0,40}\b(?:memory|lesson|preference|rule)/i
  if (claims.test(prose) && !turn.wroteMemory) found.push(SAVE_FIRST)
  // A sentence that says the count is the builder's and not re-run quotes no count of its own.
  const stated = answer.split(/(?<=[.!?])\s+|\n/).filter(line => !/\bnot re-?run\b/i.test(line)).join('\n')
  if ([...stated.matchAll(COUNT)].some(m => !turn.seen.has(Number(m[1])))) found.push(UNSEEN_COUNT)
  // A reply that asks the person something, or answers an ask for detail, may run long.
  const isAsking = turn.asked || /\?\s*$/.test(prose.trim()) || /^\s*\d+[.)]\s.*\?/m.test(prose) || /Reply\s+["“]?go\b/.test(prose)
  if (!isAsking && !turn.detail && prose.split(/\s+/).filter(word => /\w/.test(word)).length > 200) found.push(TOO_LONG)
  return found
}

// The person asked for the long form: "explain", "more detail", "in detail", "full", "why".
export const DETAIL = /\b(?:explain\w*|more details?|in detail|full|fully|why)\b/i

// Whether a picker question offers to ship boss's work ("Shall I merge it?", or "Push to main" under "What next?"). What
// is shipped must be named as work or a place, so "merge duplicate contacts" and "push notifications" are no offer, and
// neither is anything unclear.
const VERB = String.raw`\b(?:merge|push|ship|deploy|release|publish|commit|land)\b`
const ENDS = String.raw`(?=\s*(?:$|[?.,;:!()"'\x60–—-]|\b(?:now|and|then|or|first|today|before|after|once|anyway|so|branch|server)\b))`
const PLACE = String.raw`(?:the\s+)?(?:main|master|trunk|develop|development|dev|staging|stage|prod|production|live|remote|origin|upstream|github|gitlab|npm|everyone|(?:all\s+)?(?:users|customers)|\x60?[\w.-]+\/[\w./-]+)${ENDS}`
const PR = String.raw`(?:PR|MR|pull\s+request|merge\s+request)`
const WORK = String.raw`(?:the|my|your|our|this|that|these|those|all|a)\s+(?:(?!(?:to|in|into|on|from|of|and|or)\b)[\w/.-]+\s+){0,3}(?:changes?|branch|${PR}|fix(?:es)?|feature|work|code|commits?|release|version|update|build|app|site|package|worktree)`
const SHIPS = [
  String.raw`${VERB}\s*(?:$|[?.;:!()–—])`,
  String.raw`${VERB}\s*(?:[,+&/]|\band\b|\bthen\b)[\s,]*(?:(?:and|then|also)\s+)*(?:${VERB}|open\s+(?:a|the)\s+${PR}|(?:delete|remove|close)\s+(?:the|its)\s+(?:branch|worktree|${PR}))`,
  String.raw`${VERB}\s+(?:it|this|that|everything|all|now|live|today|${WORK}|${PR}|#\d+|main|master|develop|staging|production|prod|v?\d[\w.]*)${ENDS}`,
  String.raw`${VERB}\s+(?:[^\s?.!,;]+\s+){0,5}(?:to|into|in|on|onto)\s+${PLACE}`,
  String.raw`\bdeploy\s+(?!(?:a|an|or|and|buttons?|scripts?|keys?|order|steps?|pages?|jobs?|logs?|configs?|hooks?|times?|dates?|names?|notes?)\b)\w(?![^?]*\bor\b)`,
  String.raw`\bgo\s+live\b`,
  String.raw`\broll\s+(?:it|this|that)\s+out\b`,
  String.raw`\b(?:put|get|move|send|take|bring)\s+(?:it|this|that|everything)\s+(?:live\b|(?:on|to|in|into|onto)\s+${PLACE})`,
  String.raw`\b(?:open|create|make|raise|submit)\s+(?:a|the)\s+(?:draft\s+)?${PR}\b`,
].join('|')
const ASKER = /\b(?:(?:shall|should|may|can|could|do|will)\s+(?:I|we|boss)|(?:ok|okay|fine|good)\s+if\s+(?:I|we)|(?:want|like|ready|ok|okay|safe|good|time)\s+(?:(?:for\s+)?(?:me|us)\s+)?to)\s+/gi
const JOINED = new RegExp(String.raw`(?:^(?:(?:also|now|then|just|first|go\s+ahead\s+and)\s+)*|\b(?:and|then|or)\s+|[,&+]\s*)(?:${SHIPS})`, 'i')
const LEADS = new RegExp(String.raw`^\W*(?:(?:yes|yep|ok|okay|sure|go|ahead|then|now|and|just|please|i|we|i['’]ll|we['’]ll|will)\b[\s,:–—-]*)*(?:${SHIPS})`, 'i')
// "All green, ship it?"
const TAIL = new RegExp(String.raw`(?:,|\band\b|\bthen\b)\s*${VERB}\s+(?:it|this|now)(?:\s+(?:to|into|on)\s+${PLACE}|${ENDS})`, 'i')
const PASSIVE = new RegExp(String.raw`\b(?:should|shall|can|may)\s+(?:it|this|that|${WORK})\s+be\s+(?:merged|pushed|shipped|deployed|released|published|committed)\b`, 'i')
// The question asks what to do with finished work, so its options may offer to ship.
const CHOICE = /\b(?:where|which|when|who|whose|date|day|time|host\w*|button|label|text|say|call(?:ed)?|named?)\b/i
const NEXT = /\b(?:next|now what|from here|proceed|go ahead|go on|continue|finish|wrap up|how do you want|what do you want|what would you like|what (?:should|shall|do) (?:I|we|boss) do|ready|ok|okay)\b/i
const FINISHED = /\b(?:built|done|finished|tested|pass(?:es|ed)|ready|complete|works)\b/i
export function offersShip(question: string, options: string[]): boolean {
  const sentences = (text: string) => text.slice(0, 4000).split(/(?<=[.!?:;])\s+|\n+/).map(one => one.trim())
  const asks = sentences(question)
  const isOffer = (one: string) =>
    [...one.matchAll(ASKER)].some(m => JOINED.test(one.slice(m.index + m[0].length))) || PASSIVE.test(one) || (one.endsWith('?') && (LEADS.test(one) || TAIL.test(one)))
  if (asks.some(isOffer)) return true
  const asking = asks.findLast(one => one.endsWith('?')) ?? asks.at(-1) ?? ''
  if (CHOICE.test(asking) || !(NEXT.test(asking) || FINISHED.test(question))) return false
  return options.flatMap(sentences).some(one => LEADS.test(one) || JOINED.test(one))
}
