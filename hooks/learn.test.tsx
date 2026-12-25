import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { SIDE_BY_SIDE } from './learn'

const NUDGE =
  'Boss: if this message corrects you or states a like, dislike or standing preference, save or sharpen the lesson (global or project) and read it back before saying learned.'
const OPEN_NUDGE =
  'Boss: before this turn\'s first edit or agent, start a line with exactly `triage: dispatch`, `triage: inline` or `triage: errand`. Dispatch and errand mean an agent does that work, never you; a live write is never inline. For a build, add a line with `adding:` naming the expert steps you add (or `adding: nothing beyond what you asked`).'
const ASK = "Ask as numbered questions (`1. Q? — I'd pick X`) or the picker."
const PICKER = 'Ask these choices through the AskUserQuestion picker (your pick first, marked Recommended), not as text lines.'
const SAVE = 'Write the lesson and read it back before saying it is saved.'

// A machine with a home folder, a repo and the files the test puts there; nothing real is read.
const HOME = '/home/me'
const REPO = '/work/my repo'
const MEMORY = `${HOME}/.claude/projects/-work-my-repo/memory`
function world(on: On, files: Record<string, { text: string; at?: number }> = {}, cwd = REPO) {
  const prompts: string[] = []
  mock.clock(on)
  mock.env(on, { HOME })
  on('session.cwd', () => ({ value: cwd }))
  on('session.root', () => ({ value: REPO }))
  on('session.info', () => ({ value: { transcriptPath: '', scratchpadDir: '/private/tmp/claude-501/p/s1/scratchpad' } }))
  on('fs.read', (_, e) => (files[e.path] === undefined ? { deny: `ENOENT: ${e.path}` } : { value: files[e.path]?.text ?? '' }))
  on('fs.exists', (_, e) => ({ value: files[e.path] !== undefined }))
  on('fs.list', (_, e) => {
    const inside = Object.entries(files).filter(([path]) => path.startsWith(`${e.path}/`) && !path.slice(e.path.length + 1).includes('/'))
    if (inside.length === 0) return { deny: `ENOENT: ${e.path}` }
    return { value: inside.map(([path, f]) => ({ name: path.slice(e.path.length + 1), kind: 'file' as const, size: f.text.length, mtimeMs: f.at ?? 0, isLink: false })) }
  })
  on('agent.spawn', (_, e) => {
    // These tests are about lessons; SS1 in register.test.tsx holds the line every builder brief ends with.
    prompts.push(e.prompt.replace(`\n\n${SIDE_BY_SIDE}`, ''))
    return { model: 'claude-sonnet-4-5', agentId: `${e.description}-id` }
  })
  on('tool.call', () => ({ result: {} }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('classic.UserPromptSubmit', () => ({}))
  on('classic.Stop', () => ({}))
  on('ui.toast', () => ({ value: undefined }))

  return prompts
}

async function spawn($: Engine, subagentType: string, prompt: string, description = 'job') {
  return $.agent.spawn({
    tool_use_id: `t-${description}`,
    prompt,
    description,
    subagentType,
    provider: { plugin: 'boss', tier: 'user' },
    parentModel: 'claude-opus',
    background: true,
    fork: false,
  })
}

// A typed prompt, and the main turn it starts: the reply checks start over there.
let turns = 0
async function say($: Engine, text: string) {
  await $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } })
  await $.turn.start({ text, turnId: `m${++turns}` })
}
// The reply checks and the memory budget apply in a boss session.
const asBoss = ($: Engine) => $.tool.call({ tool: 'Skill', skill: 'boss:boss' })
const stop = async ($: Engine, answer: string) => (await $.classic.Stop({ stop_hook_active: false, last_assistant_message: answer })).block

test('a boss session gets the learning nudge on each prompt; another session does not', async ($, on) => {
  world(on)
  expect((await $.classic.UserPromptSubmit({ prompt: 'no, keep it shorter' })).additionalContext ?? []).toEqual([])

  await $.tool.call({ tool: 'Skill', skill: 'boss:boss' })
  expect((await $.classic.UserPromptSubmit({ prompt: 'no, keep it shorter' })).additionalContext).toEqual([NUDGE, OPEN_NUDGE])
})

