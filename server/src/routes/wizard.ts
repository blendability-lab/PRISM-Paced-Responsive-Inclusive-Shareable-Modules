import { Router } from 'express'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { MODULES_DIR } from '../config.js'
import { openSSE } from '../sse.js'
import { assertSlug, writeModuleFile } from '../modules.js'
import {
  generateApplyIt, generateLab, generateMeta, generateOutline, generatePartScript,
  generateRefs, OutlineSchema, PartScriptSchema, type SourceBundle
} from '../ai/scriptgen.js'
import { generateScenePlan, fallbackPlan, checkRawSceneJs, type SceneForDrawing } from '../ai/drawgen.js'
import { ApSchema, LabSchema, MetaSchema, RefsSchema } from '../schema/data.js'
import { ScenePlanSchema, compileDrawJs, compileScene, type ScenePlan } from '../draw/templates.js'
import { smokeRender } from '../draw/smoke.js'
import {
  assembleContent, flattenScenes, readWizard, writeWizard, writeModuleArtifacts, type WizardState
} from '../wizard/store.js'
import { listModels } from '../ai/ollama.js'

export const wizardRouter = Router()

function slugOk(slug: string): boolean {
  try {
    assertSlug(slug)
  } catch {
    return false
  }
  return existsSync(path.join(MODULES_DIR, slug))
}

wizardRouter.get('/models', async (_req, res) => {
  try {
    res.json(await listModels())
  } catch {
    res.json([])
  }
})

wizardRouter.get('/:slug', (req, res) => {
  if (!slugOk(req.params.slug)) {
    res.status(404).json({ error: 'No such module' })
    return
  }
  res.json(readWizard(req.params.slug))
})

/** Save intake (topic, sources, uploaded/transcribed script). */
wizardRouter.post('/:slug/intake', (req, res) => {
  if (!slugOk(req.params.slug)) {
    res.status(404).json({ error: 'No such module' })
    return
  }
  const bundle = req.body as SourceBundle
  if (!bundle.topic?.trim()) {
    res.status(400).json({ error: 'A topic is required' })
    return
  }
  bundle.sources = (bundle.sources ?? []).filter((s) => s.text?.trim())
  // The author's own brief.md always rides along as a grounding source.
  const briefPath = path.join(MODULES_DIR, req.params.slug, 'brief.md')
  if (existsSync(briefPath)) {
    const brief = readFileSync(briefPath, 'utf8').trim()
    bundle.sources = bundle.sources.filter((s) => s.name !== 'Lesson brief (brief.md)')
    if (brief && brief !== 'Not written yet.') bundle.sources.unshift({ name: 'Lesson brief (brief.md)', text: brief })
  }
  const state = writeWizard(req.params.slug, { bundle, step: 'outline' })
  res.json(state)
})

/** Streaming generation endpoints (GET so EventSource can subscribe).
 *  All inputs come from the saved wizard state, so no body is needed. */
wizardRouter.get('/:slug/generate/:what/:idx?', async (req, res) => {
  const { slug, what } = req.params
  const idx = Number(req.params.idx ?? -1)
  if (!slugOk(slug)) {
    res.status(404).json({ error: 'No such module' })
    return
  }
  const state = readWizard(slug)
  const sse = openSSE(res)
  const onToken = (t: string): void => sse.send('token', t)
  try {
    if (!state.bundle) throw new Error('Run the intake step first')
    let draft: unknown
    if (what === 'outline') {
      const { outline, renames } = await generateOutline(state.bundle, slug, onToken)
      if (renames.length) sse.send('log', `Renamed to keep people all-new: ${renames.join(', ')}`)
      draft = outline
    } else if (what === 'part') {
      if (!state.outline) throw new Error('Accept the outline first')
      if (idx < 0 || idx >= state.outline.parts.length) throw new Error('Bad part index')
      const priorPart = state.parts[idx - 1]
      const tail = priorPart ? priorPart.scenes.at(-1)?.captions.at(-1) ?? '' : ''
      draft = await generatePartScript({
        bundle: state.bundle, outline: state.outline, partIndex: idx, priorCaptionTail: tail, onToken
      })
    } else if (what === 'ap' || what === 'lab' || what === 'meta' || what === 'refs') {
      if (!state.outline) throw new Error('Accept the outline first')
      const summary = scriptSummary(state)
      const sceneCount = flattenScenes(state.outline).length
      if (what === 'ap') draft = await generateApplyIt({ bundle: state.bundle, outline: state.outline, scriptSummary: summary, sceneCount, onToken })
      else if (what === 'lab') draft = await generateLab({ bundle: state.bundle, outline: state.outline, scriptSummary: summary, sceneCount, onToken })
      else if (what === 'meta') draft = await generateMeta({ bundle: state.bundle, outline: state.outline, slug, scriptSummary: summary, onToken })
      else draft = await generateRefs({ bundle: state.bundle, outline: state.outline, onToken })
    } else if (what === 'scene') {
      const scene = sceneForDrawing(state, idx)
      try {
        draft = await generateScenePlan(scene, state.outline!.title, onToken)
      } catch (err) {
        sse.send('log', `Generation fell back to a simple panel: ${(err as Error).message.split('\n')[0]}`)
        draft = fallbackPlan(scene)
      }
    } else {
      throw new Error(`Unknown generation target "${what}"`)
    }
    sse.send('draft', draft)
    sse.send('end', { ok: true })
  } catch (err) {
    sse.send('error', (err as Error).message)
    sse.send('end', { ok: false })
  }
  sse.close()
})

