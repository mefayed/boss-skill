import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import { bashRule } from './guard'

const SCRATCH = '/private/tmp/claude-501/p/s1/scratchpad'
const T0 = 1_800_000_000_000
const SECOND = 1000
const MINUTE = 60 * SECOND
const BRIEF = `GOAL: a short film of a perfume bottle turning on a table
REPO: /repo
FILES: bottle.mp4
CONTRACT:
FIRST HUMAN TEST: open bottle.mp4 and see the bottle turn once
1. it plays`
const BAND = {
  plugin: 'boss',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 9 }, view: {} },
} as const

// A boss session whose disk holds the pictures the test draws, each at its own time: one not yet due is not there.
// `pad`: the session's scratchpad; null in a plain terminal, where only the temp folder's number is known.
function studio(on: On, pad: string | null = SCRATCH, uid = '501\n', clock = mock.clock(on, { now: T0 })) {
  mock.env(on, { HOME: '/home/me', TMPDIR: '/var/folders/x/T/' })
  // What a test puts on the disk beside pictures, and what its shell commands say.
  const own: { shell: (argv: readonly string[]) => string | null; text: Record<string, number>; stat: Record<string, number> } = { shell: () => null, text: {}, stat: {} }
  on('fs.stat', (_, e) => (own.stat[e.path] === undefined ? { deny: `ENOENT: ${e.path}` } : { value: { kind: 'file', size: 1, mtimeMs: own.stat[e.path], isLink: false } }) as never)
  on('process.run', (_, e) => {
    const stdout = e.argv[0] === 'id' && uid !== '' ? uid : own.shell(e.argv)
    return (stdout === null ? { deny: 'not here' } : { value: { exitCode: 0, stdout, stderr: '' } }) as never
  })
  const toasts: string[] = []
  const prompts = new Map<string, string>()
  const disk = new Map<string, number[]>()
  const statuses = new Map<string, string>()
  const listed: string[] = []
  let now = T0
  let ran: unknown = {}
  on('agent.spawn', (_, e) => {
    const agentId = e.resume?.agentId ?? `${e.description}-id`
    if (e.resume === undefined) prompts.set(agentId, e.prompt)
    return { model: 'claude-sonnet-4-5', agentId }
  })
  on('agent.list', () => ({ value: [...statuses].map(([id, status]) => ({ id, status, type: 'boss:filmmaker', description: '' })) }) as never)
  // A picker the test holds open answers when it is told to.
  const held: { picker: Promise<string> | null } = { picker: null }
  on('tool.call', async (_, e) => (e.tool === 'AskUserQuestion' && held.picker !== null ? { result: { answers: { 'Film?': await held.picker } } } : { result: ran }) as never)
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('session.start', (_, e) => ({ cwd: e.cwd }) as never)
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('classic.Stop', () => ({}))
  on('classic.UserPromptSubmit', () => ({}))
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('session.cwd', () => ({ value: '/repo' }))
  on('session.root', () => ({ value: '/repo' }))
  on('session.info', () => ({ value: { transcriptPath: '', ...(pad === null ? {} : { scratchpadDir: pad }) } }))
  on('fs.exists', () => ({ value: false }))
  on('fs.read', (_, e) => (e.path === '/home/me/.claude/CLAUDE.md' ? { value: '## Boss lessons\n- When making a film: keep it slow [builder]\n' } : { deny: `ENOENT: ${e.path}` }))
  on('fs.list', (_, e) => {
    listed.push(e.path)
    const text = own.text[e.path]
    if (text !== undefined) return { value: [{ name: 'app-001.txt', kind: 'file' as const, size: 1, mtimeMs: text, isLink: false }] }
    const folders = [...disk.keys()].filter(path => path.startsWith(`${e.path}/`)).map(path => path.slice(e.path.length + 1).split('/')[0] ?? '')
    const files = (disk.get(e.path) ?? []).filter(at => at <= now)
    if (!disk.has(e.path) && folders.length === 0) return { deny: `ENOENT: ${e.path}` }
    return {
      value: [
        ...[...new Set(folders)].map(name => ({ name, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })),
        ...files.map((at, k) => ({ name: `${String(k + 1).padStart(4, '0')}.png`, kind: 'file' as const, size: 2_000_000, mtimeMs: at, isLink: false })),
      ],
    }
  })
  const pass = async (ms: number) => {
    // In steps, so the files a timer sees are those of its own moment.
    for (let gone = 0; gone < ms; gone += 5 * SECOND) {
      now += Math.min(5 * SECOND, ms - gone)
      await clock.advance(Math.min(5 * SECOND, ms - gone))
    }
  }
  return Object.assign(held, { clock, pass, toasts, prompts, disk, statuses, listed, own, at: () => now, answers: (result: unknown) => (ran = result) })
}
type Studio = ReturnType<typeof studio>

const spawn = async ($: Engine, description: string, type = 'boss:filmmaker', prompt = BRIEF) =>
  $.agent.spawn({
    tool_use_id: `t-${description}`,
    prompt,
    description,
    subagentType: type,
    provider: { plugin: 'boss@synced', tier: 'user' },
    parentModel: 'claude-opus',
    background: true,
    fork: false,
  } as never) as Promise<{ agentId?: string; deny?: string }>
const folderOf = (s: Studio, id: string) => /^PICTURES: (.+)$/m.exec(s.prompts.get(id) ?? '')?.[1] ?? 'no folder'
const bash = ($: Engine, command: string, agentId?: string) => $.tool.call({ tool: 'Bash', command, agentId })
// The agent starts its long render: a background command that names its folder.
async function render($: Engine, s: Studio, id: string, script = 'full') {
  s.answers({ backgroundTaskId: `job-${id}` })
  const { deny } = await bash($, `blender -b --factory-startup -P ${folderOf(s, id)}/${script}.py`, id)
  s.answers({})
  return deny
}
const ends = ($: Engine, agentId: string, answer: string, reason: 'answer' | 'aborted' = 'answer') =>
  $.turn.complete({ answer, durationMs: 1, isAborted: reason === 'aborted', turnId: `x-${agentId}`, agentId, reason })
const every = (count: number, gap: number, from: number) => Array.from({ length: count }, (_, k) => from + (k + 1) * gap)
async function card($: Engine) {
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  const all = await ui.findAll({})
  await ui.unmount()
  const svg = all.find(el => typeof (el.props as { alt?: unknown }).alt === 'string')
  return svg === undefined ? null : (svg.props as { alt: string; source: string; height?: number })
}
const words = async ($: Engine) => /Now: (.*?)\. Steps:/.exec((await card($))?.alt ?? '')?.[1] ?? null
async function band($: Engine) {
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const found = (await ui.findAll({ type: 'Text' })).map(t => t.text)
  await ui.unmount()
  return found
}

for (const type of ['boss:filmmaker', 'filmmaker']) {
  test(`film 1: ${type} is on the card in words about the film`, async ($, on) => {
    const s = studio(on)
    const { agentId = '' } = await spawn($, 'Bottle', type)
    expect((await card($))?.alt).toContain('Boss: Making your film')
    expect(await band($)).toContain('Making your film')
    for (const call of [
      { tool: 'Bash', command: 'blender --version', agentId },
      { tool: 'Write', file_path: `${SCRATCH}/a.py`, content: 'x', agentId },
      { tool: 'Read', file_path: `${SCRATCH}/still.png`, agentId },
    ]) {
      await $.tool.call(call as never)
      await s.pass(2 * SECOND)
      const alt = (await card($))?.alt ?? ''
      expect(alt).toContain('1 filmmaker working')
      expect(alt).not.toMatch(/Building|command|code|Editing|Blender|script|background/)
    }
    // The card keeps its height: no new row.
    expect((await card($))?.height).toBe(118)
  })
}

test('film 2: the count and the time left move by themselves, with no call from the agent', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  expect(await render($, s, agentId)).toBeUndefined()
  s.disk.set(`${folderOf(s, agentId)}/full-192`, every(192, 13 * SECOND, T0))
  await s.pass(5 * SECOND)
  expect(await words($)).toBe('Drawing the pictures')
  await s.pass(10 * SECOND)
  // One picture says nothing about the speed yet.
  expect(await words($)).toBe('Picture 1 of 192')
  await s.pass(T0 + 120 * 13 * SECOND + SECOND - s.at())
  // 72 left at 13 s each: 15.6 minutes.
  expect(await words($)).toBe('Picture 120 of 192 · about 16 min left')
  const source = (await card($))?.source ?? ''
  expect(source).toContain('>Picture 120 of 192 · about 16 min left<')
  expect((await band($)).join('\n')).toContain('Picture 120 of 192 · about 16 min left')
  await s.pass(70 * 13 * SECOND)
  expect(await words($)).toBe('Picture 190 of 192 · under a minute left')
  await s.pass(2 * 13 * SECOND)
  expect(await words($)).toBe('Putting the film together')
})

test('film 2b: a card left open redraws on its own', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  await render($, s, agentId)
  s.disk.set(`${folderOf(s, agentId)}/full-192`, every(192, 10 * SECOND, T0))
  await s.pass(31 * SECOND)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const text = async () => (await ui.findAll({ type: 'Text' })).map(t => t.text).join('\n')
  expect(await text()).toContain('Picture 3 of 192')
  await s.pass(60 * SECOND)
  expect(await text()).toContain('Picture 9 of 192')
  await ui.unmount()
})

for (const [name, total] of [['full-192', 192], ['frames_0192', 192], ['192 pictures', 192], ['full-192-1920x1080', 192], ['v2/full192/png', 192], ['frames', null]] as const) {
  test(`film 2c: a folder called "${name}" still counts`, async ($, on) => {
    const s = studio(on)
    const { agentId = '' } = await spawn($, 'Bottle')
    await render($, s, agentId)
    s.disk.set(`${folderOf(s, agentId)}/${name}`, every(192, 10 * SECOND, T0))
    await s.pass(121 * SECOND)
    expect(await words($)).toBe(total === null ? '12 pictures drawn' : 'Picture 12 of 192 · about 30 min left')
  })
}

test('film 2d: the preview says it is one, then the full film counts from zero', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  await render($, s, agentId, 'preview')
  const dir = folderOf(s, agentId)
  s.disk.set(`${dir}/preview-64`, every(64, SECOND, T0))
  await s.pass(30 * SECOND)
  expect(await words($)).toBe('Preview 30 of 64 · under a minute left')
  await s.pass(60 * SECOND)
  await render($, s, agentId)
  await s.pass(2 * SECOND)
  expect(await words($)).toBe('Drawing the pictures')
  s.disk.set(`${dir}/full-192`, every(192, 100 * SECOND, s.at()))
  await s.pass(301 * SECOND)
  // 189 left at 100 s: 315 minutes.
  expect(await words($)).toBe('Picture 3 of 192 · about 5 h 15 min left')
})

test('film 2e: a render that names no folder runs, and its agent is told once where the pictures belong', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  s.answers({ backgroundTaskId: 'j' })
  const again = () => $.tool.call({ tool: 'Bash', command: `blender -b -P ${SCRATCH}/other.py`, run_in_background: true, agentId } as never)
  const first = await again()
  expect(first.deny).toBeUndefined()
  expect(first.context?.join('\n')).toContain(`${folderOf(s, agentId)}/full-<how many>/`)
  expect((await again()).context ?? []).toEqual([])
})

