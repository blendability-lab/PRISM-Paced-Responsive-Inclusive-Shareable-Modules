import { spawn } from 'node:child_process'
import { createWriteStream, existsSync, statSync, renameSync, rmSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import {
  ENGINE_DIR, ENGINE_PYTHON, MODELS_DIR, MODEL_FILES, OLLAMA_URL, readSettings
} from './config.js'

export interface Check {
  id: string
  label: string
  ok: boolean
  optional: boolean
  detail: string
  fixable: boolean
}

function which(bin: string): string | null {
  const dirs = (process.env.PATH || '').split(':')
  dirs.push('/opt/homebrew/bin', '/usr/local/bin')
  for (const d of dirs) {
    const p = path.join(d, bin)
    if (existsSync(p)) return p
  }
  return null
}

/** Run a command and capture output; resolves with exit code. */
export function run(
  bin: string,
  args: string[],
  opts: { cwd?: string; onLine?: (l: string) => void } = {}
): Promise<{ code: number; out: string }> {
  return new Promise((resolve) => {
    const proc = spawn(bin, args, { cwd: opts.cwd, env: { ...process.env } })
    let out = ''
    let buf = ''
    const onData = (c: Buffer): void => {
      const s = c.toString()
      out += s
      buf += s
      let i: number
      while ((i = buf.indexOf('\n')) >= 0) {
        opts.onLine?.(buf.slice(0, i))
        buf = buf.slice(i + 1)
      }
    }
    proc.stdout?.on('data', onData)
    proc.stderr?.on('data', onData)
    proc.on('error', (err) => resolve({ code: -1, out: out + err.message }))
    proc.on('close', (code) => {
      if (buf) opts.onLine?.(buf)
      resolve({ code: code ?? -1, out })
    })
  })
}

const PY_IMPORTS = 'import kokoro_onnx, soundfile, numpy, docx, playwright'

function playwrightChromiumPresent(): boolean {
  const cache = path.join(homedir(), 'Library', 'Caches', 'ms-playwright')
  if (!existsSync(cache)) return false
  return readdirSync(cache).some((d) => d.startsWith('chromium'))
}

export async function runChecks(): Promise<Check[]> {
  const checks: Check[] = []
  const add = (c: Check): void => {
    checks.push(c)
  }

  // Python venv + imports
  if (!existsSync(ENGINE_PYTHON)) {
    add({ id: 'venv', label: 'Python environment (engine/.venv)', ok: false, optional: false, fixable: true, detail: 'Not created yet. Fix creates the venv and installs engine/requirements.txt.' })
    add({ id: 'pydeps', label: 'Python packages (kokoro-onnx, playwright, …)', ok: false, optional: false, fixable: true, detail: 'Needs the venv first.' })
  } else {
    const ver = await run(ENGINE_PYTHON, ['--version'])
    add({ id: 'venv', label: 'Python environment (engine/.venv)', ok: true, optional: false, fixable: false, detail: ver.out.trim() })
    const imp = await run(ENGINE_PYTHON, ['-c', PY_IMPORTS])
    add({
      id: 'pydeps', label: 'Python packages (kokoro-onnx, playwright, …)',
      ok: imp.code === 0, optional: false, fixable: imp.code !== 0,
      detail: imp.code === 0 ? 'All imports OK' : imp.out.trim().split('\n').pop() || 'Import failed'
    })
  }

  // Playwright chromium
  const chromium = playwrightChromiumPresent()
  add({
    id: 'chromium', label: 'Playwright Chromium (test + screenshots)',
    ok: chromium, optional: false, fixable: !chromium,
    detail: chromium ? 'Installed in ms-playwright cache' : 'Fix runs: python -m playwright install chromium'
  })

  // Kokoro model files
  for (const m of MODEL_FILES) {
    const p = path.join(MODELS_DIR, m.name)
    const ok = existsSync(p) && statSync(p).size >= m.minBytes
    add({
      id: `model-${m.name}`, label: `Voice model: ${m.name}`,
      ok, optional: false, fixable: !ok,
      detail: ok ? `${(statSync(p).size / 1e6).toFixed(0)} MB` : 'Missing — Fix downloads it (one-time, ~350 MB total).'
    })
  }

  // External binaries
  for (const [id, bin, label, optional, hint] of [
    ['ffmpeg', 'ffmpeg', 'FFmpeg (audio conversion)', false, 'brew install ffmpeg'],
    ['soffice', 'soffice', 'LibreOffice (tagged PDF notes)', false, 'brew install --cask libreoffice'],
    ['whisper', 'whisper-cli', 'whisper-cli (audio script transcription)', true, 'brew install whisper-cpp']
  ] as const) {
    const p = which(bin)
    add({
      id, label, ok: !!p, optional, fixable: false,
      detail: p ?? `Not found — install with: ${hint}`
    })
  }

  // axe-core in engine
  const axe = existsSync(path.join(ENGINE_DIR, 'node_modules', 'axe-core', 'axe.min.js'))
  add({
    id: 'axe', label: 'axe-core (accessibility test engine)',
    ok: axe, optional: false, fixable: !axe,
    detail: axe ? 'engine/node_modules/axe-core' : 'Fix runs npm install in engine/'
  })

  // Ollama + models (needed for the AI wizard)
  const settings = readSettings()
  try {
    const res = await fetch(`${OLLAMA_URL}/api/tags`, { signal: AbortSignal.timeout(2500) })
    const tags = (await res.json()) as { models?: { name: string }[] }
    const names = (tags.models ?? []).map((m) => m.name)
    const missing = [settings.scriptModel, settings.codeModel].filter(
      (m) => !names.some((n) => n === m || n.startsWith(m + ':'))
    )
    add({
      id: 'ollama', label: 'Ollama (local AI for the wizard)',
      ok: missing.length === 0, optional: true, fixable: false,
      detail: missing.length === 0
        ? `Running; ${settings.scriptModel} + ${settings.codeModel} available`
        : `Running, but missing: ${missing.join(', ')} (ollama pull …)`
    })
  } catch {
    add({
      id: 'ollama', label: 'Ollama (local AI for the wizard)',
      ok: false, optional: true, fixable: false,
      detail: `Not reachable at ${OLLAMA_URL}. Start the Ollama app.`
    })
  }

  return checks
}

/** Apply a fix, streaming progress lines. Resolves true on success. */
export async function applyFix(id: string, onLine: (l: string) => void): Promise<boolean> {
  if (id === 'venv' || id === 'pydeps') {
    if (!existsSync(ENGINE_PYTHON)) {
      onLine('Creating engine/.venv …')
      const sys =
        which('python3') || which('python') || (process.platform === 'win32' ? 'python' : '/usr/bin/python3')
      const mk = await run(sys, ['-m', 'venv', '.venv'], { cwd: ENGINE_DIR, onLine })
      if (mk.code !== 0) return false
    }
    onLine('Installing engine/requirements.txt …')
    const pip = await run(ENGINE_PYTHON, ['-m', 'pip', 'install', '-r', 'requirements.txt'], {
      cwd: ENGINE_DIR, onLine
    })
    return pip.code === 0
  }
  if (id === 'chromium') {
    onLine('Installing Playwright Chromium …')
    const r = await run(ENGINE_PYTHON, ['-m', 'playwright', 'install', 'chromium'], {
      cwd: ENGINE_DIR, onLine
    })
    return r.code === 0
  }
  if (id === 'axe') {
    onLine('npm install in engine/ …')
    const npm = which('npm') || 'npm'
    const r = await run(npm, ['install', '--no-fund', '--no-audit'], { cwd: ENGINE_DIR, onLine })
    return r.code === 0
  }
  if (id.startsWith('model-')) {
    const m = MODEL_FILES.find((f) => `model-${f.name}` === id)
    if (!m) return false
    return downloadModel(m.url, path.join(MODELS_DIR, m.name), onLine)
  }
  onLine(`No automated fix for "${id}".`)
  return false
}

async function downloadModel(url: string, dest: string, onLine: (l: string) => void): Promise<boolean> {
  onLine(`Downloading ${path.basename(dest)} …`)
  const tmp = dest + '.part'
  try {
    const res = await fetch(url, { redirect: 'follow' })
    if (!res.ok || !res.body) {
      onLine(`Download failed: HTTP ${res.status}`)
      return false
    }
    const total = Number(res.headers.get('content-length') || 0)
    let got = 0
    let lastPct = -10
    const out = createWriteStream(tmp)
    const reader = res.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      got += value.byteLength
      if (!out.write(value)) await new Promise<void>((r) => out.once('drain', () => r()))
      if (total) {
        const pct = Math.floor((got / total) * 100)
        if (pct >= lastPct + 10) {
          lastPct = pct
          onLine(`  ${pct}% (${(got / 1e6).toFixed(0)} / ${(total / 1e6).toFixed(0)} MB)`)
        }
      }
    }
    await new Promise<void>((r, j) => out.end((e?: Error | null) => (e ? j(e) : r())))
    renameSync(tmp, dest)
    onLine('Done.')
    return true
  } catch (err) {
    rmSync(tmp, { force: true })
    onLine(`Download failed: ${(err as Error).message}`)
    return false
  }
}
