import { readSettings } from '../config.js'
import { ScenePlanSchema, TEMPLATE_CATALOG, type ScenePlan } from '../draw/templates.js'
import { generateValidJson, type ChatMessage } from './ollama.js'

export interface SceneForDrawing {
  index: number
  title: string
  onScreen: string
  captions: string[]
}

export async function generateScenePlan(
  scene: SceneForDrawing,
  lessonTitle: string,
  onToken?: (t: string) => void
): Promise<ScenePlan> {
  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: `You plan simple hand-sketched explainer-video scenes by choosing a drawing template and filling its parameters with JSON. You never invent coordinates — the renderer owns layout. Keep bubble/card text SHORT (under ~12 words per bubble, ~20 per card). Reply with JSON only.`
    },
    {
      role: 'user',
      content: `Lesson: "${lessonTitle}" — scene ${scene.index + 1}: "${scene.title}"

What is on screen (the target to approximate): ${scene.onScreen}

The narration captions for this scene, in order (cap 0 first):
${scene.captions.map((c, i) => `${i}: ${c}`).join('\n')}

${TEMPLATE_CATALOG}

Pick ONE template and reply with its JSON plan. Time each piece to the caption that mentions it.`
    }
  ]
  const { value } = await generateValidJson({
    model: readSettings().codeModel,
    messages,
    schema: ScenePlanSchema,
    invariants: (plan) => {
      const problems: string[] = []
      const checkAt = (t: { cap: number }, where: string): void => {
        if (t.cap >= scene.captions.length) {
          problems.push(`${where}.at.cap = ${t.cap}, but this scene only has captions 0–${scene.captions.length - 1}`)
        }
      }
      switch (plan.template) {
        case 'conversation':
          plan.bubbles.forEach((b, i) => {
            checkAt(b.at, `bubbles[${i}]`)
            if (b.speaker >= plan.people.length) problems.push(`bubbles[${i}].speaker ${b.speaker} is not a person (0–${plan.people.length - 1})`)
            if (b.text.length > 90) problems.push(`bubbles[${i}].text is too long for a speech bubble — under ~12 words`)
          })
          break
        case 'cardStrip':
          plan.cards.forEach((c, i) => checkAt(c.at, `cards[${i}]`))
          break
        case 'listReveal':
          plan.items.forEach((c, i) => checkAt(c.at, `items[${i}]`))
          break
        case 'labeledDiagram':
          plan.boxes.forEach((b, i) => checkAt(b.at, `boxes[${i}]`))
          break
        case 'graph':
          checkAt(plan.at, 'graph')
          break
        case 'panel':
          checkAt(plan.bodyAt, 'bodyAt')
          break
        case 'raw':
          problems.push('Pick a real template — raw JS is only for the human advanced editor')
          break
        default:
          break
      }
      if ('note' in plan && plan.note) checkAt(plan.note.at, 'note')
      return problems
    },
    retries: 2,
    temperature: 0.4,
    onToken
  })
  return value
}

/** Deterministic fallback when generation fails: title + description panel. */
export function fallbackPlan(scene: SceneForDrawing): ScenePlan {
  return {
    template: 'panel',
    title: scene.title,
    body: scene.onScreen.slice(0, 360),
    bodyAt: { cap: Math.min(1, Math.max(0, scene.captions.length - 1)) }
  }
}

const BANNED = /\b(document|window|fetch|XMLHttpRequest|localStorage|eval|Function|import|require|process)\b/

/** Gate for human-written raw-JS scenes: syntax + no runtime/global access. */
export function checkRawSceneJs(js: string): string[] {
  const problems: string[] = []
  const banned = js.match(BANNED)
  if (banned) problems.push(`Raw scene JS may not use "${banned[0]}" — scenes are pure SVG-string builders`)
  if (!/^\s*A\s*=>/.test(js.trim())) problems.push('A raw scene must be an arrow function taking A, e.g. `A => pageTitle(...)`')
  return problems
}
