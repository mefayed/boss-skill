// Reads what boss already writes: a builder brief's CONTRACT, an inspector's
// FIRST HUMAN TEST, VERDICT and CHECKS rows, a builder's STATUS, and the
// supervisor's Open choices questions. Pure, so the tests can feed it text.

import type { BossLiveQuestion, BossLiveResult } from '../types'

import { parse } from './guard'

// A header may carry a note: `CONTRACT (all fail now):`.
const HEADER = /^\s*(GOAL|FILES|CONTRACT|VERIFY|TOOLS|UNTOUCHED|DONE WHEN|FACTS|ASK|SCRATCH|BASELINE|REQUIRED|DETAIL|REPO|LESSONS)\b[^:\n]{0,80}:/
const TEST = /FIRST HUMAN TEST\s*:\s*(.+)/
const BULLET = /^\s*(?:[-*•]|\d+[.)])\s*/

function plain(text: string): string {
  return text.replace(/\*\*|__/g, '').replace(/`/g, '').replace(/\s+/g, ' ').trim()
}

export function short(text: string, max = 60): string {
  const one = plain(text)
  return one.length > max ? `${one.slice(0, max - 1).trimEnd()}…` : one
}

// A header line's own text, then the lines up to the next header.
function blockAt(lines: string[], at: number): string[] {
  const rest = lines.slice(at + 1)
  const end = rest.findIndex(line => HEADER.test(line))
  return [lines[at]?.replace(HEADER, '') ?? '', ...(end < 0 ? rest : rest.slice(0, end))]
}

// The brief's CONTRACT block: its FIRST HUMAN TEST and one label per check.
export function readContract(brief: string): { test: string | null; checks: string[] } {
  const lines = brief.split('\n')
  const at = lines.findIndex(line => /^\s*CONTRACT\b[^:\n]{0,80}:/.test(line))
  const test = TEST.exec(brief)?.[1] ?? null
  if (at < 0) return { test: test === null ? null : plain(test), checks: [] }

  const checks = blockAt(lines, at)
    .map(line => line.replace(BULLET, '').trim())
    .filter(line => line !== '' && !TEST.test(line) && !/^none\b/i.test(line))
    .map(line => short(line))

  return { test: test === null ? null : plain(test), checks }
}

// What the brief's TOOLS lines name, whatever their dress (bold, bullet, heading, small letters); '' when absent or `none`.
export function readTools(brief: string): string {
  const lines = brief.replace(/\*\*/g, '').split('\n').map(line => line.replace(/^\s*(?:[-*•]\s+|#{1,6}\s+)?tools\b(?:[^:\n]{0,80}:|\s*$)/i, 'TOOLS:'))
  const named = lines.flatMap((line, at) => (line.startsWith('TOOLS:') ? blockAt(lines, at) : [])).join('\n').trim()
  return /^none\W*$/i.test(named) ? '' : named
}

// Whether any line of the brief sends the builder to a connector or a skill, by that word or by its own name.
// A server counts here by its whole name, capitalised ("Google Calendar"): a bare "calendar" may be the app's own word.
export function sendsOut(brief: string, listed: { name: string }[], commands: { name: string }[]): boolean {
  if (/mcp__|\b(?:mcps?|connectors?|skills?)\b/i.test(brief)) return true
  if (commands.some(({ name }) => name.includes(':') && brief.includes(name))) return true
  const servers = new Set(listed.filter(({ name }) => name.startsWith('mcp__')).map(({ name }) => (name.split('__')[1] ?? '').replace(/^(?:claude_ai_|plugin_[^_]+_)/, '')))
  return [...servers].some(server => {
    const [first = '', ...rest] = server.split(/[\s_-]+/).filter(word => /^\w+$/.test(word))
    const any = (word: string) => word.replace(/[a-z]/gi, letter => `[${letter.toLowerCase()}${letter.toUpperCase()}]`)
    return first !== '' && new RegExp(`(?<![\\w-])${[first.slice(0, 1).toUpperCase() + any(first.slice(1)), ...rest.map(any)].join('[\\s_-]+')}(?![\\w-])`).test(brief)
  })
}

// All a light builder may call; any other tool its brief names needs the full one.
export const LIGHT_TOOLS = ['Read', 'Write', 'Edit', 'NotebookEdit', 'Glob', 'Grep', 'Bash', 'WebFetch', 'WebSearch']
// Whether a brief's TOOLS name a connector, skill, plugin or tool of this session. Unsure is yes.
export function namesMore(tools: string, listed: { name: string }[], commands: { name: string; source: string }[]): boolean {
  if (/\b(?:mcps?|connectors?|skills?|plugins?|browsers?|chrome)\b/i.test(tools)) return true
  const spell = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[\s_-]+/g, '[\\s_-]+')
  const has = (name: string, flags = 'i') => new RegExp(`(?<![\\w-])${spell(name)}(?![\\w-])`, flags).test(tools)
  // A plain word (`run`, `diff`) counts only where it opens an item: `/run`, "use tidy", never "npm run" or "git diff".
  const opens = (name: string) => new RegExp(`(?:^|[,;\\n(])[\\s\`*•-]*(?:(?:and|or|use|prefer|load|the)\\s+)*/?${spell(name)}(?![\\w-])`, 'i').test(tools)
  return (
    listed.some(({ name }) => {
      if (!name.startsWith('mcp__')) return !LIGHT_TOOLS.includes(name) && has(name, '')
      // `claude_ai_Acme_Tickets` is also written "Tickets", `plugin_kit_web-driver` "web-driver".
      const server = name.split('__')[1] ?? ''
      return [server, ...server.split('_').filter(part => part.length > 3 && !/^(?:claude|plugin)$/.test(part))].some(one => has(one))
    }) ||
    commands.some(({ name, source }) => {
      const last = name.split(':').pop() ?? name
      return (source !== 'builtin' && has(name)) || (last.includes('-') ? has(last) : opens(last))
    })
  )
}

// An inspector's reply: phase 1 holds only its FIRST HUMAN TEST, phase 2 adds
// VERDICT and one CHECKS row per check.
export function readInspection(answer: string): {
  test: string | null
  verdict: BossLiveResult | null
  rows: { name: string; result: BossLiveResult }[]
} {
  const test = TEST.exec(answer)?.[1] ?? null
  const verdict = /^[\s*#>_-]*VERDICT[\s*_]*:?[\s*_]*(PASS|NOT CHECKED|FAIL)/im.exec(answer)?.[1] ?? null
  const rows = [...answer.matchAll(/^\s*-\s+(.+?):\s+\**(PASS|FAIL|NOT CHECKED)\b/gm)].map(match => ({
    name: short(match[1] ?? ''),
    result: (match[2] ?? 'NOT CHECKED') as BossLiveResult,
  }))

  return { test: test === null ? null : plain(test), verdict: verdict as BossLiveResult | null, rows }
}

export function readStatus(answer: string): 'done' | 'blocked' | null {
  const status = /^\s*\**STATUS\**\s*:\s*\**(DONE_WITH_CONCERNS|DONE|NEEDS_CONTEXT|BLOCKED)/m.exec(answer)?.[1]
  if (status === undefined) return null
  return status.startsWith('DONE') ? 'done' : 'blocked'
}

// Open choices: one question per line, its recommendation after it. Boss writes
// `<question> — I'd pick <X>: <why>` by the rule, and in practice also
// `**<question>?** I'd add X. Why: …`; a fact only the person has says `needed`.
export function readQuestions(answer: string): BossLiveQuestion[] {
  const out: BossLiveQuestion[] = []
  for (const raw of answer.split('\n')) {
    if (/Reply ["“]go["”]/.test(raw)) break
    const line = plain(raw).replace(BULLET, '')
    const mark = line.indexOf('?')
    const dash = /\s[—–-]{1,2}\s/.exec(line)
    const end = mark >= 0 ? mark + 1 : dash !== null && /^\s*(I(?:'|’)d|needed)\b/i.test(line.slice(dash.index + dash[0].length)) ? dash.index : -1
    if (end < 0 || !/^\s*(?:[-*•]|\d+[.)])/.test(raw)) continue

    const rest = line.slice(end).replace(/^\s*[—–-]{1,2}\s*/, '')
    const isLeastSure = /\(least sure\)/i.test(line)
    const pick = /\bI(?:'|’)d\s+.+?(?=[.:;]\s|[.:;]?$|\s\(least sure\))/i.exec(rest)?.[0] ?? null
    out.push({ text: short(line.slice(0, end), 70), pick: pick === null || /^needed/i.test(rest) ? null : short(pick, 50), isLeastSure })
    if (out.length === 5) break
  }

  return out
}

// Model CLIs boss runs as outside seats. Local ones run on this Mac.
const LOCAL_CLIS = ['ollama', 'lms', 'llama-cli']
const OUTSIDE_CLIS = ['gemini', 'cursor-agent', 'opencode', 'kimi', 'qwen', 'llm', 'aider', 'glm']

// The model a command runs through its own CLI, if any: `ollama run qwen3 < brief`. Only the
// command a segment runs counts (its first word after wrappers, an interpreter's script, curl's
// target), so reading, testing or searching for a model never makes a job.
export function outsideRun(command: string): { lane: 'local' | 'outside'; model: string; script?: string } | null {
  // The model Ollama's server or a small script (ask_ollama.py) is asked for, named anywhere.
  const tag = /\b([a-z][\w.-]*:(?:\d+(?:\.\d+)?[bmk]|latest|[\w.-]*\d+b[\w.-]*))\b/i.exec(command)?.[1]
  const body = /"model"\s*:\s*"([^"]+)"/.exec(command)?.[1]
  for (const { words } of parse(command)) {
    let i = 0
    while (i < words.length && (/^[A-Za-z_]\w*=/.test(words[i] ?? '') || ['nohup', 'exec', 'command', 'time'].includes(words[i] ?? ''))) i++
    if (['timeout', 'gtimeout'].includes(words[i] ?? '')) i += 2
    const bin = (words[i] ?? '').replace(/^\(+/, '').split('/').pop() ?? ''
    const args = words.slice(i + 1)
    if (bin === 'curl' && args.some(a => /:11434\/api\/(generate|chat)\b/.test(a))) return { lane: 'local', model: body ?? tag ?? 'ollama' }
    const script = /^(python[\d.]*|node|bun|sh|bash)$/.test(bin) ? args.find(a => !a.startsWith('-')) : undefined
    if (script !== undefined && /ollama[^/]*\.(py|mjs|js|ts|sh)$/i.test(script)) return { lane: 'local', model: tag ?? 'ollama', script }
    const flag = args.findIndex(a => a === '--model' || a === '-m')
    const named = flag >= 0 ? args[flag + 1] : args.find(a => a.startsWith('--model='))?.slice(8)
    if (bin === 'ollama' && args[0] === 'run' && args[1] !== undefined) return { lane: 'local', model: args[1] }
    if (LOCAL_CLIS.includes(bin) && bin !== 'ollama' && named !== undefined) return { lane: 'local', model: named }
    if (OUTSIDE_CLIS.includes(bin) && !['--help', '-h', '--version', 'models', 'login'].includes(args[0] ?? '')) {
      return { lane: 'outside', model: named ?? bin }
    }
  }
  return null
}

// A command that runs worker.sh (terminal.md): what it asks for, and whether it is that one plain command. Reading or editing
// the script is no run.
export function terminalRun(command: string): { model: string; brief: string; lookups: string[]; isPlain: boolean } | null {
  const SCRIPT = /(?:^|[/=])worker\.sh\)?$/
  const SHELL = /^(?:\S*\/)?(?:ba|z|da)?sh$/
  if (!command.includes('skills/boss')) return null
  const all = parse(command)
  for (const { words, outs } of all) {
    const at = words.findIndex(w => SCRIPT.test(w))
    const flag = (name: string, none = '') => (words.includes(name) ? (words[words.indexOf(name) + 1] ?? none) : none)
    // `sh -n` only reads it.
    const before = words.slice(0, at).map(w => w.replace(/^[$({!]+/, ''))
    const isRun = at >= 0 && before.every(w => SHELL.test(w) || /^(?:|\.|source|env|nohup|exec|eval|command|time|timeout|nice|caffeinate|then|do|\d+[smh]?|\w+=.*|-(?!n$).*)$/.test(w))
    // Kept in a name first, or run inside `sh -c "…"`: a run all the same.
    const isHidden = words.some((w, k) => (/^\w+=/.test(w) && SCRIPT.test(w)) || (words.some(one => SHELL.test(one)) && /^-\w*c$/.test(words[k - 1] ?? '') && terminalRun(w) !== null))
    const isPlain = isRun && !isHidden && (at === 0 || (at === 1 && SHELL.test(words[0] ?? ''))) && all.length === 1 && outs.length === 0 && !/&\s*$/.test(command)
    if (isRun || isHidden) return { model: flag('--model', 'sonnet'), brief: flag('--brief'), lookups: flag('--lookups').split(/[\s,]+/).filter(name => name !== ''), isPlain }
  }
  return null
}
export const TERMINAL_FORM =
  'boss-live: start a terminal worker as terminal.md says: write the brief to a file first, then one background Bash command that is only `sh "<this skill\'s folder>/worker.sh" --brief "<full path>"` and its options, with nothing before or after it'
export const TERMINAL_MAIN = 'boss-live: only the main chat may start a terminal worker — report it under OPEN instead'
export const TERMINAL_LOGIN = 'boss-live: not started: a second Claude would not get the login this chat uses, so it would run on another account — send a normal helper'
export const TERMINAL_OPEN = 'boss-live: a terminal worker is still at work, and only one runs at a time — start the next once it ends'
export const NOT_LOOK_UP = (tool: string) => `boss-live: a terminal worker only looks things up, and the name ${tool} does not plainly say that — leave it out, or send a normal helper`

// Whether the person's words send the work to the terminal ("use the terminal", "count them in the terminal"), and do not only
// speak of one ("the terminal shows an error", "I ran it in the terminal", "don't use the terminal").
const TO_TERMINAL = /\b(use|using|in|with|through|via)\s+(?:(?:the|a|my|your)\s+)?terminal\b(?!-|\s+(?:app|band|card|colou?rs?|command|emulator|log|output|pane|size|tab|theme|version|view|width|window)s?\b)/i
const COURTESY = /^\W*(?:\/boss[\w:-]*\s*)?(?:(?:please|now|ok|okay|yes|so|also|just|then|(?:can|could|would|will) you|i (?:want|need|would like) (?:you )?to|i['’]d like (?:you )?to|let['’]?s|go ahead and)\b\W*)*/i
const NOT_ASKED = /\b(?:don['’]?t|not|never|without|no)\s+(?:(?:ever|even|(?:need|have|want)(?: you)? to)\s+)?$|\b(?:whether|why|how to)\b|^(?:how|when|what|where|who|if|do (?:i|we)|does|did|is|are)\b|\b(?:i|we|they|he|she|who|that|which|people|users?)(?:\s+\w+ly)?\s*$/i
const LOOKS_UP = /^(?:do|go|run (?:it|this|that|them)|check|count|read|look|find|list|search|collect|get|pull|review|analy[sz]e|summari[sz]e|compare|rate|work|fetch|gather|scan|sort|group|audit|judge|tell|give|try)\b/i
export function asksTerminal(text: string): boolean {
  return text.split(/[.!?:;,](?=\s|$)|\n|\b(?:and|but|then)\b/i).some(part => {
    const found = TO_TERMINAL.exec(part)
    if (found === null) return false
    const before = part.slice(0, found.index).replace(COURTESY, '')
    return !NOT_ASKED.test(before) && (/^use$/i.test(found[1] ?? '') || LOOKS_UP.test(before))
  })
}
export const TERMINAL_ASKED =
  'Boss: this message asks for the terminal. Read terminal.md now. Look for the records in the open folder first, and in a connected app only when the person names it or the folder holds none. It cannot read files outside the open folder: send a normal helper for those, and say so and why in one plain clause.'

const wordsIn = (name: string) => name.split(/[^A-Za-z0-9]+/).filter(word => word !== '')
// A connected app's own name inside its tools' names: `mcp__claude_ai_Acme_Desk__get_ticket` is Acme_Desk.
const appOf = (tool: string) => (tool.split('__')[1] ?? '').replace(/^(?:claude_ai_|plugin_[^_]+_)/, '')

// Whether a connected app's tool is a plain look-up, by its name alone: after the app's own name it starts with a word for
// looking something up, and holds none that changes, joins or executes anything. An unclear name is no.
const LOOKS = /^(?:get|list|search|read|fetch|find|query|lookup|view|show|describe|count)$/
const DOES = /^(?:add|send|close|reply|assign|merge|create|update|delete|insert|drop|write|set|put|patch|remove|upsert|rename|replace|mark|publish|execute|sql|graphql|and|or|then)$/
export function isLookUp(tool: string): boolean {
  if (!/^mcp__.+?__./.test(tool)) return false
  const parts = wordsIn(tool.split('__').slice(2).join('_'))
  // `AcmeCRM_getNotes`, `acme_read_channel`: the maker's name comes first.
  const maker = wordsIn(appOf(tool))[0]?.toLowerCase() ?? ''
  if (parts.length > 1 && maker !== '' && parts[0]?.toLowerCase().startsWith(maker)) parts.shift()
  const said = parts.join(' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').toLowerCase().split(' ')
  const [first = ''] = said
  // A bare `fetch` or `query` takes whatever it is given.
  const isPlain = LOOKS.test(first) ? said.length > 1 || !/^(?:fetch|query)$/.test(first) : first === 'resolve' && said.at(-1) === 'id'
  return isPlain && !said.some(word => DOES.test(word))
}

// The connected apps an errand's brief would go through whole ("every ticket in Acme"), by their servers' names: none for a docs
// look-up, for one record and its parts, or when it is unclear which app is meant.
export function appsToCount(brief: string, tools: string[]): { server: string; app: string }[] {
  // Each label opens its line, whatever its dress (bold, bullet, heading).
  const plainBrief = brief.replace(/\*\*/g, '').replace(/^\W+(?=[A-Z]{3})/gm, '')
  const LABEL = /^[A-Z][A-Z -]{2,}\b[^:\n]{0,80}:/
  const lines = plainBrief.split('\n')
  const at = lines.findIndex(line => /^ASK\b/.test(line))
  const end = lines.findIndex((line, k) => k > at && LABEL.test(line))
  const ask = (at < 0 ? lines.filter(line => !LABEL.test(line)) : lines.slice(at, end < 0 ? undefined : end)).join('\n')
  const isOne = /\b(?:ticket|record|contact|deal|lead|order|case|issue|message|thread|email|page|file)\s+(?:#|no\.?\s*|number\s+)?[\w-]*\d/i.test(ask)
  if (isOne || !/\b(?:all|every|each)\b(?!\s+(?:of\s+)?(?:its|his|her|their)\b)/i.test(ask) || /\bdocs\b|\bdocumentation\b/.test(ask)) return []
  const text = `${ask}\n${readTools(plainBrief)}`
  const has = (name: string, flags = '') => new RegExp(`(?<![\\w-])${name}(?![\\w-])`, flags).test(text)
  const apps = [...new Map(tools.filter(tool => isLookUp(tool) && !/docs|library/i.test(tool.split('__').slice(2).join())).map(tool => [tool.split('__')[1] ?? '', wordsIn(appOf(tool))]))]
  const whole = apps.filter(([server, app]) => text.includes(`mcp__${server}__`) || has(app.join('[\\s_-]+'), 'i'))
  // One word of a name counts when it is no maker of many apps: "Google" alone may be the search page.
  const part = apps.filter(([, app]) => app.some(word => /^[A-Z]\w{3}/.test(word) && !/^(?:Claude|Google|Microsoft)$/.test(word) && has(word)))
  return (whole.length > 0 ? whole : part).map(([server, app]) => ({ server, app: app.join(' ') }))
}
export const COUNT_FIRST = (app: string) =>
  `boss-live: nobody knows yet how many records this is. List and count them first in ${app}, with one look-up of your own. About 100 or more: read terminal.md. Fewer: send this again and it runs.`