test('a prompt that starts with /boss turns the nudge on, and the card command does not', async ($, on) => {
  world(on)
  expect((await $.classic.UserPromptSubmit({ prompt: '/boss-live' })).additionalContext ?? []).toEqual([])
  expect((await $.classic.UserPromptSubmit({ prompt: '/boss fix the parser' })).additionalContext).toEqual([NUDGE, OPEN_NUDGE])
  expect((await $.classic.UserPromptSubmit({ prompt: 'thanks' })).additionalContext).toEqual([NUDGE, OPEN_NUDGE])
})

// Replays a real run: errands back, two pickers answered, then the build with no opening lines.
test('S1: a picker answered in a boss session brings back the opening lines; other tools and sessions do not', async ($, on) => {
  world(on)
  on('classic.PostToolUse', () => ({}))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  const after = (tool_name: string, agent_id?: string) =>
    $.classic.PostToolUse({ tool_name, tool_input: {}, tool_response: {}, tool_use_id: 'p', ...(agent_id === undefined ? {} : { agent_id }) } as never)
  expect((await after('AskUserQuestion')).additionalContext ?? []).toEqual([])

  expect((await $.classic.UserPromptSubmit({ prompt: '/boss:boss check which packages need an update' })).additionalContext).toEqual([NUDGE, OPEN_NUDGE])
  for (const n of [1, 2, 3]) {
    const { agentId } = await spawn($, 'boss:errand', 'REPO: /work/r\nlook up', `errand ${n}`)
    await $.turn.complete({ answer: 'done', durationMs: 1, isAborted: false, turnId: `e${n}`, agentId, reason: 'answer' })
  }
  expect((await $.classic.UserPromptSubmit({ prompt: 'Agent "errand 1" finished', source: 'system' } as never)).additionalContext ?? []).toEqual([])
  await $.tool.call({ tool: 'AskUserQuestion', questions: [] } as never)
  expect((await after('AskUserQuestion')).additionalContext).toEqual([OPEN_NUDGE])
  await $.tool.call({ tool: 'AskUserQuestion', questions: [] } as never)
  expect((await after('AskUserQuestion')).additionalContext).toEqual([OPEN_NUDGE])
  expect((await after('Bash')).additionalContext ?? []).toEqual([])
  expect((await after('AskUserQuestion', 'errand 1-id')).additionalContext ?? []).toEqual([])
})

const CLAUDE_MD = `# My rules
- when anything: not a boss lesson
## Boss lessons
- when asking a choice: number it \`1. Q? — I'd pick X\`
  evidence: asked in prose twice (2026-11-27)
- when inspecting [inspector]: name the repo first
- when reporting [all]: put skipped checks first
## Other
- when ignored: outside the section`

const LESSON_FILES = {
  [`${HOME}/.claude/CLAUDE.md`]: { text: CLAUDE_MD },
  [`${MEMORY}/MEMORY.md`]: { text: '- [Temp files](temp.md) — when writing temp files: scratchpad only', at: 3000 },
  [`${MEMORY}/temp.md`]: { text: '---\nname: temp\n---\nWhen writing temp files [builder]: keep them in the scratchpad\nWhy: three strays in /tmp', at: 2000 },
  [`${MEMORY}/tests.md`]: { text: 'when running tests: use bun test\nwhen naming: plain words\nwhen looking up [errand]: cite the line\nwhen q: r', at: 1000 },
}

