import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { JobRunner } from '../src/jobs/runner.js'

function stubRunner(script: (stage: string) => string): JobRunner {
  return new JobRunner({
    cwd: tmpdir(),
    command: (_slug, stage) => ({ bin: 'bash', args: ['-c', script(stage)] })
  })
}

function onEnd(runner: JobRunner, id: string): Promise<void> {
  return new Promise((resolve) => {
    runner.on('end', (jid: string) => {
      if (jid === id) resolve()
    })
  })
}

describe('JobRunner', () => {
  it('runs stages in order and records results', async () => {
    const runner = stubRunner((stage) => `echo running-${stage}`)
    const job = runner.enqueue('demo', ['content', 'build'])
    await onEnd(runner, job.id)
    expect(job.state).toBe('done')
    expect(job.stageResults.map((r) => r.stage)).toEqual(['content', 'build'])
    expect(job.stageResults.every((r) => r.ok)).toBe(true)
    expect(job.log.join('\n')).toContain('running-content')
    expect(job.log.join('\n')).toContain('running-build')
  })

  it('stops at the first failing stage', async () => {
    const runner = stubRunner((stage) => (stage === 'narrate' ? 'echo boom; exit 3' : 'echo ok'))
    const job = runner.enqueue('demo', ['content', 'narrate', 'build'])
    await onEnd(runner, job.id)
    expect(job.state).toBe('failed')
    expect(job.error).toContain('narrate')
    expect(job.stageResults.map((r) => r.stage)).toEqual(['content', 'narrate'])
    expect(job.stageResults[1].ok).toBe(false)
  })

  it('rejects unknown stages', () => {
    const runner = stubRunner(() => 'echo ok')
    expect(() => runner.enqueue('demo', ['contnet'])).toThrow(/Unknown stage/)
  })

  it('queues jobs one at a time', async () => {
    const runner = stubRunner(() => 'sleep 0.2; echo done')
    const a = runner.enqueue('a', ['content'])
    const b = runner.enqueue('b', ['content'])
    expect(b.state).toBe('queued')
    await onEnd(runner, a.id)
    expect(runner.current()?.id).toBe(b.id)
    await onEnd(runner, b.id)
    expect(b.state).toBe('done')
  })

  it('cancels a queued job without running it', async () => {
    const runner = stubRunner(() => 'sleep 0.3; echo done')
    const a = runner.enqueue('a', ['content'])
    const b = runner.enqueue('b', ['content'])
    expect(runner.cancel(b.id)).toBe(true)
    expect(b.state).toBe('cancelled')
    await onEnd(runner, a.id)
    expect(a.state).toBe('done')
  })

  it('cancels a running job by killing its process group', async () => {
    const runner = stubRunner(() => 'sleep 30')
    const job = runner.enqueue('a', ['content', 'build'])
    await new Promise((r) => setTimeout(r, 150))
    expect(job.state).toBe('running')
    expect(runner.cancel(job.id)).toBe(true)
    await onEnd(runner, job.id)
    expect(job.state).toBe('cancelled')
    expect(job.stageResults.length).toBeLessThanOrEqual(1)
  }, 10000)
})
