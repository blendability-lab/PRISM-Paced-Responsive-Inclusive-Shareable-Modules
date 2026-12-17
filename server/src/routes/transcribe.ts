import { Router } from 'express'
import multer from 'multer'
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { UPLOADS_DIR } from '../config.js'
import { run } from '../doctor.js'

export const transcribeRouter = Router()

const upload = multer({ dest: UPLOADS_DIR, limits: { fileSize: 300 * 1024 * 1024 } })

function findBin(names: string[]): string | null {
  const dirs = [...(process.env.PATH || '').split(':'), '/opt/homebrew/bin', '/usr/local/bin']
  for (const n of names) {
    for (const d of dirs) {
      const p = path.join(d, n)
      if (existsSync(p)) return p
    }
  }
  return null
}

/** Find a whisper.cpp ggml model, preferring small multilingual ones. */
function findWhisperModel(): string | null {
  const candidates = [
    path.join(homedir(), '.cache', 'whisper'),
    path.join(homedir(), 'Library', 'Application Support', 'whisper'),
    '/opt/homebrew/share/whisper-cpp',
    '/opt/homebrew/opt/whisper-cpp/share'
  ]
  const found: string[] = []
  for (const dir of candidates) {
    if (!existsSync(dir)) continue
    for (const f of readdirSync(dir)) {
      if (f.startsWith('ggml-') && f.endsWith('.bin')) found.push(path.join(dir, f))
    }
  }
  const order = ['base.en', 'base', 'small.en', 'small', 'medium.en', 'medium', 'tiny.en', 'tiny', 'large']
  found.sort((a, b) => {
    const rank = (p: string): number => {
      const i = order.findIndex((o) => p.includes(o))
      return i < 0 ? 99 : i
    }
    return rank(a) - rank(b)
  })
  return found[0] ?? null
}

/** Audio upload → text, fully local (ffmpeg + whisper-cli). */
transcribeRouter.post('/audio', upload.single('file'), async (req, res) => {
  const file = req.file
  if (!file) {
    res.status(400).json({ error: 'No audio file uploaded' })
    return
  }
  const cleanup = (extra?: string): void => {
    rmSync(file.path, { force: true })
    if (extra) rmSync(extra, { force: true })
  }
  try {
    const ffmpeg = findBin(['ffmpeg'])
    const whisper = findBin(['whisper-cli', 'whisper-cpp'])
    if (!ffmpeg || !whisper) {
      res.status(503).json({ error: 'Needs ffmpeg and whisper-cli (brew install whisper-cpp)' })
      cleanup()
      return
    }
    const model = findWhisperModel()
    if (!model) {
      res.status(503).json({
        error:
          'No whisper model found. Download one, e.g.: curl -L -o ~/.cache/whisper/ggml-base.en.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin (create ~/.cache/whisper first)'
      })
      cleanup()
      return
    }
    const wav = file.path + '.wav'
    const conv = await run(ffmpeg, ['-y', '-i', file.path, '-ar', '16000', '-ac', '1', wav])
    if (conv.code !== 0) {
      res.status(400).json({ error: 'ffmpeg could not read that audio file' })
      cleanup(wav)
      return
    }
    const out = await run(whisper, ['-m', model, '-f', wav, '-otxt', '-of', wav, '-np'])
    const txtPath = wav + '.txt'
    if (out.code !== 0 || !existsSync(txtPath)) {
      res.status(500).json({ error: 'whisper-cli failed: ' + out.out.trim().split('\n').pop() })
      cleanup(wav)
      return
    }
    const text = readFileSync(txtPath, 'utf8').trim()
    rmSync(txtPath, { force: true })
    cleanup(wav)
    res.json({ text, model: path.basename(model) })
  } catch (err) {
    cleanup()
    res.status(500).json({ error: (err as Error).message })
  }
})

/** Document upload → text (txt/md direct; docx/pdf via soffice/pdftotext). */
transcribeRouter.post('/document', upload.single('file'), async (req, res) => {
  const file = req.file
  if (!file) {
    res.status(400).json({ error: 'No file uploaded' })
    return
  }
  const name = file.originalname || 'document'
  const ext = path.extname(name).toLowerCase()
  try {
    if (['.txt', '.md', '.markdown'].includes(ext)) {
      res.json({ name, text: readFileSync(file.path, 'utf8') })
      return
    }
    if (ext === '.pdf') {
      const pdftotext = findBin(['pdftotext'])
      if (pdftotext) {
        const out = file.path + '.txt'
        const r = await run(pdftotext, ['-layout', file.path, out])
        if (r.code === 0 && existsSync(out)) {
          const text = readFileSync(out, 'utf8')
          rmSync(out, { force: true })
          res.json({ name, text })
          return
        }
      }
    }
    // docx, odt, pdf fallback → LibreOffice
    const soffice = findBin(['soffice', 'libreoffice'])
    if (!soffice) {
      res.status(503).json({ error: `Cannot extract ${ext} without LibreOffice installed` })
      return
    }
    const r = await run(soffice, ['--headless', '--convert-to', 'txt:Text', '--outdir', UPLOADS_DIR, file.path])
    const out = path.join(UPLOADS_DIR, path.basename(file.path) + '.txt')
    if (r.code !== 0 || !existsSync(out)) {
      res.status(400).json({ error: `Could not extract text from ${name}` })
      return
    }
    const text = readFileSync(out, 'utf8')
    rmSync(out, { force: true })
    res.json({ name, text })
  } finally {
    rmSync(file.path, { force: true })
  }
})
