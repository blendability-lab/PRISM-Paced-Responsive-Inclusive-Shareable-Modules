import { z } from 'zod'
import { readSettings } from '../config.js'
import { findNameCollisions } from '../schema/invariants.js'
import {
  ApSchema, LabSchema, MetaSchema, RefsSchema, QuizSchema
} from '../schema/data.js'
import { generateValidJson, type ChatMessage } from './ollama.js'
import { exampleFile, examplePySection, isBehaviorDomain, otherModuleTexts, systemPrompt } from './prompts.js'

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
  /** Subject area / who this teaches; drives the prompts. Default: RBT trainees. */
  domain?: string
  /** Standards framework for objectives (e.g. "RBT Task List (3rd ed.)"); blank = none. */
  framework?: string
  sources: { name: string; text: string }[]
  uploadedScript?: string
}

function domainOf(b: SourceBundle): { domain?: string; framework?: string } {
  return { domain: b.domain || b.audience, framework: b.framework }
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
    { role: 'system', content: systemPrompt(domainOf(bundle)) },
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
    { role: 'system', content: systemPrompt(domainOf(bundle)) },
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

/** Friendly keyed shape for apply-it — same idea as the lab draft: named
 *  fields for the model, engine tuples built in code. */
const Rewatch = z.object({
  firstScene: z.number().int().nonnegative(),
  lastScene: z.number().int().nonnegative()
})
const ApDraftSchema = z.object({
  intro: z.string().min(40),
  workedExample: z.object({
    setting: z.string().min(3),
    situation: z.string().min(20),
    question: z.string().min(5),
    steps: z.array(z.object({ label: z.string().min(2), action: z.string().min(10) })).min(3).max(6),
    note: z.string().min(10),
    rewatch: Rewatch
  }),
  scenarios: z.array(z.object({
    setting: z.string().min(3),
    situation: z.string().min(30),
    choices: z.array(z.object({
      choice: z.string().min(5),
      isCorrect: z.boolean(),
      why: z.string().min(10),
      fix: z.string()
    })).length(3),
    lens: z.string().min(10),
    four: z.object({
      include: z.string().min(5),
      track: z.string().min(5),
      validate: z.string().min(5),
      honorNo: z.string().min(5)
    }),
    supervisorQuestion: z.string().min(10),
    rewatch: Rewatch
  })).length(3)
})

export async function generateApplyIt(opts: {
  bundle: SourceBundle
  outline: Outline
  scriptSummary: string
  sceneCount: number
  onToken?: (t: string) => void
}): Promise<z.infer<typeof ApSchema>> {
  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt(domainOf(opts.bundle)) },
    {
      role: 'user',
      content: `Lesson "${opts.outline.title}" — the narration so far:
${opts.scriptSummary}

Write the "Apply it to real life" section: one worked example plus exactly 3 practice scenarios with ALL-NEW people (not the lesson's main characters, never people from other lessons). Mix ages (young children, teens, adults, older adults) and settings (home, school, clinic, community, work). Scene indexes run 0–${opts.sceneCount - 1}.

For tone, one scenario from the example lesson: "Desmond is four. During color trials, he keeps naming colors in his own words, like 'sky' for blue. The data sheet only lists 'blue.' His RBT has been marking those answers wrong." — the correct choice records what really happened and brings the scoring question to the supervisor the same day.

Reply with JSON only:
{
  "intro": "2–3 sentences introducing the section and the four questions every scenario asks (inclusion, tracking, validation, honoring no)",
  "workedExample": {"setting": "Name and context", "situation": "what happens", "question": "What does the RBT do?",
    "steps": [{"label": "Include them.", "action": "what the RBT does, with a scene pointer like (Scene 4)"}],
    "note": "why this works", "rewatch": {"firstScene": 0, "lastScene": 1}},
  "scenarios": [
    {"setting": "Name at place", "situation": "the dilemma",
     "choices": [{"choice": "an action", "isCorrect": false, "why": "why it falls short, with a scene pointer", "fix": "what to do instead"},
                 {"choice": "the right action", "isCorrect": true, "why": "why it fits", "fix": ""},
                 {"choice": "another action", "isCorrect": false, "why": "why it falls short", "fix": "what to do instead"}],
     "lens": "one dignity/inclusion insight",
     "four": {"include": "Include: …", "track": "Track: …", "validate": "Validate: …", "honorNo": "Honor no: …"},
     "supervisorQuestion": "the question to bring to the supervisor",
     "rewatch": {"firstScene": 0, "lastScene": 1}}
  ]
}
Exactly 3 scenarios, each with exactly 3 choices and exactly one "isCorrect": true.`
    }
  ]
  const { value } = await generateValidJson({
    model: settingsModel(),
    messages,
    schema: ApDraftSchema,
    invariants: (ap) => {
      const problems: string[] = []
      const checkRange = (r: z.infer<typeof Rewatch>, where: string): void => {
        if (r.lastScene >= opts.sceneCount) problems.push(`${where}.rewatch points past the last scene (${opts.sceneCount - 1})`)
        if (r.firstScene > r.lastScene) problems.push(`${where}.rewatch range is backwards`)
      }
      checkRange(ap.workedExample.rewatch, 'workedExample')
      ap.scenarios.forEach((s, i) => {
        checkRange(s.rewatch, `scenarios[${i}]`)
        const right = s.choices.filter((c) => c.isCorrect).length
        if (right !== 1) problems.push(`scenarios[${i}] has ${right} correct choices — exactly one must be isCorrect: true`)
        s.choices.forEach((c, j) => {
          if (!c.isCorrect && !c.fix.trim()) problems.push(`scenarios[${i}].choices[${j}] is wrong but has an empty "fix"`)
        })
      })
      return problems
    },
    retries: 2,
    onToken: opts.onToken
  })

  // Convert the friendly draft to the engine's AP shape and re-validate.
  const ap = {
    q: 'What would you do?',
    intro: value.intro,
    lensLabel: 'Inclusion lens',
    seeEx: [value.workedExample.rewatch.firstScene, value.workedExample.rewatch.lastScene],
    example: {
      setting: value.workedExample.setting,
      parts: [[value.workedExample.situation, '']],
      q: value.workedExample.question,
      steps: value.workedExample.steps.map((s) => [s.label, s.action]),
      note: value.workedExample.note
    },
    practice: value.scenarios.map((s) => ({
      setting: s.setting,
      see: [s.rewatch.firstScene, s.rewatch.lastScene],
      parts: [[s.situation, '']],
      opts: s.choices.map((c) => [c.choice, c.isCorrect ? 1 : 0, c.why, c.fix]),
      lens: s.lens,
      four: [s.four.include, s.four.track, s.four.validate, s.four.honorNo],
      sup: s.supervisorQuestion
    }))
  }
  return ApSchema.parse(ap)
}

