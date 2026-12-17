#!/usr/bin/env node
/**
 * PRISM setup wizard — terminal edition, no Atrium (and no browser) needed.
 *
 *   npm run setup            check everything and fix what can be fixed
 *   npm run setup -- --check check only, change nothing
 *
 * Fixable automatically: the Python environment, Python packages, the Kokoro
 * voice model download (~350 MB, one time), the Playwright test browser, and
 * axe-core. Anything needing a system installer (FFmpeg, LibreOffice, Ollama)
 * gets a copy-paste command instead.
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const checkOnly = process.argv.includes('--check')

const ok = (s) => `\x1b[32m${s}\x1b[0m`
const bad = (s) => `\x1b[31m${s}\x1b[0m`
const warn = (s) => `\x1b[33m${s}\x1b[0m`
const dim = (s) => `\x1b[2m${s}\x1b[0m`

console.log('\nPRISM setup — everything runs and stays on this computer.\n')

// The doctor lives in the built server; build once if this is a fresh clone.
if (!existsSync(path.join(ROOT, 'server', 'dist', 'doctor.js'))) {
  console.log('First run: building PRISM (one time)…')
  const r = spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit' })
  if (r.status !== 0) {
    console.error(bad('Build failed — run "npm install" first, then try again.'))
    process.exit(1)
  }
}

const { runChecks, applyFix } = await import(path.join(ROOT, 'server', 'dist', 'doctor.js'))

function printChecks(checks) {
  for (const c of checks) {
    const mark = c.ok ? ok('✓') : c.optional ? warn('○') : bad('✕')
    console.log(` ${mark} ${c.label}\n   ${dim(c.detail)}`)
  }
}

let checks = await runChecks()
printChecks(checks)

const fixable = checks.filter((c) => !c.ok && c.fixable)
if (!checkOnly && fixable.length) {
  console.log(`\nFixing ${fixable.length} item(s)…`)
  if (fixable.some((c) => c.id.startsWith('model-'))) {
    console.log(dim('(includes the one-time ~350 MB voice model download)'))
  }
  for (const c of fixable) {
    console.log(`\n→ ${c.label}`)
    const fixed = await applyFix(c.id, (line) => console.log('  ' + dim(line)))
    console.log(fixed ? ok('  done') : bad('  failed — see output above'))
  }
  console.log('\nRe-checking…\n')
  checks = await runChecks()
  printChecks(checks)
}

const required = checks.filter((c) => !c.ok && !c.optional)
const optional = checks.filter((c) => !c.ok && c.optional)

console.log('')
if (required.length === 0) {
  console.log(ok('PRISM is ready.') + ' Start it with:  npm start   →  http://127.0.0.1:4100')
  console.log(dim('Build the example lesson first (one-trial-at-a-time → Full build) to see everything working.'))
} else {
  console.log(bad(`${required.length} item(s) still need you:`))
  for (const c of required) console.log(` ✕ ${c.label} — ${c.detail}`)
}
if (optional.length) {
  console.log(warn('\nOptional (for the AI wizard / audio transcription):'))
  for (const c of optional) console.log(` ○ ${c.label} — ${c.detail}`)
}
console.log('')
process.exit(required.length === 0 ? 0 : 1)