test('a builder brief gains the matching lessons from CLAUDE.md and project memory, in file order when no words match', async ($, on) => {
  const prompts = world(on, LESSON_FILES)
  await spawn($, 'boss:builder', `REPO: ${REPO}\nGOAL: add a flag`)
  expect(prompts.at(-1)).toBe(
    `REPO: ${REPO}\nGOAL: add a flag\n\nLESSONS (the user's standing rules, binding):\n` +
      "- when asking a choice: number it `1. Q? — I'd pick X`\n" +
      '- when reporting [all]: put skipped checks first\n' +
      '- When writing temp files [builder]: keep them in the scratchpad\n' +
      '- when running tests: use bun test\n' +
      '- when naming: plain words\n' +
      '- when q: r',
  )

  await spawn($, 'boss:inspector', `REPO: ${REPO}\nASK: x`, 'check')
  expect(prompts.at(-1)).toContain('- when inspecting [inspector]: name the repo first')
  expect(prompts.at(-1)).not.toContain('temp files')
  expect(prompts.at(-1)).not.toContain('cite the line')

  // A brief that already carries its lessons is left alone.
  await spawn($, 'boss:builder', `REPO: ${REPO}\nLESSONS: when x: y`, 'again')
  expect(prompts.at(-1)).toBe(`REPO: ${REPO}\nLESSONS: when x: y`)
})

// Eleven lessons, the sixth about UI work.
const ELEVEN = [
  'when committing: ask first',
  'when pushing: name the branch',
  'when a test fails: read the log',
  'when the repo has files and a contract: list lessons',
  'when writing docs: stay short',
  'when UI work: sweep every control and popup in dark and light',
  'when a secret is pasted: never print it',
  'when a gap is found: fix it',
  'when drawing a chart: label it',
  'when billing: check the role',
  'when releasing: bump the version',
]
const withMemory = (memory: string) => ({
  [`${HOME}/.claude/CLAUDE.md`]: { text: `## Boss lessons\n${ELEVEN.map(line => `- ${line}`).join('\n')}` },
  [`${MEMORY}/a.md`]: { text: memory },
})
const attached = (prompt = '') => (prompt.split('binding):\n')[1] ?? '').split('\n').map(line => line.slice(2))

test('the lessons that match the brief come first, at most ten, then file order', async ($, on) => {
  const prompts = world(on, withMemory('when releasing: bump the version\nwhen the tooltip flickers: debounce it'))
  await spawn($, 'boss:builder', `REPO: ${REPO}\nGOAL: the save button on the settings screen needs new CSS`)
  // The UI lesson, then the memory lesson about tooltips, then today's order; no lesson twice.
  expect(attached(prompts.at(-1))).toEqual([ELEVEN[5], 'when the tooltip flickers: debounce it', ...ELEVEN.slice(0, 5), ...ELEVEN.slice(6, 9)])
  await spawn($, 'boss:builder', `REPO: ${REPO}\nGOAL: close the modal on Escape`, 'modal')
  expect(attached(prompts.at(-1))[0]).toBe(ELEVEN[5])
})

test('a matching project-memory lesson is attached past ten lessons of CLAUDE.md; a trigger word outweighs body words', async ($, on) => {
  const prompts = world(on, withMemory('when tidying: the parser and the lexer\nwhen editing the parser: run its tests'))
  await spawn($, 'boss:builder', `REPO: ${REPO}\nGOAL: speed up the parser and lexer`)
  expect(attached(prompts.at(-1)).slice(0, 3)).toEqual(['when editing the parser: run its tests', 'when tidying: the parser and the lexer', ELEVEN[0]])
  expect(attached(prompts.at(-1))).toHaveLength(10)
})

test('common words, brief labels and paths match nothing; lane tags and a filled LESSONS line still hold', async ($, on) => {
  const prompts = world(on, withMemory('when the parser breaks [inspector]: rerun'))
  await spawn($, 'boss:builder', `REPO: ${REPO}/billing role\nFILES: src/chart/version.ts\nCONTRACT: when the parser and /tmp/secret\nLESSONS: none`)
  expect(attached(prompts.at(-1))).toEqual(ELEVEN.slice(0, 10))
  await spawn($, 'boss:builder', `REPO: ${REPO}\nLESSONS: when x: y`, 'filled')
  expect(prompts.at(-1)).toBe(`REPO: ${REPO}\nLESSONS: when x: y`)
})