/** Friendly keyed shape for the lab — 14B models fumble the engine's nested
 *  tuples, so we ask for named fields and convert to tuples in code. */
const LabDraftSchema = z.object({
  activity1: z.object({
    title: z.string().min(3),
    instructions: z.string().min(10),
    takeaway: z.string().min(10),
    hint: z.string(),
    items: z.array(z.object({
      prompt: z.string().min(3),
      options: z.array(z.string().min(1)).min(2).max(6),
      rightIndex: z.number().int().nonnegative(),
      why: z.string().min(5)
    })).min(4).max(8)
  }),
  activity2: z.object({
    title: z.string().min(3),
    instructions: z.string().min(10),
    takeaway: z.string().min(10),
    hint: z.string(),
    items: z.array(z.object({
      prompt: z.string().min(3),
      options: z.array(z.string().min(1)).min(2).max(6),
      rightIndex: z.number().int().nonnegative(),
      why: z.string().min(5)
    })).min(4).max(8)
  }),
  sortActivity: z.object({
    title: z.string().min(3),
    instructions: z.string().min(10),
    takeaway: z.string().min(10),
    boxNames: z.array(z.string().min(2)).length(2),
    boxSubtitles: z.array(z.string()).length(2),
    cards: z.array(z.object({
      card: z.string().min(3),
      box: z.union([z.literal(0), z.literal(1)]),
      why: z.string().min(5)
    })).min(5).max(10)
  }),
  rewatch: z.array(z.object({
    firstScene: z.number().int().nonnegative(),
    lastScene: z.number().int().nonnegative(),
    label: z.string().min(2)
  })).length(3)
})

