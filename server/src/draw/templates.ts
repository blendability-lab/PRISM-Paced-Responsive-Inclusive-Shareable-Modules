import { z } from 'zod'

/**
 * Scene-plan templates. The AI emits a plan (template id + params, timing as
 * caption anchors); this codegen compiles plans to draw.js scene functions.
 * All coordinates live here — the model never writes layout math, and the
 * keep-clear corner (x>1400, y>770, Display-settings button) is ours to honor.
 *
 * Stage: 1600×900. Helpers from engine pipeline/helpers.js + draw_helpers.js:
 * pageTitle, tx, txw, box, circ, card, fig, bubble, say_, chk, note_, arrow,
 * axes, mark, series, phase, an(style, time, svg), A(capIdx, offsetSec).
 */

const Timing = z.object({ cap: z.number().int().nonnegative(), off: z.number().min(0).max(20).optional() })
type TimingT = z.infer<typeof Timing>

export const ScenePlanSchema = z.discriminatedUnion('template', [
  z.object({
    template: z.literal('titleCard'),
    title: z.string().min(1),
    subtitle: z.string().optional(),
    note: z.object({ text: z.string().min(1), at: Timing }).optional()
  }),
  z.object({
    template: z.literal('panel'),
    title: z.string().min(1),
    body: z.string().min(10),
    bodyAt: Timing,
    note: z.object({ text: z.string().min(1), at: Timing }).optional()
  }),
  z.object({
    template: z.literal('conversation'),
    title: z.string().optional(),
    people: z.array(z.object({ label: z.string().min(1), kind: z.string().optional() })).min(1).max(3),
    bubbles: z.array(z.object({
      speaker: z.number().int().nonnegative(),
      text: z.string().min(1),
      at: Timing
    })).min(1).max(5),
    note: z.object({ text: z.string().min(1), at: Timing }).optional()
  }),
  z.object({
    template: z.literal('cardStrip'),
    title: z.string().optional(),
    cards: z.array(z.object({
      head: z.string().optional(),
      text: z.string().min(1),
      at: Timing
    })).min(2).max(4),
    note: z.object({ text: z.string().min(1), at: Timing }).optional()
  }),
  z.object({
    template: z.literal('listReveal'),
    title: z.string().min(1),
    items: z.array(z.object({ text: z.string().min(1), at: Timing })).min(2).max(6),
    note: z.object({ text: z.string().min(1), at: Timing }).optional()
  }),
  z.object({
    template: z.literal('labeledDiagram'),
    title: z.string().optional(),
    boxes: z.array(z.object({ text: z.string().min(1), at: Timing })).min(2).max(6),
    arrows: z.array(z.object({
      from: z.number().int().nonnegative(),
      to: z.number().int().nonnegative(),
      at: Timing
    })).max(8).optional(),
    note: z.object({ text: z.string().min(1), at: Timing }).optional()
  }),
  z.object({
    template: z.literal('graph'),
    title: z.string().optional(),
    ylabel: z.string().min(1),
    /** y values per session/day, plotted left to right, 0..10 scale */
    points: z.array(z.number().min(0).max(10)).min(3).max(14),
    /** index where a phase change line is drawn, with its label */
    phaseAt: z.object({ index: z.number().int().positive(), label: z.string() }).optional(),
    at: Timing,
    note: z.object({ text: z.string().min(1), at: Timing }).optional()
  }),
  z.object({
    template: z.literal('raw'),
    js: z.string().min(10)
  })
])
export type ScenePlan = z.infer<typeof ScenePlanSchema>

const q = (s: string): string => JSON.stringify(s)
const at = (t: TimingT): string => `A(${t.cap},${t.off ?? 0})`

function wrap(s: string, maxc: number): string[] {
  const words = s.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > maxc) {
      lines.push(cur)
      cur = w
    } else cur = cur ? cur + ' ' + w : w
  }
  if (cur) lines.push(cur)
  return lines
}

function noteJs(note: { text: string; at: TimingT } | undefined): string {
  return note ? `+note_(${q(note.text)},${at(note.at)})` : ''
}

