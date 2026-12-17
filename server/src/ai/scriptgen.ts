import { z } from 'zod'
import { readSettings } from '../config.js'
import { findNameCollisions } from '../schema/invariants.js'
import {
  ApSchema, LabSchema, MetaSchema, RefsSchema, QuizSchema
} from '../schema/data.js'
import { generateValidJson, type ChatMessage } from './ollama.js'
import { exampleFile, examplePySection, otherModuleTexts, systemPrompt } from './prompts.js'

/**
 * Chunked script generation. The lesson is produced as structured JSON the
 * whole way, so the final data.json is assembled deterministically — the model
 * never writes Python or does index arithmetic the invariants can't check.
 */

export const OutlineSchema = z.object({
  title: z.string().min(3),
  idea: z.string().min(10),
  characters: z.array(z.object({ name: z.string().min(2), bio: z.string().min(10) })).min(1).max(6),
  terms: z.array(z.object({ term: z.string().min(2), plain: z.string().min(5) })).min(1),
  parts: z.array(z.object({
    name: z.string().min(3),
    scenes: z.array(z.object({ title: z.string().min(2), gist: z.string().min(10) })).min(1).max(5)
  })).min(2).max(6)
})
export type Outline = z.infer<typeof OutlineSchema>

export const PartScriptSchema = z.object({
  scenes: z.array(z.object({
    title: z.string().min(2),
    onScreen: z.string().min(40),
    captions: z.array(z.string().min(8)).min(2).max(12)
  })).min(1),
  checkin: QuizSchema.omit({ after: true })
})
export type PartScript = z.infer<typeof PartScriptSchema>

export interface SourceBundle {
  topic: string
  audience?: string
  sources: { name: string; text: string }[]
  uploadedScript?: string
}

const SOURCE_CAP = 24000 // chars ≈ 6–8k tokens

export function sourceBlock(b: SourceBundle): string {
  let out = `Lesson topic: ${b.topic}\nAudience: ${b.audience || 'RBT trainees (new Registered Behavior Technicians)'}\n`
  if (b.uploadedScript) out += `\nThe author supplied this script/draft — treat it as the primary source and preserve its wording where you can:\n---\n${b.uploadedScript}\n---\n`
  let budget = SOURCE_CAP - out.length
  for (const s of b.sources) {
    if (budget <= 400) break
    const chunk = s.text.slice(0, Math.min(s.text.length, budget))
    out += `\nSource "${s.name}":\n---\n${chunk}\n---\n`
    budget -= chunk.length + s.name.length + 20
  }
  return out
}

function settingsModel(): string {
  return readSettings().scriptModel
}

export async function generateOutline(
  bundle: SourceBundle,
  slug: string,
  onToken?: (t: string) => void
): Promise<{ outline: Outline; renames: string[] }> {
  const others = otherModuleTexts(slug)
  const usedNames = new Set<string>()
  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt() },
    {
      role: 'user',
      content: `${sourceBlock(bundle)}
Plan a lesson of 8–14 short scenes in 3–5 parts (each part ends with a check-in; keep parts to 2–4 scenes).

The example lesson "One Trial at a Time" opens like this, for tone and scope:
---
${exampleFile('script.md').slice(0, 2600)}
---

Reply with JSON only:
{
  "title": "lesson title",
  "idea": "one-line lesson concept",
  "characters": [{"name": "Full Name", "bio": "age, pronouns, strengths and interests, their own goal, who supports them"}],
  "terms": [{"term": "technical term used", "plain": "plain-words definition"}],
  "parts": [{"name": "part name", "scenes": [{"title": "scene title", "gist": "1–2 sentences on what happens and what is on screen"}]}]
}`
    }
  ]
  const { value } = await generateValidJson({
    model: settingsModel(),
    messages,
    schema: OutlineSchema,
    invariants: (o) => {
      const problems: string[] = []
      const total = o.parts.reduce((n, p) => n + p.scenes.length, 0)
      if (total < 6 || total > 16) problems.push(`Lesson has ${total} scenes; aim for 8–14`)
      const collisions = findNameCollisions(o.characters.map((c) => c.name), others)
      for (const c of collisions) {
        problems.push(`The name "${c.name}" is already used in the lesson "${c.slug}" — every lesson needs all-new people. Pick a different name (not: ${[...usedNames].join(', ') || 'n/a'}).`)
        usedNames.add(c.name)
      }
      return problems
    },
    retries: 3,
    onToken
  })
  return { outline: value, renames: [...usedNames] }
}