export async function generateLab(opts: {
  bundle: SourceBundle
  outline: Outline
  scriptSummary: string
  sceneCount: number
  onToken?: (t: string) => void
}): Promise<z.infer<typeof LabSchema>> {
  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt(domainOf(opts.bundle)) },
    {
      role: 'user',
      content: `Lesson "${opts.outline.title}" — the narration so far:
${opts.scriptSummary}

Write the practice lab: two choose-the-match activities and one sort-into-two-boxes activity. Every item teaches through its "why" explanation. Scene indexes run 0–${opts.sceneCount - 1}.

For tone, here are a few items from the example lesson's lab: match a moment to the part of the trial it shows ("Beckett marks a C on the sheet and moves the coins." → "Inter-trial interval" — "Recording and resetting happens in the inter-trial interval."), and sort teacher moves into "Conventional" vs "Progressive" boxes.

Reply with JSON only:
{
  "activity1": {"title": "...", "instructions": "... Then select Check.", "takeaway": "...", "hint": "Ask: ...",
    "items": [{"prompt": "a moment or example", "options": ["choice A", "choice B", "choice C"], "rightIndex": 0, "why": "teaches the rule"}]},
  "activity2": {same shape, a different skill},
  "sortActivity": {"title": "...", "instructions": "...", "takeaway": "...", "boxNames": ["Box A", "Box B"], "boxSubtitles": ["short sub", "short sub"],
    "cards": [{"card": "something a teacher might do", "box": 0, "why": "why it belongs there"}]},
  "rewatch": [{"firstScene": 0, "lastScene": 1, "label": "what those scenes cover"}]
}
activity1 and activity2 need 5–7 items each; sortActivity needs 6–8 cards with both boxes used; "rewatch" needs EXACTLY 3 entries — one for activity1, one for activity2, one for sortActivity, in that order.`
    }
  ]
  const { value } = await generateValidJson({
    model: settingsModel(),
    messages,
    schema: LabDraftSchema,
    invariants: (lab) => {
      const problems: string[] = []
      for (const [name, a] of [['activity1', lab.activity1], ['activity2', lab.activity2]] as const) {
        a.items.forEach((it, i) => {
          if (it.rightIndex >= it.options.length) problems.push(`${name}.items[${i}].rightIndex is outside its options`)
        })
      }
      const boxes = new Set(lab.sortActivity.cards.map((c) => c.box))
      if (boxes.size < 2) problems.push('sortActivity must use both boxes')
      lab.rewatch.forEach((r, i) => {
        if (r.lastScene >= opts.sceneCount) problems.push(`rewatch[${i}] points past the last scene (${opts.sceneCount - 1})`)
        if (r.firstScene > r.lastScene) problems.push(`rewatch[${i}] range is backwards`)
      })
      return problems
    },
    retries: 2,
    onToken: opts.onToken
  })

  // Convert the friendly draft to the engine's LAB tuples and re-validate.
  const toItems = (a: typeof value.activity1): [string, string[], number, string][] =>
    a.items.map((it) => [it.prompt, it.options, it.rightIndex, it.why])
  const lab = {
    pairs: [toItems(value.activity1), toItems(value.activity2)],
    sort: value.sortActivity.cards.map((c) => [c.card, c.box, c.why]),
    cols: value.sortActivity.boxNames,
    colsub: value.sortActivity.boxSubtitles,
    see: value.rewatch.map((r) => [[r.firstScene, r.lastScene], r.label]),
    fig: [null, null],
    hint: [value.activity1.hint, value.activity2.hint, ''],
    T: [value.activity1.title, value.activity2.title, value.sortActivity.title],
    I: [value.activity1.instructions, value.activity2.instructions, value.sortActivity.instructions],
    X: [value.activity1.takeaway, value.activity2.takeaway, value.sortActivity.takeaway]
  }
  return LabSchema.parse(lab)
}

