import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { MODULES_DIR } from '../config.js'

/**
 * Prompt building blocks. The example module (one-trial-at-a-time) is loaded
 * at runtime as the few-shot anchor so engine updates flow through.
 */

export const RULES = `House rules every lesson must follow (from the engine's MODULE_RULES):
- Strengths-based, anti-ableist language. No deficit framing, no "suffers from", no inspiration framing. Start each learner with their strengths, interests, and their own goal; goals serve the person's quality of life and self-determination, never compliance or "looking typical".
- Define each technical term in plain words right after first using it.
- Model assent: a learner's no ends the activity. Show the RBT pausing, offering a choice, logging it, and telling the supervisor. Show the line between what the RBT does and what the supervisor decides.
- All-new people: never reuse a learner, staff member, or case from another lesson. Mix ages (young children, teens, adults, older adults), settings (home, school, clinic, community, work), and identities, without stereotypes. Families are partners and experts on their own child.
- Narration never includes phrases in other languages; instead say the learner answers in, for example, Spanish.
- Captions are one sentence each, natural to read aloud, in plain language.
- Every scene's on-screen description doubles as audio description and alt text: describe everything a sighted learner would get from the picture.
- Cite real APA 7 sources only. Map objectives to RBT Test Content Outline (3rd ed.) task codes.`

export const EXAMPLE_SLUG = 'one-trial-at-a-time'

export function exampleFile(name: string): string {
  const p = path.join(MODULES_DIR, EXAMPLE_SLUG, name)
  return existsSync(p) ? readFileSync(p, 'utf8') : ''
}

/** Pull a named top-level assignment (e.g. "AP = {...}") out of the example content.py. */
export function examplePySection(varName: string): string {
  const text = exampleFile('content.py')
  const start = text.indexOf(`${varName} = `)
  if (start < 0) return ''
  // ends at the next top-level NAME = at column 0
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

export function systemPrompt(): string {
  return `You write short narrated explainer lessons that train Registered Behavior Technicians (RBTs). Each lesson is animated sketch scenes timed to narration, with check-ins, an "Apply it to real life" section, and a practice lab. You write warmly and plainly, at about an 8th-grade reading level, and you always follow the house rules.

${RULES}

You reply with exactly what is asked for — when asked for JSON, reply with only valid JSON, no commentary.`
}