test('no lesson files leave the brief unchanged', async ($, on) => {
  const prompts = world(on)
  await spawn($, 'boss:builder', `REPO: ${REPO}\nGOAL: add a flag`)
  expect(prompts.at(-1)).toBe(`REPO: ${REPO}\nGOAL: add a flag`)
  await spawn($, 'boss:errand', 'ASK: what version?', 'look')
  expect(prompts.at(-1)).toBe('ASK: what version?')
})

test('a builder or inspector brief without an absolute REPO path is refused', async ($, on) => {
  world(on)
  const REFUSED = 'boss-live: add REPO: <absolute path> to the brief'
  expect((await spawn($, 'boss:builder', 'GOAL: add a flag')).deny).toBe(REFUSED)
  expect((await spawn($, 'boss:builder-deep', 'REPO: my repo\nGOAL: add a flag')).deny).toBe(REFUSED)
  // An inspector's refusal names its whole brief shape, REPO included; a missing REPO is refused every time.
  const INSPECTOR = 'boss-live: inspector brief needs REPO: <absolute path> and ASK: (the person\'s messages, verbatim, from the run file), plus SCRATCH: and the READ-ONLY line, nothing else; CONTRACT, BASELINE and REQUIRED go in the second message (inspect.md)'
  expect((await spawn($, 'boss:inspector', 'ASK: does it work?')).deny).toBe(INSPECTOR)
  expect((await spawn($, 'boss:inspector', 'ASK: does it work?')).deny).toBe(INSPECTOR)
  expect((await spawn($, 'boss:builder', `REPO: ${REPO}\nGOAL: add a flag`)).agentId).toBe('job-id')
  expect((await spawn($, 'boss:inspector', `ASK: does it work?\nREPO: ${REPO}`, 'check')).agentId).toBe('check-id')
  expect((await spawn($, 'boss:errand', 'ASK: what version?', 'look')).agentId).toBe('look-id')
})

test('a prose "Reply go" ask is stopped once; numbered questions or the picker pass', async ($, on) => {
  world(on)
  await asBoss($)
  await say($, 'add a cache')
  expect(await stop($, 'I could use redis or memory. Reply "go" to take my picks.')).toBe(ASK)
  expect(await stop($, 'I could use redis or memory. Reply "go" to take my picks.')).toBeUndefined()

  await say($, 'hmm')
  expect(await stop($, '1. Which store? — I\'d pick memory: no server\nReply "go" to take my picks.')).toBeUndefined()

  await say($, 'and the TTL?')
  await $.tool.call({ tool: 'AskUserQuestion', questions: [{ question: 'TTL?', header: 'TTL', options: [], multiSelect: false }] } as never)
  expect(await stop($, 'Reply go to take my picks.')).toBeUndefined()
})

test('with the picker in the session, a choice asked as text goes back once; a fact question passes', async ($, on) => {
  world(on)
  on('tool.list', () => ({ value: [{ name: 'Read' }, { name: 'AskUserQuestion' }] }) as never)
  await asBoss($)
  const text = "Done.\n\n1. Build these as 2.2.6? — I'd pick yes: text only"
  await say($, 'what next')
  expect(await stop($, text)).toBe(PICKER)
  expect(await stop($, text)).toBeUndefined()

  await say($, 'and the TTL?')
  await $.tool.call({ tool: 'AskUserQuestion', questions: [{ question: 'TTL?', header: 'TTL', options: [], multiSelect: false }] } as never)
  expect(await stop($, text)).toBeUndefined()

  await say($, 'which token?')
  expect(await stop($, '1. Which token do you use? — needed: I cannot see it')).toBeUndefined()
  await say($, 'ok')
  expect(await stop($, 'Done. Tests pass.')).toBeUndefined()
})