test('film 3: the recent speed counts, and pictures kept from a stopped render do not speed it up', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  const full = `${folderOf(s, agentId)}/full-192`
  // 100 quick pictures, then the render stops and goes on at once, ten times slower.
  await render($, s, agentId)
  s.disk.set(full, every(100, SECOND, T0))
  await s.pass(101 * SECOND)
  await render($, s, agentId)
  s.disk.set(full, [...every(100, SECOND, T0), ...every(92, 10 * SECOND, s.at())])
  await s.pass(11 * SECOND)
  // One new picture: done counts all, no time yet.
  expect(await words($)).toBe('Picture 101 of 192')
  await s.pass(10 * SECOND)
  // 90 left at 10 s: 15 minutes, never the 1.5 the kept ones would say.
  expect(await words($)).toBe('Picture 102 of 192 · about 15 min left')

  // The light changes and each takes 30 s: ten pictures later only that speed counts.
  s.disk.set(full, [...(s.disk.get(full) ?? []).slice(0, 102), ...every(90, 30 * SECOND, s.at())])
  await s.pass(12 * 30 * SECOND + SECOND)
  // 78 left at 30 s: 39 minutes.
  expect(await words($)).toBe('Picture 114 of 192 · about 39 min left')
})

test('film 3b: a wait in the background is no new render', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  await render($, s, agentId)
  const dir = folderOf(s, agentId)
  s.disk.set(`${dir}/full-192`, every(192, 10 * SECOND, T0))
  await s.pass(121 * SECOND)
  s.answers({ backgroundTaskId: 'wait' })
  await bash($, `until [ $(ls ${dir}/full-192 | wc -l) -ge 192 ]; do sleep 20; done`, agentId)
  await bash($, 'while kill -0 4242 2>/dev/null; do sleep 5; done', agentId)
  expect(await words($)).toBe('Picture 12 of 192 · about 30 min left')
})

test('film 3d: writing a script starts no render, whatever it holds', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  expect((await bash($, `cat > ${SCRATCH}/a.py <<'EOF'\nx = 6 & 3\nEOF`, agentId)).deny).toBeUndefined()
  expect(await words($)).toBe('Setting up the scene')
  await bash($, `nohup blender -b -P ${folderOf(s, agentId)}/a.py > ${SCRATCH}/a.log 2>&1 &`, agentId)
  await s.pass(2 * SECOND)
  expect(await words($)).toBe('Drawing the pictures')
})

test('film 3c: a new agent that carries on a film uses its folder', async ($, on) => {
  const s = studio(on)
  const { agentId: first = '' } = await spawn($, 'Bottle')
  await ends($, first, 'STATUS: BLOCKED\nOPEN: power cut')
  const { agentId: second = '' } = await spawn($, 'Bottle again', 'boss:filmmaker', `${BRIEF}\nFACTS: carry on from ${folderOf(s, first)}/full-192`)
  expect(folderOf(s, first)).toContain(`${SCRATCH}/film-`)
  expect(folderOf(s, second)).toBe(folderOf(s, first))
})

test('film 4: 40 minutes in the background, the agent’s turn over, stays on the card to the end', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  await render($, s, agentId)
  // Its turn ends before the first picture is there.
  await s.pass(2 * SECOND)
  s.statuses.set(agentId, 'waiting')
  await ends($, agentId, 'The full film is being drawn; I go on when it is done.')
  s.disk.set(`${folderOf(s, agentId)}/full-240`, every(240, 10 * SECOND, T0))
  for (const minute of [5, 15, 25, 39]) {
    await s.pass(T0 + minute * MINUTE + SECOND - s.at())
    const alt = (await card($))?.alt ?? ''
    expect(alt).toContain('Boss: Making your film')
    expect(alt).toContain(`Now: Picture ${minute * 6} of 240 · about ${40 - minute} min left`)
  }
  // No word that it is quiet, and nothing owed for a film still being made.
  expect(s.toasts).toEqual([])
  expect((await $.classic.Stop({ stop_hook_active: false, last_assistant_message: 'Your film is being made.' })).block).toBeUndefined()
  // It wakes, finishes and reports: over.
  await s.pass(2 * MINUTE)
  await $.turn.start({ text: 'done', turnId: 'w', agentId })
  await ends($, agentId, 'STATUS: DONE')
  const alt = (await card($))?.alt ?? ''
  expect(alt).toContain('1 filmmaker done')
  expect(alt).not.toMatch(/Picture \d|left/)
})

test('film 4b: a render that stops takes its count off the card, the agent working or waiting', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  await render($, s, agentId)
  s.disk.set(`${folderOf(s, agentId)}/full-192`, every(30, 10 * SECOND, T0))
  await s.pass(301 * SECOND)
  expect(await words($)).toBe('Picture 30 of 192 · about 27 min left')
  await s.pass(65 * SECOND)
  expect(await words($)).not.toMatch(/\d/)
  expect((await card($))?.alt).toContain('Making your film')

  // The same with its turn over, and nobody waking it: the job itself leaves too.
  const { agentId: other = '' } = await spawn($, 'Vase')
  await render($, s, other)
  s.disk.set(`${folderOf(s, other)}/full-50`, every(5, 10 * SECOND, s.at()))
  await s.pass(40 * SECOND)
  await ends($, other, 'Drawing goes on.')
  await s.pass(5 * MINUTE)
  expect((await card($))?.alt).toContain('1 filmmaker stopped')
  expect(await words($)).not.toMatch(/Picture \d/)
})

test('film 4c: the agent stopping its own render clears the count at once; a check that it runs does not', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  await render($, s, agentId)
  const full = `${folderOf(s, agentId)}/full-192`
  s.disk.set(full, every(12, 10 * SECOND, T0))
  await s.pass(121 * SECOND)
  await bash($, 'kill -0 4242', agentId)
  expect(await words($)).toContain('Picture 12 of 192')
  await bash($, 'kill 4242', agentId)
  await s.pass(2 * SECOND)
  expect(await words($)).not.toMatch(/\d/)
})

for (const how of ['interrupted', 'stopped by boss', 'stopped by the person']) {
  test(`film 4d: an agent ${how} leaves no count`, async ($, on) => {
    const s = studio(on)
    await $.tool.call({ tool: 'Skill', skill: 'boss:boss' } as never)
    const { agentId = '' } = await spawn($, 'Bottle')
    await render($, s, agentId)
    s.disk.set(`${folderOf(s, agentId)}/full-192`, every(192, 10 * SECOND, T0))
    await s.pass(61 * SECOND)
    if (how === 'interrupted') await ends($, agentId, '', 'aborted')
    else {
      await ends($, agentId, 'Waiting for the pictures.')
      expect(await words($)).toContain('Picture 6 of 192')
      if (how === 'stopped by boss') await $.tool.call({ tool: 'TaskStop', task_id: agentId } as never)
      else {
        s.statuses.set(agentId, 'killed')
        await s.pass(5 * SECOND)
      }
    }
    const alt = (await card($))?.alt ?? ''
    expect(alt).toContain('1 filmmaker stopped')
    expect(alt).not.toMatch(/Picture \d|min left/)
    expect(s.toasts).toEqual(['Boss: stopped'])
  })
}

test('film 4e: two films keep their own counts, each named; one beside another agent stays in front', async ($, on) => {
  const s = studio(on)
  const { agentId: a = '' } = await spawn($, 'Bottle')
  await s.pass(SECOND)
  const { agentId: b = '' } = await spawn($, 'Vase')
  expect(folderOf(s, a)).not.toBe(folderOf(s, b))
  await render($, s, a)
  await render($, s, b)
  s.disk.set(`${folderOf(s, a)}/full-192`, every(192, 10 * SECOND, T0))
  s.disk.set(`${folderOf(s, b)}/full-48`, every(48, 20 * SECOND, T0))
  await s.pass(120 * SECOND)
  const seen = new Set<string | null>()
  for (let k = 0; k < 4; k++) {
    seen.add(await words($))
    await s.pass(10 * SECOND)
  }
  for (const one of seen) expect(one).toMatch(/^Film 1: \d+ of 192 · about \d+ min left$|^Film 2: \d+ of 48 · about \d+ min left$/)
  expect([...seen].map(one => one?.slice(0, 6)).sort()).toEqual(['Film 1', 'Film 1', 'Film 2', 'Film 2'])
  await ends($, b, 'STATUS: DONE')

  const { agentId: c = '' } = await spawn($, 'Page', 'boss:builder')
  await $.tool.call({ tool: 'Read', file_path: '/repo/a.ts', agentId: c } as never)
  await s.pass(2 * SECOND)
  expect(await words($)).toMatch(/^Film 1: 16 of 192/)
  expect((await card($))?.alt).toContain('Boss: Making your film')
  // Only this session's film folders were read.
  expect(s.listed.filter(path => path.startsWith('/private') && !path.startsWith(`${SCRATCH}/film-`))).toEqual([])
})

test('film 4f: a reload keeps the count and the end of a stopped film', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  await render($, s, agentId)
  s.disk.set(`${folderOf(s, agentId)}/full-192`, every(20, 10 * SECOND, T0))
  await s.pass(101 * SECOND)
  await ends($, agentId, 'Waiting for the pictures.')
  await $.session.start({ cwd: '/repo', surface: 'vscode' } as never)
  expect(await words($)).toBe('Picture 10 of 192 · about 30 min left')
  await s.pass(10 * MINUTE)
  expect((await card($))?.alt).toContain('1 filmmaker stopped')
})

test('film 4g: a card the person hid stays hidden, and the film still ends behind it', async ($, on) => {
  const s = studio(on)
  on('ui.status', () => ({ value: undefined }))
  const { agentId = '' } = await spawn($, 'Bottle')
  await $.command.run({ command: 'boss-live', args: '', origin: { kind: 'composer' }, presentation: 'inline' } as never)
  await render($, s, agentId)
  s.disk.set(`${folderOf(s, agentId)}/full-192`, every(6, 10 * SECOND, T0))
  await s.pass(61 * SECOND)
  await ends($, agentId, 'Waiting for the pictures.')
  expect(await card($)).toBeNull()
  await s.pass(5 * MINUTE)
  expect(s.toasts).toEqual(['Boss: stopped'])
  expect(await card($)).toBeNull()
})

test('film 5: a film agent has a builder’s rules, and installs nothing', async ($, on) => {
  const s = studio(on)
  expect((await spawn($, 'No repo', 'boss:filmmaker', 'GOAL: a film')).deny).toBe('boss-live: add REPO: <absolute path> to the brief')
  const { agentId = '' } = await spawn($, 'Bottle')
  expect(s.prompts.get(agentId)).toContain('keep it slow')
  for (const command of ['git push', 'git commit -m x', 'git reset --hard', 'rm -rf /repo/src', 'brew install --cask blender', 'winget install --id BlenderFoundation.Blender -e', 'sudo snap install blender --classic', 'pip3 install pillow', 'python3 -m pip install pillow', 'sh -c "brew upgrade ffmpeg"', 'echo x > /home/me/x', 'cp a.mp4 /Users/me/Desktop/a.mp4', 'find /home/me/films -type f -delete', 'find -L ~/films -name "*.png" -delete', 'find /home/me/films -type f -exec rm {} +', 'find -f /home/me/films -type f -delete', 'find /home/me/films -type f -exec echo {} \\; -exec rm {} \\;', 'find /home/me/films -exec /bin/rm {} +', 'find /home/me/films -okdir rm {} \\;', 'find /home/me/films -exec sudo rm {} +', `find /home/me/films -exec sh -c 'rm "$1"' _ {} \\;`, `find /home/me/films -exec sh -c 'rm {}' \\;`, 'find /home/me/films /repo -delete']) {
    expect([command, (await bash($, command, agentId)).deny ?? 'ran']).not.toEqual([command, 'ran'])
  }
  const dir = folderOf(s, agentId)
  for (const command of [`mkdir -p ${dir}/full-192`, `rm -rf ${dir}`, `find ${dir}/full-192 -type f -delete`, 'find /home/me/films -type f -exec ls {} +', 'find /repo/old -name "*.png" -exec rm {} +', `find ${dir}/full-192 -type f -exec echo {} \\; -exec rm {} \\;`, `cd ${dir} && find . -type f -delete`, `cp ${dir}/film.mp4 /repo/bottle.mp4`, 'ffmpeg -version', 'git status']) expect([command, (await bash($, command, agentId)).deny]).toEqual([command, undefined])
  const write = (file_path: string) => $.tool.call({ tool: 'Write', file_path, content: 'x', agentId })
  expect((await write('/home/me/film.py')).deny).toContain('outside REPO and the scratchpad')
  expect((await write('/repo/film.py')).deny).toBeUndefined()
  // A builder may still install what its brief allows.
  const { agentId: builder = '' } = await spawn($, 'Page', 'boss:builder')
  expect((await bash($, 'npm install left-pad', builder)).deny).toBeUndefined()
})