/** Compile one scene plan to a draw.js scene function body (an `A =>` arrow fn). */
export function compileScene(plan: ScenePlan): string {
  switch (plan.template) {
    case 'raw':
      return plan.js.trim()

    case 'titleCard': {
      const sub = plan.subtitle
        ? `+an('fu',A(0,1.2),txw(800,380,${q(plan.subtitle)},42,44,{a:'middle',w:'bold'}))`
        : ''
      return `A => pageTitle(${q(plan.title)},A(0,0))${sub}${noteJs(plan.note)}`
    }

    case 'panel': {
      const lines = wrap(plan.body, 56)
      const y0 = 440 - lines.length * 24
      const body = lines
        .map((l, i) => `tx(800,${y0 + i * 48},${q(l)},34,{a:'middle'})`)
        .join('+')
      return `A => pageTitle(${q(plan.title)},A(0,0))+an('fu',${at(plan.bodyAt)},${body})${noteJs(plan.note)}`
    }

    case 'conversation': {
      const xs = plan.people.length === 1 ? [520] : plan.people.length === 2 ? [430, 1060] : [300, 790, 1270]
      const figs = plan.people
        .map((p, i) => `an('fd',A(0,${(i * 0.4).toFixed(1)}),fig(${xs[i]},'plain',{s:1.15,foot:690,label:${q(p.label)}}))`)
        .join('+')
      const title = plan.title ? `pageTitle(${q(plan.title)},A(0,0))+` : ''
      const bubbles = plan.bubbles
        .map((b, bi) => {
          const sx = xs[Math.min(b.speaker, xs.length - 1)]
          const lines = wrap(b.text, 30)
          const z = 26
          const w = Math.min(600, Math.max(220, Math.max(...lines.map((l) => l.length)) * z * 0.56 + 56))
          const h = 28 + lines.length * z * 1.25 + 14
          const row = bi % 2
          const y = 120 + row * (h + 46)
          let bx = sx - w / 2
          bx = Math.max(30, Math.min(bx, 1380 - w))
          const headTopY = 690 - 220 * 1.15 - 32 * 1.15
          const tailBaseX = Math.max(bx + 40, Math.min(sx, bx + w - 40))
          const tail = `[${tailBaseX - 22},${y + h},${sx},${(headTopY - 14).toFixed(0)},${tailBaseX + 22},${y + h}]`
          const linesJs = `[${lines.map(q).join(',')}]`
          return `an('fu',${at(b.at)},bubble(${bx.toFixed(0)},${y.toFixed(0)},${w.toFixed(0)},${h.toFixed(0)},${linesJs},${tail},${z}))`
        })
        .join('+')
      return `A => ${title}${figs}+${bubbles}${noteJs(plan.note)}`
    }

    case 'cardStrip': {
      const n = plan.cards.length
      const gap = 44
      const w = Math.min(420, (1340 - (n - 1) * gap) / n)
      const x0 = (1600 - (n * w + (n - 1) * gap)) / 2
      const title = plan.title ? `pageTitle(${q(plan.title)},A(0,0))+` : ''
      const cards = plan.cards
        .map((c, i) => {
          const x = x0 + i * (w + gap)
          const head = c.head
            ? `an('fu',${at(c.at)},tx(${(x + w / 2).toFixed(0)},272,${q(c.head)},30,{a:'middle',w:'bold',f:B1}))+`
            : ''
          return `${head}an('fu',${at(c.at)},card(${x.toFixed(0)},300,${w.toFixed(0)},300,${q(c.text)},26,{mc:${Math.floor(w / 13)}}))`
        })
        .join('+')
      return `A => ${title}${cards}${noteJs(plan.note)}`
    }

    case 'listReveal': {
      const items = plan.items
        .map((it, i) => {
          const lines = wrap(it.text, 60)
          const y = 220 + i * 92
          const body = lines
            .map((l, li) => `tx(${li === 0 ? 180 : 222},${y + li * 40},${q(li === 0 ? '✓ ' + l : l)},30,{w:'bold',f:${li === 0 ? 'B1' : 'INK'}})`)
            .join('+')
          return `an('fu',${at(it.at)},${body})`
        })
        .join('+')
      return `A => pageTitle(${q(plan.title)},A(0,0))+${items}${noteJs(plan.note)}`
    }

    case 'labeledDiagram': {
      const n = plan.boxes.length
      const cols = n <= 3 ? n : Math.ceil(n / 2)
      const rows = Math.ceil(n / cols)
      const w = 340
      const h = 170
      const gapX = (1400 - cols * w) / (cols + 1) + 0
      const gapY = rows > 1 ? 90 : 0
      const y0 = rows > 1 ? 220 : 320
      const centers: [number, number][] = []
      const title = plan.title ? `pageTitle(${q(plan.title)},A(0,0))+` : ''
      const boxes = plan.boxes
        .map((b, i) => {
          const r = Math.floor(i / cols)
          const c = i % cols
          const x = 100 + gapX + c * (w + gapX)
          const y = y0 + r * (h + gapY)
          centers.push([x + w / 2, y + h / 2])
          return `an('fu',${at(b.at)},card(${x.toFixed(0)},${y.toFixed(0)},${w},${h},${q(b.text)},26,{mc:24}))`
        })
        .join('+')
      const arrows = (plan.arrows ?? [])
        .filter((a) => a.from < n && a.to < n)
        .map((a) => {
          const [x1, y1] = centers[a.from]
          const [x2, y2] = centers[a.to]
          // shorten so arrows meet card edges, not centers
          const dx = x2 - x1
          const dy = y2 - y1
          const len = Math.hypot(dx, dy) || 1
          const trim = Math.min(w, h) / 2 + 14
          const sx = x1 + (dx / len) * trim
          const sy = y1 + (dy / len) * trim
          const ex2 = x2 - (dx / len) * trim
          const ey = y2 - (dy / len) * trim
          return `arrow(${at(a.at)},${sx.toFixed(0)},${sy.toFixed(0)},${ex2.toFixed(0)},${ey.toFixed(0)},B3,7)`
        })
        .join('+')
      return `A => ${title}${boxes}${arrows ? '+' + arrows : ''}${noteJs(plan.note)}`
    }

    case 'graph': {
      const x0 = 260
      const y0 = 660
      const x1 = 1180
      const y1 = 200
      const n = plan.points.length
      const step = (x1 - x0 - 80) / Math.max(1, n - 1)
      const pts = plan.points.map((v, i) => {
        const px = x0 + 50 + i * step
        const py = y0 - (v / 10) * (y0 - y1 - 40)
        return `[${px.toFixed(0)},${py.toFixed(0)}]`
      })
      const phaseIdx = plan.phaseAt && plan.phaseAt.index < n ? plan.phaseAt.index : null
      const seg1 = phaseIdx ? pts.slice(0, phaseIdx) : pts
      const seg2 = phaseIdx ? pts.slice(phaseIdx) : []
      const title = plan.title ? `pageTitle(${q(plan.title)},A(0,0))+` : ''
      let out = `A => ${title}an('fu',${at(plan.at)},axes(${x0},${y0},${x1},${y1},${q(plan.ylabel)}))`
      out += `+series(A,${plan.at.cap},${(plan.at.off ?? 0) + 0.8},[${seg1.join(',')}],0)`
      if (phaseIdx && plan.phaseAt) {
        const phaseX = x0 + 50 + (phaseIdx - 0.5) * step
        out += `+an('fu',${at(plan.at)},phase(${phaseX.toFixed(0)},${y1},${y0},${q(plan.phaseAt.label)}))`
        out += `+series(A,${plan.at.cap},${(plan.at.off ?? 0) + 0.8 + seg1.length * 0.25},[${seg2.join(',')}],1)`
      }
      return out + noteJs(plan.note)
    }
  }
}