export async function generatePartScript(opts: {
  bundle: SourceBundle
  outline: Outline
  partIndex: number
  priorCaptionTail: string
  onToken?: (t: string) => void
}): Promise<PartScript> {
  const { bundle, outline, partIndex } = opts
  const part = outline.parts[partIndex]
  const exampleScript = exampleFile('script.md')
  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt() },
    {
      role: 'user',
      content: `${sourceBlock(bundle)}
Lesson outline (JSON): ${JSON.stringify(outline)}

Write part ${partIndex + 1} of ${outline.parts.length}: "${part.name}" — scenes: ${part.scenes.map((s) => s.title).join(' · ')}.
${opts.priorCaptionTail ? `The narration so far ends with: "…${opts.priorCaptionTail}"` : 'This opens the lesson, so introduce the main person warmly, strengths first.'}

For each scene give:
- "onScreen": the full visual description (this becomes the audio description and alt text — describe everything on screen, including any text shown).
- "captions": the narration, one SHORT sentence per caption (what the voice reads; 3–8 captions per scene).
End the part with one check-in ("checkin") that tests a term or how it works: a question and 2–3 options, exactly one correct (1), each option with feedback that teaches.

The example lesson writes scenes like this:
---
${exampleScript.slice(2600, 5200)}
---

Reply with JSON only — BOTH top-level keys ("scenes" AND "checkin") are required:
{"scenes": [{"title": "...", "onScreen": "...", "captions": ["...", "..."]}], "checkin": {"q": "...", "o": [["option", 1, "feedback"], ["option", 0, "feedback"]]}}`
    }
  ]
  const { value } = await generateValidJson({
    model: settingsModel(),
    messages,
    temperature: 0.45,
    schema: PartScriptSchema,
    invariants: (p) => {
      const problems: string[] = []
      if (p.scenes.length !== part.scenes.length) {
        problems.push(`The outline gives this part ${part.scenes.length} scenes; you wrote ${p.scenes.length}. Match the outline.`)
      }
      const right = p.checkin.o.filter((o) => o[1] === 1).length
      if (right !== 1) problems.push(`The check-in has ${right} correct options; exactly one must be 1.`)
      return problems
    },
    retries: 2,
    onToken: opts.onToken
  })
  return value
}

export async function generateApplyIt(opts: {
  bundle: SourceBundle
  outline: Outline
  scriptSummary: string
  sceneCount: number
  onToken?: (t: string) => void
}): Promise<z.infer<typeof ApSchema>> {
  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt() },
    {
      role: 'user',
      content: `Lesson "${opts.outline.title}" — the narration so far:
${opts.scriptSummary}

Write the "Apply it to real life" section: a worked example plus exactly 3 practice scenarios with ALL-NEW people (not the lesson's main characters, and never people from other lessons). Mix ages and settings. Scene indexes run 0–${opts.sceneCount - 1}; "see"/"seeEx" are [first, last] scene indexes to rewatch. Each scenario's "opts" items are [choice, 1 or 0, why it fits or falls short, how to fix (empty string for the correct choice)] with exactly one correct. "four" is four short answers: Include…, Track…, Validate…, Honor no….

Here is the example module's AP for shape and tone (Python literal; your JSON must use the same keys):
---
${examplePySection('AP').slice(0, 7000)}
---

Reply with JSON only, matching that structure exactly.`
    }
  ]
  const { value } = await generateValidJson({
    model: settingsModel(),
    messages,
    schema: ApSchema,
    invariants: (ap) => {
      const problems: string[] = []
      if (ap.practice.length !== 3) problems.push(`Need exactly 3 practice scenarios; got ${ap.practice.length}`)
      for (const [i, p] of ap.practice.entries()) {
        if (p.see.some((s) => s >= opts.sceneCount)) problems.push(`practice[${i}].see points past the last scene (${opts.sceneCount - 1})`)
      }
      if (ap.seeEx.some((s) => s >= opts.sceneCount)) problems.push(`seeEx points past the last scene (${opts.sceneCount - 1})`)
      return problems
    },
    retries: 2,
    onToken: opts.onToken
  })
  return value
}

