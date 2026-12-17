import type { ZodType } from 'zod'
import { OLLAMA_URL } from '../config.js'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface GenerateOptions {
  model: string
  messages: ChatMessage[]
  json?: boolean
  temperature?: number
  onToken?: (token: string) => void
  signal?: AbortSignal
}

/** Stream a chat completion from Ollama; resolves with the full text. */
export async function chat(opts: GenerateOptions): Promise<string> {
  const res = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: opts.signal,
    body: JSON.stringify({
      model: opts.model,
      messages: opts.messages,
      stream: true,
      format: opts.json ? 'json' : undefined,
      options: {
        temperature: opts.temperature ?? 0.6,
        num_ctx: 16384,
        num_predict: 8192
      }
    })
  })
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Ollama ${res.status}: ${detail.slice(0, 300) || res.statusText}`)
  }
  let full = ''
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let i: number
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim()
      buf = buf.slice(i + 1)
      if (!line) continue
      try {
        const chunk = JSON.parse(line) as { message?: { content?: string }; error?: string }
        if (chunk.error) throw new Error(chunk.error)
        const token = chunk.message?.content ?? ''
        if (token) {
          full += token
          opts.onToken?.(token)
        }
      } catch (err) {
        if ((err as Error).message && !(err as Error).message.startsWith('Unexpected')) throw err
      }
    }
  }
  return full
}

/** Pull the first JSON object/array out of a model reply (tolerates fences/prose). */
export function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
  try {
    return JSON.parse(trimmed)
  } catch {
    /* fall through to bracket scan */
  }
  const start = trimmed.search(/[[{]/)
  if (start < 0) throw new Error('No JSON found in model reply')
  const open = trimmed[start]
  const close = open === '{' ? '}' : ']'
  let depth = 0
  let inStr = false
  for (let i = start; i < trimmed.length; i++) {
    const c = trimmed[i]
    if (inStr) {
      if (c === '\\') i++
      else if (c === '"') inStr = false
    } else if (c === '"') inStr = true
    else if (c === open) depth++
    else if (c === close && --depth === 0) {
      return JSON.parse(trimmed.slice(start, i + 1))
    }
  }
  throw new Error('Unbalanced JSON in model reply')
}

export interface JsonGenResult<T> {
  value: T
  attempts: number
}

/**
 * Generate JSON that must satisfy a zod schema plus optional invariant checks.
 * Validation errors are fed back to the model verbatim, up to `retries` times;
 * after that the last error list is thrown for the UI to surface.
 */
export async function generateValidJson<T>(opts: {
  model: string
  messages: ChatMessage[]
  schema: ZodType<T>
  invariants?: (value: T) => string[]
  retries?: number
  temperature?: number
  onToken?: (token: string) => void
  signal?: AbortSignal
}): Promise<JsonGenResult<T>> {
  const retries = opts.retries ?? 2
  const messages = [...opts.messages]
  let lastError = ''
  for (let attempt = 1; attempt <= retries + 1; attempt++) {
    const text = await chat({
      model: opts.model,
      messages,
      json: true,
      temperature: opts.temperature,
      onToken: opts.onToken,
      signal: opts.signal
    })
    let problems: string[] = []
    try {
      const raw = extractJson(text)
      const parsed = opts.schema.safeParse(raw)
      if (!parsed.success) {
        problems = parsed.error.issues.slice(0, 12).map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
      } else {
        problems = opts.invariants?.(parsed.data) ?? []
        if (problems.length === 0) return { value: parsed.data, attempts: attempt }
      }
    } catch (err) {
      problems = [(err as Error).message]
    }
    lastError = problems.join('\n')
    messages.push({ role: 'assistant', content: text.slice(0, 8000) })
    messages.push({
      role: 'user',
      content: `That JSON has problems:\n${lastError}\n\nReply again with the COMPLETE corrected JSON — every required top-level key from the requested format, not just the fixed part. JSON only.`
    })
  }
  throw new Error(`Model output failed validation after ${retries + 1} attempts:\n${lastError}`)
}

export async function listModels(): Promise<string[]> {
  const res = await fetch(`${OLLAMA_URL}/api/tags`, { signal: AbortSignal.timeout(3000) })
  const body = (await res.json()) as { models?: { name: string }[] }
  return (body.models ?? []).map((m) => m.name)
}
