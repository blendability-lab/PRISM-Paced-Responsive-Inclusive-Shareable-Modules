import { Router } from 'express'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ENGINE_DIR, readSettings, writeSettings } from '../config.js'
import { applyFix, runChecks } from '../doctor.js'
import { openSSE } from '../sse.js'

export const doctorRouter = Router()

doctorRouter.get('/', async (_req, res) => {
  res.json(await runChecks())
})

doctorRouter.post('/fix/:id', async (req, res) => {
  const sse = openSSE(res)
  const ok = await applyFix(req.params.id, (line) => sse.send('log', line))
  sse.send('end', { ok })
  sse.close()
})

doctorRouter.get('/settings', (_req, res) => {
  const engineCfgPath = path.join(ENGINE_DIR, 'config.json')
  let engine: Record<string, unknown> = {}
  try {
    engine = JSON.parse(readFileSync(engineCfgPath, 'utf8'))
  } catch {
    /* defaults below */
  }
  res.json({ app: readSettings(), engine })
})

doctorRouter.put('/settings', (req, res) => {
  const { app, engine } = req.body as {
    app?: Record<string, unknown>
    engine?: Record<string, unknown>
  }
  const engineCfgPath = path.join(ENGINE_DIR, 'config.json')
  if (engine) {
    let current: Record<string, unknown> = {}
    try {
      current = JSON.parse(readFileSync(engineCfgPath, 'utf8'))
    } catch {
      /* start fresh */
    }
    writeFileSync(engineCfgPath, JSON.stringify({ ...current, ...engine }, null, 2))
  }
  const nextApp = app ? writeSettings(app) : readSettings()
  let nextEngine: Record<string, unknown> = {}
  try {
    nextEngine = JSON.parse(readFileSync(engineCfgPath, 'utf8'))
  } catch {
    /* empty */
  }
  res.json({ app: nextApp, engine: nextEngine })
})
