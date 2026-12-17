import express from 'express'
import { existsSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PORT, WEB_DIST } from './config.js'
import { doctorRouter } from './routes/doctor.js'
import { jobsRouter } from './routes/jobs.js'
import { modulesRouter } from './routes/modules.js'
import { artifactsRouter, previewRouter } from './routes/preview.js'
import { pronounceRouter } from './routes/pronounce.js'
import { transcribeRouter } from './routes/transcribe.js'
import { brandingRouter } from './routes/branding.js'
import { kbRouter } from './routes/kb.js'
import { reviewRouter } from './routes/review.js'
import { chatRouter } from './routes/chat.js'
import { brandingHooks } from './branding.js'
import { runner } from './jobs/runner.js'
import { wizardRouter } from './routes/wizard.js'

runner.hooks = brandingHooks()

const app = express()
app.use(express.json({ limit: '10mb' }))

const pkgVersion = process.env.npm_package_version || '0.1.0'
// Build stamp: this file's mtime. Lets a newly started PRISM recognize that
// the instance already on the port is running older code and take over.
const BUILD_STAMP = statSync(fileURLToPath(import.meta.url)).mtimeMs

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'prism', version: pkgVersion, port: PORT, build: BUILD_STAMP })
})

/** Loopback-only takeover: a newer PRISM asks this one to step aside. */
app.post('/api/shutdown', (_req, res) => {
  res.json({ ok: true })
  console.log('Shutting down: a newer PRISM is taking over this port.')
  setTimeout(() => process.exit(0), 150)
})

app.use('/api/modules', modulesRouter)
app.use('/api', jobsRouter)
app.use('/api/doctor', doctorRouter)
app.use('/api/artifacts', artifactsRouter)
app.use('/api/voice', pronounceRouter)
app.use('/api/transcribe', transcribeRouter)
app.use('/api/branding', brandingRouter)
app.use('/api/kb', kbRouter)
app.use('/api/review', reviewRouter)
app.use('/api/chat', chatRouter)
app.use('/api/wizard', wizardRouter)
app.use('/preview', previewRouter)

// Production: serve the built web UI. In dev, Vite serves it and proxies /api.
if (existsSync(WEB_DIST)) {
  app.use(express.static(WEB_DIST))
  app.get(/^\/(?!api|preview).*/, (_req, res) => {
    res.sendFile(path.join(WEB_DIST, 'index.html'))
  })
}

function listen(attempt: number): void {
  const server = app.listen(PORT, '127.0.0.1', () => {
    console.log(`PRISM: http://127.0.0.1:${PORT}`)
  })
  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code !== 'EADDRINUSE') throw err
    void handlePortBusy(attempt)
  })
}

/**
 * The port is busy. If the occupant is another PRISM (typically one Atrium
 * auto-spawned before the code was updated), ask it to step aside and retry;
 * a same-build twin or a non-PRISM occupant means we bow out instead.
 */
async function handlePortBusy(attempt: number): Promise<void> {
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/api/health`, { signal: AbortSignal.timeout(2000) })
    const health = (await res.json()) as { app?: string; build?: number }
    if (health.app === 'prism' && attempt < 3) {
      if (health.build === BUILD_STAMP) {
        console.log(`PRISM is already running this exact build on port ${PORT} — nothing to do.`)
        process.exit(0)
      }
      console.log(`Another PRISM (older build) holds port ${PORT} — asking it to step aside…`)
      await fetch(`http://127.0.0.1:${PORT}/api/shutdown`, { method: 'POST', signal: AbortSignal.timeout(2000) }).catch(() => undefined)
      setTimeout(() => listen(attempt + 1), 700)
      return
    }
  } catch {
    /* not answering health — some other process owns the port */
  }
  console.error(`Port ${PORT} is in use by something that isn't PRISM (or won't yield). Set PRISM_PORT to use another port.`)
  process.exit(1)
}

listen(0)
