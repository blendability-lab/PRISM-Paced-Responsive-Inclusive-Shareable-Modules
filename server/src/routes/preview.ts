import { Router } from 'express'
import express from 'express'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { BUILD_DIR } from '../config.js'
import { assertSlug } from '../modules.js'
import { runner } from '../jobs/runner.js'

export const previewRouter = Router()

/** Static serving of a built lesson: /preview/:slug/ → engine/build/:slug/out/ */
previewRouter.use('/:slug', (req, res, next) => {
  try {
    assertSlug(req.params.slug)
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
    return
  }
  const dir = path.join(BUILD_DIR, req.params.slug, 'out')
  if (!existsSync(path.join(dir, 'index.html'))) {
    res.status(404).send('Not built yet. Run the pipeline first.')
    return
  }
  express.static(dir)(req, res, next)
})

export const artifactsRouter = Router()

artifactsRouter.get('/:slug/shots', (req, res) => {
  try {
    assertSlug(req.params.slug)
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
    return
  }
  const dir = path.join(BUILD_DIR, req.params.slug, 'work', 'test')
  const shots = existsSync(dir)
    ? readdirSync(dir).filter((f) => f.endsWith('.png')).sort()
    : []
  res.json(shots)
})

artifactsRouter.get('/:slug/shots/:file', (req, res) => {
  try {
    assertSlug(req.params.slug)
  } catch {
    res.status(400).end()
    return
  }
  if (!/^[\w.-]+\.png$/.test(req.params.file)) {
    res.status(400).end()
    return
  }
  res.sendFile(path.join(BUILD_DIR, req.params.slug, 'work', 'test', req.params.file))
})

artifactsRouter.get('/:slug/dist', (req, res) => {
  try {
    assertSlug(req.params.slug)
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
    return
  }
  const dir = path.join(BUILD_DIR, req.params.slug, 'dist')
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.zip')).sort() : []
  res.json(files)
})

artifactsRouter.get('/:slug/dist/:file', (req, res) => {
  try {
    assertSlug(req.params.slug)
  } catch {
    res.status(400).end()
    return
  }
  if (!/^[\w.-]+\.zip$/.test(req.params.file)) {
    res.status(400).end()
    return
  }
  res.download(path.join(BUILD_DIR, req.params.slug, 'dist', req.params.file))
})

/** Parse the latest job's test-stage output into a small report. */
artifactsRouter.get('/:slug/testreport', (req, res) => {
  try {
    assertSlug(req.params.slug)
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
    return
  }
  const jobs = runner.list(req.params.slug)
  const withTest = jobs.find((j) => j.stageResults.some((r) => r.stage === 'test'))
  if (!withTest) {
    res.json({ ran: false, passed: null, lines: [] })
    return
  }
  const log = withTest.log
  const start = log.findIndex((l) => l.includes('== test'))
  const lines = (start >= 0 ? log.slice(start) : log).filter(
    (l) =>
      /PASSED|FAILED|violation|axe|reflow|serious|critical|moderate|minor|Error|error/i.test(l) &&
      !l.startsWith('$')
  )
  const passed = withTest.stageResults.filter((r) => r.stage === 'test').pop()?.ok ?? null
  res.json({ ran: true, passed, jobId: withTest.id, lines: lines.slice(0, 400) })
})