export async function generateMeta(opts: {
  bundle: SourceBundle
  outline: Outline
  slug: string
  scriptSummary: string
  onToken?: (t: string) => void
}): Promise<z.infer<typeof MetaSchema>> {
  const fn = opts.outline.title.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  const framework = opts.bundle.framework?.trim() ||
    (isBehaviorDomain(domainOf(opts.bundle)) ? 'RBT Task List (3rd ed.)' : '')
  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt(domainOf(opts.bundle)) },
    {
      role: 'user',
      content: `Lesson "${opts.outline.title}" — the narration:
${opts.scriptSummary}

Write the lesson details:
- "title": the lesson title. "idea": one line. "about": topics covered. "goal": one learning-outcome sentence.
- "obj": 3–5 measurable learning objectives${framework ? `, each ending with its ${framework} code in parentheses` : ''}.
- "tco": ${framework ? `the standards line as one string, e.g. "${framework} tasks C.3 and E.2"` : 'an empty string ""'}.
- "notes": the quick-notes body as blocks: ["H", heading], ["P", paragraph], ["T", "Bold term: ", text], ["B", [bullets]], ["N", [numbered steps]], ["TBL", [[header row], [row]...], caption, 10]. Cover key terms, how-to steps, and (for practitioner lessons) a what-to-tell-your-supervisor list.
- "search": a 100+ word page description. "carry": one question to carry through the lesson. "keyideas": 5–8 takeaways. "notesdesc": one line on what the quick notes cover. "subject": a subject line for the notes file.

Here is the example module's META for shape and tone (Python literal; "notes" uses JSON arrays instead of tuples; skip FN/key/scorm/mdextra — those are filled in automatically):
---
${examplePySection('META').slice(0, 6000)}
---

Reply with JSON only with exactly these keys: title, idea, about, goal, obj, tco, notes, search, carry, keyideas, notesdesc, subject.`
    }
  ]
  // The model writes only the content fields; identifiers and boilerplate are ours.
  const MetaDraftSchema = MetaSchema.omit({ FN: true, key: true, scorm: true, mdextra: true, author: true })
  const { value } = await generateValidJson({
    model: settingsModel(),
    messages,
    schema: MetaDraftSchema,
    retries: 2,
    onToken: opts.onToken
  })
  return MetaSchema.parse({
    ...value,
    FN: fn,
    key: `prism-${opts.slug}`,
    scorm: `PRISM_${fn.toUpperCase().slice(0, 40)}`,
    mdextra: []
  })
}

export async function generateRefs(opts: {
  bundle: SourceBundle
  outline: Outline
  onToken?: (t: string) => void
}): Promise<z.infer<typeof RefsSchema>> {
  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt(domainOf(opts.bundle)) },
    {
      role: 'user',
      content: `${sourceBlock(opts.bundle)}
List the APA 7 references for lesson "${opts.outline.title}". Only sources you are confident are real — prefer ones named in the source material above; include the BACB RBT ethics code if the lesson touches ethics. Each reference is a three-part array: [before-italics, italicized title, after-italics].

Example:
${exampleFile('refs.py').slice(0, 1200)}

Reply with JSON only (an object with one key, "refs"):
{"refs": [["Author, A. (2022). ", "Italic title", ". Publisher. https://…"], …]}`
    }
  ]
  // Ollama's JSON mode requires an object at the root, so refs ride in a wrapper.
  const { value } = await generateValidJson({
    model: settingsModel(),
    messages,
    schema: z.object({ refs: RefsSchema }),
    retries: 2,
    onToken: opts.onToken
  })
  return value.refs
}
