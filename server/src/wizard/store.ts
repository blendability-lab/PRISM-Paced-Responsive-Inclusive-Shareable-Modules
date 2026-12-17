import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { MODULES_DIR } from '../config.js'
import { DataSchema, MetaSchema, type Data, type Meta } from '../schema/data.js'
import { checkDataInvariants, checkMetaInvariants } from '../schema/invariants.js'
import type { Outline, PartScript, SourceBundle } from '../ai/scriptgen.js'
import { writeModuleFile } from '../modules.js'
import type { ScenePlan } from '../draw/templates.js'

export type WizardStep = 'intake' | 'outline' | 'script' | 'extras' | 'scenes' | 'build'

export interface WizardState {
  step: WizardStep
  bundle: SourceBundle | null
  outline: Outline | null
  /** Accepted per-part scripts, by part index. */
  parts: Record<number, PartScript>
  ap: unknown | null
  lab: unknown | null
  meta: unknown | null
  refs: unknown | null
  /** Accepted per-scene drawing plans (or raw JS), by global scene index. */
  scenes: Record<number, ScenePlan | { template: 'raw'; js: string }>
  updatedAt: number
}

const EMPTY: WizardState = {
  step: 'intake',
  bundle: null,
  outline: null,
  parts: {},
  ap: null,
  lab: null,
  meta: null,
  refs: null,
  scenes: {},
  updatedAt: 0
}

function wizardPath(slug: string): string {
  return path.join(MODULES_DIR, slug, '.wizard', 'project.json')
}

export function readWizard(slug: string): WizardState {
  const p = wizardPath(slug)
  if (!existsSync(p)) return { ...EMPTY }
  try {
    return { ...EMPTY, ...JSON.parse(readFileSync(p, 'utf8')) }
  } catch {
    return { ...EMPTY }
  }
}

export function writeWizard(slug: string, patch: Partial<WizardState>): WizardState {
  const next = { ...readWizard(slug), ...patch, updatedAt: Date.now() }
  const p = wizardPath(slug)
  mkdirSync(path.dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify(next, null, 1))
  return next
}

/** Global scene list in order, with the part each scene belongs to. */
export function flattenScenes(outline: Outline): { part: number; title: string; gist: string }[] {
  return outline.parts.flatMap((p, pi) => p.scenes.map((s) => ({ part: pi, title: s.title, gist: s.gist })))
}

/**
 * Assemble data.json/meta.json content from accepted wizard chunks, validate,
 * and return either the artifacts or the problem list. Deterministic: scene
 * and caption indexes are computed here, never by the model.
 */
export function assembleContent(state: WizardState): {
  ok: boolean
  problems: string[]
  data?: Data
  meta?: Meta
  scriptMd?: string
} {
  const problems: string[] = []
  if (!state.outline) return { ok: false, problems: ['No outline yet'] }
  const outline = state.outline
  const nParts = outline.parts.length
  for (let i = 0; i < nParts; i++) {
    if (!state.parts[i]) problems.push(`Part ${i + 1} ("${outline.parts[i].name}") has no accepted script yet`)
  }
  if (!state.ap) problems.push('Apply-it section not accepted yet')
  if (!state.lab) problems.push('Practice lab not accepted yet')
  if (!state.meta) problems.push('Lesson details (META) not accepted yet')
  if (problems.length) return { ok: false, problems }

  const SCENES: [string, string][] = []
  const CAPS: [number, string][] = []
  const QUIZ: Data['QUIZ'] = []
  let sceneIdx = 0
  for (let pi = 0; pi < nParts; pi++) {
    const part = state.parts[pi]
    for (const scene of part.scenes) {
      SCENES.push([scene.title, scene.onScreen])
      for (const cap of scene.captions) CAPS.push([sceneIdx, cap])
      sceneIdx++
    }
    QUIZ.push({ after: sceneIdx - 1, ...part.checkin })
  }

  const dataRaw = {
    SCENES,
    CAPS,
    PARTS: outline.parts.map((p) => p.name),
    QUIZ,
    TERMS: ['A', 'B', 'C'],
    AP: state.ap,
    LAB: state.lab
  }
  const dataParsed = DataSchema.safeParse(dataRaw)
  if (!dataParsed.success) {
    return {
      ok: false,
      problems: dataParsed.error.issues.map((i) => `data ${i.path.join('.')}: ${i.message}`)
    }
  }
  const metaParsed = MetaSchema.safeParse(state.meta)
  if (!metaParsed.success) {
    return {
      ok: false,
      problems: metaParsed.error.issues.map((i) => `meta ${i.path.join('.')}: ${i.message}`)
    }
  }
  const invariantProblems = [
    ...checkDataInvariants(dataParsed.data),
    ...checkMetaInvariants(metaParsed.data, dataParsed.data)
  ]
  if (invariantProblems.length) return { ok: false, problems: invariantProblems }

  return {
    ok: true,
    problems: [],
    data: dataParsed.data,
    meta: metaParsed.data,
    scriptMd: renderScriptMd(outline, state, SCENES)
  }
}

