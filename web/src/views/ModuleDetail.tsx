import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, subscribeSSE, type JobInfo, type ModuleInfo } from '../api'
import BrandingTab from './BrandingTab'
import ReviewTab from './ReviewTab'
import ChatTab from './ChatTab'

const TABS = ['Build', 'Preview', 'Review', 'Chat', 'Screenshots', 'Tests', 'Downloads', 'Voice', 'Branding', 'Files'] as const
type Tab = (typeof TABS)[number]

const QUICK_BUILDS: [string, string[] | undefined][] = [
  ['Full build', undefined],
  ['Content + build (no audio)', ['content', 'build']],
  ['Rebuild after caption change', ['content', 'narrate', 'clips', 'build', 'texts', 'dist', 'test', 'bundle']],
  ['Rebuild after drawing change', ['build', 'dist', 'shots']],
  ['Test + screenshots only', ['test', 'shots']]
]

export default function ModuleDetail(): JSX.Element {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const [mod, setMod] = useState<ModuleInfo | null>(null)
  const [tab, setTab] = useState<Tab>('Build')
  const [job, setJob] = useState<JobInfo | null>(null)
  const [log, setLog] = useState<string[]>([])
  const [stages, setStages] = useState<string[]>([])
  const [error, setError] = useState('')
  const logRef = useRef<HTMLDivElement>(null)
  const unsubRef = useRef<(() => void) | null>(null)

  const refresh = useCallback((): void => {
    api.module(slug).then(setMod).catch((e) => setError(e.message))
  }, [slug])

  useEffect(() => {
    refresh()
    api.stages().then(setStages).catch(() => setStages([]))
    // Reattach to a job that's already running for this module
    api
      .jobs(slug)
      .then((jobs) => {
        const live = jobs.find((j) => j.state === 'running' || j.state === 'queued') || jobs[0]
        if (live) attach(live.id)
      })
      .catch(() => undefined)
    return () => unsubRef.current?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [log])

  function attach(jobId: string): void {
    unsubRef.current?.()
    setLog([])
    unsubRef.current = subscribeSSE(`/api/jobs/${jobId}/logs`, {
      log: (line) => setLog((l) => [...l, String(line)]),
      state: (j) => setJob(j as JobInfo),
      end: (j) => {
        setJob(j as JobInfo)
        refresh()
      }
    })
  }

  async function start(stageList?: string[]): Promise<void> {
    setError('')
    try {
      const j = await api.build(slug, stageList)
      setJob(j)
      attach(j.id)
      setTab('Build')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function remove(): Promise<void> {
    if (!confirm(`Delete the module "${slug}" and its builds? This cannot be undone.`)) return
    await api.deleteModule(slug)
    navigate('/')
  }

  const busy = job?.state === 'running' || job?.state === 'queued'

  return (
    <div className="stack">
      <div className="row spread">
        <div>
          <h1>{mod?.title ?? slug}</h1>
          <p className="faint">
            <Link to="/">← All lessons</Link>
          </p>
        </div>
        <div className="row">
          <Link className="btn" to={`/modules/${slug}/wizard`}>
            Wizard
          </Link>
          {busy ? (
            <button className="danger" onClick={() => job && void api.cancel(job.id)}>
              Cancel build
            </button>
          ) : (
            <button className="primary" onClick={() => void start()}>
              Full build
            </button>
          )}
          <button className="danger" onClick={() => void remove()}>
            Delete
          </button>
        </div>
      </div>

      {error && <p className="pill bad" role="alert">{error}</p>}

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'Build' && (
        <BuildTab
          stages={stages}
          job={job}
          log={log}
          logRef={logRef}
          busy={busy}
          onStart={(s) => void start(s)}
        />
      )}
      {tab === 'Preview' && <PreviewTab slug={slug} builtAt={mod?.builtAt ?? null} />}
      {tab === 'Screenshots' && <ShotsTab slug={slug} />}
      {tab === 'Tests' && <TestsTab slug={slug} />}
      {tab === 'Downloads' && <DownloadsTab slug={slug} />}
      {tab === 'Voice' && <VoiceTab slug={slug} busy={busy} onStart={(s) => void start(s)} />}
      {tab === 'Review' && <ReviewTab slug={slug} />}
      {tab === 'Chat' && <ChatTab slug={slug} />}
      {tab === 'Branding' && <BrandingTab slug={slug} busy={busy} onRebuild={(s) => void start(s)} />}
      {tab === 'Files' && <FilesTab slug={slug} />}
    </div>
  )
}

function BuildTab(props: {
  stages: string[]
  job: JobInfo | null
  log: string[]
  logRef: React.RefObject<HTMLDivElement>
  busy: boolean
  onStart: (stages?: string[]) => void
}): JSX.Element {
  const { stages, job, log, logRef, busy, onStart } = props
  const stageState = (s: string): string => {
    if (!job) return ''
    if (job.currentStage === s && job.state === 'running') return 'running'
    const r = job.stageResults.filter((x) => x.stage === s).pop()
    if (r) return r.ok ? 'ok' : 'fail'
    return ''
  }
  return (
    <div className="stack">
      <div className="row">
        {QUICK_BUILDS.map(([label, s]) => (
          <button key={label} disabled={busy} onClick={() => onStart(s)}>
            {label}
          </button>
        ))}
      </div>
      <div className="stages" aria-label="Stages">
        {(job?.stages ?? stages).map((s) => (
          <span key={s} className={`stage ${stageState(s)}`}>
            {stageState(s) === 'running' ? '⟳ ' : stageState(s) === 'ok' ? '✓ ' : stageState(s) === 'fail' ? '✕ ' : ''}
            {s}
          </span>
        ))}
      </div>
      {job && (
        <p className="muted" role="status">
          Job {job.id}: {job.state}
          {job.error ? ` — ${job.error}` : ''}
        </p>
      )}
      <div className="log" ref={logRef} aria-label="Build log" tabIndex={0}>
        {log.length ? log.join('\n') : 'No build running. Start one above.'}
      </div>
    </div>
  )
}

function PreviewTab({ slug, builtAt }: { slug: string; builtAt: number | null }): JSX.Element {
  if (!builtAt) return <p className="muted">Not built yet — run a build first.</p>
  return (
    <div className="stack">
      <p className="faint">
        <a href={`/preview/${slug}/`} target="_blank" rel="noreferrer">
          Open in its own tab ↗
        </a>
      </p>
      <iframe className="preview-frame" src={`/preview/${slug}/`} title="Lesson preview" />
    </div>
  )
}

function ShotsTab({ slug }: { slug: string }): JSX.Element {
  const [shots, setShots] = useState<string[]>([])
  useEffect(() => {
    api.shots(slug).then(setShots).catch(() => setShots([]))
  }, [slug])
  if (!shots.length) return <p className="muted">No screenshots yet — run the “shots” stage.</p>
  return (
    <div className="shots">
      {shots.map((f) => (
        <figure key={f} style={{ margin: 0 }}>
          <img src={`/api/artifacts/${slug}/shots/${f}`} alt={`Scene screenshot ${f}`} />
          <figcaption className="faint">{f}</figcaption>
        </figure>
      ))}
    </div>
  )
}

function TestsTab({ slug }: { slug: string }): JSX.Element {
  const [report, setReport] = useState<{ ran: boolean; passed: boolean | null; lines: string[] } | null>(null)
  useEffect(() => {
    api.testreport(slug).then(setReport).catch(() => setReport(null))
  }, [slug])
  if (!report?.ran) return <p className="muted">The test stage hasn’t run yet this session.</p>
  return (
    <div className="stack">
      <p>
        {report.passed ? (
          <span className="pill ok">PASSED — WCAG 2.1 AA checks and reflow</span>
        ) : (
          <span className="pill bad">FAILED — see details below</span>
        )}
      </p>
      <div className="log">{report.lines.join('\n') || 'No notable lines captured.'}</div>
    </div>
  )
}

function DownloadsTab({ slug }: { slug: string }): JSX.Element {
  const [files, setFiles] = useState<string[]>([])
  useEffect(() => {
    api.dist(slug).then(setFiles).catch(() => setFiles([]))
  }, [slug])
  if (!files.length) return <p className="muted">No packages yet — run the “dist” and “bundle” stages.</p>
  return (
    <ul>
      {files.map((f) => (
        <li key={f}>
          <a href={`/api/artifacts/${slug}/dist/${f}`}>{f}</a>
        </li>
      ))}
    </ul>
  )
}

function VoiceTab({
  slug,
  busy,
  onStart
}: {
  slug: string
  busy: boolean
  onStart: (stages: string[]) => void
}): JSX.Element {
  const [word, setWord] = useState('')
  const [result, setResult] = useState('')
  const [pron, setPron] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    api.file(slug, 'pronunciations.py').then((f) => setPron(f.content)).catch(() => setPron(''))
  }, [slug])

  async function lookup(): Promise<void> {
    setResult('…')
    try {
      const r = await api.phonemes(word, slug)
      setResult(r.output)
    } catch (e) {
      setResult((e as Error).message)
    }
  }

  async function save(): Promise<void> {
    await api.saveFile(slug, 'pronunciations.py', pron)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <div className="tile stack">
        <h3>What will the voice say?</h3>
        <div className="row">
          <input
            type="text"
            value={word}
            style={{ maxWidth: 280 }}
            onChange={(e) => setWord(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void lookup()}
            placeholder="A name or word, e.g. Ximena"
            aria-label="Word to check"
          />
          <button onClick={() => void lookup()} disabled={!word.trim()}>
            Check phonemes
          </button>
        </div>
        {result && <div className="log">{result}</div>}
      </div>
      <div className="tile stack">
        <h3>Pronunciation fixes (pronunciations.py)</h3>
        <p className="faint">
          TEXT = respellings (find/replace) · WORDS = whole words, e.g. acronyms · PHONEMES = exact phoneme swaps
          · CHECKS = fail loudly if the voice changes. Captions keep the normal spelling.
        </p>
        <textarea
          className="code"
          rows={12}
          value={pron}
          onChange={(e) => setPron(e.target.value)}
          aria-label="pronunciations.py"
        />
        <div className="row">
          <button className="primary" onClick={() => void save()}>
            Save
          </button>
          {saved && <span className="pill ok">saved</span>}
          <button disabled={busy} onClick={() => onStart(['clips'])}>
            Re-render clips
          </button>
          <button disabled={busy} onClick={() => onStart(['narrate'])}>
            Re-render narration
          </button>
        </div>
      </div>
    </div>
  )
}

function FilesTab({ slug }: { slug: string }): JSX.Element {
  const FILES = ['brief.md', 'script.md', 'content.py', 'draw.js', 'refs.py'] as const
  const [name, setName] = useState<(typeof FILES)[number]>('brief.md')
  const [content, setContent] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    api.file(slug, name).then((f) => setContent(f.content)).catch(() => setContent(''))
  }, [slug, name])

  async function save(): Promise<void> {
    await api.saveFile(slug, name, content)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="stack">
      <p className="faint">
        Advanced: direct file editing. The wizard (coming next) is the friendlier path — these are the raw
        module files the pipeline reads.
      </p>
      <div className="row">
        {FILES.map((f) => (
          <button key={f} aria-pressed={name === f} onClick={() => setName(f)} className={name === f ? 'primary' : ''}>
            {f}
          </button>
        ))}
      </div>
      <textarea
        className="code"
        rows={24}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        aria-label={name}
      />
      <div className="row">
        <button className="primary" onClick={() => void save()}>
          Save {name}
        </button>
        {saved && <span className="pill ok">saved</span>}
      </div>
    </div>
  )
}
