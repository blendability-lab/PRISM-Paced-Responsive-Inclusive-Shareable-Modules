import { Router } from 'express'
import {
  EDITABLE_FILES, assertSlug, createModule, deleteModule, listModules,
  moduleInfo, readModuleFile, writeModuleFile, type EditableFile
} from '../modules.js'

export const modulesRouter = Router()

modulesRouter.get('/', (_req, res) => {
  res.json(listModules())
})

modulesRouter.post('/', (req, res) => {
  const { slug, title } = req.body as { slug?: string; title?: string }
  try {
    if (!slug || !title) throw new Error('slug and title are required')
    createModule(slug, title)
    res.status(201).json(moduleInfo(slug))
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
  }
})

modulesRouter.get('/:slug', (req, res) => {
  try {
    assertSlug(req.params.slug)
    res.json(moduleInfo(req.params.slug))
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
  }
})

modulesRouter.delete('/:slug', (req, res) => {
  try {
    deleteModule(req.params.slug)
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
  }
})

modulesRouter.get('/:slug/files/:name', (req, res) => {
  const name = req.params.name as EditableFile
  if (!EDITABLE_FILES.includes(name)) {
    res.status(400).json({ error: `Editable files: ${EDITABLE_FILES.join(', ')}` })
    return
  }
  try {
    assertSlug(req.params.slug)
    res.json({ name, content: readModuleFile(req.params.slug, name) })
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
  }
})

modulesRouter.put('/:slug/files/:name', (req, res) => {
  const name = req.params.name as EditableFile
  if (!EDITABLE_FILES.includes(name)) {
    res.status(400).json({ error: `Editable files: ${EDITABLE_FILES.join(', ')}` })
    return
  }
  const { content } = req.body as { content?: string }
  if (typeof content !== 'string') {
    res.status(400).json({ error: 'content (string) is required' })
    return
  }
  try {
    assertSlug(req.params.slug)
    writeModuleFile(req.params.slug, name, content)
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
  }
})