function renderScriptMd(outline: Outline, state: WizardState, scenes: [string, string][]): string {
  const lines: string[] = [
    `# ${outline.title}: narration script (PRISM draft)`,
    '',
    `> ${outline.idea}`,
    '',
    `${scenes.length} scenes, ${outline.parts.length} parts.`,
    '',
    '## People',
    ...outline.characters.map((c) => `**${c.name}:** ${c.bio}`),
    ''
  ]
  let idx = 0
  outline.parts.forEach((p, pi) => {
    lines.push(`## Part ${pi + 1}: ${p.name}`, '')
    const part = state.parts[pi]
    for (const scene of part.scenes) {
      lines.push(`### Scene ${idx + 1}: ${scene.title}`, '', `*On screen:* ${scene.onScreen}`, '')
      for (const cap of scene.captions) lines.push(cap)
      lines.push('')
      idx++
    }
    lines.push(`**Check-in:** ${part.checkin.q}`, '')
    part.checkin.o.forEach(([text, right]) => lines.push(`- ${right ? '✓' : '✗'} ${text}`))
    lines.push('')
  })
  return lines.join('\n')
}

/** Write content.py (fixed template around validated JSON), refs.py, and script.md. */
export function writeModuleArtifacts(slug: string, data: Data, meta: Meta, refs: unknown, scriptMd: string): void {
  const py = `# Generated by PRISM. Edit in the PRISM app so the wizard draft stays in sync.
import json

DATA = json.loads(r'''${safePyJson(data)}''')
META = json.loads(r'''${safePyJson(meta)}''')

with open('data.json', 'w') as f:
    json.dump(DATA, f, ensure_ascii=False, indent=1)
with open('meta.json', 'w') as f:
    json.dump(META, f, ensure_ascii=False, indent=1)
print('wrote data.json and meta.json')
`
  writeModuleFile(slug, 'content.py', py)
  if (Array.isArray(refs) && refs.length) {
    const refLines = (refs as [string, string, string][])
      .map((r) => ` (${JSON.stringify(r[0])}, ${JSON.stringify(r[1])}, ${JSON.stringify(r[2])}),`)
      .join('\n')
    writeModuleFile(slug, 'refs.py', `REFS = [\n${refLines}\n]\n`)
  }
  writeModuleFile(slug, 'script.md', scriptMd)
}

/** JSON for embedding in a Python r'''…''' literal: no triple quotes, no backslash pitfalls. */
function safePyJson(value: unknown): string {
  let s = JSON.stringify(value, null, 1)
  // r''' strings cannot contain ''' and cannot end with a backslash; JSON.stringify
  // never ends with a backslash, but guard the quote run.
  s = s.replace(/'''/g, "''\\u0027")
  return s
}
