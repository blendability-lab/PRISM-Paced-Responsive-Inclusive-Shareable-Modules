import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { MODULES_DIR } from '../config.js'

/**
 * Prompt building blocks. The example module (one-trial-at-a-time) is loaded
 * at runtime as the few-shot anchor so engine updates flow through. The
 * universal rules apply to every lesson in any subject; the behavior-analytic
 * rules join in only when the lesson's domain calls for them.
 */

export const UNIVERSAL_RULES = `House rules every lesson must follow:
- Strengths-based, respectful, anti-ableist language. No deficit framing, no "suffers from", no inspiration framing. Start each person in a story with their strengths, interests, and their own goal.
- Define each technical term in plain words right after first using it.
- All-new people: never reuse a person or case from another lesson. Mix ages (young children, teens, adults, older adults), settings (home, school, clinic, community, work), and identities, without stereotypes.
- Narration never includes phrases in other languages; instead say the person answers in, for example, Spanish.
- Captions are one sentence each, natural to read aloud, in plain language (about an 8th-grade reading level).
- Every scene's on-screen description doubles as audio description and alt text: describe everything a sighted learner would get from the picture.
- Cite only real sources, in APA 7.`

export const BEHAVIOR_RULES = `Because this lesson trains behavior-analytic practitioners, also:
- Model assent: a learner's no ends the activity. Show the practitioner pausing, offering a choice, logging it, and telling the supervisor. Goals serve the person's quality of life and self-determination, never compliance or "looking typical".
- Show the line between what the RBT/technician does and what the supervisor decides. Families are partners and experts on their own child.`

export const EXAMPLE_SLUG = 'one-trial-at-a-time'

export interface DomainInfo {
  /** Who the lesson teaches, e.g. "RBT trainees" or "intro statistics students". */
  domain?: string
  /** Standards framework for objectives, e.g. "RBT Task List (3rd ed.)"; blank = none. */
  framework?: string
}

export function isBehaviorDomain(info: DomainInfo): boolean {
  const text = `${info.domain ?? ''} ${info.framework ?? ''}`
  return text.trim() === '' || /rbt|behavior|aba|bcba|bacb/i.test(text)
}

export function exampleFile(name: string): string {
  const p = path.join(MODULES_DIR, EXAMPLE_SLUG, name)
  return existsSync(p) ? readFileSync(p, 'utf8') : ''
}

/** Pull a named top-level assignment (e.g. "AP = {...}") out of the example content.py. */
export function examplePySection(varName: string): string {
  const text = exampleFile('content.py')
  const start = text.indexOf(`${varName} = `)
  if (start < 0) return ''
  const rest = text.slice(start)
  const m = rest.slice(1).match(/\n[A-Z][A-Z0-9_]* = /)
  return m ? rest.slice(0, m.index! + 1) : rest
}

/** Every other module's identifying text, for the all-new-names check. */
export function otherModuleTexts(excludeSlug: string): { slug: string; text: string }[] {
  if (!existsSync(MODULES_DIR)) return []
  return readdirSync(MODULES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== excludeSlug)
    .map((d) => {
      let text = ''
      for (const f of ['content.py', 'script.md']) {
        const p = path.join(MODULES_DIR, d.name, f)
        if (existsSync(p)) text += readFileSync(p, 'utf8') + '\n'
      }
      return { slug: d.name, text }
    })
    .filter((m) => m.text)
}

export function systemPrompt(info: DomainInfo = {}): string {
  const audience = info.domain?.trim() || 'Registered Behavior Technician (RBT) trainees'
  const rules = UNIVERSAL_RULES + (isBehaviorDomain(info) ? `\n\n${BEHAVIOR_RULES}` : '')
  return `You write short narrated explainer lessons for ${audience}. Each lesson is animated sketch scenes timed to narration, with check-ins, an "Apply it to real life" section, and a practice lab. You write warmly and plainly, and you always follow the house rules.

${rules}

You reply with exactly what is asked for — when asked for JSON, reply with only valid JSON, no commentary.`
}
