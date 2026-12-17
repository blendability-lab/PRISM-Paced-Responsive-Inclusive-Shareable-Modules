import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ENGINE_DIR, ENGINE_PYTHON, MODULES_DIR } from '../config.js'
import { run } from '../doctor.js'

const TOOLS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'tools')

export interface SmokeScene {
  index: number
  ok: boolean
  error?: string
  elements?: number
  keepClear?: string[]
  warning?: string
  shot: string
}

export interface SmokeReport {
  ok: boolean
  error?: string
  scenes: SmokeScene[]
}

/**
 * Render a module's draw.js (or candidate JS) scene by scene in a blank
 * harness — catches throws, empty scenes, and keep-clear violations in ~2s,
 * long before a full pipeline build. Thumbnails land in .wizard/shots/.
 */
export async function smokeRender(slug: string, candidateJs?: string): Promise<SmokeReport> {
  if (!existsSync(ENGINE_PYTHON)) {
    return { ok: false, error: 'engine venv missing — run Doctor setup first', scenes: [] }
  }
  const wizardDir = path.join(MODULES_DIR, slug, '.wizard')
  const outDir = path.join(wizardDir, 'shots')
  mkdirSync(outDir, { recursive: true })
  let drawPath = path.join(MODULES_DIR, slug, 'draw.js')
  if (candidateJs !== undefined) {
    drawPath = path.join(wizardDir, '_candidate_draw.js')
    writeFileSync(drawPath, candidateJs)
  }
  if (!existsSync(drawPath)) return { ok: false, error: 'No draw.js to render', scenes: [] }

  const r = await run(ENGINE_PYTHON, [path.join(TOOLS_DIR, 'smoke_render.py'), ENGINE_DIR, drawPath, outDir])
  if (r.code !== 0) {
    return { ok: false, error: r.out.trim().split('\n').slice(-3).join('\n'), scenes: [] }
  }
  try {
    const lastJson = r.out.trim().split('\n').pop() || '{}'
    return JSON.parse(lastJson) as SmokeReport
  } catch {
    return { ok: false, error: 'Smoke harness returned unreadable output', scenes: [] }
  }
}