test('saying learned with no memory write this turn is stopped; after a write it passes', async ($, on) => {
  world(on)
  await asBoss($)
  await say($, 'keep reports short from now on')
  await $.tool.call({ tool: 'Write', file_path: `${REPO}/notes.md`, content: 'x' })
  expect(await stop($, 'Done. (learned: keep reports short)')).toBe(SAVE)

  // Saying nothing was learned is not a claim (seen live: "(learned: none)").
  await say($, 'thanks')
  expect(await stop($, 'Done.\n\n(learned: none)')).toBeUndefined()
  await say($, 'ok')
  expect(await stop($, 'Done. (noted: nothing)')).toBeUndefined()

  await say($, 'and plain words')
  await $.tool.call({ tool: 'Write', file_path: `${MEMORY}/plain-words.md`, content: 'when reporting: plain words' })
  expect(await stop($, 'Done. (learned: plain words)')).toBeUndefined()
})

test('a memory write over its budget is refused, naming the budget', async ($, on) => {
  const index = Array.from({ length: 50 }, (_, k) => `- [Lesson ${k}](l${k}.md) — when ${k}: do it`).join('\n')
  world(on, { [`${MEMORY}/MEMORY.md`]: { text: index } })
  await asBoss($)
  const write = (file_path: string, content: string) => $.tool.call({ tool: 'Write', file_path, content })

  expect((await write(`${MEMORY}/long.md`, `---\nname: long\n---\n${'x'.repeat(1501)}`)).deny).toContain('1500 characters')
  expect((await write(`${MEMORY}/short.md`, `---\nname: short\n---\nwhen asking: number it\n${'x'.repeat(1400)}`)).deny).toBeUndefined()
  const edit = await $.tool.call({ tool: 'Edit', file_path: `${MEMORY}/MEMORY.md`, old_string: '— when 49: do it', new_string: '— when 49: do it\n- [New](new.md) — when new: do it' })
  expect(edit.deny).toContain('50 lines')
})

test('a builder writes only inside the repo and its scratchpad; the main session is not limited', async ($, on) => {
  world(on)
  const b = `${(await spawn($, 'boss:builder', `REPO: ${REPO}\nGOAL: add a flag`)).agentId}`
  const write = async (file_path: string, agentId?: string) => (await $.tool.call({ tool: 'Write', file_path, content: 'x', agentId })).deny
  const bash = async (command: string) => (await $.tool.call({ tool: 'Bash', command, agentId: b })).deny

  expect(await write('/tmp/elsewhere.txt', b)).toContain('outside REPO and the scratchpad')
  expect(await write('/private/tmp/claude-501/other/x.txt', b)).toContain('outside REPO and the scratchpad')
  expect(await write(`${REPO}/../elsewhere.txt`, b)).toContain('outside REPO and the scratchpad')
  expect(await write(`${REPO}/src/flag.ts`, b)).toBeUndefined()
  expect(await write('/private/tmp/claude-501/p/s1/scratchpad/notes.md', b)).toBeUndefined()
  expect(await write('/tmp/claude-501/p/s1/scratchpad/notes.md', b)).toBeUndefined()
  expect(await bash('echo x > /tmp/boss-try/out.txt')).toContain('outside REPO and the scratchpad')
  expect(await bash('echo x | tee -a /tmp/out.txt')).toContain('outside REPO and the scratchpad')
  expect(await bash('cd /tmp && echo x >> out.txt')).toContain('outside REPO and the scratchpad')
  expect(await bash('echo x > out.txt && echo y 2>/dev/null > src/y.txt')).toBeUndefined()
  expect(await write('/tmp/elsewhere.txt')).toBeUndefined()
})

