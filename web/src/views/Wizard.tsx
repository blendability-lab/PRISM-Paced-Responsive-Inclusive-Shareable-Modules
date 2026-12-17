import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, subscribeSSE } from '../api'

/* ---------------- types mirrored from the server ---------------- */

interface Outline {
  title: string
  idea: string
  characters: { name: string; bio: string }[]
  terms: { term: string; plain: string }[]
  parts: { name: string; scenes: { title: string; gist: string }[] }[]
}

interface WizardState {
  step: string
  bundle: { topic: string; audience?: string; domain?: string; framework?: string; sources: { name: string; text: string }[]; uploadedScript?: string } | null
  outline: Outline | null
  parts: Record<number, unknown>
  ap: unknown
  lab: unknown
  meta: unknown
  refs: unknown
  scenes: Record<number, unknown>
}

interface SceneRow {
  index: number
  title: string
  gist: string
  scripted: { onScreen: string; captions: string[] } | null
  plan: unknown
}

interface SmokeReport {
  ok: boolean
  error?: string
  scenes: { index: number; ok: boolean; error?: string; elements?: number; keepClear?: string[]; shot: string }[]
}

const STEPS = ['Sources', 'Outline', 'Script', 'Extras', 'Scenes', 'Build'] as const

async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string; problems?: string[] }).error || (data as { problems?: string[] }).problems?.join('\n') || res.statusText)
  return data as T
}

/* ---------------- generation hook: SSE stream + draft ---------------- */

function useGenerator(): {
  busy: boolean
  stream: string
  logs: string[]
  error: string
  generate: (url: string, onDraft: (draft: unknown) => void) => void
} {
  const [busy, setBusy] = useState(false)
  const [stream, setStream] = useState('')
  const [logs, setLogs] = useState<string[]>([])
  const [error, setError] = useState('')
  const generate = useCallback((url: string, onDraft: (draft: unknown) => void): void => {
    setBusy(true)
    setStream('')
    setLogs([])
    setError('')
    subscribeSSE(url, {
      token: (t) => setStream((s) => (s + String(t)).slice(-4000)),
      log: (l) => setLogs((prev) => [...prev, String(l)]),
      draft: (d) => onDraft(d),
      error: (e) => setError(String(e)),
      end: () => setBusy(false)
    })
  }, [])
  return { busy, stream, logs, error, generate }
}

/* ---------------- shared JSON editor card ---------------- */

function JsonEditor(props: {
  label: string
  value: string
  onChange: (v: string) => void
  onAccept: () => void
  accepted: boolean
  error: string
  rows?: number
}): JSX.Element {
  return (
    <div className="stack">
      <textarea
        className="code"
        rows={props.rows ?? 16}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        aria-label={props.label}
      />
      {props.error && (
        <pre className="log" role="alert" style={{ maxHeight: 160 }}>{props.error}</pre>
      )}
      <div className="row">
        <button className="primary" onClick={props.onAccept} disabled={!props.value.trim()}>
          Accept &amp; save
        </button>
        {props.accepted && <span className="pill ok">accepted</span>}
      </div>
    </div>
  )
}

function GenPanel(props: { gen: ReturnType<typeof useGenerator>; label: string; onClick: () => void }): JSX.Element {
  const { gen } = props
  return (
    <div className="stack">
      <div className="row">
        <button className="primary" onClick={props.onClick} disabled={gen.busy}>
          {gen.busy ? 'Generating…' : props.label}
        </button>
        {gen.busy && <span className="pill warn">local AI working — nothing leaves this computer</span>}
      </div>
      {gen.logs.map((l, i) => (
        <p key={i} className="pill warn">{l}</p>
      ))}
      {gen.error && <pre className="log" role="alert" style={{ maxHeight: 140 }}>{gen.error}</pre>}
      {gen.busy && gen.stream && <div className="log" style={{ maxHeight: 180 }}>{gen.stream}</div>}
    </div>
  )
}

/* ---------------- the wizard ---------------- */

