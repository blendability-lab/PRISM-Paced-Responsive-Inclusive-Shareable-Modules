import { Router } from 'express'
import { ALL_STAGES, runner } from '../jobs/runner.js'
import { assertSlug } from '../modules.js'
import { openSSE } from '../sse.js'

export const jobsRouter = Router()

jobsRouter.get('/stages', (_req, res) => {
  res.json(ALL_STAGES)
})

jobsRouter.post('/modules/:slug/build', (req, res) => {
  const { stages, score } = req.body as { stages?: string[]; score?: string }
  try {
    assertSlug(req.params.slug)
    const job = runner.enqueue(
      req.params.slug,
      stages && stages.length ? stages : [...ALL_STAGES],
      score || 'completion'
    )
    res.status(201).json(job)
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
  }
})

jobsRouter.get('/jobs', (req, res) => {
  res.json(runner.list(req.query.slug as string | undefined).map(({ log, ...j }) => j))
})

jobsRouter.get('/jobs/:id', (req, res) => {
  const job = runner.get(req.params.id)
  if (!job) {
    res.status(404).json({ error: 'No such job' })
    return
  }
  const { log, ...rest } = job
  res.json(rest)
})

jobsRouter.post('/jobs/:id/cancel', (req, res) => {
  res.json({ ok: runner.cancel(req.params.id) })
})

jobsRouter.get('/jobs/:id/logs', (req, res) => {
  const job = runner.get(req.params.id)
  if (!job) {
    res.status(404).json({ error: 'No such job' })
    return
  }
  const sse = openSSE(res)
  for (const line of job.log) sse.send('log', line)
  sse.send('state', stateOf(job.id))
  if (job.state !== 'queued' && job.state !== 'running') {
    sse.send('end', stateOf(job.id))
    sse.close()
    return
  }
  const onLog = (id: string, line: string): void => {
    if (id === job.id) sse.send('log', line)
  }
  const onUpdate = (id: string): void => {
    if (id === job.id) sse.send('state', stateOf(id))
  }
  const onEnd = (id: string): void => {
    if (id !== job.id) return
    sse.send('end', stateOf(id))
    cleanup()
    sse.close()
  }
  const cleanup = (): void => {
    runner.off('log', onLog)
    runner.off('update', onUpdate)
    runner.off('end', onEnd)
  }
  runner.on('log', onLog)
  runner.on('update', onUpdate)
  runner.on('end', onEnd)
  res.on('close', cleanup)
})

function stateOf(id: string): unknown {
  const j = runner.get(id)
  if (!j) return null
  const { log, ...rest } = j
  return rest
}
