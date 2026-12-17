import { spawn, type ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ENGINE_DIR, ENGINE_PYTHON, JOBS_DIR } from '../config.js'

export type JobState = 'queued' | 'running' | 'done' | 'failed' | 'cancelled'

export interface StageResult {
  stage: string
  ok: boolean
  ms: number
}

export interface Job {
  id: string
  slug: string
  stages: string[]
  score: string
  state: JobState
  currentStage: string | null
  stageResults: StageResult[]
  log: string[]
  error: string | null
  createdAt: number
  startedAt: number | null
  endedAt: number | null
}

export const ALL_STAGES = [
  'content', 'narrate', 'clips', 'build', 'notes', 'texts',
  'fonts', 'dist', 'test', 'shots', 'bundle'
] as const

export interface RunnerOptions {
  /** Command used per stage; overridable so tests can stub python. */
  command?: (slug: string, stage: string, score: string) => { bin: string; args: string[] }
  cwd?: string
  maxLogLines?: number
}

interface QueueEntry {
  job: Job
  proc: ChildProcess | null
  cancelRequested: boolean
}

let seq = 0

export class JobRunner extends EventEmitter {
  private queue: QueueEntry[] = []
  private jobs = new Map<string, QueueEntry>()
  private active: QueueEntry | null = null
  private opts: Required<RunnerOptions>
  /** Optional per-stage hooks (e.g. branding: css before build, logo after). */
  hooks: {
    before?: (slug: string, stage: string) => void
    after?: (slug: string, stage: string, ok: boolean) => void
  } = {}

  constructor(opts: RunnerOptions = {}) {
    super()
    this.opts = {
      command:
        opts.command ??
        ((slug, stage, score) => ({
          bin: ENGINE_PYTHON,
          args: ['run.py', path.join('modules', slug), '--stages', stage, '--score', score]
        })),
      cwd: opts.cwd ?? ENGINE_DIR,
      maxLogLines: opts.maxLogLines ?? 20000
    }
  }

  enqueue(slug: string, stages: string[], score = 'completion'): Job {
    const bad = stages.filter((s) => !(ALL_STAGES as readonly string[]).includes(s))
    if (bad.length) throw new Error(`Unknown stage(s): ${bad.join(', ')}`)
    const job: Job = {
      id: `j${Date.now().toString(36)}-${++seq}`,
      slug,
      stages,
      score,
      state: 'queued',
      currentStage: null,
      stageResults: [],
      log: [],
      error: null,
      createdAt: Date.now(),
      startedAt: null,
      endedAt: null
    }
    const entry: QueueEntry = { job, proc: null, cancelRequested: false }
    this.jobs.set(job.id, entry)
    this.queue.push(entry)
    this.pump()
    return job
  }

  get(id: string): Job | undefined {
    return this.jobs.get(id)?.job
  }

  list(slug?: string): Job[] {
    const all = [...this.jobs.values()].map((e) => e.job)
    return (slug ? all.filter((j) => j.slug === slug) : all).sort((a, b) => b.createdAt - a.createdAt)
  }

  /** The job currently holding the single build slot, if any. */
  current(): Job | null {
    return this.active?.job ?? null
  }

  cancel(id: string): boolean {
    const entry = this.jobs.get(id)
    if (!entry) return false
    if (entry.job.state === 'queued') {
      this.queue = this.queue.filter((e) => e !== entry)
      this.finish(entry, 'cancelled', 'Cancelled before start')
      return true
    }
    if (entry.job.state === 'running') {
      entry.cancelRequested = true
      if (entry.proc?.pid) {
        try {
          process.kill(-entry.proc.pid, 'SIGTERM')
        } catch {
          entry.proc.kill('SIGTERM')
        }
      }
      return true
    }
    return false
  }

  private pump(): void {
    if (this.active || this.queue.length === 0) return
    const entry = this.queue.shift()!
    this.active = entry
    entry.job.state = 'running'
    entry.job.startedAt = Date.now()
    this.emitUpdate(entry)
    void this.runJob(entry)
  }

  private async runJob(entry: QueueEntry): Promise<void> {
    const { job } = entry
    if (!entry.cancelRequested && this.opts.cwd === ENGINE_DIR && !existsSync(ENGINE_PYTHON)) {
      this.pushLine(entry, 'ERROR: engine/.venv is missing. Open Doctor and run the Python setup fix first.')
      this.finish(entry, 'failed', 'engine venv missing')
      return
    }
    for (const stage of job.stages) {
      if (entry.cancelRequested) break
      job.currentStage = stage
      this.pushLine(entry, `\n== ${stage} (prism)`)
      this.emitUpdate(entry)
      const t0 = Date.now()
      try {
        this.hooks.before?.(job.slug, stage)
      } catch (err) {
        this.pushLine(entry, `hook warning: ${(err as Error).message}`)
      }
      const ok = await this.runStage(entry, stage)
      try {
        this.hooks.after?.(job.slug, stage, ok)
      } catch (err) {
        this.pushLine(entry, `hook warning: ${(err as Error).message}`)
      }
      job.stageResults.push({ stage, ok, ms: Date.now() - t0 })
      if (!ok) {
        if (entry.cancelRequested) break
        this.finish(entry, 'failed', `Stage "${stage}" failed`)
        return
      }
    }
    if (entry.cancelRequested) {
      this.finish(entry, 'cancelled', 'Cancelled')
    } else {
      this.finish(entry, 'done', null)
    }
  }

  private runStage(entry: QueueEntry, stage: string): Promise<boolean> {
    const { job } = entry
    const { bin, args } = this.opts.command(job.slug, stage, job.score)
    return new Promise((resolve) => {
      const proc = spawn(bin, args, {
        cwd: this.opts.cwd,
        detached: true,
        env: { ...process.env },
        stdio: ['ignore', 'pipe', 'pipe']
      })
      entry.proc = proc
      let buf = ''
      const onData = (chunk: Buffer): void => {
        buf += chunk.toString()
        let i: number
        while ((i = buf.indexOf('\n')) >= 0) {
          this.pushLine(entry, buf.slice(0, i))
          buf = buf.slice(i + 1)
        }
      }
      proc.stdout?.on('data', onData)
      proc.stderr?.on('data', onData)
      proc.on('error', (err) => {
        this.pushLine(entry, `ERROR: ${err.message}`)
        entry.proc = null
        resolve(false)
      })
      proc.on('close', (code) => {
        if (buf) this.pushLine(entry, buf)
        entry.proc = null
        resolve(code === 0)
      })
    })
  }

  private pushLine(entry: QueueEntry, line: string): void {
    const { job } = entry
    job.log.push(line)
    if (job.log.length > this.opts.maxLogLines) job.log.splice(0, job.log.length - this.opts.maxLogLines)
    this.emit('log', job.id, line)
  }

  private finish(entry: QueueEntry, state: JobState, error: string | null): void {
    const { job } = entry
    job.state = state
    job.error = error
    job.currentStage = null
    job.endedAt = Date.now()
    if (this.active === entry) this.active = null
    this.emitUpdate(entry)
    this.emit('end', job.id)
    this.persist(job)
    this.pump()
  }

  private emitUpdate(entry: QueueEntry): void {
    this.emit('update', entry.job.id)
  }

  private persist(job: Job): void {
    try {
      const { log, ...summary } = job
      writeFileSync(
        path.join(JOBS_DIR, `${job.id}.json`),
        JSON.stringify({ ...summary, log: log.slice(-2000) }, null, 2)
      )
    } catch {
      // history is best-effort; never fail a job over it
    }
  }
}

export const runner = new JobRunner()