export default function Wizard(): JSX.Element {
  const { slug = '' } = useParams()
  const [state, setState] = useState<WizardState | null>(null)
  const [step, setStep] = useState<(typeof STEPS)[number]>('Sources')
  const [error, setError] = useState('')

  const refresh = useCallback(async (): Promise<WizardState | null> => {
    try {
      const res = await fetch(`/api/wizard/${slug}`)
      const s = (await res.json()) as WizardState
      setState(s)
      return s
    } catch (e) {
      setError((e as Error).message)
      return null
    }
  }, [slug])

  useEffect(() => {
    void refresh().then((s) => {
      if (!s) return
      if (s.step === 'intake') setStep('Sources')
      else if (s.step === 'outline') setStep('Outline')
      else if (s.step === 'script') setStep('Script')
      else if (s.step === 'extras') setStep('Extras')
      else if (s.step === 'scenes') setStep('Scenes')
      else if (s.step === 'build') setStep('Build')
    })
  }, [refresh])

  if (!state) return <p className="muted">{error || 'Loading…'}</p>

  return (
    <div className="stack">
      <div className="row spread">
        <h1>Lesson wizard — {slug}</h1>
        <Link className="btn" to={`/modules/${slug}`}>
          Module page →
        </Link>
      </div>
      <div className="tabs" role="tablist">
        {STEPS.map((s) => (
          <button key={s} role="tab" aria-selected={step === s} onClick={() => setStep(s)}>
            {s}
          </button>
        ))}
      </div>
      {step === 'Sources' && <SourcesStep slug={slug} state={state} onSaved={() => void refresh().then(() => setStep('Outline'))} />}
      {step === 'Outline' && <OutlineStep slug={slug} state={state} onAccepted={() => void refresh().then(() => setStep('Script'))} />}
      {step === 'Script' && <ScriptStep slug={slug} state={state} onChange={() => void refresh()} />}
      {step === 'Extras' && <ExtrasStep slug={slug} state={state} onChange={() => void refresh()} />}
      {step === 'Scenes' && <ScenesStep slug={slug} />}
      {step === 'Build' && <BuildStep slug={slug} />}
    </div>
  )
}

/* ---------------- step 1: sources ---------------- */

