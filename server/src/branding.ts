import { existsSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs'
import path from 'node:path'
import { BUILD_DIR, ENGINE_DIR, MODULES_DIR } from './config.js'

/**
 * Per-lesson branding: a color palette (preset or custom) and an optional
 * logo. Stored in the module folder (branding.json + logo image) so it
 * travels with the lesson. Applied by runner hooks:
 *  - before the build stage: write the module's css_orig.css override
 *    (current pipeline css + a :root block) so the page inlines the palette;
 *  - after the build stage: copy the logo into out/ and patch the header,
 *    so dist/test/shots all see the final page.
 */

export interface Branding {
  palette: string // preset id, or 'custom'
  brand1?: string // header band, primary buttons — white text sits on it
  brand2?: string // secondary brand
  brand3?: string // accent marks and lines
  logo?: string // file name inside the module folder (logo.png / logo.svg)
  logoAlt?: string
}

export interface PalettePreset {
  id: string
  name: string
  brand1: string
  brand2: string
  brand3: string
}

export const PRESETS: PalettePreset[] = [
  { id: 'uic', name: 'UIC Navy & Red (default)', brand1: '#001E62', brand2: '#1b3f94', brand3: '#D50032' },
  { id: 'filament', name: 'Filament Indigo & Magenta', brand1: '#3a2b95', brand2: '#6f2fa6', brand3: '#a23b84' },
  { id: 'forest', name: 'Forest & Ember', brand1: '#1b4332', brand2: '#2d6a4f', brand3: '#b03a2e' },
  { id: 'ocean', name: 'Deep Ocean & Teal', brand1: '#0b3954', brand2: '#087e8b', brand3: '#9c2b63' },
  { id: 'charcoal', name: 'Charcoal & Rust', brand1: '#2b2d42', brand2: '#4a4e69', brand3: '#9a3b00' }
]

/* ---------------- WCAG contrast ---------------- */

function channel(v: number): number {
  const s = v / 255
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function contrastOnWhite(hex: string): number {
  const rgb = hexToRgb(hex)
  if (!rgb) return 0
  const lum = 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2])
  return 21 / (20 * lum + 1) // (1.05)/(lum+0.05) scaled: white lum = 1
}

/** Problems that would fail the lesson's own WCAG test — block these early. */
export function validatePalette(b: Branding): string[] {
  const problems: string[] = []
  const colors = resolvePalette(b)
  if (!colors) return ['Unknown palette preset']
  const checks: [string, string, number, string][] = [
    ['brand1', colors.brand1, 4.5, 'carries white header/button text (needs 4.5:1 on white)'],
    ['brand2', colors.brand2, 4.5, 'carries white text (needs 4.5:1 on white)'],
    ['brand3', colors.brand3, 3, 'draws meaningful lines and marks (needs 3:1 on white)']
  ]
  for (const [name, hex, min, why] of checks) {
    if (!hexToRgb(hex)) {
      problems.push(`${name}: "${hex}" is not a hex color like #123abc`)
      continue
    }
    const ratio = contrastOnWhite(hex)
    if (ratio < min) problems.push(`${name} (${hex}) is ${ratio.toFixed(2)}:1 on white — it ${why}`)
  }
  return problems
}

export function resolvePalette(b: Branding): { brand1: string; brand2: string; brand3: string } | null {
  if (b.palette === 'custom') {
    if (!b.brand1 || !b.brand2 || !b.brand3) return null
    return { brand1: b.brand1, brand2: b.brand2, brand3: b.brand3 }
  }
  const preset = PRESETS.find((p) => p.id === b.palette)
  return preset ? { brand1: preset.brand1, brand2: preset.brand2, brand3: preset.brand3 } : null
}

/* ---------------- storage ---------------- */

function brandingPath(slug: string): string {
  return path.join(MODULES_DIR, slug, 'branding.json')
}

