import { z } from 'zod'

/**
 * Shapes of data.json / meta.json, transcribed from engine/docs/CONTENT_FORMAT.md
 * and the example module. If the engine format changes, update here and in the
 * drift-check test against the example module's generated files.
 */

export const SceneSchema = z.tuple([z.string().min(1), z.string().min(1)])

export const CapSchema = z.tuple([z.number().int().nonnegative(), z.string().min(1)])

export const QuizOptionSchema = z.tuple([
  z.string().min(1), // option text
  z.union([z.literal(0), z.literal(1)]), // correct?
  z.string().min(1) // feedback
])

export const QuizSchema = z.object({
  after: z.number().int().nonnegative(),
  q: z.string().min(1),
  o: z.array(QuizOptionSchema).min(2).max(4)
})

export const ApOptionSchema = z.tuple([
  z.string().min(1), // choice
  z.union([z.literal(0), z.literal(1)]), // right?
  z.string().min(1), // why it fits or falls short
  z.string() // how to fix (empty for the right choice)
])

export const ApPracticeSchema = z.object({
  setting: z.string().min(1),
  see: z.array(z.number().int().nonnegative()).length(2),
  parts: z.array(z.tuple([z.string().min(1), z.string()])).min(1),
  // the engine's clips stage reads opts[0..2] — exactly three, always
  opts: z.array(ApOptionSchema).length(3),
  lens: z.string().min(1),
  four: z.array(z.string().min(1)).length(4),
  sup: z.string().min(1)
})

export const ApSchema = z.object({
  q: z.string().min(1),
  intro: z.string().min(1),
  lensLabel: z.string().min(1),
  fourLabel: z.string().optional(),
  seeEx: z.array(z.number().int().nonnegative()).length(2),
  example: z.object({
    setting: z.string().min(1),
    parts: z.array(z.tuple([z.string().min(1), z.string()])).min(1),
    q: z.string().min(1),
    steps: z.array(z.tuple([z.string().min(1), z.string().min(1)])).min(1),
    note: z.string().min(1)
  }),
  practice: z.array(ApPracticeSchema).min(1).max(3)
})

export const LabPairItemSchema = z.tuple([
  z.string().min(1), // prompt
  z.array(z.string().min(1)).min(2), // options
  z.number().int().nonnegative(), // right index
  z.string().min(1) // explanation
])

export const LabSortItemSchema = z.tuple([
  z.string().min(1), // card
  z.union([z.literal(0), z.literal(1)]), // box
  z.string().min(1) // explanation
])

export const LabSchema = z.object({
  pairs: z.array(z.array(LabPairItemSchema).min(2)).length(2),
  sort: z.array(LabSortItemSchema).min(2),
  cols: z.array(z.string().min(1)).length(2),
  colsub: z.array(z.string()).length(2),
  // one rewatch pointer per lab activity — applylab.js indexes SEE[n] directly
  see: z.array(z.tuple([z.array(z.number().int().nonnegative()).length(2), z.string().min(1)])).length(3),
  fig: z.array(z.null().or(z.string())).length(2),
  hint: z.array(z.string()).length(3),
  T: z.array(z.string().min(1)).length(3),
  I: z.array(z.string().min(1)).length(3),
  X: z.array(z.string().min(1)).length(3)
})

export const DataSchema = z.object({
  SCENES: z.array(SceneSchema).min(1),
  CAPS: z.array(CapSchema).min(1),
  PARTS: z.array(z.string().min(1)).min(1),
  QUIZ: z.array(QuizSchema).min(1),
  TERMS: z.array(z.string()).min(3),
  AP: ApSchema,
  LAB: LabSchema
})
export type Data = z.infer<typeof DataSchema>

/** Quick-notes blocks: H/P heading+paragraph, T bold term, B/N lists, TBL table. */
export const NoteBlockSchema = z.union([
  z.tuple([z.literal('H'), z.string().min(1)]),
  z.tuple([z.literal('P'), z.string().min(1)]),
  z.tuple([z.literal('T'), z.string().min(1), z.string().min(1)]),
  z.tuple([z.literal('B'), z.array(z.string().min(1)).min(1)]),
  z.tuple([z.literal('N'), z.array(z.string().min(1)).min(1)]),
  z.tuple([z.literal('TBL'), z.array(z.array(z.string())).min(2), z.string(), z.number()])
])

export const MetaSchema = z.object({
  FN: z.string().regex(/^[A-Za-z0-9_]+$/, 'FN must be letters, digits and underscores'),
  title: z.string().min(1),
  key: z.string().min(1),
  scorm: z.string().regex(/^[A-Z0-9_]+$/, 'scorm id is all-caps with underscores'),
  search: z.string().min(40),
  idea: z.string().min(1),
  about: z.string().min(1),
  goal: z.string().min(1),
  obj: z.array(z.string().min(1)).min(1),
  carry: z.string().min(1),
  tco: z.union([z.string(), z.array(z.string())]),
  notesdesc: z.string().min(1),
  subject: z.string().min(1),
  notes: z.array(NoteBlockSchema).min(1),
  author: z.string().optional(),
  mdextra: z.union([z.string(), z.array(z.unknown())]),
  keyideas: z.array(z.string().min(1)).min(3)
})
export type Meta = z.infer<typeof MetaSchema>

export const RefSchema = z.tuple([z.string(), z.string(), z.string()])
export const RefsSchema = z.array(RefSchema)