export async function generateLab(opts: {
  outline: Outline
  scriptSummary: string
  sceneCount: number
  onToken?: (t: string) => void
}): Promise<z.infer<typeof LabSchema>> {
  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt() },
    {
      role: 'user',
      content: `Lesson "${opts.outline.title}" — the narration so far:
${opts.scriptSummary}

Write the practice lab: two choose-the-match activities ("pairs", 5–7 items each) and one sort-into-two-boxes activity ("sort", 6–8 cards). Every item teaches through its explanation. "see" entries are [[firstScene, lastScene], "what to rewatch"] with scene indexes 0–${opts.sceneCount - 1}. "T"/"I"/"X"/"hint" each have exactly 3 entries (titles, instructions, takeaways, hints — hint[2] may be ""). "fig" is [null, null]. "cols"/"colsub" name the two sort boxes.

Here is the example module's LAB for shape and tone (Python literal; your JSON must use the same keys):
---
${examplePySection('LAB').slice(0, 7000)}
---

Reply with JSON only, matching that structure exactly.`
    }
  ]
  const { value } = await generateValidJson({
    model: settingsModel(),
    messages,
    schema: LabSchema,
    invariants: (lab) => {
      const problems: string[] = []
      for (const [i, [range]] of lab.see.entries()) {
        if (range.some((s: number) => s >= opts.sceneCount)) problems.push(`see[${i}] points past the last scene`)
      }
      return problems
    },
    retries: 2,
    onToken: opts.onToken
  })
  return value
}

export async function generateMeta(opts: {
  outline: Outline
  slug: string
  scriptSummary: string
  onToken?: (t: string) => void
}): Promise<z.infer<typeof MetaSchema>> {
  const fn = opts.outline.title.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt() },
    {
      role: 'user',
      content: `Lesson "${opts.outline.title}" — the narration:
${opts.scriptSummary}

Write the lesson details (META). Use FN "${fn}", key "prism-${opts.slug}", scorm "PRISM_${fn.toUpperCase().slice(0, 40)}".
- "obj": 3–5 learning objectives, each ending with its RBT Task List (3rd ed.) code in parentheses.
- "tco": the task codes as one string, e.g. "RBT Task List (3rd ed.): C-3, E-2".
- "notes": the quick-notes body as blocks: ["H", heading], ["P", paragraph], ["T", "Bold term: ", text], ["B", [bullets]], ["N", [numbered steps]], ["TBL", [[header row], [row]...], caption, 10]. Cover key terms, how-to steps, and a what-to-tell-your-supervisor list.
- "search": a 100+ word page description. "carry": one question to carry through the lesson. "keyideas": 5–8 takeaways.

Here is the example module's META for shape and tone (Python literal; your JSON must use the same keys, but "notes" uses JSON arrays instead of tuples):
---
${examplePySection('META').slice(0, 6000)}
---

Reply with JSON only.`
    }
  ]
  const { value } = await generateValidJson({
    model: settingsModel(),
    messages,
    schema: MetaSchema,
    retries: 2,
    onToken: opts.onToken
  })
  return value
}

export async function generateRefs(opts: {
  bundle: SourceBundle
  outline: Outline
  onToken?: (t: string) => void
}): Promise<z.infer<typeof RefsSchema>> {
  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt() },
    {
      role: 'user',
      content: `${sourceBlock(opts.bundle)}
List the APA 7 references for lesson "${opts.outline.title}". Only sources you are confident are real — prefer ones named in the source material above; include the BACB RBT ethics code if the lesson touches ethics. Each reference is a three-part array: [before-italics, italicized title, after-italics].

Example:
${exampleFile('refs.py').slice(0, 1200)}

Reply with JSON only: [["Author, A. (2022). ", "Italic title", ". Publisher. https://…"], …]`
    }
  ]
  const { value } = await generateValidJson({
    model: settingsModel(),
    messages,
    schema: RefsSchema,
    retries: 2,
    onToken: opts.onToken
  })
  return value
}