/** Assemble a full module draw.js from per-scene plans (scene order). */
export function compileDrawJs(plans: ScenePlan[]): string {
  const body = plans.map((p) => '  ' + compileScene(p)).join(',\n')
  return `// Generated by PRISM from scene plans. Edit plans in the app (Scenes step);\n// raw-JS scenes can be edited here or in the app's advanced editor.\nSC = [\n${body}\n]\n`
}

/** Catalog text given to the drawing model. */
export const TEMPLATE_CATALOG = `Templates you can use (pick the one that best fits what is on screen):
- "titleCard": {template, title, subtitle?, note?} — opening/section cards.
- "panel": {template, title, body, bodyAt} — a heading plus a paragraph; the safe default for narration-heavy scenes.
- "conversation": {template, title?, people: [{label}] (1–3), bubbles: [{speaker: index into people, text (short!), at}] (max 5)} — people talking.
- "cardStrip": {template, title?, cards: [{head?, text, at}] (2–4)} — steps or parts side by side (e.g. instruction → response → consequence).
- "listReveal": {template, title, items: [{text, at}] (2–6)} — points appearing one by one with checkmarks.
- "labeledDiagram": {template, title?, boxes: [{text, at}] (2–6), arrows: [{from, to, at}]} — flow between labeled boxes.
- "graph": {template, title?, ylabel, points: [0–10 numbers], phaseAt?: {index, label}, at} — a simple session-data line graph.
Every "at" is {cap: captionIndexWithinThisScene, off?: secondsAfterThatCaptionStarts} — make each piece appear as the narration mentions it (cap counts from 0 for this scene's captions only). Every template also takes an optional "note": {text, at} for a short bottom takeaway line.`