/** Accept endpoints: validate, persist to wizard state. */
wizardRouter.post('/:slug/accept/:what/:idx?', (req, res) => {
  const { slug, what } = req.params
  const idx = Number(req.params.idx ?? -1)
  if (!slugOk(slug)) {
    res.status(404).json({ error: 'No such module' })
    return
  }
  const body = req.body
  try {
    let patch: Partial<WizardState>
    const state = readWizard(slug)
    if (what === 'outline') {
      patch = { outline: OutlineSchema.parse(body), step: 'script', parts: {}, scenes: {} }
    } else if (what === 'part') {
      patch = { parts: { ...state.parts, [idx]: PartScriptSchema.parse(body) } }
    } else if (what === 'ap') patch = { ap: ApSchema.parse(body) }
    else if (what === 'lab') patch = { lab: LabSchema.parse(body) }
    else if (what === 'meta') patch = { meta: MetaSchema.parse(body) }
    else if (what === 'refs') patch = { refs: RefsSchema.parse(body) }
    else if (what === 'scene') {
      let plan: ScenePlan
      if (body?.template === 'raw') {
        const problems = checkRawSceneJs(String(body.js ?? ''))
        if (problems.length) throw new Error(problems.join('; '))
        plan = { template: 'raw', js: String(body.js) }
      } else {
        plan = ScenePlanSchema.parse(body)
      }
      compileScene(plan) // throws on anything the codegen can't compile
      patch = { scenes: { ...state.scenes, [idx]: plan } }
    } else throw new Error(`Unknown accept target "${what}"`)
    res.json(writeWizard(slug, patch))
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
  }
})

wizardRouter.post('/:slug/step', (req, res) => {
  if (!slugOk(req.params.slug)) {
    res.status(404).json({ error: 'No such module' })
    return
  }
  res.json(writeWizard(req.params.slug, { step: req.body.step }))
})

/** Scene list for the drawing step (titles, captions, accepted plans). */
wizardRouter.get('/:slug/scenes', (req, res) => {
  const state = readWizard(req.params.slug)
  if (!state.outline) {
    res.json([])
    return
  }
  const flat = flattenScenes(state.outline)
  const out = flat.map((s, i) => {
    let scripted: { onScreen: string; captions: string[] } | null = null
    const counted = countScenes(state, i)
    if (counted) scripted = counted
    return { index: i, title: s.title, gist: s.gist, scripted, plan: state.scenes[i] ?? null }
  })
  res.json(out)
})

/** Validate + write all module artifacts (content.py, draw.js, refs.py, script.md). */
wizardRouter.post('/:slug/assemble', (req, res) => {
  const slug = req.params.slug
  if (!slugOk(slug)) {
    res.status(404).json({ error: 'No such module' })
    return
  }
  const state = readWizard(slug)
  const result = assembleContent(state)
  if (!result.ok) {
    res.status(400).json({ ok: false, problems: result.problems })
    return
  }
  const sceneCount = result.data!.SCENES.length
  const missing: number[] = []
  const plans: ScenePlan[] = []
  for (let i = 0; i < sceneCount; i++) {
    const plan = state.scenes[i]
    if (!plan) {
      missing.push(i)
      continue
    }
    plans.push(plan as ScenePlan)
  }
  if (missing.length) {
    res.status(400).json({ ok: false, problems: [`Scenes without an accepted drawing: ${missing.map((i) => i + 1).join(', ')}`] })
    return
  }
  writeModuleArtifacts(slug, result.data!, result.meta!, state.refs, result.scriptMd!)
  writeModuleFile(slug, 'draw.js', compileDrawJs(plans))
  writeWizard(slug, { step: 'build' })
  res.json({ ok: true, problems: [] })
})

/** Fast scene-render check without a pipeline build. */
wizardRouter.post('/:slug/smoke', async (req, res) => {
  if (!slugOk(req.params.slug)) {
    res.status(404).json({ error: 'No such module' })
    return
  }
  const { planJson } = req.body as { planJson?: unknown }
  let candidate: string | undefined
  if (planJson) {
    try {
      const plans = (planJson as unknown[]).map((p) => {
        if ((p as { template?: string })?.template === 'raw') return p as ScenePlan
        return ScenePlanSchema.parse(p)
      })
      candidate = compileDrawJs(plans)
    } catch (err) {
      res.status(400).json({ error: (err as Error).message })
      return
    }
  }
  res.json(await smokeRender(req.params.slug, candidate))
})

wizardRouter.get('/:slug/shots/:file', (req, res) => {
  if (!slugOk(req.params.slug) || !/^[\w.-]+\.png$/.test(req.params.file)) {
    res.status(400).end()
    return
  }
  res.sendFile(path.join(MODULES_DIR, req.params.slug, '.wizard', 'shots', req.params.file))
})

function scriptSummary(state: WizardState): string {
  if (!state.outline) return ''
  const lines: string[] = []
  let idx = 0
  state.outline.parts.forEach((p, pi) => {
    const part = state.parts[pi]
    if (!part) return
    for (const scene of part.scenes) {
      lines.push(`Scene ${idx} (${scene.title}): ${scene.captions.join(' ')}`)
      idx++
    }
  })
  return lines.join('\n').slice(0, 14000)
}

function countScenes(state: WizardState, target: number): SceneForDrawing | null {
  if (!state.outline) return null
  let idx = 0
  for (let pi = 0; pi < state.outline.parts.length; pi++) {
    const part = state.parts[pi]
    if (!part) {
      idx += state.outline.parts[pi].scenes.length
      continue
    }
    for (const scene of part.scenes) {
      if (idx === target) return { index: idx, title: scene.title, onScreen: scene.onScreen, captions: scene.captions }
      idx++
    }
  }
  return null
}

function sceneForDrawing(state: WizardState, idx: number): SceneForDrawing {
  const s = countScenes(state, idx)
  if (!s) throw new Error(`Scene ${idx} has no accepted script yet — finish the Script step first`)
  return s
}
