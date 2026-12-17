import express from 'express'
import { existsSync } from 'node:fs'
import path from 'node:path'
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
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'prism', version: pkgVersion, port: PORT })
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

app.listen(PORT, '127.0.0.1', () => {
  console.log(`PRISM: http://127.0.0.1:${PORT}`)
}).on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is in use. Is another PRISM running? Set PRISM_PORT to change it.`)
    process.exit(1)
  }
  throw err
})
