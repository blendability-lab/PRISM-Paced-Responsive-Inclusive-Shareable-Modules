import type { Data, Meta } from './data.js'

/**
 * Cross-field checks the zod shapes can't express. Returns human-readable
 * problems (empty array = clean). These mirror what the page shell assumes;
 * a violation here would build but misbehave for learners.
 */
export function checkDataInvariants(data: Data): string[] {
  const problems: string[] = []
  const nScenes = data.SCENES.length

  // Captions: valid scene indices, non-decreasing, covering every scene
  const seen = new Set<number>()
  let prev = -1
  data.CAPS.forEach(([scene], i) => {
    if (scene >= nScenes) problems.push(`CAPS[${i}] points at scene ${scene}, but there are only ${nScenes} scenes`)
    if (scene < prev) problems.push(`CAPS[${i}] goes backwards (scene ${scene} after scene ${prev}) — captions must run in scene order`)
    prev = Math.max(prev, scene)
    seen.add(scene)
  })
  for (let s = 0; s < nScenes; s++) {
    if (!seen.has(s)) problems.push(`Scene ${s} ("${data.SCENES[s][0]}") has no captions — every scene needs narration`)
  }

  // One check-in per part, after valid, ascending, last one at the last scene
  if (data.QUIZ.length !== data.PARTS.length) {
    problems.push(`${data.PARTS.length} parts but ${data.QUIZ.length} check-ins — each part ends with exactly one check-in`)
  }
  let prevAfter = -1
  data.QUIZ.forEach((q, i) => {
    if (q.after >= nScenes) problems.push(`QUIZ[${i}].after = ${q.after} is not a scene (0–${nScenes - 1})`)
    if (q.after <= prevAfter) problems.push(`QUIZ[${i}].after = ${q.after} does not come after the previous check-in (${prevAfter})`)
    prevAfter = q.after
    const right = q.o.filter((o) => o[1] === 1).length
    if (right !== 1) problems.push(`QUIZ[${i}] ("${q.q.slice(0, 40)}…") has ${right} correct options — exactly one must be correct`)
  })
  if (data.QUIZ.length && data.QUIZ[data.QUIZ.length - 1].after !== nScenes - 1) {
    problems.push(`The last check-in is after scene ${data.QUIZ[data.QUIZ.length - 1].after}, but the last scene is ${nScenes - 1}`)
  }

  // Apply-it: scene references valid, one right option per scenario
  const sceneRef = (idx: number, where: string): void => {
    if (idx >= nScenes) problems.push(`${where} points at scene ${idx}, but there are only ${nScenes} scenes`)
  }
  data.AP.seeEx.forEach((s) => sceneRef(s, 'AP.seeEx'))
  data.AP.practice.forEach((p, i) => {
    p.see.forEach((s) => sceneRef(s, `AP.practice[${i}].see`))
    const right = p.opts.filter((o) => o[1] === 1).length
    if (right !== 1) problems.push(`AP.practice[${i}] ("${p.setting}") has ${right} correct options — exactly one must be correct`)
    p.opts.forEach((o, j) => {
      if (o[1] === 0 && !o[3]) problems.push(`AP.practice[${i}].opts[${j}] is wrong but has no "how to fix" text`)
    })
  })

  // Lab: right indices in range, sort boxes valid, see ranges valid
  data.LAB.pairs.forEach((activity, a) => {
    activity.forEach((item, i) => {
      if (item[2] >= item[1].length) {
        problems.push(`LAB.pairs[${a}][${i}] right index ${item[2]} is outside its ${item[1].length} options`)
      }
    })
  })
  data.LAB.see.forEach(([range], i) => {
    range.forEach((s) => sceneRef(s, `LAB.see[${i}]`))
    if (range[0] > range[1]) problems.push(`LAB.see[${i}] range [${range[0]}, ${range[1]}] is backwards`)
  })
  const sortBoxes = new Set(data.LAB.sort.map((s) => s[1]))
  if (sortBoxes.size < 2) problems.push('LAB.sort uses only one box — a sort needs cards in both')

  return problems
}

export function checkMetaInvariants(meta: Meta, data?: Data): string[] {
  const problems: string[] = []
  if (!/^[A-Za-z0-9_]+$/.test(meta.FN)) problems.push('META.FN must be filesystem-safe (letters, digits, underscores)')
  if (meta.search.split(/\s+/).length < 25) problems.push('META.search should be a full description (25+ words) for the page and search')
  if (data && meta.keyideas.length < 3) problems.push('META.keyideas needs at least a few takeaways')
  return problems
}

/**
 * Character names must be new in every module (engine house rule). Returns
 * the names that already appear in other modules' content.py or script.md.
 */
export function findNameCollisions(
  names: string[],
  otherModuleTexts: { slug: string; text: string }[]
): { name: string; slug: string }[] {
  const hits: { name: string; slug: string }[] = []
  for (const name of names) {
    const first = name.trim().split(/\s+/)[0]
    if (first.length < 3) continue
    const re = new RegExp(`\\b${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
    for (const other of otherModuleTexts) {
      if (re.test(other.text)) hits.push({ name, slug: other.slug })
    }
  }
  return hits
}
