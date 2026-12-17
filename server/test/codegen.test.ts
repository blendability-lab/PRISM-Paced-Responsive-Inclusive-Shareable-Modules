import { describe, expect, it } from 'vitest'
import { compileDrawJs, compileScene, ScenePlanSchema, type ScenePlan } from '../src/draw/templates.js'
import { checkRawSceneJs } from '../src/ai/drawgen.js'

const KEEP_CLEAR_X = 1400

function plan(p: unknown): ScenePlan {
  return ScenePlanSchema.parse(p)
}

describe('scene codegen', () => {
  it('compiles a title card with timing anchors', () => {
    const js = compileScene(plan({ template: 'titleCard', title: 'Pairing First', subtitle: 'Why trust comes before teaching' }))
    expect(js).toContain("pageTitle(\"Pairing First\",A(0,0))")
    expect(js).toMatch(/^A => /)
  })

  it('compiles a conversation with clamped bubbles and labeled figures', () => {
    const js = compileScene(
      plan({
        template: 'conversation',
        people: [{ label: 'Imani' }, { label: 'Theo, RBT' }],
        bubbles: [
          { speaker: 0, text: 'Can we read the dinosaur book first?', at: { cap: 1 } },
          { speaker: 1, text: 'Yes — you pick the book.', at: { cap: 2, off: 1 } }
        ]
      })
    )
    expect(js).toContain("fig(430,'plain'")
    expect(js).toContain("fig(1060,'plain'")
    expect(js).toContain('A(1,0)')
    expect(js).toContain('A(2,1)')
    // bubbles never cross into the keep-clear corner
    for (const m of js.matchAll(/bubble\((\d+),/g)) {
      expect(Number(m[1])).toBeLessThan(KEEP_CLEAR_X - 200)
    }
  })

  it('lays out card strips inside the stage', () => {
    const js = compileScene(
      plan({
        template: 'cardStrip',
        title: 'A discrete trial',
        cards: [
          { head: 'Instruction', text: 'Which one is the quarter?', at: { cap: 0 } },
          { head: 'Response', text: 'She touches a coin.', at: { cap: 1 } },
          { head: 'Consequence', text: 'Praise, or a calm correction.', at: { cap: 2 } }
        ]
      })
    )
    const xs = [...js.matchAll(/card\((\d+)/g)].map((m) => Number(m[1]))
    expect(xs.length).toBe(3)
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(40)
    expect(Math.max(...xs)).toBeLessThan(1200)
  })

  it('assembles a full draw.js that declares SC', () => {
    const js = compileDrawJs([
      plan({ template: 'titleCard', title: 'T' }),
      { template: 'raw', js: "A => pageTitle('Raw',A(0,0))" }
    ])
    expect(js).toContain('SC = [')
    expect(js.split('\n').filter((l) => l.trim().startsWith('A =>'))).toHaveLength(2)
  })

  it('graph stays within the stage and supports a phase line', () => {
    const js = compileScene(
      plan({ template: 'graph', ylabel: 'Requests per day', points: [1, 2, 2, 5, 6, 7], phaseAt: { index: 3, label: 'teaching' }, at: { cap: 0 } })
    )
    expect(js).toContain('axes(260,660,1180,200')
    expect(js).toContain('phase(')
    expect(js).toContain('series(')
  })
})

describe('raw scene gate', () => {
  it('rejects runtime globals', () => {
    expect(checkRawSceneJs("A => { fetch('http://x'); return '' }")).not.toEqual([])
    expect(checkRawSceneJs('A => document.title')).not.toEqual([])
  })
  it('accepts a pure scene function', () => {
    expect(checkRawSceneJs("A => pageTitle('Hi',A(0,0))+an('fu',A(1,0),tx(100,200,'x',30))")).toEqual([])
  })
})
