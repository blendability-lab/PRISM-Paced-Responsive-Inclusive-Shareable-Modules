import { Router } from 'express'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { BUILD_DIR, ENGINE_DIR, ENGINE_PYTHON } from '../config.js'
import { run } from '../doctor.js'
import { assertSlug } from '../modules.js'

export const pronounceRouter = Router()

/**
 * What will the voice say for a word? Runs voicelib.py --phonemes.
 * voicelib imports module_pronunciations when run inside a module's work dir,
 * so prefer that cwd when the module has been prepared at least once.
 */
pronounceRouter.get('/phonemes', async (req, res) => {
  const word = String(req.query.word || '').trim()
  const slug = String(req.query.slug || '').trim()
  if (!word) {
    res.status(400).json({ error: 'word is required' })
    return
  }
  if (!existsSync(ENGINE_PYTHON)) {
    res.status(503).json({ error: 'engine venv missing — run Doctor setup first' })
    return
  }
  let cwd = ENGINE_DIR
  let script = path.join('pipeline', 'voicelib.py')
  if (slug) {
    try {
      assertSlug(slug)
      const work = path.join(BUILD_DIR, slug, 'work')
      if (existsSync(path.join(work, 'voicelib.py'))) {
        cwd = work
        script = 'voicelib.py'
      }
    } catch {
      /* fall back to pipeline copy */
    }
  }
  const r = await run(ENGINE_PYTHON, [script, '--phonemes', word], { cwd })
  if (r.code !== 0) {
    res.status(500).json({ error: r.out.trim().split('\n').pop() || 'phoneme lookup failed' })
    return
  }
  res.json({ word, output: r.out.trim() })
})