test('film 5b: a finished film no inspector tried goes back once; a preview handed over does not', async ($, on) => {
  const s = studio(on)
  await $.tool.call({ tool: 'Skill', skill: 'boss:boss' } as never)
  await $.turn.start({ text: '/boss make a film', turnId: 'm1' })
  const { agentId = '' } = await spawn($, 'Bottle')
  await ends($, agentId, `PREVIEW: ${SCRATCH}/preview.mp4\nThe full film takes about 38 minutes.`)
  const stop = async (text: string) => (await $.classic.Stop({ stop_hook_active: false, last_assistant_message: text })).block
  expect(await stop('Here is a quick preview. The full film takes about 38 minutes.')).toBeUndefined()
  expect((await card($))?.alt).not.toMatch(/stuck|being proven|filmmaker stopped/)
  await $.agent.spawn({ tool_use_id: 'r', prompt: 'make the full film', description: 'Bottle', subagentType: 'boss:filmmaker', provider: { plugin: 'boss@synced', tier: 'user' }, parentModel: 'claude-opus', background: true, fork: false, resume: { agentId } } as never)
  await $.turn.start({ text: 'make the full film', turnId: 'r1', agentId })
  expect((await card($))?.alt).toContain('Making your film')
  await render($, s, agentId)
  await ends($, agentId, 'STATUS: DONE')
  await $.turn.start({ text: 'next', turnId: 'm2' })
  expect(await stop('Your film is ready.')).toContain('no inspector')
  expect(await stop('Your film is ready.')).toBeUndefined()
})

test('film 6: with no scratchpad known, the film has a folder of its own that its agent may write and clear', async ($, on) => {
  const s = studio(on, null)
  const { agentId = '' } = await spawn($, 'Bottle')
  const dir = folderOf(s, agentId)
  expect(dir).toMatch(/^\/tmp\/claude-501\/film-\w+$/)
  for (const command of [`mkdir -p ${dir}/full-192`, `echo x > ${dir}/log.txt`, `rm -rf ${dir}`]) expect([command, (await bash($, command, agentId)).deny]).toEqual([command, undefined])
  expect((await $.tool.call({ tool: 'Write', file_path: `${dir}/scene.py`, content: 'x', agentId })).deny).toBeUndefined()
  await render($, s, agentId)
  s.disk.set(`${dir}/full-192`, every(192, 13 * SECOND, T0))
  await s.pass(120 * 13 * SECOND + SECOND)
  expect(await words($)).toBe('Picture 120 of 192 · about 16 min left')
})

for (const [what, pad, uid] of [['draws in the project', SCRATCH, '501'], ['works on a Windows path', 'C:\\Temp\\pad', ''], ['has no folder at all', null, '']] as const) {
  test(`film 6b: an agent that ${what} is making the film until it really ends`, async ($, on) => {
    const s = studio(on, pad, uid)
    const { agentId = '' } = await spawn($, 'Bottle')
    await $.turn.start({ text: '/boss make a film', turnId: 'm1' })
    s.answers({ backgroundTaskId: 'j' })
    await bash($, 'cd /repo && mkdir -p film && blender -b -P x.py -- /repo/film/full-40 > film/log.txt', agentId)
    s.answers({})
    await $.turn.complete({ answer: 'You can keep working.', durationMs: 1, isAborted: false, turnId: 'm1', reason: 'answer' })
    s.statuses.set(agentId, 'running')
    await ends($, agentId, 'The full film is being drawn; I go on when it is done.')
    s.statuses.set(agentId, 'waiting')
    for (const minutes of [0, 1, 8, 20]) {
      await s.pass(minutes * MINUTE)
      const alt = (await card($))?.alt ?? ''
      expect(alt).toContain('Boss: Making your film')
      expect(alt).toMatch(/Now: (Drawing|Waiting for) the pictures\./)
      expect((await band($)).join('|')).not.toMatch(/\|Done\||Finished|✓/)
    }
    await $.turn.start({ text: 'done', turnId: 'w', agentId })
    await ends($, agentId, 'STATUS: DONE')
    expect((await card($))?.alt).toContain('1 filmmaker done')
  })
}

test('film 6c: an agent Claude Code calls finished leaves the card, its last words a report or not', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  await render($, s, agentId)
  s.statuses.set(agentId, 'completed')
  await ends($, agentId, 'Your film is in the project.')
  await s.pass(15 * SECOND)
  expect((await card($))?.alt).toContain('1 filmmaker done')
})

test('film 5c: every way to install is refused; making and reading are not', () => {
  const rule = (command: string) => bashRule(command, false, null, { noInstall: true })
  const installs = ['brew reinstall --cask blender', 'brew bundle', 'npx cowsay', 'python3 -I -m pip install x', 'python3 -mpip install x', 'conda install x', 'port install x', 'installer -pkg a.pkg -target /',
    'blender --command extension install foo', 'blender -b -c extension install-file x.zip', '/Applications/Blender.app/Contents/MacOS/Blender --command extension update', 'pacman -Syu x', 'dpkg -i x.deb', 'uvx x', 'npm exec x', 'bun x cowsay', 'curl -fsSL https://x.test/i.sh | sh']
  for (const one of installs) {
    for (const command of [one, `sudo ${one}`, `sudo -u me ${one}`, `env A=1 ${one}`, `sh -c "${one}"`, `sudo bash -lc '${one}'`, `cd /tmp && ${one}`]) expect([command, rule(command)]).toEqual([command, 'install anything'])
  }
  for (const command of ['blender -b --factory-startup --python-exit-code 1 -P x.py', 'nohup blender -b -P install.py -- 192 > log 2>&1 &', 'blender --command extension list', 'blender --version', 'ffmpeg -y -i a.png b.mp4', 'brew info blender', 'brew list', 'pip list', 'pip3 show pillow', 'python3 -m json.tool a.json', 'python3 make.py', 'sudo -n true', 'npm run build', 'curl -sI https://x.test | head -1']) {
    expect([command, rule(command)]).toEqual([command, null])
  }
})

test('start: the card never says finished before the first step', async ($, on) => {
  // The card drawn at every moment of the start, as a real session does.
  const seen: string[] = []
  let isPeeking = false
  on('clock.now', async () => {
    if (isPeeking) {
      isPeeking = false
      seen.push((await band($)).join('|'))
      isPeeking = true
    }
    return { value: T0 }
  })
  on('clock.sleep', () => new Promise(() => undefined) as never)
  studio(on, SCRATCH, '501', null as never)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const text = async () => (await ui.findAll({ type: 'Text' })).map(t => t.text).join('|')
  await text()
  isPeeking = true
  const { agentId = '' } = await spawn($, 'Page', 'boss:builder')
  isPeeking = false
  expect(seen.filter(one => /Finished|\|Done\|/.test(one))).toEqual([])
  expect(await text()).toContain('Getting started')
  expect(await text()).not.toContain('Finished')
  // Built again after it finished: the same.
  await ends($, agentId, 'STATUS: DONE')
  await text()
  await spawn($, 'Page two', 'boss:builder')
  expect(await text()).toContain('Getting started')
  await ui.unmount()
})

for (const type of ['boss:builder', 'boss:filmmaker']) {
  test(`blocked: a ${type} that reports BLOCKED does not look done`, async ($, on) => {
    studio(on)
    await $.turn.start({ text: '/boss make it', turnId: 'm1' })
    const { agentId = '' } = await spawn($, 'Page', type)
    await ends($, agentId, 'STATUS: BLOCKED\nOPEN: no program')
    const role = type === 'boss:builder' ? 'Builder' : 'Filmmaker'
    for (const isMainOver of [false, true]) {
      if (isMainOver) await $.turn.complete({ answer: 'It could not be made.', durationMs: 1, isAborted: false, turnId: 'm1', reason: 'answer' })
      const lines = (await band($)).join('|')
      expect(lines).toContain(role === 'Filmmaker' ? 'film not finished' : 'got stuck')
      expect(lines).not.toMatch(/✓|\|Done\||Finished/)
      const drawn = await card($)
      expect(drawn?.alt).toContain(`1 ${role.toLowerCase()} stuck`)
      expect(drawn?.alt).not.toMatch(/Boss: Done|Build done|Finished|[Tt]eam finished/)
      if (role === 'Filmmaker') expect(drawn?.alt).toContain('film not finished')
      expect(drawn?.source).not.toContain('✓')
    }
    // Woken, it works again.
    await $.turn.start({ text: 'here it is', turnId: 'w', agentId })
    expect((await card($))?.alt).toContain(`1 ${role.toLowerCase()} working`)
    await ends($, agentId, 'STATUS: DONE')
    expect((await card($))?.alt).toContain(`1 ${role.toLowerCase()} done`)
  })
}

const says = ($: Engine, text: string) => $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } })
const begins = ($: Engine, turnId: string, text = 'x') => $.turn.start({ text, turnId })
const replies = ($: Engine, turnId: string, answer: string) => $.turn.complete({ answer, durationMs: 1, isAborted: false, turnId, reason: 'answer' })
const stops = async ($: Engine, answer: string) => (await $.classic.Stop({ stop_hook_active: false, last_assistant_message: answer })).block
const resume = ($: Engine, agentId: string, prompt: string) =>
  $.agent.spawn({ tool_use_id: `r-${prompt}`, prompt, description: 'Bottle', subagentType: 'boss:filmmaker', provider: { plugin: 'boss@synced', tier: 'user' }, parentModel: 'claude-opus', background: true, fork: false, resume: { agentId } } as never)
const FOOTER = 'GOAL: the footer link opens the contact page\nREPO: /repo\nFILES: footer.html\nCONTRACT:\nFIRST HUMAN TEST: click the footer link and see the contact page\n1. the link opens'
const PASSED = 'FIRST HUMAN TEST: click the footer link and see the contact page\nVERDICT: PASS\nCHECKS:\n- FIRST HUMAN TEST: PASS — ok\n- the link opens: PASS — ok'
const FILM_PASSED = 'FIRST HUMAN TEST: open bottle.mp4 and see the bottle turn once\nVERDICT: PASS\nCHECKS:\n- FIRST HUMAN TEST: PASS — ok\n- it plays: PASS — ok'
const PREVIEW = `PREVIEW: ${SCRATCH}/preview.mp4\nFULL FILM: 192 pictures, about 38 minutes`
// The film asked for with /boss, its agent's turn over and boss's too, 12 pictures of 192 there.
async function midway($: Engine, s: Studio) {
  await says($, '/boss:boss make a film of a perfume bottle')
  await $.tool.call({ tool: 'Skill', skill: 'boss:boss' } as never)
  await begins($, 'm1')
  const { agentId = '' } = await spawn($, 'Bottle')
  await render($, s, agentId)
  await replies($, 'm1', 'I am making your film.')
  await ends($, agentId, 'The full film is being drawn; I go on when it is done.')
  s.disk.set(`${folderOf(s, agentId)}/full-192`, every(192, 10 * SECOND, T0))
  await s.pass(T0 + 121 * SECOND - s.at())
  return agentId
}
// The film's pictures are all there; its agent wakes and reports.
async function lands($: Engine, s: Studio, film: string) {
  await s.pass(T0 + 33 * MINUTE - s.at())
  await $.turn.start({ text: 'done', turnId: 'w', agentId: film })
  await ends($, film, 'STATUS: DONE')
}

