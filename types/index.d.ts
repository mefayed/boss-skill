export type BossLiveLane =
  | 'builder'
  | 'builder-deep'
  // Makes 3D films and pictures; a builder in every rule.
  | 'filmmaker'
  | 'errand'
  | 'inspector'
  | 'reader'
  // Looks once, with fresh eyes, at a film's stills before it is drawn.
  | 'viewer'
  | 'fable-advisor'
  | 'advocate'
  | 'codex'
  // A model run through its own CLI: on this Mac (ollama), or a vendor's (gemini…).
  | 'local'
  | 'outside'
  // A command boss ran in the background during a run (a dev server, a long test).
  | 'command'

// Where a film agent's pictures go (null: no folder is known), when it last started drawing, and when it last stopped that itself.
// `isJoined`: its agent began putting the drawn pictures together.
export type BossLiveFilm = { dir: string | null; from?: number; stoppedAt?: number; isJoined?: true }

export type BossLiveJob = {
  lane: BossLiveLane
  phase: string
  model: string
  description: string
  startedAt: number
  // When this agent last finished; absent while it runs.
  endedAt?: number
  // The brief's REPO folders, one per REPO line; a builder's are write roots beside the session folder.
  repos?: string[]
  // Its last run ended without an answer (interrupted, refused, an API error).
  stopped?: true
  // Its last report said BLOCKED or NEEDS_CONTEXT.
  isBlocked?: true
  // A Codex job's companion script and --cwd, from its launch: how the card asks its status.
  codex?: { script: string; cwd: string }
  // A reader's: the part files its brief's PARTS folder held, when the first was written, and those it opened whole.
  parts?: string[]
  partsAt?: number
  opened?: string[]
  // A film agent's: its pictures, and whether its turn ended before the film did (it waits for the pictures, or handed a preview over).
  film?: BossLiveFilm
  isMidway?: true
  // What it handed over last is a rough look at the characters, not the preview.
  isLook?: true
  // A builder that makes a video, and whether its turn ended with stills for fresh eyes to look at: it goes on when a message wakes it.
  isVideo?: true
  isStills?: true
  // The board it works on, and an inspector's: every board it tries.
  board?: string
  boards?: string[]
  // When it first started, over every time it was woken.
  firstAt?: number
  // A film agent's: the person let its preview go, or boss stopped it. It has no claim to the card.
  isDropped?: true
}

export type BossLiveResult = 'PASS' | 'FAIL' | 'NOT CHECKED'

// What boss promised to prove, and what the inspector proved: a builder's
// own "done" is a claim, so only an inspector row turns a check green.
export type BossLiveProof = {
  test: string | null
  // The inspector's VERDICT; null until one reports.
  verdict: BossLiveResult | null
  // `at`: when the inspector reported this check.
  checks: { name: string; result: BossLiveResult | null; at?: number }[]
  builder: 'working' | 'done' | 'blocked' | null
  // When the inspector's verdict arrived.
  doneAt: number | null
  // The inspector whose verdict stands; null while open.
  by: string | null
  // A counted edit came after a FAIL: another inspector's pass may replace it.
  mayReplace: boolean
  // The doneAt of a FAIL boss reported as another reading of the ask, and of one the person kept.
  // Current only while equal to doneAt, so a later verdict resets both.
  offered: number | null
  kept: number | null
}

// One piece of work: its test, what it is for, what the person typed after /boss for it (`said`, shown before `task`), and a
// line for each ask, goal and test it was started with (`words`). `ask`: `ask.count` when it started; a film's, when it ended or handed its preview over.
export type BossLiveBoard = { proof: BossLiveProof | null; task: string | null; said: string | null; words: string; ask: number }

export type BossLiveQuestion = {
  text: string
  // Boss's recommended answer; null for a fact only the person has.
  pick: string | null
  isLeastSure: boolean
}

export type BossLiveState = {
  // Running boss agents by agent id, and Codex jobs by the launching call's id.
  jobs: Record<string, BossLiveJob>
  // Boss agents seen this session, so a resumed one is known again.
  agents: Record<string, BossLiveJob>
  run: { startedAt: number; count: number } | null
  proof: BossLiveProof | null
  // The run that ended last, for the receipt.
  finished: { startedAt: number; endedAt: number; count: number } | null
  isWaiting: boolean
  // The wait is Claude Code's own question picker (AskUserQuestion), not a plain-text ask.
  inPicker: boolean
  waitingSince: number | null
  questions: BossLiveQuestion[]
  // Agents ran since the last "needs your answer" toast.
  hadRun: boolean
  // What this run is for, from the builder brief's GOAL line; null until one comes.
  task: string | null
  // The person's words after the /boss that started this run: shown before `task`.
  said: string | null
  // The board on the card (its proof, task and said are the ones above), and the others: a film has one of its own, named
  // by its agent; all other work shares the one it started on.
  card: { id: string; words: string; ask: number }
  shelf: Record<string, BossLiveBoard>
  // The person's last new ask: how many so far, its words, and whether they typed it after /boss.
  ask: { count: number; words: string; isNamed: boolean }
}

// Boss's learning: whether boss runs in this session, and what this turn did.
export type BossLearnState = {
  isBoss: boolean
  // The main session asked through the picker this turn.
  asked: boolean
  // The main session wrote CLAUDE.md or a project memory file this turn.
  wroteMemory: boolean
  // A reply was already sent back this turn.
  blocked: boolean
}

// The person's task: the model it named and how many agents, what went out for it since, and its reminders.
export type BossLaneState = {
  lane: string | null
  need: number
  // Builders or errands sent on the named model, and whether any agent (a Codex build too) went out.
  sent: number
  dispatched: boolean
  // The main session's project reads, and whether the past-two-reads reminder went.
  reads: number
  nudged: boolean
  // A lane or triage-line reply was already sent back for this task.
  reminded: boolean
  // The main session's question (an open picker, or a reply that asked) still waits for the person.
  asking: boolean
}

declare module 'claude-code' {
  interface PluginState {
    boss: { live: Shaped<BossLiveState>; isHidden: boolean; learn: Shaped<BossLearnState>; lane: Shaped<BossLaneState>; ships: Record<string, number>; isBossChat: boolean; tasks: Record<string, string> }
  }
}