test('a builder may not create or change files outside the repo with any file command', async ($, on) => {
  world(on)
  const b = `${(await spawn($, 'boss:builder', `REPO: ${REPO}\nGOAL: add a flag`)).agentId}`
  const d = `${(await spawn($, 'boss:builder-deep', `REPO: ${REPO}\nGOAL: add a flag`, 'deep')).agentId}`
  const bash = async (command: string) => (await $.tool.call({ tool: 'Bash', command, agentId: b })).deny
  const OUT = 'outside REPO and the scratchpad'

  // The inspector's cases: an Edit from builder-deep, a cp, a notebook.
  expect((await $.tool.call({ tool: 'Edit', file_path: '/tmp/boss-try/check_x.py', old_string: 'a', new_string: 'b', agentId: d })).deny).toContain(OUT)
  expect(await bash('cp src/check_x.py /tmp/boss-try/check_x.py')).toContain(OUT)
  expect((await $.tool.call({ tool: 'NotebookEdit', notebook_path: '/Users/someone/nb.ipynb', new_source: 'x', agentId: b } as never)).deny).toContain(OUT)
  expect((await $.tool.call({ tool: 'MultiEdit', file_path: '/tmp/x.ts', edits: [], agentId: b } as never)).deny).toContain(OUT)

  for (const command of [
    'cp -r src /tmp/boss-try',
    'cp -t /tmp/boss-try a.txt',
    'mv out.txt /tmp/out.txt',
    'mv /tmp/in.txt src/in.txt',
    'install -m 644 a.txt /usr/local/bin/a',
    'rsync -a src/ /tmp/boss-try/',
    'rsync -a src/ host:backup/',
    'ln -s src/a.ts /tmp/link',
    'touch /tmp/boss-try/x',
    'mkdir -p /tmp/boss-try',
    "sed -i '' s/a/b/ /etc/hosts",
    'sed -i -e s/a/b/ /tmp/x.txt',
    "perl -pi -e 's/a/b/' /tmp/x.txt",
    'dd if=/dev/zero of=/tmp/blob bs=1 count=1',
  ]) expect(await bash(command)).toContain(OUT)

  for (const command of [
    'cp src/a.ts src/b.ts',
    'cp src/a.ts /private/tmp/claude-501/p/s1/scratchpad/a.ts',
    'mv a.txt b.txt',
    'ln -s src/a.ts',
    'mkdir -p build/out && touch build/out/x',
    "sed -i '' '/^#/d' src/a.ts",
    "perl -pi -e 's/a/b/' src/a.ts",
    'dd if=/dev/zero of=build/blob bs=1 count=1',
    'dd if=src/a.ts of=/dev/null',
  ]) expect(await bash(command)).toBeUndefined()
})

test('memory files that exist are changed with Edit only; a new topic file may be written', async ($, on) => {
  world(on, {
    [`${MEMORY}/MEMORY.md`]: { text: '- [Temp](temp.md) — when writing temp files: scratchpad only' },
    [`${MEMORY}/temp.md`]: { text: '---\nname: temp\n---\nwhen writing temp files: scratchpad only' },
    [`${HOME}/.claude/CLAUDE.md`]: { text: '# Mine\n## Boss lessons\n- when asking: number it' },
  })
  const RACE = 'boss: edit memory files with Edit, never rewrite them with Write — another session may have just added a lesson'
  const write = async (file_path: string, agentId?: string) => (await $.tool.call({ tool: 'Write', file_path, content: 'when x: y', agentId })).deny
  const job = `${(await spawn($, 'boss:errand', 'ASK: x', 'look')).agentId}`

  expect(await write(`${MEMORY}/MEMORY.md`)).toBe(RACE)
  expect(await write(`${HOME}/.claude/CLAUDE.md`)).toBe(RACE)
  expect(await write(`${MEMORY}/temp.md`, job)).toBe(RACE)
  expect(await write(`${MEMORY}/new-lesson.md`)).toBeUndefined()
  const edit = await $.tool.call({ tool: 'Edit', file_path: `${MEMORY}/temp.md`, old_string: 'scratchpad only', new_string: 'scratchpad only, never /tmp' })
  expect(edit.deny).toBeUndefined()
})

test('C3: a word after learned or noted is not a claim; (learned: x) with no write still is', async ($, on) => {
  world(on)
  await asBoss($)
  await say($, 'explain the retry logic')
  expect(await stop($, 'The retry cap (noted above) is 3, so the loop ends.')).toBeUndefined()
  await say($, 'ok')
  expect(await stop($, 'Use a lock here (learned the hard way in the old queue).')).toBeUndefined()
  await say($, 'keep it short')
  expect(await stop($, 'Done. (learned: keep it short)')).toBe(SAVE)
})

