import { Router } from 'express'
import multer from 'multer'
import { existsSync, rmSync } from 'node:fs'
import path from 'node:path'
import { MODULES_DIR, UPLOADS_DIR } from '../config.js'
import { assertSlug } from '../modules.js'
import {
  PRESETS, contrastOnWhite, readBranding, removeLogo, saveLogo, writeBranding, type Branding
} from '../branding.js'

export const brandingRouter = Router()
const upload = multer({ dest: UPLOADS_DIR, limits: { fileSize: 8 * 1024 * 1024 } })

function ok(slug: string): boolean {
  try {
    assertSlug(slug)
  } catch {
    return false
  }
  return existsSync(path.join(MODULES_DIR, slug))
}

brandingRouter.get('/presets', (_req, res) => {
  res.json(PRESETS.map((p) => ({ ...p, ratios: [p.brand1, p.brand2, p.brand3].map((c) => +contrastOnWhite(c).toFixed(2)) })))
})

brandingRouter.get('/:slug', (req, res) => {
  if (!ok(req.params.slug)) {
    res.status(404).json({ error: 'No such module' })
    return
  }
  res.json(readBranding(req.params.slug))
})

brandingRouter.put('/:slug', (req, res) => {
  if (!ok(req.params.slug)) {
    res.status(404).json({ error: 'No such module' })
    return
  }
  const current = readBranding(req.params.slug)
  const next: Branding = { ...current, ...(req.body as Partial<Branding>) }
  const problems = writeBranding(req.params.slug, next)
  if (problems.length) {
    res.status(400).json({ problems })
    return
  }
  res.json(readBranding(req.params.slug))
})

brandingRouter.post('/:slug/logo', upload.single('file'), (req, res) => {
  if (!ok(req.params.slug) || !req.file) {
    res.status(400).json({ error: 'No module or no file' })
    return
  }
  try {
    const name = saveLogo(req.params.slug, req.file.path, req.file.originalname || 'logo.png')
    const b = readBranding(req.params.slug)
    // alt text may follow in a PUT; keep any existing alt
    writeBranding(req.params.slug, { ...b, logo: name, logoAlt: b.logoAlt || 'Organization logo' })
    res.json(readBranding(req.params.slug))
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
  } finally {
    rmSync(req.file.path, { force: true })
  }
})

brandingRouter.delete('/:slug/logo', (req, res) => {
  if (!ok(req.params.slug)) {
    res.status(404).json({ error: 'No such module' })
    return
  }
  removeLogo(req.params.slug)
  res.json(readBranding(req.params.slug))
})

brandingRouter.get('/:slug/logo/file', (req, res) => {
  if (!ok(req.params.slug)) {
    res.status(404).end()
    return
  }
  const b = readBranding(req.params.slug)
  if (!b.logo) {
    res.status(404).end()
    return
  }
  res.sendFile(path.join(MODULES_DIR, req.params.slug, b.logo))
})
