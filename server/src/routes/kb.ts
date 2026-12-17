import { Router } from 'express'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { readSettings, writeSettings } from '../config.js'

export const kbRouter = Router()

const SKIP_DIRS = new Set(['node_modules', '.git', '.obsidian', '.trash', 'build', 'dist', '.venv'])
const MAX_FILES = 4000
const MAX_FILE_BYTES = 1_500_000
const EXTS = new Set(['.md', '.txt', '.markdown'])

interface Hit {
  path: string
  name: string
  folder: string
  snippet: string
}

function* walk(dir: string, depth: number, budget: { n: number }): Generator<string> {
  if (depth > 6 || budget.n <= 0) return
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const e of entries) {
    if (budget.n <= 0) return
    if (e.name.startsWith('.') || SKIP_DIRS.has(e.name)) continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) yield* walk(p, depth + 1, budget)
    else if (EXTS.has(path.extname(e.name).toLowerCase())) {
      budget.n--
      yield p
    }
  }
}

function underKbFolder(p: string): boolean {
  const resolved = path.resolve(p)
  return readSettings().kbFolders.some((f) => {
    const root = path.resolve(f)
    return resolved === root || resolved.startsWith(root + path.sep)
  })
}

kbRouter.get('/folders', (_req, res) => {
  const folders = readSettings().kbFolders
  res.json(folders.map((f) => ({ path: f, exists: existsSync(f) })))
})

kbRouter.put('/folders', (req, res) => {
  const { folders } = req.body as { folders?: string[] }
  if (!Array.isArray(folders) || folders.some((f) => typeof f !== 'string')) {
    res.status(400).json({ error: 'folders must be a list of paths' })
    return
  }
  const cleaned = folders.map((f) => f.trim()).filter(Boolean)
  const missing = cleaned.filter((f) => !existsSync(f))
  writeSettings({ kbFolders: cleaned })
  res.json({ folders: cleaned, missing })
})

/** Local search across the knowledge folders: filename and content matches. */
kbRouter.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase()
  if (q.length < 2) {
    res.json([])
    return
  }
  const terms = q.split(/\s+/).filter((t) => t.length >= 2)
  const hits: Hit[] = []
  const budget = { n: MAX_FILES }
  for (const folder of readSettings().kbFolders) {
    if (!existsSync(folder)) continue
    for (const file of walk(folder, 0, budget)) {
      const name = path.basename(file)
      let text = ''
      try {
        if (statSync(file).size > MAX_FILE_BYTES) continue
        text = readFileSync(file, 'utf8')
      } catch {
        continue
      }
      const lower = (name + '\n' + text).toLowerCase()
      if (!terms.every((t) => lower.includes(t))) continue
      const i = text.toLowerCase().indexOf(terms[0])
      const snippet = i >= 0 ? text.slice(Math.max(0, i - 60), i + 160).replace(/\s+/g, ' ') : text.slice(0, 180).replace(/\s+/g, ' ')
      hits.push({ path: file, name, folder, snippet })
      if (hits.length >= 20) break
    }
    if (hits.length >= 20) break
  }
  res.json(hits)
})

/** Full text of one note — only from inside a configured knowledge folder. */
kbRouter.get('/file', (req, res) => {
  const p = String(req.query.path || '')
  if (!p || !underKbFolder(p) || !existsSync(p)) {
    res.status(404).json({ error: 'Not inside a knowledge folder' })
    return
  }
  res.json({ name: path.basename(p), text: readFileSync(p, 'utf8').slice(0, 200_000) })
})
