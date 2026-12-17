export interface ModuleInfo {
  slug: string
  title: string
  builtAt: number | null
  dist: string[]
  lastJob: { id: string; state: string; endedAt: number | null; testPassed: boolean | null } | null
}

export interface StageResult {
  stage: string
  ok: boolean
  ms: number
}

export interface JobInfo {
  id: string
  slug: string
  stages: string[]
  state: 'queued' | 'running' | 'done' | 'failed' | 'cancelled'
  currentStage: string | null
  stageResults: StageResult[]
  error: string | null
  createdAt: number
  startedAt: number | null
  endedAt: number | null
}

export interface Check {
  id: string
  label: string
  ok: boolean
  optional: boolean
  detail: string
  fixable: boolean
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((body as { error?: string }).error || `${res.status} ${res.statusText}`)
  return body as T
}

export const api = {
  modules: () => req<ModuleInfo[]>('/api/modules'),
  module: (slug: string) => req<ModuleInfo>(`/api/modules/${slug}`),
  createModule: (slug: string, title: string) =>
    req<ModuleInfo>('/api/modules', { method: 'POST', body: JSON.stringify({ slug, title }) }),
  deleteModule: (slug: string) => req<{ ok: boolean }>(`/api/modules/${slug}`, { method: 'DELETE' }),
  file: (slug: string, name: string) =>
    req<{ name: string; content: string }>(`/api/modules/${slug}/files/${name}`),
  saveFile: (slug: string, name: string, content: string) =>
    req<{ ok: boolean }>(`/api/modules/${slug}/files/${name}`, {
      method: 'PUT',
      body: JSON.stringify({ content })
    }),
  stages: () => req<string[]>('/api/stages'),
  build: (slug: string, stages?: string[], score?: string) =>
    req<JobInfo>(`/api/modules/${slug}/build`, {
      method: 'POST',
      body: JSON.stringify({ stages, score })
    }),
  job: (id: string) => req<JobInfo>(`/api/jobs/${id}`),
  jobs: (slug?: string) => req<JobInfo[]>(`/api/jobs${slug ? `?slug=${slug}` : ''}`),
  cancel: (id: string) => req<{ ok: boolean }>(`/api/jobs/${id}/cancel`, { method: 'POST' }),
  doctor: () => req<Check[]>('/api/doctor'),
  shots: (slug: string) => req<string[]>(`/api/artifacts/${slug}/shots`),
  dist: (slug: string) => req<string[]>(`/api/artifacts/${slug}/dist`),
  testreport: (slug: string) =>
    req<{ ran: boolean; passed: boolean | null; lines: string[] }>(`/api/artifacts/${slug}/testreport`),
  phonemes: (word: string, slug?: string) =>
    req<{ word: string; output: string }>(
      `/api/voice/phonemes?word=${encodeURIComponent(word)}${slug ? `&slug=${slug}` : ''}`
    ),
  settings: () => req<{ app: Record<string, string>; engine: Record<string, unknown> }>('/api/doctor/settings'),
  saveSettings: (body: { app?: Record<string, unknown>; engine?: Record<string, unknown> }) =>
    req<{ app: Record<string, string>; engine: Record<string, unknown> }>('/api/doctor/settings', {
      method: 'PUT',
      body: JSON.stringify(body)
    })
}

/** Subscribe to an SSE endpoint. Returns an unsubscribe function. */
export function subscribeSSE(
  url: string,
  handlers: Record<string, (data: unknown) => void>
): () => void {
  const es = new EventSource(url)
  for (const [event, fn] of Object.entries(handlers)) {
    es.addEventListener(event, (e) => {
      try {
        fn(JSON.parse((e as MessageEvent).data))
      } catch {
        fn((e as MessageEvent).data)
      }
    })
  }
  es.addEventListener('end', () => es.close())
  return () => es.close()
}