test('C5: a memory file over budget may shrink but never grow', async ($, on) => {
  const index = Array.from({ length: 55 }, (_, k) => `- [Lesson ${k}](l${k}.md) — when ${k}: do it`).join('\n')
  world(on, {
    [`${MEMORY}/MEMORY.md`]: { text: index },
    [`${MEMORY}/big.md`]: { text: `---\nname: big\n---\n${'line\n'.repeat(30)}` },
  })
  await asBoss($)
  const edit = async (file: string, old_string: string, new_string: string) =>
    (await $.tool.call({ tool: 'Edit', file_path: `${MEMORY}/${file}`, old_string, new_string })).deny

  expect(await edit('MEMORY.md', '\n- [Lesson 54](l54.md) — when 54: do it', '')).toBeUndefined()
  expect(await edit('MEMORY.md', '— when 53: do it', '— when 53: do it\n- [New](new.md) — when new: do it')).toContain('50 lines')
  expect(await edit('big.md', 'line\nline\n', '')).toBeUndefined()
  expect(await edit('big.md', 'line\n', 'line\nline\n')).toContain('25 lines')
  // A new file starts from nothing.
  expect((await $.tool.call({ tool: 'Write', file_path: `${MEMORY}/new.md`, content: 'x'.repeat(1501) })).deny).toContain('1500 characters')
})

test('C5: a long MEMORY.md line already there blocks no edit; a new long line is refused', async ($, on) => {
  const long = `- [Old](old.md) — ${'a stock auto-memory line that runs well past the eighty characters the boss budget allows'}`
  world(on, { [`${MEMORY}/MEMORY.md`]: { text: `${long}\n- [B](b.md) — short` } })
  await asBoss($)
  const edit = async (old_string: string, new_string: string) =>
    (await $.tool.call({ tool: 'Edit', file_path: `${MEMORY}/MEMORY.md`, old_string, new_string })).deny

  expect(await edit('- [B](b.md) — short', '- [B](b.md) — short\n- [C](c.md) — when c: d')).toBeUndefined()
  expect(await edit('- [B](b.md) — short', `- [B](b.md) — ${'x'.repeat(81)}`)).toContain('80 characters')
})

test('F2: lessons live under the session root, even after a shell cd moved the folder', async ($, on) => {
  world(on, {}, `${REPO}/hooks`)
  await asBoss($)
  await say($, 'keep reports short')
  expect((await $.tool.call({ tool: 'Write', file_path: `${MEMORY}/long.md`, content: 'x'.repeat(5000) })).deny).toContain('1500 characters')
  await $.tool.call({ tool: 'Write', file_path: `${MEMORY}/short.md`, content: 'when reporting: keep it short' })
  expect(await stop($, 'Done. (learned: keep reports short)')).toBeUndefined()
})