function SourcesStep({ slug, state, onSaved }: { slug: string; state: WizardState; onSaved: () => void }): JSX.Element {
  const b = state.bundle
  const [topic, setTopic] = useState(b?.topic ?? '')
  const [audience, setAudience] = useState(b?.audience ?? '')
  const [framework, setFramework] = useState(b?.framework ?? '')
  const [sources, setSources] = useState(b?.sources ?? [])
  const [script, setScript] = useState(b?.uploadedScript ?? '')
  const [pasted, setPasted] = useState('')
  const [uploading, setUploading] = useState('')
  const [error, setError] = useState('')

  async function uploadFile(file: File, kind: 'document' | 'audio'): Promise<void> {
    setUploading(file.name)
    setError('')
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch(`/api/transcribe/${kind}`, { method: 'POST', body: fd })
      const data = (await res.json()) as { text?: string; name?: string; error?: string }
      if (!res.ok || !data.text) throw new Error(data.error || 'Could not read that file')
      if (kind === 'audio') setScript((s) => (s ? s + '\n\n' : '') + data.text)
      else setSources((prev) => [...prev, { name: data.name || file.name, text: data.text! }])
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setUploading('')
    }
  }

  async function save(): Promise<void> {
    setError('')
    try {
      const all = [...sources]
      if (pasted.trim()) all.push({ name: 'Pasted notes', text: pasted.trim() })
      await post(`/api/wizard/${slug}/intake`, { topic, audience, domain: audience, framework, sources: all, uploadedScript: script || undefined })
      onSaved()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="stack" style={{ maxWidth: 860 }}>
      <div className="tile stack">
        <label htmlFor="wtopic">What is this lesson about? *</label>
        <input id="wtopic" type="text" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Pairing and building rapport before teaching" />
        <label htmlFor="waud">Who is this lesson for? Any subject works (optional)</label>
        <input id="waud" type="text" value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="RBT trainees (default) — or e.g. intro statistics students, new K-8 paraprofessionals…" />
        <label htmlFor="wbrief">Your lesson brief (optional — saved as brief.md, always used as a source)</label>
        <BriefEditor slug={slug} />
        <label htmlFor="wfw">Standards framework for objectives (optional)</label>
        <input id="wfw" type="text" value={framework} onChange={(e) => setFramework(e.target.value)} placeholder='e.g. "RBT Task List (3rd ed.)" — leave blank for plain objectives' />
      </div>

      <div className="tile stack">
        <h3>Source material (optional, recommended)</h3>
        <p className="faint">Paste text or upload readings (.txt, .md, .docx, .pdf). The AI grounds the lesson in these.</p>
        <textarea rows={6} value={pasted} onChange={(e) => setPasted(e.target.value)} aria-label="Pasted source text" placeholder="Paste chapter excerpts, task-list text, your notes…" />
        <div className="row">
          <label className="btn">
            Upload document
            <input type="file" accept=".txt,.md,.docx,.pdf,.odt" hidden onChange={(e) => e.target.files?.[0] && void uploadFile(e.target.files[0], 'document')} />
          </label>
          {uploading && <span className="pill warn">reading {uploading}…</span>}
        </div>
        {sources.length > 0 && (
          <ul>
            {sources.map((s, i) => (
              <li key={i} className="row">
                <span className="muted">{s.name}</span>
                <span className="faint">{Math.round(s.text.length / 1000)}k chars</span>
                <button onClick={() => setSources(sources.filter((_, j) => j !== i))}>Remove</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <KbSearch onAttach={(name, text) => setSources((prev) => [...prev, { name, text }])} />

      <div className="tile stack">
        <h3>Already have a script?</h3>
        <p className="faint">
          Paste or upload a written script, or upload an audio recording of you talking through the lesson —
          it is transcribed on this computer with Whisper. The AI will structure it into scenes, keeping your wording.
        </p>
        <textarea rows={6} value={script} onChange={(e) => setScript(e.target.value)} aria-label="Your script" placeholder="Your narration draft, if you have one…" />
        <div className="row">
          <label className="btn">
            Upload script file
            <input type="file" accept=".txt,.md,.docx,.pdf" hidden onChange={(e) => e.target.files?.[0] && void (async (f: File) => {
              const fd = new FormData()
              fd.append('file', f)
              const res = await fetch('/api/transcribe/document', { method: 'POST', body: fd })
              const data = (await res.json()) as { text?: string; error?: string }
              if (data.text) setScript((s) => (s ? s + '\n\n' : '') + data.text)
              else setError(data.error || 'Could not read that file')
            })(e.target.files[0])} />
          </label>
          <label className="btn">
            Upload audio (transcribe)
            <input type="file" accept="audio/*,.m4a,.mp3,.wav,.aiff" hidden onChange={(e) => e.target.files?.[0] && void uploadFile(e.target.files[0], 'audio')} />
          </label>
        </div>
      </div>

      {error && <pre className="log" role="alert">{error}</pre>}
      <div className="row">
        <button className="primary" onClick={() => void save()} disabled={!topic.trim()}>
          Save &amp; continue to Outline
        </button>
      </div>
    </div>
  )
}

/* ---------------- step 2: outline ---------------- */

function OutlineStep({ slug, state, onAccepted }: { slug: string; state: WizardState; onAccepted: () => void }): JSX.Element {
  const gen = useGenerator()
  const [draft, setDraft] = useState(state.outline ? JSON.stringify(state.outline, null, 1) : '')
  const [error, setError] = useState('')

  async function accept(): Promise<void> {
    setError('')
    try {
      await post(`/api/wizard/${slug}/accept/outline`, JSON.parse(draft))
      onAccepted()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="stack" style={{ maxWidth: 980 }}>
      <p className="muted">
        The outline plans the scenes, parts, and people. Review it carefully — names are checked against every
        other lesson so people are always new. Edit anything, then accept.
      </p>
      <GenPanel gen={gen} label={draft ? 'Regenerate outline' : 'Generate outline'} onClick={() => gen.generate(`/api/wizard/${slug}/generate/outline`, (d) => setDraft(JSON.stringify(d, null, 1)))} />
      {draft && (
        <JsonEditor label="Outline JSON" value={draft} onChange={setDraft} onAccept={() => void accept()} accepted={!!state.outline} error={error} rows={22} />
      )}
      <p className="faint">Accepting a changed outline resets accepted scripts and scene drawings (they depend on it).</p>
    </div>
  )
}

/* ---------------- step 3: script, part by part ---------------- */

function ScriptStep({ slug, state, onChange }: { slug: string; state: WizardState; onChange: () => void }): JSX.Element {
  const outline = state.outline
  const [active, setActive] = useState(0)
  const gen = useGenerator()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const existing = state.parts[active]
    setDraft(existing ? JSON.stringify(existing, null, 1) : '')
    setError('')
  }, [active, state.parts])

  if (!outline) return <p className="muted">Accept an outline first.</p>

  async function accept(): Promise<void> {
    setError('')
    try {
      await post(`/api/wizard/${slug}/accept/part/${active}`, JSON.parse(draft))
      onChange()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="stack" style={{ maxWidth: 980 }}>
      <div className="row">
        {outline.parts.map((p, i) => (
          <button key={i} className={active === i ? 'primary' : ''} onClick={() => setActive(i)}>
            {state.parts[i] ? '✓ ' : ''}Part {i + 1}: {p.name}
          </button>
        ))}
      </div>
      <p className="faint">
        Each part: the scenes' narration captions (short sentences — the voice reads these), each scene's
        on-screen description (this becomes audio description and alt text), and the part's check-in.
      </p>
      <GenPanel gen={gen} label={draft ? `Regenerate part ${active + 1}` : `Generate part ${active + 1}`} onClick={() => gen.generate(`/api/wizard/${slug}/generate/part/${active}`, (d) => setDraft(JSON.stringify(d, null, 1)))} />
      {draft && (
        <JsonEditor label={`Part ${active + 1} script JSON`} value={draft} onChange={setDraft} onAccept={() => void accept()} accepted={!!state.parts[active]} error={error} rows={24} />
      )}
    </div>
  )
}

/* ---------------- step 4: extras (apply-it, lab, details, refs) ---------------- */

const EXTRAS: { key: 'ap' | 'lab' | 'meta' | 'refs'; label: string; blurb: string }[] = [
  { key: 'ap', label: 'Apply it to real life', blurb: 'A worked example plus three practice scenarios with all-new people.' },
  { key: 'lab', label: 'Practice lab', blurb: 'Two choose-the-match activities and one sort, each item teaching through its explanation.' },
  { key: 'meta', label: 'Lesson details', blurb: 'Title block, objectives with RBT task codes, quick-notes content, takeaways.' },
  { key: 'refs', label: 'References', blurb: 'APA 7 sources — check these by hand; models can invent citations.' }
]

function ExtrasStep({ slug, state, onChange }: { slug: string; state: WizardState; onChange: () => void }): JSX.Element {
  const [active, setActive] = useState<'ap' | 'lab' | 'meta' | 'refs'>('ap')
  const gen = useGenerator()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const existing = state[active]
    setDraft(existing ? JSON.stringify(existing, null, 1) : '')
    setError('')
  }, [active, state])

  async function accept(): Promise<void> {
    setError('')
    try {
      await post(`/api/wizard/${slug}/accept/${active}`, JSON.parse(draft))
      onChange()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const meta = EXTRAS.find((e) => e.key === active)!
  return (
    <div className="stack" style={{ maxWidth: 980 }}>
      <div className="row">
        {EXTRAS.map((e) => (
          <button key={e.key} className={active === e.key ? 'primary' : ''} onClick={() => setActive(e.key)}>
            {state[e.key] ? '✓ ' : ''}{e.label}
          </button>
        ))}
      </div>
      <p className="faint">{meta.blurb}</p>
      <GenPanel gen={gen} label={draft ? `Regenerate ${meta.label}` : `Generate ${meta.label}`} onClick={() => gen.generate(`/api/wizard/${slug}/generate/${active}`, (d) => setDraft(JSON.stringify(d, null, 1)))} />
      {draft && (
        <JsonEditor label={`${meta.label} JSON`} value={draft} onChange={setDraft} onAccept={() => void accept()} accepted={!!state[active]} error={error} rows={22} />
      )}
    </div>
  )
}

/* ---------------- step 5: scenes ---------------- */

function ScenesStep({ slug }: { slug: string }): JSX.Element {
  const [scenes, setScenes] = useState<SceneRow[]>([])
  const [active, setActive] = useState(0)
  const gen = useGenerator()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [smoke, setSmoke] = useState<SmokeReport | null>(null)
  const [smoking, setSmoking] = useState(false)
  const [stamp, setStamp] = useState(0)

  const refresh = useCallback(async (): Promise<void> => {
    const res = await fetch(`/api/wizard/${slug}/scenes`)
    setScenes((await res.json()) as SceneRow[])
  }, [slug])
  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const s = scenes[active]
    setDraft(s?.plan ? JSON.stringify(s.plan, null, 1) : '')
    setError('')
  }, [active, scenes])

  async function accept(): Promise<void> {
    setError('')
    try {
      await post(`/api/wizard/${slug}/accept/scene/${active}`, JSON.parse(draft))
      await refresh()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function runSmoke(): Promise<void> {
    setSmoking(true)
    setSmoke(null)
    try {
      const plans = scenes.map((s) => s.plan).filter(Boolean)
      const report = await post<SmokeReport>(`/api/wizard/${slug}/smoke`, { planJson: plans })
      setSmoke(report)
      setStamp(Date.now())
    } catch (e) {
      setSmoke({ ok: false, error: (e as Error).message, scenes: [] })
    } finally {
      setSmoking(false)
    }
  }

  const scene = scenes[active]
  const done = scenes.filter((s) => s.plan).length

  return (
    <div className="stack">
      <p className="muted">
        Each scene gets a drawing plan: the AI picks a sketch template and times each piece to the narration.
        Generate, tweak the JSON (or switch to raw JS), accept, then smoke-render to see thumbnails.
      </p>
      <div className="row">
        {scenes.map((s) => (
          <button key={s.index} className={active === s.index ? 'primary' : ''} onClick={() => setActive(s.index)} title={s.title}>
            {s.plan ? '✓' : '·'} {s.index + 1}
          </button>
        ))}
        <span className="pill">{done} / {scenes.length} planned</span>
        <button onClick={() => void runSmoke()} disabled={smoking || done === 0}>
          {smoking ? 'Rendering…' : 'Smoke-render planned scenes'}
        </button>
      </div>

      {scene && (
        <div className="tile stack">
          <h3>Scene {scene.index + 1}: {scene.title}</h3>
          {scene.scripted ? (
            <>
              <p className="faint">On screen: {scene.scripted.onScreen}</p>
              <details>
                <summary className="faint">Captions ({scene.scripted.captions.length})</summary>
                <ol start={0}>{scene.scripted.captions.map((c, i) => <li key={i} className="muted">{c}</li>)}</ol>
              </details>
            </>
          ) : (
            <p className="pill warn">This scene's script isn't accepted yet (Script step).</p>
          )}
          <GenPanel gen={gen} label={draft ? 'Regenerate plan' : 'Generate drawing plan'} onClick={() => gen.generate(`/api/wizard/${slug}/generate/scene/${active}`, (d) => setDraft(JSON.stringify(d, null, 1)))} />
          {draft && (
            <JsonEditor label={`Scene ${active + 1} plan JSON`} value={draft} onChange={setDraft} onAccept={() => void accept()} accepted={!!scene.plan} error={error} rows={16} />
          )}
          <p className="faint">
            Advanced: replace the JSON with {'{'}"template": "raw", "js": "A =&gt; …"{'}'} to hand-write the scene with the
            engine's sketch helpers (pageTitle, fig, bubble, card, tx, an, …).
          </p>
        </div>
      )}

      {smoke && (
        <div className="stack">
          {smoke.error && <pre className="log" role="alert">{smoke.error}</pre>}
          {!smoke.ok && !smoke.error && <p className="pill bad">Some scenes need attention</p>}
          {smoke.ok && <p className="pill ok">All planned scenes render cleanly</p>}
          <div className="shots">
            {smoke.scenes.map((s) => (
              <figure key={s.index} style={{ margin: 0 }}>
                <img src={`/api/wizard/${slug}/shots/${s.shot}?t=${stamp}`} alt={`Scene ${s.index + 1} render`} />
                <figcaption className="faint">
                  {s.index + 1}: {s.ok ? `${s.elements} elements` : s.error}
                  {s.keepClear?.length ? ` — ⚠ in Display-settings corner: ${s.keepClear.join(', ')}` : ''}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------- step 6: build ---------------- */

function BuildStep({ slug }: { slug: string }): JSX.Element {
  const navigate = useNavigate()
  const [problems, setProblems] = useState<string[] | null>(null)
  const [assembled, setAssembled] = useState(false)
  const [busy, setBusy] = useState(false)

  async function assemble(): Promise<void> {
    setBusy(true)
    setProblems(null)
    try {
      await post(`/api/wizard/${slug}/assemble`)
      setAssembled(true)
      setProblems([])
    } catch (e) {
      setProblems((e as Error).message.split('\n'))
    } finally {
      setBusy(false)
    }
  }

  async function buildNow(): Promise<void> {
    await api.build(slug)
    navigate(`/modules/${slug}`)
  }

  return (
    <div className="stack" style={{ maxWidth: 860 }}>
      <p className="muted">
        Assembling validates everything together (caption coverage, check-in placement, scene references) and
        writes the module files the pipeline reads. Then run the full build — narration takes a few minutes.
      </p>
      <div className="row">
        <button className="primary" onClick={() => void assemble()} disabled={busy}>
          {busy ? 'Checking…' : 'Assemble module files'}
        </button>
        {assembled && <span className="pill ok">module files written</span>}
      </div>
      {problems && problems.length > 0 && (
        <div className="tile">
          <h3>Fix these first</h3>
          <ul>{problems.map((p, i) => <li key={i} className="muted">{p}</li>)}</ul>
        </div>
      )}
      {assembled && (
        <div className="row">
          <button className="primary" onClick={() => void buildNow()}>
            Start full build →
          </button>
        </div>
      )}
    </div>
  )
}


function KbSearch({ onAttach }: { onAttach: (name: string, text: string) => void }): JSX.Element {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<{ path: string; name: string; folder: string; snippet: string }[]>([])
  const [hasFolders, setHasFolders] = useState<boolean | null>(null)
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    void fetch('/api/kb/folders').then(async (r) => setHasFolders(((await r.json()) as unknown[]).length > 0))
  }, [])

  async function search(): Promise<void> {
    setSearching(true)
    try {
      const r = await fetch(`/api/kb/search?q=${encodeURIComponent(q)}`)
      setHits(await r.json())
    } finally {
      setSearching(false)
    }
  }

  async function attach(p: string): Promise<void> {
    const r = await fetch(`/api/kb/file?path=${encodeURIComponent(p)}`)
    if (!r.ok) return
    const { name, text } = (await r.json()) as { name: string; text: string }
    onAttach(name, text)
    setHits((prev) => prev.filter((h) => h.path !== p))
  }

  return (
    <div className="tile stack">
      <h3>Search your notes</h3>
      {hasFolders === false ? (
        <p className="faint">
          Point PRISM at your Obsidian vault or a notes folder in Setup → Knowledge folders, then search
          those notes here and attach them as sources.
        </p>
      ) : (
        <>
          <p className="faint">Searches the knowledge folders from Setup (Obsidian vaults, readings folders) — all local.</p>
          <div className="row">
            <input
              type="text"
              value={q}
              style={{ flex: 1 }}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && q.trim().length >= 2 && void search()}
              placeholder="e.g. pairing, reinforcement, assent…"
              aria-label="Search notes"
            />
            <button onClick={() => void search()} disabled={searching || q.trim().length < 2}>
              {searching ? 'Searching…' : 'Search'}
            </button>
          </div>
          {hits.map((h) => (
            <div className="row" key={h.path} style={{ borderTop: '1px solid var(--sub-line)', paddingTop: 6 }}>
              <div style={{ flex: 1 }}>
                <strong>{h.name}</strong>
                <p className="faint" style={{ margin: 0 }}>…{h.snippet}…</p>
              </div>
              <button onClick={() => void attach(h.path)}>Attach</button>
            </div>
          ))}
        </>
      )}
    </div>
  )
}


function BriefEditor({ slug }: { slug: string }): JSX.Element {
  const [text, setText] = useState('')
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    void api.file(slug, 'brief.md').then((f) => setText(f.content === 'Not written yet.\n' ? '' : f.content)).catch(() => setText(''))
  }, [slug])
  return (
    <div className="stack" style={{ gap: 6 }}>
      <textarea
        id="wbrief"
        rows={5}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Your own notes for this lesson, in Markdown: must-cover points, framing you want, terms to use or avoid…"
      />
      <div className="row">
        <button onClick={() => void api.saveFile(slug, 'brief.md', text).then(() => { setSaved(true); setTimeout(() => setSaved(false), 2000) })}>
          Save brief
        </button>
        {saved && <span className="pill ok">saved</span>}
      </div>
    </div>
  )
}
