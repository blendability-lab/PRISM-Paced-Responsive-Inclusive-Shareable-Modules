import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BUILD_DIR } from '../src/config.js'
import { DataSchema, MetaSchema } from '../src/schema/data.js'
import { checkDataInvariants, checkMetaInvariants, findNameCollisions } from '../src/schema/invariants.js'

const workDir = path.join(BUILD_DIR, 'one-trial-at-a-time', 'work')
const hasFixtures = existsSync(path.join(workDir, 'data.json'))

// Drift check: the real example module must validate clean. If the engine
// format changes, this fails first — update schema/data.ts to match.
describe.skipIf(!hasFixtures)('example module fixtures', () => {
  const data = JSON.parse(readFileSync(path.join(workDir, 'data.json'), 'utf8'))
  const meta = JSON.parse(readFileSync(path.join(workDir, 'meta.json'), 'utf8'))

  it('data.json matches the schema with no invariant problems', () => {
    const parsed = DataSchema.safeParse(data)
    expect(parsed.success, JSON.stringify(parsed.success ? '' : parsed.error.issues, null, 1)).toBe(true)
    if (parsed.success) expect(checkDataInvariants(parsed.data)).toEqual([])
  })

  it('meta.json matches the schema with no invariant problems', () => {
    const parsed = MetaSchema.safeParse(meta)
    expect(parsed.success, JSON.stringify(parsed.success ? '' : parsed.error.issues, null, 1)).toBe(true)
    if (parsed.success) expect(checkMetaInvariants(parsed.data)).toEqual([])
  })

  it('catches a caption pointing past the last scene', () => {
    const bad = structuredClone(data)
    bad.CAPS[0][0] = 99
    const parsed = DataSchema.parse(bad)
    expect(checkDataInvariants(parsed).some((p) => p.includes('99'))).toBe(true)
  })

  it('catches a check-in with two correct options', () => {
    const bad = structuredClone(data)
    bad.QUIZ[0].o[1][1] = 1
    const parsed = DataSchema.parse(bad)
    expect(checkDataInvariants(parsed).some((p) => p.includes('correct options'))).toBe(true)
  })

  it('catches a scene with no captions', () => {
    const bad = structuredClone(data)
    bad.CAPS = bad.CAPS.filter((c: [number, string]) => c[0] !== 3)
    const parsed = DataSchema.parse(bad)
    expect(checkDataInvariants(parsed).some((p) => p.includes('Scene 3'))).toBe(true)
  })

  it('catches a quiz count that does not match the parts', () => {
    const bad = structuredClone(data)
    bad.QUIZ.pop()
    const parsed = DataSchema.parse(bad)
    expect(checkDataInvariants(parsed).some((p) => p.includes('check-ins'))).toBe(true)
  })
})

describe('name collisions', () => {
  const others = [{ slug: 'one-trial-at-a-time', text: 'Ximena draws birds. Beckett, her RBT, is nearby.' }]
  it('flags reused first names, case-insensitive', () => {
    expect(findNameCollisions(['Ximena Lopez'], others)).toHaveLength(1)
    expect(findNameCollisions(['beckett'], others)).toHaveLength(1)
  })
  it('passes new names', () => {
    expect(findNameCollisions(['Rosalind Nakai'], others)).toHaveLength(0)
  })
})