export function readBranding(slug: string): Branding {
  try {
    return JSON.parse(readFileSync(brandingPath(slug), 'utf8')) as Branding
  } catch {
    return { palette: 'uic' }
  }
}

export function writeBranding(slug: string, b: Branding): string[] {
  const problems = validatePalette(b)
  if (b.logo && !b.logoAlt?.trim()) {
    problems.push('The logo needs alt text — a few words saying whose logo it is (screen readers read this).')
  }
  if (problems.length) return problems
  writeFileSync(brandingPath(slug), JSON.stringify(b, null, 1))
  refreshCssOverride(slug)
  return []
}

export function saveLogo(slug: string, tmpPath: string, originalName: string): string {
  const ext = path.extname(originalName).toLowerCase()
  if (!['.png', '.svg', '.jpg', '.jpeg', '.webp'].includes(ext)) {
    throw new Error('Logo must be a PNG, SVG, JPEG, or WebP image')
  }
  const name = `logo${ext}`
  copyFileSync(tmpPath, path.join(MODULES_DIR, slug, name))
  return name
}

export function removeLogo(slug: string): void {
  const b = readBranding(slug)
  if (b.logo) rmSync(path.join(MODULES_DIR, slug, b.logo), { force: true })
  writeBranding(slug, { ...b, logo: undefined, logoAlt: undefined })
}

/* ---------------- build hooks ---------------- */

/**
 * Write (or remove) the module's css_orig.css override: the CURRENT pipeline
 * css plus a :root palette block. Regenerated from the pipeline source every
 * time, so engine updates flow through. UIC preset = engine default, so no
 * override file is kept for it (keeps modules clean).
 */
export function refreshCssOverride(slug: string): void {
  const override = path.join(MODULES_DIR, slug, 'css_orig.css')
  const b = readBranding(slug)
  const colors = resolvePalette(b)
  if (!colors || b.palette === 'uic') {
    rmSync(override, { force: true })
    return
  }
  const base = readFileSync(path.join(ENGINE_DIR, 'pipeline', 'css_orig.css'), 'utf8')
  const block = `\n/* PRISM palette: ${b.palette} (generated — edit in the app's Branding tab) */\n:root{--brand-1:${colors.brand1};--brand-2:${colors.brand2};--brand-3:${colors.brand3};--accent:${colors.brand1}}\n`
  writeFileSync(override, base + block)
}

/** After the build stage: logo into out/, header patched to show it. */
export function applyLogoToBuild(slug: string): void {
  const b = readBranding(slug)
  if (!b.logo) return
  const src = path.join(MODULES_DIR, slug, b.logo)
  const outDir = path.join(BUILD_DIR, slug, 'out')
  const indexPath = path.join(outDir, 'index.html')
  if (!existsSync(src) || !existsSync(indexPath)) return
  copyFileSync(src, path.join(outDir, b.logo))
  let html = readFileSync(indexPath, 'utf8')
  if (html.includes('data-prism-logo')) return // already patched
  const alt = (b.logoAlt ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
  const img = `<img data-prism-logo src="${b.logo}" alt="${alt}" style="height:56px;width:auto;flex:none;background:#ffffff;border-radius:10px;padding:5px">`
  const style = `<style>header.top{display:flex;align-items:center;gap:1.1rem;flex-wrap:wrap}header.top h1{margin:0}</style>`
  const marker = '<header class="top">'
  if (!html.includes(marker)) return
  html = html.replace(marker, `${style}${marker}${img}`)
  writeFileSync(indexPath, html)
}

/** Stage hooks wired into the job runner. */
export function brandingHooks(): {
  before: (slug: string, stage: string) => void
  after: (slug: string, stage: string, ok: boolean) => void
} {
  return {
    before: (slug, stage) => {
      if (stage === 'build') refreshCssOverride(slug)
    },
    after: (slug, stage, ok) => {
      if (stage === 'build' && ok) applyLogoToBuild(slug)
    }
  }
}