test('flow 7: a boss run under the guard: a builder loops over its files, an inspector works in its scratchpad, boss trims memory and says learned', async ($, on) => {
  const SCRATCH = '/private/tmp/claude-501/p/s1/scratchpad'
  const index = Array.from({ length: 52 }, (_, k) => `- [Lesson ${k}](l${k}.md) — when ${k}: do it`).join('\n')
  world(on, { [`${MEMORY}/MEMORY.md`]: { text: index } })
  await asBoss($)
  await say($, '/boss rename the flag, and from now on keep reports short')
  const built = await spawn($, 'boss:builder', `GOAL: rename the flag\n**REPO:** \`${REPO}\`\nFILES: src/*.ts`, 'build')
  const inspected = await spawn($, 'boss:inspector', `REPO: ${REPO} (the app)\nASK: rename the flag\nSCRATCH: ${SCRATCH}\nREAD-ONLY: never edit the repo`, 'inspect')
  expect([(built as { deny?: string }).deny, (inspected as { deny?: string }).deny]).toEqual([undefined, undefined])
  const b = `${built.agentId}`
  const i = `${inspected.agentId}`
  const bash = async (command: string, agentId: string) => (await $.tool.call({ tool: 'Bash', command, agentId })).deny

  expect(await bash(`cd "${REPO}" && for f in src/*.ts; do sed -i '' 's/old/new/' "$f"; done`, b)).toBeUndefined()
  expect(await bash('git ls-files | while read f; do sed -i \'\' \'s/old/new/\' "$f"; done', b)).toContain('use a `for f in <files>` loop')
  expect(await bash(`S=${SCRATCH}/t; cd "$S" && npm ci && sed -i '' s/a/b/ $PWD/x.ts && echo ok > "$S/report.txt"`, i)).toBeUndefined()
  expect(await bash(`S=${SCRATCH}/t; cd "$S" && echo x > "${REPO}/src/a.ts"`, i)).toContain('inspectors may not write files outside the scratchpad')

  const trim = await $.tool.call({ tool: 'Edit', file_path: `${MEMORY}/MEMORY.md`, old_string: '- [Lesson 51](l51.md) — when 51: do it', new_string: '- [Short](short.md) — when reporting: keep it short' })
  expect(trim.deny).toBeUndefined()
  expect(await stop($, 'Renamed and proven. (learned: keep reports short)')).toBeUndefined()
})

const SHORT = 'Cut this to the plain report in about 150 words: what changed, how to try it, what was not checked.'
// Prose of n words, none of them a question or a test count.
const words = (n: number) => `${Array.from({ length: n }, (_, k) => `word${k}`).join(' ')}.`

test('R1: a final reply over 200 words of prose goes back once; 200 words, code, a question, the picker or an ask for detail pass', async ($, on) => {
  world(on)
  await say($, 'add a cache')
  expect(await stop($, words(250))).toBeUndefined()

  await asBoss($)
  await say($, 'add a cache')
  expect(await stop($, words(201))).toBe(SHORT)
  expect(await stop($, words(201))).toBeUndefined()
  await say($, 'ok')
  expect(await stop($, words(200))).toBeUndefined()
  await say($, 'go')
  expect(await stop($, `${words(150)}\n\n\`\`\`\n${words(300)}\n\`\`\``)).toBeUndefined()
  await say($, 'next')
  expect(await stop($, `${words(250)}\nShould I also cache the search page?`)).toBeUndefined()
  await say($, 'next')
  await $.tool.call({ tool: 'AskUserQuestion', questions: [{ question: 'TTL?', header: 'TTL', options: [], multiSelect: false }] } as never)
  expect(await stop($, words(250))).toBeUndefined()
  for (const ask of ['explain how the cache works', 'why is it slow', 'give me more detail', 'tell me in detail', 'the full story please']) {
    await say($, ask)
    expect(await stop($, words(250))).toBeUndefined()
  }
  // The ask for detail was the last message's, not this one's.
  await say($, 'ok')
  expect(await stop($, words(250))).toBe(SHORT)
  // A normal short report passes untouched.
  await say($, 'thanks')
  expect(await stop($, "Saving now works. I reopened the invoice and saw the new amount. I couldn't check refunds.")).toBeUndefined()
})

test('R3: two reply problems go back as one message, still once a turn', async ($, on) => {
  world(on)
  on('tool.list', () => ({ value: [{ name: 'AskUserQuestion' }] }) as never)
  await asBoss($)
  await say($, 'keep it short from now on, and pick a store')
  expect(await stop($, "Done. (learned: keep it short)\n\n1. Which store? — I'd pick memory: no server")).toBe(`${PICKER}\n${SAVE}`)
  expect(await stop($, 'Done. (learned: keep it short)')).toBeUndefined()
  await say($, 'ok')
  expect(await stop($, `Done. (learned: keep it short) ${words(210)}`)).toBe(`${SAVE}\n${SHORT}`)
})
