import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// server/dist/config.js and server/src/config.ts are both two levels below the repo root
const HERE = path.dirname(fileURLToPath(import.meta.url))
export const REPO_ROOT = path.resolve(HERE, '..', '..')
export const ENGINE_DIR = path.join(REPO_ROOT, 'engine')
export const WEB_DIST = path.join(REPO_ROOT, 'web', 'dist')

export const PORT = Number(process.env.PRISM_PORT || 4100)

export const ENGINE_PYTHON =
  process.platform === 'win32'
    ? path.join(ENGINE_DIR, '.venv', 'Scripts', 'python.exe')
    : path.join(ENGINE_DIR, '.venv', 'bin', 'python')
export const MODULES_DIR = path.join(ENGINE_DIR, 'modules')
export const BUILD_DIR = path.join(ENGINE_DIR, 'build')
export const MODELS_DIR = path.join(ENGINE_DIR, 'models')

// Local state (job history, app settings) lives outside the repo so clones stay clean.
export const STATE_DIR = path.join(homedir(), '.config', 'prism')
export const JOBS_DIR = path.join(STATE_DIR, 'jobs')
export const UPLOADS_DIR = path.join(STATE_DIR, 'uploads')
for (const d of [STATE_DIR, JOBS_DIR, UPLOADS_DIR]) mkdirSync(d, { recursive: true })

export interface AppSettings {
  scriptModel: string
  codeModel: string
  whisperModel: string
  /** Folders PRISM may search for grounding notes (Obsidian vaults, etc.). */
  kbFolders: string[]
}
const SETTINGS_PATH = path.join(STATE_DIR, 'settings.json')
const DEFAULTS: AppSettings = {
  scriptModel: 'qwen2.5:14b',
  codeModel: 'qwen2.5-coder:14b',
  whisperModel: '',
  kbFolders: []
}

export function readSettings(): AppSettings {
  if (!existsSync(SETTINGS_PATH)) return { ...DEFAULTS }
  try {
    return { ...DEFAULTS, ...JSON.parse(readFileSync(SETTINGS_PATH, 'utf8')) }
  } catch {
    return { ...DEFAULTS }
  }
}

export function writeSettings(patch: Partial<AppSettings>): AppSettings {
  const next = { ...readSettings(), ...patch }
  writeFileSync(SETTINGS_PATH, JSON.stringify(next, null, 2))
  return next
}

// Kokoro model files the doctor can download (URLs from engine/README.md).
export const MODEL_FILES = [
  {
    name: 'kokoro-v1.0.onnx',
    url: 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx',
    minBytes: 50_000_000
  },
  {
    name: 'voices-v1.0.bin',
    url: 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin',
    minBytes: 10_000_000
  }
]

export const OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434'

export const CRITERIA_DIR = path.join(STATE_DIR, 'criteria')
mkdirSync(CRITERIA_DIR, { recursive: true })
