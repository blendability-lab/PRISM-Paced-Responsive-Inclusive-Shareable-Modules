import { Router } from 'express'
import { z } from 'zod'
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { CRITERIA_DIR, MODULES_DIR, readSettings } from '../config.js'
import { assertSlug } from '../modules.js'
import { openSSE } from '../sse.js'
import { generateValidJson } from '../ai/ollama.js'
import { BEHAVIOR_RULES, UNIVERSAL_RULES } from '../ai/prompts.js'

export const reviewRouter = Router()

/**
 * Review & checks: the lesson's own text is read against review criteria —
 * the built-in inclusive-content rules plus any documents the author adds
 * (department standards, their own inclusivity checklist, style guides).
 * Everything runs on the local model; findings are suggestions for the
 * human, never auto-applied.
 */

const BUILT_IN = {
  id: 'built-in',
  name: 'Inclusive content check (built in)',
  text: `${UNIVERSAL_RULES}\n\n${BEHAVIOR_RULES}\n\nAlso check: every technical term is defined in plain words right after first use; check-in feedback teaches rather than scolds; no scenario shames a learner or family; people are not reduced to a diagnosis or deficit.`
}

const FindingsSchema = z.object({
  findings: z.array(z.object({
    severity: z.enum(['ok', 'suggestion', 'concern']),
    where: z.string().min(2),
    quote: z.string(),
    note: z.string().min(5)
  })).max(20),
  summary: z.string().min(10)
})

function slugOk(slug: string): boolean {
  try {
    assertSlug(slug)
  } catch {
    return false
  }
  return existsSync(path.join(MODULES_DIR, slug))
}

function criteriaList(): { id: string; name: string; builtIn: boolean }[] {
  const user = existsSync(CRITERIA_DIR)
    ? readdirSync(CRITERIA_DIR).filter((f) => f.endsWith('.md')).map((f) => ({
        id: f, name: f.replace(/\.md$/, '').replace(/-/g, ' '), builtIn: false
      }))
    : []
  return [{ id: BUILT_IN.id, name: BUILT_IN.name, builtIn: true }, ...user]
}

function criterionText(id: string): string | null {
  if (id === BUILT_IN.id) return BUILT_IN.text
  if (!/^[\w .-]+\.md$/.test(id)) return null
  const p = path.join(CRITERIA_DIR, id)
  return existsSync(p) ? readFileSync(p, 'utf8') : null
}

reviewRouter.get('/criteria', (_req, res) => {
  res.json(criteriaList())
})

reviewRouter.post('/criteria', (req, res) => {
  const { name, text } = req.body as { name?: string; text?: string }
  if (!name?.trim() || !text?.trim()) {
    res.status(400).json({ error: 'name and text are required' })
    return
  }
  const id = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) + '.md'
  mkdirSync(CRITERIA_DIR, { recursive: true })
  writeFileSync(path.join(CRITERIA_DIR, id), text)
  res.status(201).json(criteriaList())
})

reviewRouter.get('/criteria/:id', (req, res) => {
  const text = criterionText(req.params.id)
  if (text === null) {
    res.status(404).json({ error: 'No such criterion' })
    return
  }
  res.json({ id: req.params.id, text })
})

reviewRouter.delete('/criteria/:id', (req, res) => {
  if (req.params.id === BUILT_IN.id || !/^[\w .-]+\.md$/.test(req.params.id)) {
    res.status(400).json({ error: 'Cannot delete that' })
    return
  }
  rmSync(path.join(CRITERIA_DIR, req.params.id), { force: true })
  res.json(criteriaList())
})

/** The lesson text a reviewer reads: script + check-ins + apply-it + lab. */
export function lessonText(slug: string): string {
  const dir = path.join(MODULES_DIR, slug)
  const parts: string[] = []
  const script = path.join(dir, 'script.md')
  if (existsSync(script)) parts.push(readFileSync(script, 'utf8'))
  const wizard = path.join(dir, '.wizard', 'project.json')
  if (existsSync(wizard)) {
    try {
      const w = JSON.parse(readFileSync(wizard, 'utf8'))
      if (w.ap) parts.push('APPLY-IT SECTION (JSON):\n' + JSON.stringify(w.ap, null, 1))
      if (w.lab) parts.push('PRACTICE LAB (JSON):\n' + JSON.stringify(w.lab, null, 1))
    } catch {
      /* script.md alone is fine */
    }
  }
  return parts.join('\n\n').slice(0, 40_000)
}

/** Run selected criteria over the lesson; SSE streams per-criterion results. */
reviewRouter.get('/:slug/run', async (req, res) => {
  if (!slugOk(req.params.slug)) {
    res.status(404).json({ error: 'No such module' })
    return
  }
  const ids = String(req.query.criteria || BUILT_IN.id).split(',').filter(Boolean)
  const text = lessonText(req.params.slug)
  const sse = openSSE(res)
  if (!text.trim() || text.trim().length < 200) {
    sse.send('error', 'This lesson has no script yet — run the wizard first.')
    sse.send('end', { ok: false })
    sse.close()
    return
  }
  const report: { id: string; name: string; findings: unknown; summary: string; error?: string }[] = []
  for (const id of ids) {
    const criterion = criterionText(id)
    const name = criteriaList().find((c) => c.id === id)?.name ?? id
    if (criterion === null) continue
    sse.send('progress', { id, name })
    try {
      const { value } = await generateValidJson({
        model: readSettings().scriptModel,
        messages: [
          {
            role: 'system',
            content: 'You are a careful, kind reviewer of educational lessons. You check lesson text against review criteria and report findings a human author will act on. Quote the exact lesson text a finding is about. "ok" findings note what already works; "suggestion" = worth improving; "concern" = should be fixed before learners see it. Reply with JSON only.'
          },
          {
            role: 'user',
            content: `REVIEW CRITERIA:\n---\n${criterion.slice(0, 8000)}\n---\n\nLESSON TEXT:\n---\n${text}\n---\n\nReview the lesson against these criteria only. Reply with JSON:\n{"findings": [{"severity": "ok"|"suggestion"|"concern", "where": "Scene 3 / Check-in 2 / Apply-it scenario 1…", "quote": "the exact lesson text", "note": "what to do about it"}], "summary": "2-3 sentences"}\nAt most 12 findings; lead with concerns.`
          }
        ],
        schema: FindingsSchema,
        retries: 1,
        temperature: 0.3
      })
      report.push({ id, name, findings: value.findings, summary: value.summary })
      sse.send('result', { id, name, ...value })
    } catch (err) {
      const error = (err as Error).message.split('\n')[0]
      report.push({ id, name, findings: [], summary: '', error })
      sse.send('result', { id, name, findings: [], summary: '', error })
    }
  }
  const out = { ranAt: Date.now(), criteria: report }
  try {
    const dir = path.join(MODULES_DIR, req.params.slug, '.wizard')
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, 'review.json'), JSON.stringify(out, null, 1))
  } catch {
    /* report still streamed */
  }
  sse.send('end', { ok: true })
  sse.close()
})

reviewRouter.get('/:slug/last', (req, res) => {
  const p = path.join(MODULES_DIR, req.params.slug, '.wizard', 'review.json')
  if (!slugOk(req.params.slug) || !existsSync(p)) {
    res.json(null)
    return
  }
  res.json(JSON.parse(readFileSync(p, 'utf8')))
})