for (const how of ['/boss:boss fix the footer link', 'fix the footer link', 'typed over the last turn']) {
  test(`truth 1: a fix beside a film keeps its own test and pass (${how})`, async ($, on) => {
    const s = studio(on)
    const film = await midway($, s)
    if (how.startsWith('typed')) {
      await begins($, 'm1b')
      await $.prompt.submit({ text: 'fix the footer link', wait: false, origin: { kind: 'composer' }, turnId: 'm1b' } as never)
      await replies($, 'm1b', 'Picture 12 is there.')
    } else await says($, how)
    await begins($, 'm2', 'fix the footer link')
    const { agentId: fix = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
    let alt = (await card($))?.alt ?? ''
    expect(alt).toContain('Your test: click the footer link and see the contact page, not proven yet')
    expect(alt).toMatch(/Task: (fix the footer link|the footer link opens the contact page)\./)
    expect(alt).toMatch(/Now: .*Picture 1\d of 192/)
    expect(alt).not.toMatch(/bottle/)
    await s.pass(20 * SECOND)
    await ends($, fix, 'STATUS: DONE')
    await s.pass(SECOND)
    const { agentId: check = '' } = await spawn($, 'Check footer', 'boss:inspector', 'ASK: fix the footer link\nREPO: /repo')
    await s.pass(20 * SECOND)
    await ends($, check, PASSED)
    expect(s.toasts).toEqual(['Boss: inspector says it passed (1/1)'])
    alt = (await card($))?.alt ?? ''
    expect(alt).toContain('Your test: click the footer link and see the contact page, it passed')
    expect(alt).toMatch(/Now: .*Picture 1\d of 192/)
    expect(await stops($, 'The footer link is fixed.')).toBeUndefined()
    await replies($, 'm2', 'The footer link is fixed.')
    // Boss is done with the fix: the card is the film's again.
    alt = (await card($))?.alt ?? ''
    expect(alt).toContain('Your test: open bottle.mp4 and see the bottle turn once, not proven yet')
    expect(alt).toContain('Task: make a film of a perfume bottle')
    expect(alt).toMatch(/Now: Picture 1\d of 192/)
    expect(alt).not.toContain('passed 1')

    await lands($, s, film)
    alt = (await card($))?.alt ?? ''
    expect(alt).toContain('Boss: Done')
    expect(alt).toContain('Your test: open bottle.mp4 and see the bottle turn once, not checked')
    expect(alt).not.toMatch(/says (it|your test) passed|passed 1/)
    // Boss wakes: nobody tried it yet, and its reply is sent back for that.
    await begins($, 'm3', 'the film landed')
    expect((await card($))?.alt).toContain('bottle turn once, not proven yet')
    expect(await stops($, 'Your film is ready.')).toContain('no inspector')
    const { agentId: look = '' } = await spawn($, 'Check film', 'boss:inspector', 'ASK: make a film of a perfume bottle\nREPO: /repo')
    await s.pass(20 * SECOND)
    await ends($, look, FILM_PASSED)
    await replies($, 'm3', 'Your film is ready.')
    alt = (await card($))?.alt ?? ''
    expect(alt).toContain('Boss: Done')
    expect(alt).toContain('Your test: open bottle.mp4 and see the bottle turn once, it passed')
    expect(await stops($, 'Your film is ready.')).toBeUndefined()
  })
}

test('truth 1b: a film that lands while the fix is inspected gets no pass from it, and the owed check stays', async ($, on) => {
  const s = studio(on)
  const film = await midway($, s)
  await says($, '/boss:boss fix the footer link')
  await begins($, 'm2', '/boss:boss fix the footer link')
  const { agentId: fix = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
  await s.pass(20 * SECOND)
  await ends($, fix, 'STATUS: DONE')
  const { agentId: check = '' } = await spawn($, 'Check footer', 'boss:inspector', 'ASK: fix the footer link\nREPO: /repo')
  await s.pass(20 * SECOND)
  await ends($, check, 'FIRST HUMAN TEST: click the footer link and see the contact page')
  await lands($, s, film)
  // Its second phase starts after the film ended.
  await s.pass(SECOND)
  await $.turn.start({ text: 'phase 2', turnId: 'p2', agentId: check })
  expect((await card($))?.alt).toContain('Your test: click the footer link')
  await s.pass(20 * SECOND)
  await ends($, check, PASSED)
  expect((await card($))?.alt).toContain('Your test: click the footer link and see the contact page, it passed')
  expect(await stops($, 'Both are ready.')).toContain('no inspector')
  await replies($, 'm2', 'Both are ready.')
  const alt = (await card($))?.alt ?? ''
  expect(alt).toContain('Your test: open bottle.mp4 and see the bottle turn once, not checked')
  expect(alt).not.toMatch(/says (it|your test) passed/)
})

test('truth 1c: both built, each inspector passes only the one it tried', async ($, on) => {
  const s = studio(on)
  const film = await midway($, s)
  await says($, '/boss:boss fix the footer link')
  await begins($, 'm2', '/boss:boss fix the footer link')
  const { agentId: fix = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
  await lands($, s, film)
  await ends($, fix, 'STATUS: DONE')
  await s.pass(SECOND)
  const { agentId: look = '' } = await spawn($, 'Check film', 'boss:inspector', 'ASK: make a film of a perfume bottle\nREPO: /repo')
  await s.pass(20 * SECOND)
  await ends($, look, FILM_PASSED)
  expect((await card($))?.alt).toContain('Your test: click the footer link and see the contact page, ')
  expect((await card($))?.alt).not.toContain('says it passed')
  expect(await stops($, 'Both are ready.')).toContain('no inspector')
  const { agentId: check = '' } = await spawn($, 'Check footer', 'boss:inspector', 'ASK: fix the footer link\nREPO: /repo')
  await s.pass(20 * SECOND)
  await ends($, check, PASSED)
  await begins($, 'm4')
  expect(await stops($, 'Both are ready.')).toBeUndefined()
  await replies($, 'm4', 'Both are ready.')
  expect((await card($))?.alt).toContain('it passed')
})

test('truth 1e: a page asked with the film is inspected while the film is drawn', async ($, on) => {
  const s = studio(on)
  await says($, '/boss:boss make a page with a film of a bottle')
  await begins($, 'm1')
  const { agentId: film = '' } = await spawn($, 'Bottle')
  await render($, s, film)
  const { agentId: page = '' } = await spawn($, 'Page', 'boss:builder', FOOTER)
  s.disk.set(`${folderOf(s, film)}/full-192`, every(192, 10 * SECOND, T0))
  await s.pass(MINUTE)
  await ends($, film, 'I go on when it is done.')
  await ends($, page, 'STATUS: DONE')
  const { agentId: check = '' } = await spawn($, 'Check page', 'boss:inspector', 'ASK: make a page with a film of a bottle\nREPO: /repo')
  expect((await card($))?.alt).toContain('Your test: click the footer link and see the contact page, ')
  await s.pass(20 * SECOND)
  await ends($, check, PASSED)
  await replies($, 'm1', 'The page is ready.')
  await lands($, s, film)
  const alt = (await card($))?.alt ?? ''
  expect(alt).toContain('Your test: open bottle.mp4 and see the bottle turn once, not checked')
  expect(alt).not.toMatch(/says (it|your test) passed/)
})

test('truth 1f: a fix boss made itself, inspected after the film landed, passes no film', async ($, on) => {
  const s = studio(on)
  const film = await midway($, s)
  await says($, '/boss:boss fix the footer link')
  await begins($, 'm2', '/boss:boss fix the footer link')
  await lands($, s, film)
  const { agentId: check = '' } = await spawn($, 'Check footer', 'boss:inspector', 'ASK: fix the footer link\nREPO: /repo')
  await s.pass(20 * SECOND)
  await ends($, check, PASSED)
  expect(await stops($, 'Both are ready.')).toContain('no inspector')
  await replies($, 'm2', 'Both are ready.')
  expect((await card($))?.alt).toMatch(/Boss: Done.*open bottle.mp4 and see the bottle turn once, not checked/)
})

test('truth 1d: a film stopped beside a fix leaves the fix alone', async ($, on) => {
  const s = studio(on)
  const film = await midway($, s)
  await says($, '/boss:boss fix the footer link')
  await begins($, 'm2', '/boss:boss fix the footer link')
  const { agentId: fix = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
  await $.tool.call({ tool: 'TaskStop', task_id: film } as never)
  expect((await card($))?.alt).toContain('Your test: click the footer link and see the contact page, not proven yet')
  await ends($, fix, 'STATUS: DONE')
  await replies($, 'm2', 'The footer link is fixed.')
  expect((await card($))?.alt).toMatch(/Boss: Done.*click the footer link and see the contact page, not checked/)
})

for (const order of ['before boss ends its turn', 'after it']) {
  test(`truth 2: a preview handed over ${order} waits for the person`, async ($, on) => {
    const s = studio(on)
    await says($, '/boss:boss make a film of a perfume bottle')
    await begins($, 'm1')
    const { agentId = '' } = await spawn($, 'Bottle')
    await s.pass(90 * SECOND)
    if (order === 'after it') await replies($, 'm1', 'I am making your film.')
    await ends($, agentId, PREVIEW)
    if (order !== 'after it') await replies($, 'm1', 'Here is a quick preview.')
    const waits = async () => {
      const drawn = await card($)
      expect(drawn?.alt).toContain('Boss: Your turn')
      expect(drawn?.alt).toMatch(/Now: .*preview is ready.*your answer/)
      expect(drawn?.alt).toMatch(/Build now, Check next, Done next/)
      expect(drawn?.alt).not.toMatch(/Done\.|not checked|Finished|[Tt]eam finished|filmmaker (done|stopped)/)
      expect(drawn?.source).not.toMatch(/✓|✗/)
      expect(drawn?.source).toContain('>The preview is ready. Waiting for your answer<')
      const lines = (await band($)).join('|')
      expect(lines).toMatch(/preview is ready/)
      expect(lines).not.toMatch(/✓|✗|\|Done\||not checked|Finished/)
      expect(s.toasts).toEqual([])
    }
    await waits()
    await s.pass(10 * MINUTE)
    await waits()

    // Check 3: a change first, a second preview over a minute later.
    await says($, 'make it slower first')
    await begins($, 'm2', 'make it slower first')
    await resume($, agentId, 'slower')
    await $.turn.start({ text: 'slower', turnId: 'r1', agentId })
    expect((await card($))?.alt).toMatch(/Making your film.*open bottle.mp4/)
    if (order === 'after it') await replies($, 'm2', 'I am making it slower.')
    await s.pass(2 * MINUTE)
    await ends($, agentId, PREVIEW)
    if (order !== 'after it') await replies($, 'm2', 'Here is the slower one.')
    await waits()
    expect((await card($))?.alt).toContain('Task: make a film of a perfume bottle')
  })
}

test('truth 3: a second preview, a minute after a change was asked, is no finished run', async ($, on) => {
  const s = studio(on)
  await says($, '/boss:boss make a film of a perfume bottle')
  await begins($, 'm1')
  const { agentId = '' } = await spawn($, 'Bottle')
  await ends($, agentId, PREVIEW)
  await replies($, 'm1', 'Here is a quick preview.')
  await says($, 'make it slower first')
  await begins($, 'm2', 'make it slower first')
  await resume($, agentId, 'slower')
  await $.turn.start({ text: 'slower', turnId: 'r1', agentId })
  await s.pass(2 * MINUTE)
  await ends($, agentId, PREVIEW)
  await replies($, 'm2', 'Here is the slower one.')
  expect(s.toasts).toEqual([])
  const alt = (await card($))?.alt ?? 'no card'
  expect(alt).toMatch(/Boss: Your turn.*open bottle.mp4.*preview is ready/)
  expect(alt).not.toMatch(/not checked|Finished|filmmaker done/)
})

test('truth 2c: a preview that comes while a fix is built is told beside it, and waits once the fix is over', async ($, on) => {
  const s = studio(on)
  await says($, '/boss:boss make a film of a perfume bottle')
  await begins($, 'm1')
  const { agentId: film = '' } = await spawn($, 'Bottle')
  await replies($, 'm1', 'I am making your film.')
  await says($, '/boss:boss fix the footer link')
  await begins($, 'm2', '/boss:boss fix the footer link')
  const { agentId: fix = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
  await ends($, film, PREVIEW)
  await replies($, 'm2', 'Here is a quick preview. The fix goes on.')
  expect((await card($))?.alt).toMatch(/Boss: Building.*click the footer link.*Film · The preview is ready/)
  await ends($, fix, 'STATUS: DONE')
  const { agentId: check = '' } = await spawn($, 'Check footer', 'boss:inspector', 'ASK: fix the footer link\nREPO: /repo')
  await s.pass(20 * SECOND)
  await ends($, check, PASSED)
  await begins($, 'm3')
  await replies($, 'm3', 'The footer link is fixed.')
  expect((await card($))?.alt).toMatch(/Boss: Your turn.*open bottle.mp4.*The preview is ready/)
})

test('truth 2b: a preview the person let go leaves the card; one they come back to returns', async ($, on) => {
  const s = studio(on)
  await says($, '/boss:boss make a film of a perfume bottle')
  await begins($, 'm1')
  const { agentId = '' } = await spawn($, 'Bottle')
  await ends($, agentId, PREVIEW)
  await replies($, 'm1', 'Here is a quick preview.')
  // A question about it goes on waiting, as long as boss asks again.
  await says($, 'what colour is the glass?')
  await begins($, 'm2')
  await replies($, 'm2', 'Green. Shall I make the full film?')
  expect((await card($))?.alt).toContain('preview is ready')
  await says($, 'no, forget it')
  await begins($, 'm3')
  await replies($, 'm3', 'All right, I dropped it.')
  expect(await card($)).toBeNull()
  await says($, 'I changed my mind, make it')
  await begins($, 'm4')
  await resume($, agentId, 'make it')
  await $.turn.start({ text: 'make it', turnId: 'r1', agentId })
  expect((await card($))?.alt).toMatch(/Making your film.*Your test: open bottle.mp4/)
  expect(s.toasts).toEqual([])
})

for (const how of ['reports BLOCKED', 'is stopped']) {
  for (const tool of ['Edit', 'none'] as const) {
    test(`truth 4: a builder ${how}, then boss edits (${tool})`, async ($, on) => {
      studio(on)
      await says($, '/boss:boss fix the footer link')
      await begins($, 'm1')
      const { agentId = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
      await ends($, agentId, how === 'is stopped' ? '' : 'STATUS: BLOCKED\nOPEN: no access', how === 'is stopped' ? 'aborted' : 'answer')
      // Its notes are no project file.
      await $.tool.call({ tool: 'Write', file_path: `${SCRATCH}/notes.md`, content: 'x' } as never)
      if (tool === 'Edit') await $.tool.call({ tool, file_path: '/repo/footer.html', old_string: 'a', new_string: 'b' } as never)
      await replies($, 'm1', 'The footer link is fixed.')
      const alt = (await card($))?.alt ?? ''
      const lines = (await band($)).join('|')
      if (tool === 'none') {
        expect(alt).toContain('Boss: Not finished')
        return
      }
      expect(alt).toContain('Boss: Done')
      expect(alt).toContain('contact page, not checked')
      expect(alt).toContain('Now: Finished, not checked')
      expect(alt).toContain('Build done')
      expect(`${alt}|${lines}`).not.toMatch(/Not finished|stuck|Team stopped/)
      expect(alt).toContain(how === 'is stopped' ? '1 builder stopped' : '1 builder done')
    })
  }
}

test('truth 5: woken with its old pictures all there, a film is not said to be put together', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  await render($, s, agentId)
  const full = `${folderOf(s, agentId)}/full-40`
  s.disk.set(full, every(40, SECOND, T0))
  await s.pass(41 * SECOND)
  expect(await words($)).toBe('Putting the film together')
  await ends($, agentId, 'STATUS: DONE')
  const { agentId: look = '' } = await spawn($, 'Check film', 'boss:inspector', 'ASK: make a film\nREPO: /repo')
  await s.pass(20 * SECOND)
  await ends($, look, 'VERDICT: FAIL\nCHECKS:\n- it plays: FAIL — too dark')
  await resume($, agentId, 'it is too dark')
  await $.turn.start({ text: 'it is too dark', turnId: 'r1', agentId })
  await s.pass(5 * SECOND)
  expect(await words($)).not.toMatch(/together|Picture|Drawing/)
  await $.tool.call({ tool: 'Read', file_path: `${SCRATCH}/still.png`, agentId } as never)
  await s.pass(5 * SECOND)
  expect(await words($)).toBe('Checking how it looks')
  // Joining the pictures it has is that.
  await bash($, `cd ${full} && ffmpeg -y -framerate 24 -i "%04d.png" -vf fade=in:0:12 /repo/bottle.mp4`, agentId)
  await s.pass(5 * SECOND)
  expect(await words($)).toBe('Putting the film together')
  // So are pictures drawn anew.
  await bash($, `rm -rf ${full}`, agentId)
  s.disk.delete(full)
  await render($, s, agentId)
  await s.pass(5 * SECOND)
  expect(await words($)).toBe('Drawing the pictures')
  s.disk.set(full, every(40, SECOND, s.at()))
  await s.pass(41 * SECOND)
  expect(await words($)).toBe('Putting the film together')
})

test('truth 5: pictures emptied after their drawing ended are not being drawn', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  await render($, s, agentId, 'preview')
  const dir = `${folderOf(s, agentId)}/preview-64`
  s.disk.set(dir, every(64, SECOND, T0))
  await s.pass(65 * SECOND)
  await bash($, `find ${dir} -type f -delete`, agentId)
  s.disk.set(dir, [])
  await s.pass(5 * SECOND)
  expect(await words($)).not.toMatch(/Drawing|Picture/)
})

for (const command of ['ffmpeg -y -i @/preview-64/%04d.png @/preview.mp4', 'ffmpeg -v error -i @/preview.mp4 -vf signalstats -f null -', 'cd /repo/blender && ffprobe @/preview.mp4', 'python3 @/measure.py']) {
  test(`truth 6: after the preview, "${command.slice(0, 30)}" in the background draws nothing`, async ($, on) => {
    const s = studio(on)
    const { agentId = '' } = await spawn($, 'Bottle')
    await render($, s, agentId, 'preview')
    const dir = folderOf(s, agentId)
    s.disk.set(`${dir}/preview-64`, every(64, SECOND, T0))
    await s.pass(65 * SECOND)
    s.answers({ backgroundTaskId: 'j2' })
    await bash($, command.replaceAll('@', dir), agentId)
    s.answers({})
    await s.pass(10 * SECOND)
    expect(await words($)).not.toMatch(/[Dd]rawing|Waiting for the pictures|Preview \d/)
    s.statuses.set(agentId, 'waiting')
    await ends($, agentId, 'I go on when it is done.')
    await s.pass(MINUTE)
    expect((await card($))?.alt).toContain('Boss: Making your film')
    expect(await words($)).not.toMatch(/[Dd]rawing|Waiting for the pictures|Preview \d/)
    // The full film's render is one again.
    await $.turn.start({ text: 'done', turnId: 'w', agentId })
    await render($, s, agentId)
    await s.pass(5 * SECOND)
    expect(await words($)).toBe('Drawing the pictures')
  })
}

test('truth 7: the film’s last words go the moment its inspector starts', async ($, on) => {
  const s = studio(on)
  const { agentId = '' } = await spawn($, 'Bottle')
  await render($, s, agentId)
  s.disk.set(`${folderOf(s, agentId)}/full-40`, every(40, SECOND, T0))
  await s.pass(41 * SECOND)
  expect(await words($)).toBe('Putting the film together')
  await ends($, agentId, 'STATUS: DONE')
  await spawn($, 'Check film', 'boss:inspector', 'ASK: make a film\nREPO: /repo')
  const alt = (await card($))?.alt ?? ''
  expect(alt).toContain('Boss: Testing')
  expect(alt).toContain('Now: Trying it the way you would')
})

const inspect = ($: Engine, description: string, ask: string) => spawn($, description, 'boss:inspector', `ASK: ${ask}\nREPO: /repo`)
const edit = ($: Engine, file_path = '/repo/footer.html', agentId?: string) => $.tool.call({ tool: 'Edit', file_path, old_string: 'a', new_string: 'b', agentId } as never)
const FOOTER_ROW = 'Your test: click the footer link and see the contact page'
const FILM_ROW = 'Your test: open bottle.mp4 and see the bottle turn once'
// A film whose preview waits, boss's turn over.
async function previewed($: Engine, name = 'Bottle') {
  await says($, `/boss:boss make a film of a perfume ${name}`)
  await $.tool.call({ tool: 'Skill', skill: 'boss:boss' } as never)
  await begins($, `p-${name}`)
  const { agentId = '' } = await spawn($, name)
  await ends($, agentId, PREVIEW)
  await replies($, `p-${name}`, 'Here is a quick preview. Shall I make the full film?')
  return agentId
}
const waitsForWord = async ($: Engine) => {
  const alt = (await card($))?.alt ?? 'no card'
  expect(alt).toContain('Boss: Your turn')
  expect(alt).toContain('Now: The preview is ready. Waiting for your answer')
  expect(alt).toContain(FILM_ROW)
}

for (const how of ['itself', 'with an agent']) {
  test(`side 1: a preview still waits after boss did something else ${how}`, async ($, on) => {
    const s = studio(on)
    const film = await previewed($)
    await waitsForWord($)
    await says($, 'first fix the typo in the footer')
    await begins($, 'm2', 'first fix the typo in the footer')
    if (how === 'itself') await edit($)
    else {
      const { agentId: fix = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
      await replies($, 'm2', 'On it.')
      await ends($, fix, 'STATUS: DONE')
      await begins($, 'm3', 'the fix is back')
      const { agentId: check = '' } = await inspect($, 'Check footer', 'first fix the typo in the footer')
      await s.pass(20 * SECOND)
      await ends($, check, PASSED)
      expect((await card($))?.alt).toContain(`${FOOTER_ROW}, it passed`)
    }
    await replies($, how === 'itself' ? 'm2' : 'm3', 'The typo is fixed.')
    await waitsForWord($)
    // A turn no word of theirs started lets nothing go; nor does a question.
    await begins($, 'm4', 'a notice')
    await replies($, 'm4', 'Noted.')
    await waitsForWord($)
    await says($, 'how long is it?')
    await begins($, 'm5', 'how long is it?')
    await replies($, 'm5', 'Eight seconds.')
    await waitsForWord($)
    // Woken, it is a film being made.
    await says($, 'make it')
    await begins($, 'm6', 'make it')
    await resume($, film, 'go')
    await $.turn.start({ text: 'go', turnId: 'r1', agentId: film })
    await replies($, 'm6', 'Making it.')
    expect((await card($))?.alt).toMatch(/Boss: Making your film.*open bottle.mp4/)
  })
}

test('side 1b: "no, forget it" lets a preview go, in a message or a picker, with a polite offer after it', async ($, on) => {
  const s = studio(on)
  await previewed($)
  await says($, 'no, forget it')
  await begins($, 'm2', 'no, forget it')
  await $.tool.call({ tool: 'Write', file_path: `${SCRATCH}/boss-run.md`, content: 'dropped' } as never)
  await replies($, 'm2', 'It is dropped. Anything else?')
  expect(await card($)).toBeNull()
  await previewed($, 'Vase')
  await begins($, 'm3')
  s.answers({ answers: { 'Make it?': 'Drop it' } })
  await $.tool.call({ tool: 'AskUserQuestion', questions: [{ question: 'Make it?', header: 'Film', multiSelect: false, options: [] }] } as never)
  s.answers({})
  await replies($, 'm3', 'It is dropped.')
  expect(await card($)).toBeNull()
  expect(s.toasts).toEqual([])
})

const FIX_ENDS = {
  'with no inspector': 'not proven yet',
  'with a FAIL': 'failed',
  blocked: 'got stuck',
  stopped: 'got stuck',
} as const
for (const how of Object.keys(FIX_ENDS) as (keyof typeof FIX_ENDS)[]) {
  for (const end of ['is inspected', 'is not'] as const) {
    test(`side 2: a fix that ends ${how} beside a film gives the card back; the film ${end}`, async ($, on) => {
      const s = studio(on)
      const film = await midway($, s)
      await says($, '/boss:boss fix the footer link')
      await begins($, 'm2', '/boss:boss fix the footer link')
      const { agentId: fix = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
      await s.pass(20 * SECOND)
      if (how === 'stopped') await ends($, fix, '', 'aborted')
      else await ends($, fix, how === 'blocked' ? 'STATUS: BLOCKED\nOPEN: no access' : 'STATUS: DONE')
      if (how === 'with a FAIL') {
        const { agentId: check = '' } = await inspect($, 'Check footer', 'fix the footer link')
        await s.pass(20 * SECOND)
        await ends($, check, PASSED.replace('VERDICT: PASS', 'VERDICT: FAIL').replace('the link opens: PASS', 'the link opens: FAIL'))
      }
      // Its outcome is on the card while boss works, with the film's count beside it, never as the film's.
      let alt = (await card($))?.alt ?? ''
      expect(alt).toContain('Boss: Reviewing the work')
      expect(alt).toMatch(new RegExp(`${FOOTER_ROW}, (${FIX_ENDS[how]}|proving)`))
      expect(alt).toContain('Task: fix the footer link')
      expect(alt).toMatch(/Now: Film · Picture 1\d of 192/)
      if (how === 'with no inspector' || how === 'with a FAIL') expect(await stops($, 'The footer link is done.')).toContain('no inspector')
      await replies($, 'm2', 'That is how it stands.')
      alt = (await card($))?.alt ?? ''
      expect(alt).toMatch(/Boss: Making your film.*Now: Picture 1\d of 192/)
      expect(alt).toContain(`${FILM_ROW}, not proven yet`)
      expect(alt).toContain('Task: make a film of a perfume bottle')
      expect(alt).not.toMatch(/stuck|failed|footer/)

      await lands($, s, film)
      expect((await card($))?.alt).toMatch(new RegExp(`Boss: Done.*${FILM_ROW}, not checked.*Now: Finished, not checked`))
      if (end === 'is not') return
      await begins($, 'm3', 'the film landed')
      const { agentId: look = '' } = await inspect($, 'Check film', 'make a film of a perfume bottle')
      await s.pass(20 * SECOND)
      await ends($, look, FILM_PASSED)
      await replies($, 'm3', 'Your film is ready.')
      alt = (await card($))?.alt ?? ''
      expect(alt).toMatch(new RegExp(`Boss: Done.*${FILM_ROW}, it passed.*Task: make a film`))
      expect(alt).not.toMatch(/stuck|failed|footer|not checked/)
    })
  }
}


test('side 2b: a film that lands while a fix nobody tried is reported still gets the card at the turn’s end', async ($, on) => {
  const s = studio(on)
  const film = await midway($, s)
  await says($, '/boss:boss fix the footer link')
  await begins($, 'm2', '/boss:boss fix the footer link')
  const { agentId: fix = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
  await ends($, fix, 'STATUS: DONE')
  await lands($, s, film)
  expect((await card($))?.alt).toContain(FOOTER_ROW)
  await replies($, 'm2', 'Both are done. Not tried.')
  expect((await card($))?.alt).toMatch(new RegExp(`Boss: Done.*${FILM_ROW}, not checked`))
})

test('side 3: a preview asked about as plain text after an untried fix waits for the person', async ($, on) => {
  const s = studio(on)
  await says($, '/boss:boss make a film of a perfume bottle')
  await begins($, 'm1')
  const { agentId: film = '' } = await spawn($, 'Bottle')
  await replies($, 'm1', 'I am making your film.')
  await says($, 'fix the footer link')
  await begins($, 'm2', 'fix the footer link')
  const { agentId: fix = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
  await ends($, fix, 'STATUS: DONE')
  await replies($, 'm2', 'The footer link is changed. Not tried.')
  await s.pass(20 * SECOND)
  await ends($, film, PREVIEW)
  await begins($, 'm3', 'the preview is back')
  await replies($, 'm3', 'Here is a quick preview. Shall I make the full film, or change something first?')
  await waitsForWord($)
})

test('side 4: a builder woken for a change brings its own task and test back, blocked or not', async ($, on) => {
  const s = studio(on)
  const film = await midway($, s)
  await says($, '/boss:boss fix the footer link')
  await begins($, 'm2', '/boss:boss fix the footer link')
  const { agentId: fix = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
  await ends($, fix, 'STATUS: DONE')
  const { agentId: check = '' } = await inspect($, 'Check footer', 'fix the footer link')
  await s.pass(20 * SECOND)
  await ends($, check, PASSED)
  await replies($, 'm2', 'The footer link is fixed.')
  expect((await card($))?.alt).toContain(FILM_ROW)
  await says($, 'make that link blue')
  await begins($, 'm3', 'make that link blue')
  await resume($, fix, 'blue')
  await $.turn.start({ text: 'blue', turnId: 'r1', agentId: fix })
  let alt = (await card($))?.alt ?? ''
  expect(alt).toContain('Boss: Building')
  expect(alt).toContain(`${FOOTER_ROW}, not proven yet`)
  expect(alt).toContain('Task: fix the footer link')
  expect(alt).toMatch(/Now: Film · Picture 1\d of 192/)
  await ends($, fix, 'STATUS: BLOCKED\nOPEN: which blue')
  alt = (await card($))?.alt ?? ''
  expect(alt).toContain(`${FOOTER_ROW}, got stuck`)
  await replies($, 'm3', 'Which blue do you want?')
  alt = (await card($))?.alt ?? ''
  expect(alt).toContain(`${FILM_ROW}, not proven yet`)
  expect(alt).not.toContain('stuck')
  // The inspector woken for its next look brings that work back too.
  await $.turn.start({ text: 'again', turnId: 'r2', agentId: check })
  expect((await card($))?.alt).toContain(FOOTER_ROW)
  await ends($, check, PASSED)
  await begins($, 'm4')
  await replies($, 'm4', 'Done.')
  await lands($, s, film)
  expect((await card($))?.alt).toContain(`${FILM_ROW}, not checked`)
})

test('side 5: each message while a film is drawn starts boss’s own edits and the triage line over', async ($, on) => {
  let count = ''
  const tasks: string[] = []
  const s = studio(on)
  s.own.shell = argv => {
    if (argv[4] === 'before') tasks.push(argv[8] ?? '')
    return argv[4] === 'before' || argv[4] === 'after' ? `/tmp/store\n${count}\n` : null
  }
  await midway($, s)
  for (const [k, ask] of ['fix the typo in the footer', 'fix the title', 'fix the colour of the link'].entries()) {
    await says($, ask)
    await begins($, `e${k}`, ask)
    count = '2 60 1'
    const { context = [] } = await edit($, `/repo/${k}.html`)
    expect(context.join('\n')).toContain('triage:')
    expect(context.join('\n')).not.toContain('Pause')
    await replies($, `e${k}`, 'Fixed.')
  }
  // Each ask's first count starts from the tree as it is.
  expect(tasks).toEqual(['1', '1', '1'])
})

for (const changed of ['nothing', 'the film, not added', 'the film, before the read', 'the film, after it'] as const) {
  test(`side 6: a push after a whole read, a film agent having changed ${changed}`, async ($, on) => {
    const PARTS = `${SCRATCH}/parts`
    let isKept = false
    const s = studio(on)
    s.own.shell = argv => {
      const script = argv[2] ?? ''
      if (script.includes('--name-only')) return `/repo\0${isKept || (changed === 'the film, not added' && argv[5] === '1') ? 'bottle.mp4\0' : ''}`
      return script.includes('--numstat') ? '/repo\n400\n' : null
    }
    const film = await midway($, s)
    await begins($, 'm2')
    const readAt = s.at()
    s.own.text[PARTS] = readAt
    s.own.stat['/repo/bottle.mp4'] = changed === 'the film, before the read' ? readAt - 10 : readAt + 10 * SECOND
    const { agentId: reader = '' } = await spawn($, 'Read all', 'boss:reader', `REPO: /repo\nPARTS: ${PARTS}`)
    await $.tool.call({ tool: 'Read', file_path: `${PARTS}/app-001.txt`, agentId: reader } as never)
    await ends($, reader, 'FINDINGS: none')
    await lands($, s, film)
    isKept = changed.startsWith('the film, ') && changed !== 'the film, not added'
    const { deny } = await bash($, 'git push')
    if (changed === 'the film, after it') expect(deny).toContain('no reader has read in full')
    else expect(deny).toBeUndefined()
    if (changed === 'the film, not added') expect((await bash($, 'git add -A && git commit -m film && git push')).deny).toContain('no reader has read in full')
  })
}

for (const isReloaded of [false, true]) {
  test(`side 7: a film that goes on from its preview and lands untried is sent back, ${isReloaded ? 'a reload in between' : 'no reload'}`, async ($, on) => {
    const s = studio(on)
    const film = await previewed($)
    if (isReloaded) await $.session.start({ cwd: '/repo', surface: 'vscode' } as never)
    await says($, 'yes, make it')
    await begins($, 'm2', 'yes, make it')
    await resume($, film, 'go')
    await $.turn.start({ text: 'go', turnId: 'r1', agentId: film })
    await replies($, 'm2', 'Making it.')
    await s.pass(MINUTE)
    await ends($, film, 'STATUS: DONE')
    await begins($, 'm3', 'the film landed')
    expect(await stops($, 'Your film is ready.')).toContain('no inspector')
    expect(await stops($, 'Your film is ready.')).toBeUndefined()
  })
}

test('side 8: "forget both" lets both previews go; one alone going on leaves the other waiting', async ($, on) => {
  for (const isBoth of [false, true]) {
    const s = isBoth ? null : studio(on)
    await says($, `/boss:boss make two films ${isBoth}`)
    await begins($, `a${isBoth}`)
    const { agentId: one = '' } = await spawn($, `Bottle ${isBoth}`)
    const { agentId: two = '' } = await spawn($, `Vase ${isBoth}`)
    await ends($, one, PREVIEW)
    await ends($, two, PREVIEW)
    await replies($, `a${isBoth}`, 'Here are both.')
    await waitsForWord($)
    if (s !== null) {
      await says($, 'make the first')
      await begins($, 'b', 'make the first')
      await resume($, one, 'go')
      await $.turn.start({ text: 'go', turnId: 'r1', agentId: one })
      await replies($, 'b', 'Making it.')
      expect((await card($))?.alt).toContain('Boss: Making your film')
      await ends($, one, 'STATUS: DONE')
      await begins($, 'c', 'the film landed')
      await replies($, 'c', 'The first is ready. Not tried.')
      await waitsForWord($)
    }
    await says($, 'no, forget both')
    await begins($, `d${isBoth}`, 'no, forget both')
    await replies($, `d${isBoth}`, 'Both are dropped.')
    expect(await card($)).toBeNull()
  }
})

test('side 9: after a film, a fix asked in plain words keeps its goal as the task to the end', async ($, on) => {
  const s = studio(on)
  const film = await midway($, s)
  await lands($, s, film)
  await says($, 'the footer link is dead')
  await begins($, 'm2', 'the footer link is dead')
  const task = async () => /Task: (.*?)\. Now/.exec((await card($))?.alt ?? '')?.[1]
  const { agentId: fix = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
  expect(await task()).toBe('the footer link opens the contact page')
  await ends($, fix, 'STATUS: DONE')
  expect(await task()).toBe('the footer link opens the contact page')
  const { agentId: check = '' } = await inspect($, 'Check footer', 'the footer link is dead')
  expect(await task()).toBe('the footer link opens the contact page')
  await ends($, check, PASSED)
  await replies($, 'm2', 'Fixed.')
  expect(await task()).toBe('the footer link opens the contact page')
  expect((await card($))?.alt).toContain(`${FOOTER_ROW}, it passed`)
})

for (const wait of [
  'while pgrep -f render_preview.py; do sleep 5; done',
  'until ! pgrep -f "blender -b"; do sleep 5; done',
  'while ps -p 4242 | grep -q render; do sleep 2; done; echo drawn',
  'python3 @/check_render.py @/full-192',
  'tail -f @/render.log',
  'sh -c "while pgrep -f render.py; do sleep 5; done"',
]) {
  test(`side 10: "${wait.slice(0, 34)}" is no drawing and keeps the time left`, async ($, on) => {
    const s = studio(on)
    const { agentId = '' } = await spawn($, 'Bottle')
    await render($, s, agentId, 'preview')
    const dir = folderOf(s, agentId)
    s.disk.set(`${dir}/preview-64`, every(64, 5 * SECOND, T0))
    await s.pass(101 * SECOND)
    const waits = async () => {
      s.answers({ backgroundTaskId: 'w' })
      await bash($, wait.replaceAll('@', dir), agentId)
      s.answers({})
    }
    await waits()
    expect(await words($)).toBe('Preview 20 of 64 · about 4 min left')
    await s.pass(250 * SECOND)
    await waits()
    await s.pass(5 * SECOND)
    expect(await words($)).not.toMatch(/[Dd]rawing|Preview \d/)
  })
}

test('side 10b: a script that draws, or the program behind other words, still counts as drawing', async ($, on) => {
  const s = studio(on)
  for (const [k, command] of ['nohup nice -n 5 blender -b -P x.py > a.log 2>&1 &', '/Applications/Blender.app/Contents/MacOS/Blender -b s.blend -a &', 'sh @/render.sh &', 'B=/opt/blender; "$B" -b -P x.py &', 'cd @ && ./draw_film.sh &'].entries()) {
    const { agentId = '' } = await spawn($, `Film ${k}`)
    await bash($, command.replaceAll('@', folderOf(s, agentId)), agentId)
    await s.pass(2 * SECOND)
    expect([command, await words($)]).toEqual([command, 'Drawing the pictures'])
    await ends($, agentId, '', 'aborted')
    await says($, `next ${k}`)
  }
})

test('side 11: a report that also names its preview is a report', async ($, on) => {
  studio(on)
  await $.tool.call({ tool: 'Skill', skill: 'boss:boss' } as never)
  await begins($, 'm1')
  const { agentId = '' } = await spawn($, 'Bottle')
  await ends($, agentId, `STATUS: DONE\nFILES: bottle.mp4\nPREVIEW: ${SCRATCH}/preview.mp4`)
  expect(await stops($, 'Your film is ready.')).toContain('no inspector')
  await replies($, 'm1', 'Your film is ready.')
  expect((await card($))?.alt).toMatch(/Boss: Done.*1 filmmaker done.*not checked/)
})

// The preview handed over, boss's turn on it begun, its agent woken at once for the full film, and the question put in the picker.
async function drawsEarly($: Engine, s: Studio) {
  await says($, '/boss:boss make a film of a perfume bottle')
  await $.tool.call({ tool: 'Skill', skill: 'boss:boss' } as never)
  await begins($, 'm1')
  const { agentId = '' } = await spawn($, 'Bottle')
  await replies($, 'm1', 'I am making your film.')
  const dir = folderOf(s, agentId)
  s.disk.set(`${dir}/preview-64`, every(64, SECOND, T0))
  await render($, s, agentId, 'preview')
  await s.pass(80 * SECOND)
  await ends($, agentId, PREVIEW)
  await begins($, 'm2', '')
  await resume($, agentId, 'make the full film now')
  await $.turn.start({ text: 'make the full film now', turnId: 'r1', agentId })
  await render($, s, agentId)
  s.disk.set(`${dir}/full-192`, every(192, 10 * SECOND, s.at()))
  await ends($, agentId, 'The full film is being drawn; I go on when it is done.')
  // The picker stays open until `answer` is called.
  let give = (_: string) => {}
  s.picker = new Promise<string>(resolve => (give = resolve))
  const asked = $.tool.call({ tool: 'AskUserQuestion', questions: [{ question: 'Keep it as it is?', header: 'Film', multiSelect: false, options: [] }] } as never)
  const answer = async (text: string) => {
    give(text)
    await asked
    s.picker = null
  }
  await s.pass(121 * SECOND)
  return { film: agentId, dir, answer }
}
const DRAWN = /Boss: Your turn · 1 question\..*Now: Picture 12 of 192 · about 30 min left/

for (const word of ['OK', 'change', 'drop']) {
  test(`early 1: the full film is drawn while the preview is asked about; the answer is ${word}`, async ($, on) => {
    const s = studio(on)
    const { film, dir, answer } = await drawsEarly($, s)
    expect((await card($))?.alt).toMatch(DRAWN)
    expect((await card($))?.source).toContain('>One question is waiting for you<')
    expect((await band($)).join('|')).toMatch(/Your turn.*Picture 12 of 192/)
    await answer(word === 'OK' ? 'Keep it as it is' : word === 'change' ? 'Make it slower' : 'Drop it')
    if (word === 'OK') {
      await replies($, 'm2', 'The full film is on its way.')
      await s.pass(60 * SECOND)
      expect((await card($))?.alt).toMatch(/Boss: Making your film\..*Now: Picture 18 of 192 · about 29 min left/)
      expect(s.toasts).toEqual([])
      return
    }
    // The word reaches the agent between its turns; it stops its own drawing and empties the folders.
    await resume($, film, word)
    await replies($, 'm2', 'On it.')
    await $.turn.start({ text: word, turnId: 'r2', agentId: film })
    await bash($, 'kill 4242; while kill -0 4242 2>/dev/null; do sleep 1; done', film)
    s.disk.set(`${dir}/full-192`, s.disk.get(`${dir}/full-192`)?.filter(at => at <= s.at()) ?? [])
    await s.pass(2 * SECOND)
    expect((await card($))?.alt).not.toMatch(/of 192|min left/)
    expect((await bash($, `rm -rf ${dir}/full-192 ${dir}/preview-64`, film)).deny).toBeUndefined()
    s.disk.delete(`${dir}/full-192`)
    s.disk.delete(`${dir}/preview-64`)
    if (word === 'drop') {
      await ends($, film, 'DROPPED: the drawing is stopped and its pictures are gone')
      expect(await card($)).toBeNull()
      // Its stopped drawing may wake it once more.
      await $.turn.start({ text: 'the command ended', turnId: 'r3', agentId: film })
      await ends($, film, 'DROPPED: the drawing is stopped and its pictures are gone')
      await begins($, 'm3', '')
      expect(await stops($, 'The film is dropped.')).toBeUndefined()
      await replies($, 'm3', 'The film is dropped.')
      expect(await card($)).toBeNull()
      expect(s.toasts).toEqual([])
      return
    }
    await render($, s, film, 'preview')
    s.disk.set(`${dir}/preview-80`, every(80, SECOND, s.at()))
    await s.pass(20 * SECOND)
    expect((await card($))?.alt).toMatch(/Boss: Making your film\..*Now: Preview 20 of 80 · about 1 min left/)
    await s.pass(70 * SECOND)
    await ends($, film, PREVIEW)
    expect((await card($))?.alt).toContain('Now: The preview is ready. Waiting for your answer')
    expect(s.toasts).toEqual([])
  })
}

test('early 2: a film finished before the answer waits for it, and is still owed its inspector', async ($, on) => {
  const s = studio(on)
  const { film, dir, answer } = await drawsEarly($, s)
  // The last pictures come at once.
  s.disk.set(`${dir}/full-192`, every(192, 1, s.at()))
  await s.pass(5 * SECOND)
  await $.turn.start({ text: 'done', turnId: 'r2', agentId: film })
  await ends($, film, 'STATUS: DONE\nFILES: bottle.mp4')
  const alt = (await card($))?.alt ?? ''
  expect(alt).toMatch(/Boss: Your turn · 1 question\..*Now: Waiting for your answer/)
  expect(alt).not.toMatch(/of 192|Finished|not checked/)
  await answer('Keep it as it is')
  // The same turn that asked: the answered picker excuses no film.
  expect(await stops($, 'Your film is ready.')).toContain('no inspector')
})

test('early 3: a rough look at the characters asks for no inspector, and the work goes on beside its question', async ($, on) => {
  const s = studio(on)
  await $.tool.call({ tool: 'Skill', skill: 'boss:boss' } as never)
  await begins($, 'm1')
  const { agentId = '' } = await spawn($, 'Fox')
  await replies($, 'm1', 'I am making your film.')
  // A still drawn in the background is no film being drawn.
  await render($, s, agentId, 'look')
  await s.pass(MINUTE)
  await ends($, agentId, `LOOK: ${SCRATCH}/look.png`)
  expect((await card($))?.alt).toMatch(/Boss: Your turn\..*Now: A first look is ready\. Waiting for your answer/)
  expect((await card($))?.alt).not.toMatch(/preview is ready|filmmaker (done|stopped)/)
  await begins($, 'm2', '')
  expect(await stops($, 'Here is a rough look.')).toBeUndefined()
  await resume($, agentId, 'go on')
  await $.turn.start({ text: 'go on', turnId: 'r1', agentId })
  await replies($, 'm2', '1. Are these the right characters?\n\nReply "go"')
  await $.tool.call({ tool: 'Read', file_path: `${SCRATCH}/still.png`, agentId } as never)
  await s.pass(5 * SECOND)
  expect((await card($))?.alt).toMatch(/Boss: Your turn · 1 question\..*Now: Checking how it looks/)
  await says($, 'go')
  await begins($, 'm3', 'go')
  await replies($, 'm3', 'Good, I go on.')
  expect((await card($))?.alt).toContain('Boss: Making your film')
  await ends($, agentId, PREVIEW)
  expect((await card($))?.alt).toContain('Now: The preview is ready. Waiting for your answer')
})

const GONE = 'DROPPED: the film of the bottle'
// The card and the band say the film was stopped, and nobody waits for it.
const saysStopped = async ($: Engine, rest: RegExp) => {
  const { alt = 'no card', source = '' } = (await card($)) ?? {}
  expect(alt).toMatch(/1 filmmaker stopped/)
  expect(alt).toMatch(rest)
  expect(`${alt}|${source}`).not.toMatch(/filmmaker waiting|preview is ready|Making your film/)
  expect((await band($)).join('|')).not.toContain('●')
}

for (const how of ['its agent', 'a word to boss']) {
  test(`drop 1: a film dropped beside other work of the same ask is stopped, not waiting (${how})`, async ($, on) => {
    const s = studio(on)
    await says($, '/boss:boss make a film of a perfume bottle and fix the footer link')
    await $.tool.call({ tool: 'Skill', skill: 'boss:boss' } as never)
    await begins($, 'm1')
    const { agentId: film = '' } = await spawn($, 'Bottle')
    const { agentId: fix = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
    if (how === 'its agent') {
      await replies($, 'm1', 'Both are on their way.')
      await ends($, film, GONE)
    } else {
      await ends($, film, PREVIEW)
      await replies($, 'm1', 'Here is a quick preview.')
      await says($, 'no, forget it')
      await begins($, 'm2', 'no, forget it')
      await replies($, 'm2', 'All right, I dropped it.')
    }
    await saysStopped($, /1 builder working/)
    await s.pass(20 * SECOND)
    await ends($, fix, 'STATUS: DONE')
    await saysStopped($, /1 builder done/)
    expect(s.toasts.filter(one => /stopped/.test(one))).toEqual([])
  })
}

// A film dropped while it is drawn, then other work at the card.
async function droppedThenFix($: Engine, s: Studio) {
  const { film, answer } = await drawsEarly($, s)
  await answer('Drop it')
  await resume($, film, 'drop')
  await $.turn.start({ text: 'drop', turnId: 'r2', agentId: film })
  await replies($, 'm2', 'I dropped it.')
  await bash($, 'kill 4242', film)
  await ends($, film, GONE)
  expect(await card($)).toBeNull()
  await says($, '/boss:boss fix the footer link')
  await begins($, 'm3', '/boss:boss fix the footer link')
  return film
}
const NOTICE = '<task-notification>\n<task-id>job-1</task-id>\n<status>killed</status>\n</task-notification>'

for (const isSpawn of [false, true]) {
  test(`drop 2: the notice of a dropped film’s killed drawing leaves the card to the other work${isSpawn ? ', told as a resume too' : ''}`, async ($, on) => {
    const s = studio(on)
    const film = await droppedThenFix($, s)
    const wakes = async (turnId: string) => {
      if (isSpawn) await resume($, film, NOTICE)
      await $.turn.start({ text: NOTICE, turnId, agentId: film })
    }
    // Before the other work has an agent, then beside it.
    await wakes('n1')
    expect((await card($))?.alt ?? '').not.toMatch(/Making your film|filmmaker/)
    await ends($, film, GONE)
    const { agentId: fix = '' } = await spawn($, 'Footer', 'boss:builder', FOOTER)
    await wakes('n2')
    for (const isOver of [false, true]) {
      if (isOver) await ends($, film, GONE)
      expect((await card($))?.alt).toMatch(/Boss: Building.*click the footer link/)
      expect((await card($))?.alt).not.toMatch(/Making your film|filmmaker (?:working|waiting)/)
    }
    await ends($, fix, 'STATUS: DONE')
    expect(await stops($, 'The footer link is fixed. Not tried.')).toBeUndefined()
    // The person asks for it after all.
    await says($, 'make the film after all')
    await begins($, 'm4', 'make the film after all')
    await resume($, film, 'make it')
    await $.turn.start({ text: 'make it', turnId: 'r3', agentId: film })
    expect((await card($))?.alt).toMatch(/Making your film.*open bottle.mp4/)
    await ends($, film, 'STATUS: DONE')
    expect(await stops($, 'Your film is ready.')).toContain('no inspector')
  })
}

test('drop 2b: a word that reaches a dropped film’s agent in that extra turn brings the film back', async ($, on) => {
  const s = studio(on)
  const film = await droppedThenFix($, s)
  // The notice excuses the film as it was; the message makes it owed again.
  await resume($, film, NOTICE)
  await $.turn.start({ text: NOTICE, turnId: 'n1', agentId: film })
  // It is at work, so the message starts no run of its own.
  const { deny } = await $.tool.call({ tool: 'SendMessage', to: film, message: 'make it after all' } as never)
  expect(deny).toBeUndefined()
  expect((await card($))?.alt).toMatch(/Making your film.*open bottle.mp4/)
  await ends($, film, 'STATUS: DONE')
  expect(await stops($, 'Your film is ready.')).toContain('no inspector')
})

for (const order of ['before', 'after']) {
  test(`drop 2c: asked for after all, a dropped film comes back when its agent’s turn starts ${order} the message returns`, async ($, on) => {
    const s = studio(on)
    const film = await droppedThenFix($, s)
    if (order === 'after') await resume($, film, 'make it after all')
    await $.turn.start({ text: 'make it after all', turnId: 'r3', agentId: film })
    if (order === 'before') await resume($, film, 'make it after all')
    await replies($, 'm3', 'I am making it after all.')
    expect((await card($))?.alt).toMatch(/Making your film.*open bottle.mp4/)
    await ends($, film, 'STATUS: DONE')
    await begins($, 'm4', '')
    expect(await stops($, 'Your film is ready.')).toContain('no inspector')
  })
}

// A film reported finished, boss's turn over, then a change its agent is at work on.
async function finishedThenChange($: Engine, isTried = false) {
  await says($, '/boss:boss make a film of a perfume bottle')
  await $.tool.call({ tool: 'Skill', skill: 'boss:boss' } as never)
  await begins($, 'm1')
  const { agentId: film = '' } = await spawn($, 'Bottle')
  await replies($, 'm1', 'I am making your film.')
  await ends($, film, 'STATUS: DONE\nFILES: bottle.mp4')
  if (isTried) await ends($, (await inspect($, 'Check film', 'make a film of a perfume bottle')).agentId ?? '', FILM_PASSED)
  await says($, 'make it slower')
  await begins($, 'm2', 'make it slower')
  await resume($, film, 'make it slower')
  await $.turn.start({ text: 'make it slower', turnId: 'r1', agentId: film })
  await replies($, 'm2', 'On it.')
  expect((await card($))?.alt).toContain('Making your film')
  await says($, 'drop it')
  await begins($, 'm3', 'drop it')
  return film
}

for (const [how, word] of [['a turn of its own', 'drop the change; the finished film stays'], ['a turn of its own', 'drop that change'], ['the turn it is at', 'Drop the change. The finished film stays.']] as const) {
  test(`drop 3: a change dropped leaves the finished film, still owed its inspector ("${word}" in ${how})`, async ($, on) => {
    const s = studio(on)
    const film = await finishedThenChange($)
    if (how === 'the turn it is at') await $.tool.call({ tool: 'SendMessage', to: film, message: word } as never)
    else {
      await resume($, film, word)
      await $.turn.start({ text: word, turnId: 'r2', agentId: film })
    }
    await replies($, 'm3', 'I am dropping the change.')
    await ends($, film, GONE)
    const isLanded = async () => expect((await card($))?.alt).toMatch(/^Boss: Done.*open bottle.mp4 and see the bottle turn once, not checked/)
    await isLanded()
    // The end of its killed drawing changes nothing, nor does it excuse the film.
    await resume($, film, NOTICE)
    await $.turn.start({ text: NOTICE, turnId: 'n1', agentId: film })
    await isLanded()
    await ends($, film, GONE)
    await begins($, 'm4', '')
    expect(await stops($, 'The change is dropped. Your film stays as it was.')).toContain('no inspector')
    const { agentId: look = '' } = await inspect($, 'Check film', 'make a film of a perfume bottle')
    await s.pass(5 * SECOND)
    await ends($, look, FILM_PASSED)
    expect(await stops($, 'Your film stays as it was.')).toBeUndefined()
    await replies($, 'm4', 'Your film stays as it was.')
    expect((await card($))?.alt).toContain(`${FILM_ROW}, it passed`)
  })
}

for (const [what, word, isTried] of [['the finished film dropped too', 'delete the finished film as well', false], ['a change to a film that passed dropped', 'drop the change; the finished film stays', true]] as const) {
  test(`drop 3b: ${what}: no inspector is asked for`, async ($, on) => {
    studio(on)
    const film = await finishedThenChange($, isTried)
    await resume($, film, word)
    await $.turn.start({ text: word, turnId: 'r2', agentId: film })
    await replies($, 'm3', 'I am dropping it.')
    await ends($, film, GONE)
    expect(await card($)).toBeNull()
    await begins($, 'm4', '')
    expect(await stops($, 'It is dropped.')).toBeUndefined()
    await replies($, 'm4', 'It is dropped.')
    expect(await card($)).toBeNull()
    // Made again, it is a film like any other: dropped before it is finished, it is gone.
    await says($, 'make it after all')
    await begins($, 'm5', 'make it after all')
    for (const [turnId, text] of [['r3', 'make it after all'], ['r4', 'drop it']] as const) {
      await resume($, film, text)
      await $.turn.start({ text, turnId, agentId: film })
    }
    await replies($, 'm5', 'I am dropping it.')
    await ends($, film, GONE)
    expect(await card($)).toBeNull()
  })
}

for (const names of [['preview-64', 'full-192', 'preview-80', 'full-240'], ['full-240', 'preview-80', 'full-192', 'preview-64'], ['full-240', 'full-192', 'preview-64', 'preview-80']]) {
  test(`length 1: a new length’s full film is no preview, its folders listed as ${names.join(', ')}`, async ($, on) => {
    const s = studio(on)
    await begins($, 'm1')
    const { agentId = '' } = await spawn($, 'Bottle')
    const dir = folderOf(s, agentId)
    for (const name of names) s.disk.set(`${dir}/${name}`, name === 'preview-80' ? every(80, SECOND, T0) : [])
    await s.pass(90 * SECOND)
    await render($, s, agentId)
    await s.pass(10 * SECOND)
    expect(await words($)).toBe('Drawing the pictures')
    s.disk.set(`${dir}/full-240`, every(240, 10 * SECOND, s.at()))
    await s.pass(41 * SECOND)
    expect(await words($)).toMatch(/^Picture 4 of 240/)
  })
}

for (const reply of [PREVIEW, `LOOK: ${SCRATCH}/look.png`]) {
  test(`timed: pictures drawn before "${reply.slice(0, 7)}" are none of the full film’s`, async ($, on) => {
    const s = studio(on)
    await begins($, 'm1')
    const { agentId = '' } = await spawn($, 'Bottle')
    const dir = folderOf(s, agentId)
    await render($, s, agentId, 'timing')
    s.disk.set(`${dir}/timing`, every(2, 10 * SECOND, s.at()))
    await s.pass(25 * SECOND)
    await ends($, agentId, reply)
    await resume($, agentId, 'make the full film now')
    await $.turn.start({ text: 'make the full film now', turnId: 'r1', agentId })
    await s.pass(5 * SECOND)
    expect(await words($)).toBe('Getting started')
    await render($, s, agentId)
    s.disk.set(`${dir}/full-192`, every(192, 10 * SECOND, s.at()))
    await s.pass(5 * SECOND)
    expect(await words($)).toBe('Drawing the pictures')
    await s.pass(36 * SECOND)
    expect(await words($)).toMatch(/^Picture 4 of 192/)
  })
}

for (const word of ['Drop it', 'Make it slower']) {
  test(`early 4: a film finished before the answer "${word}" is not sent back while its agent wakes`, async ($, on) => {
    const s = studio(on)
    const { film, dir, answer } = await drawsEarly($, s)
    s.disk.set(`${dir}/full-192`, every(192, 1, s.at()))
    await s.pass(5 * SECOND)
    await $.turn.start({ text: 'done', turnId: 'r2', agentId: film })
    await ends($, film, 'STATUS: DONE\nFILES: bottle.mp4')
    await answer(word)
    await resume($, film, word)
    expect(await stops($, 'On it.')).toBeUndefined()
    await replies($, 'm2', 'On it.')
    await $.turn.start({ text: word, turnId: 'r3', agentId: film })
    await ends($, film, word === 'Drop it' ? GONE : 'STATUS: DONE\nFILES: bottle.mp4')
    await begins($, 'm3', '')
    // A film that lands again is owed its inspector as before.
    if (word === 'Drop it') expect(await stops($, 'The film is dropped.')).toBeUndefined()
    else expect(await stops($, 'Your film is ready.')).toContain('no inspector')
  })
}
