import {
  existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync
} from 'node:fs'
import path from 'node:path'
import { BUILD_DIR, MODULES_DIR } from './config.js'
import { runner } from './jobs/runner.js'

export const EDITABLE_FILES = ['content.py', 'draw.js', 'refs.py', 'pronunciations.py', 'script.md', 'brief.md'] as const
export type EditableFile = (typeof EDITABLE_FILES)[number]

export interface ModuleInfo {
  slug: string
  title: string
  builtAt: number | null
  dist: string[]
  lastJob: { id: string; state: string; endedAt: number | null; testPassed: boolean | null } | null
}

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,60}$/

export function assertSlug(slug: string): void {
  if (!SLUG_RE.test(slug)) throw new Error('Slug must be lowercase letters, digits and hyphens')
}

function titleOf(slug: string): string {
  // meta.json only exists after a content run; fall back to the slug.
  const meta = path.join(BUILD_DIR, slug, 'work', 'meta.json')
  if (existsSync(meta)) {
    try {
      const t = JSON.parse(readFileSync(meta, 'utf8')).title
      if (typeof t === 'string' && t) return t
    } catch {
      /* fall through */
    }
  }
  return slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export function listModules(): ModuleInfo[] {
  if (!existsSync(MODULES_DIR)) return []
  return readdirSync(MODULES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(path.join(MODULES_DIR, d.name, 'content.py')))
    .map((d) => moduleInfo(d.name))
    .sort((a, b) => a.slug.localeCompare(b.slug))
}

export function moduleInfo(slug: string): ModuleInfo {
  const out = path.join(BUILD_DIR, slug, 'out', 'index.html')
  const distDir = path.join(BUILD_DIR, slug, 'dist')
  const dist = existsSync(distDir) ? readdirSync(distDir).filter((f) => f.endsWith('.zip')).sort() : []
  const jobs = runner.list(slug)
  const last = jobs[0]
  let testPassed: boolean | null = null
  if (last) {
    const testResult = last.stageResults.filter((r) => r.stage === 'test').pop()
    if (testResult) testPassed = testResult.ok
  }
  return {
    slug,
    title: titleOf(slug),
    builtAt: existsSync(out) ? statSync(out).mtimeMs : null,
    dist,
    lastJob: last
      ? { id: last.id, state: last.state, endedAt: last.endedAt, testPassed }
      : null
  }
}

export function readModuleFile(slug: string, file: EditableFile): string {
  const p = path.join(MODULES_DIR, slug, file)
  if (!existsSync(p)) return ''
  return readFileSync(p, 'utf8')
}

export function writeModuleFile(slug: string, file: EditableFile, content: string): void {
  writeFileSync(path.join(MODULES_DIR, slug, file), content)
}

export function deleteModule(slug: string): void {
  assertSlug(slug)
  rmSync(path.join(MODULES_DIR, slug), { recursive: true, force: true })
  rmSync(path.join(BUILD_DIR, slug), { recursive: true, force: true })
}

/**
 * Scaffold a new module folder. Minimal but pipeline-valid: one scene, one
 * caption, one part, one check-in — enough to build end-to-end before the
 * wizard fills in real content.
 */
export function createModule(slug: string, title: string): void {
  assertSlug(slug)
  const dir = path.join(MODULES_DIR, slug)
  if (existsSync(dir)) throw new Error(`Module "${slug}" already exists`)
  mkdirSync(dir, { recursive: true })

  const fn = title.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'New_Lesson'
  const scorm = fn.toUpperCase()
  const data = {
    SCENES: [[title, `A title card: ${title}.`]],
    CAPS: [[0, `Welcome to ${title}. This lesson is still being written.`]],
    PARTS: ['Part 1'],
    QUIZ: [
      {
        after: 0,
        q: 'Is this lesson ready yet?',
        o: [
          ['Not yet — it is a new draft.', 1, 'Right. This check-in is a placeholder until the lesson is written.'],
          ['Yes, it is finished.', 0, 'Not yet. This module was just created and still needs its content.']
        ]
      }
    ],
    TERMS: ['A', 'B', 'C'],
    // Minimal valid Apply-it + Lab so the page shell builds; the wizard replaces these.
    AP: {
      q: 'What would you do?',
      intro: 'This lesson is a new draft; its scenarios are placeholders.',
      lensLabel: 'Inclusion lens',
      seeEx: [0, 0],
      example: {
        setting: 'A draft example',
        parts: [['This worked example will be written with the lesson content.', '']],
        q: 'What happens next?',
        steps: [['Draft.', 'The example steps arrive with the real content. (Scene 1)']],
        note: 'Placeholder note.'
      },
      practice: [
        {
          setting: 'A draft scenario',
          see: [0, 0],
          parts: [['This practice scenario is a placeholder until the lesson is written.', '']],
          opts: [
            ['Wait for the real content.', 1, 'Right — this scenario is a placeholder.', ''],
            ['Treat this as finished.', 0, 'Not yet; the lesson is still a draft.', 'Wait for the real content.'],
            ['Delete the module.', 0, 'No need — the wizard fills this in.', 'Wait for the real content.']
          ],
          lens: 'Placeholder.',
          four: ['Include: draft.', 'Track: draft.', 'Validate: draft.', 'Honor no: draft.'],
          sup: 'Placeholder supervisor question.'
        }
      ]
    },
    LAB: {
      pairs: [
        [
          ['Draft item one.', ['Draft', 'Final'], 0, 'This lab activity is a placeholder.'],
          ['Draft item two.', ['Draft', 'Final'], 0, 'This lab activity is a placeholder.']
        ],
        [
          ['Draft item three.', ['Draft', 'Final'], 0, 'This lab activity is a placeholder.'],
          ['Draft item four.', ['Draft', 'Final'], 0, 'This lab activity is a placeholder.']
        ]
      ],
      fig: [null, null],
      hint: ['Placeholder hint.', 'Placeholder hint.', ''],
      cols: ['Draft', 'Final'],
      colsub: ['still being written', 'ready for learners'],
      see: [[[0, 0], title], [[0, 0], title], [[0, 0], title]],
      sort: [
        ['This lesson.', 0, 'This lesson is still a draft.'],
        ['The example lesson.', 1, 'The example lesson is finished.']
      ],
      T: ['Draft activity one', 'Draft activity two', 'Draft sort'],
      I: ['Placeholder instructions.', 'Placeholder instructions.', 'Placeholder instructions.'],
      X: ['Placeholder takeaway.', 'Placeholder takeaway.', 'Placeholder takeaway.']
    }
  }
  const meta = {
    FN: fn,
    title,
    key: `prism-${slug}`,
    scorm: `PRISM_${scorm}`,
    search: `${title}. A draft lesson created with PRISM; content to come.`,
    idea: title,
    about: title,
    goal: `Describe what learners will be able to do after ${title}.`,
    obj: [],
    carry: '',
    tco: [],
    notesdesc: `Quick notes for ${title}.`,
    subject: title,
    notes: [
      ['H', title],
      ['P', 'This lesson is a new draft. Its notes will be written with the content.']
    ],
    mdextra: '',
    keyideas: [`${title} — draft`]
  }

  writeFileSync(
    path.join(dir, 'content.py'),
    `# Generated by PRISM. The app edits the JSON below; prefer
# editing in the app so the draft stays in sync.
import json

DATA = json.loads(r'''${JSON.stringify(data, null, 1)}''')
META = json.loads(r'''${JSON.stringify(meta, null, 1)}''')

with open('data.json', 'w') as f:
    json.dump(DATA, f, ensure_ascii=False, indent=1)
with open('meta.json', 'w') as f:
    json.dump(META, f, ensure_ascii=False, indent=1)
print('wrote data.json and meta.json')
`
  )
  writeFileSync(
    path.join(dir, 'draw.js'),
    `// Scene drawings for ${slug}. One function per scene; A(captionIdx, offsetSec)
// gives the animation start time for a caption.
SC = [
  A => pageTitle(${JSON.stringify(title)}, A(0, 0))
]
`
  )
  writeFileSync(path.join(dir, 'refs.py'), 'REFS = []\n')
  writeFileSync(
    path.join(dir, 'pronunciations.py'),
    'TEXT = []\nWORDS = []\nPHONEMES = []\nCHECKS = {}\n'
  )
  writeFileSync(path.join(dir, 'script.md'), `# ${title}: narration script (draft)\n\nNot written yet.\n`)
  writeFileSync(path.join(dir, 'brief.md'), 'Not written yet.\n')
}
