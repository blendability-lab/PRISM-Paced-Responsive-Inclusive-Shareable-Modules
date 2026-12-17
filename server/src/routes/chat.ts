import { Router } from 'express'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { MODULES_DIR, readSettings } from '../config.js'
import { assertSlug } from '../modules.js'
import { chat, type ChatMessage } from '../ai/ollama.js'
import { lessonText } from './review.js'

export const chatRouter = Router()

/**
 * Lesson chat: talk to a persona about THIS lesson — a content expert kicking
 * the tires, a brand-new learner reacting, an accessibility reviewer, a
 * skeptic. The persona reads the lesson text; the conversation stays local.
 */

export const PERSONAS: Record<string, { name: string; prompt: string }> = {
  expert: {
    name: 'Content expert',
    prompt: 'You are a seasoned subject-matter expert reviewing this lesson. Be collegial and specific: what is accurate, what is oversimplified, what a practitioner would push back on, what is missing. Cite the scene or section you mean.'
  },
  learner: {
    name: 'New learner',
    prompt: 'You are exactly the learner this lesson is written for, seeing the material for the first time. React honestly: what clicked, what confused you, which words you had to reread, where you wanted an example. Stay in character.'
  },
  accessibility: {
    name: 'Accessibility reviewer',
    prompt: 'You review lessons for accessibility and inclusion: plain language, cognitive load, whether on-screen descriptions would work as audio description, whether feedback teaches without shaming, strengths-based framing. Point to the exact text.'
  },
  skeptic: {
    name: 'Skeptical colleague',
    prompt: 'You are a sharp, good-faith skeptic. Probe the weakest claims in this lesson: what evidence is thin, which advice could backfire in practice, what edge cases it ignores. Be direct but constructive.'
  }
}

chatRouter.get('/personas', (_req, res) => {
  res.json(Object.entries(PERSONAS).map(([id, p]) => ({ id, name: p.name })))
})

chatRouter.post('/:slug', async (req, res) => {
  try {
    assertSlug(req.params.slug)
  } catch {
    res.status(400).json({ error: 'Bad slug' })
    return
  }
  if (!existsSync(path.join(MODULES_DIR, req.params.slug))) {
    res.status(404).json({ error: 'No such module' })
    return
  }
  const { persona, messages } = req.body as { persona?: string; messages?: ChatMessage[] }
  const p = PERSONAS[persona ?? 'expert'] ?? PERSONAS.expert
  const history = (messages ?? []).filter((m) => m.role === 'user' || m.role === 'assistant').slice(-16)
  const lesson = lessonText(req.params.slug)
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  })
  const send = (event: string, data: unknown): void => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  }
  try {
    await chat({
      model: readSettings().scriptModel,
      messages: [
        {
          role: 'system',
          content: `${p.prompt}\n\nTHE LESSON YOU ARE DISCUSSING:\n---\n${lesson.slice(0, 24_000) || '(no script yet — say so and discuss the idea instead)'}\n---\nKeep replies focused and conversational (a few short paragraphs at most). Everything stays between you and the author.`
        },
        ...history
      ],
      temperature: 0.7,
      onToken: (t) => send('token', t)
    })
    send('end', { ok: true })
  } catch (err) {
    send('error', (err as Error).message)
    send('end', { ok: false })
  }
  res.end()
})
