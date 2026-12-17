import { useEffect, useState } from 'react'
import { subscribeSSE } from '../api'

interface Criterion {
  id: string
  name: string
  builtIn: boolean
}

interface Finding {
  severity: 'ok' | 'suggestion' | 'concern'
  where: string
  quote: string
  note: string
}

interface CriterionResult {
  id: string
  name: string
  findings: Finding[]
  summary: string
  error?: string
}

const SEV: Record<Finding['severity'], { label: string; cls: string }> = {
  concern: { label: '✕ concern', cls: 'bad' },
  suggestion: { label: '→ suggestion', cls: 'warn' },
  ok: { label: '✓ working', cls: 'ok' }
}

export default function ReviewTab({ slug }: { slug: string }): JSX.Element {
  const [criteria, setCriteria] = useState<Criterion[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set(['built-in']))
  const [results, setResults] = useState<CriterionResult[]>([])
  const [running, setRunning] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [newText, setNewText] = useState('')
  const [error, setError] = useState('')

  const refresh = async (): Promise<void> => {
    const r = await fetch('/api/review/criteria')
    setCriteria(await r.json())
  }
  useEffect(() => {
    void refresh()
    void fetch(`/api/review/${slug}/last`).then(async (r) => {
      const last = await r.json()
      if (last?.criteria) setResults(last.criteria)
    })
  }, [slug])

  function run(): void {
    setResults([])
    setError('')
    setRunning('starting…')
    subscribeSSE(`/api/review/${slug}/run?criteria=${encodeURIComponent([...selected].join(','))}`, {
      progress: (p) => setRunning(`reviewing against “${(p as { name: string }).name}”…`),
      result: (r) => setResults((prev) => [...prev, r as CriterionResult]),
      error: (e) => setError(String(e)),
      end: () => setRunning(null)
    })
  }

  async function addCriterion(): Promise<void> {
    setError('')
    const res = await fetch('/api/review/criteria', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName, text: newText })
    })
    if (!res.ok) {
      setError(((await res.json()) as { error?: string }).error ?? 'Could not save')
      return
    }
    setAdding(false)
    setNewName('')
    setNewText('')
    await refresh()
  }

  return (
    <div className="stack" style={{ maxWidth: 980 }}>
      <p className="muted">
        The local model reads the lesson against each selected check and reports findings for you to act
        on — nothing is changed automatically. Add your own criteria (an inclusivity checklist, department
        standards, a style guide) and they're saved for every lesson.
      </p>
      <div className="tile stack">
        <div className="row">
          {criteria.map((c) => (
            <label key={c.id} className="pill" style={{ cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={selected.has(c.id)}
                onChange={(e) => {
                  const next = new Set(selected)
                  if (e.target.checked) next.add(c.id)
                  else next.delete(c.id)
                  setSelected(next)
                }}
              />
              {c.name}
              {!c.builtIn && (
                <button
                  aria-label={`Delete ${c.name}`}
                  style={{ padding: '0 6px', border: 'none' }}
                  onClick={(e) => {
                    e.preventDefault()
                    void fetch(`/api/review/criteria/${encodeURIComponent(c.id)}`, { method: 'DELETE' }).then(refresh)
                  }}
                >
                  ✕
                </button>
              )}
            </label>
          ))}
          <button onClick={() => setAdding((v) => !v)}>Add your own criteria…</button>
        </div>
        {adding && (
          <div className="stack">
            <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Name, e.g. BLEND inclusivity checklist" aria-label="Criteria name" />
            <textarea rows={8} value={newText} onChange={(e) => setNewText(e.target.value)} placeholder="Paste the checklist / standards text the reviewer should apply…" aria-label="Criteria text" />
            <div className="row">
              <button className="primary" onClick={() => void addCriterion()} disabled={!newName.trim() || !newText.trim()}>
                Save criteria
              </button>
            </div>
          </div>
        )}
        <div className="row">
          <button className="primary" onClick={run} disabled={!!running || selected.size === 0}>
            {running ? 'Reviewing…' : `Run review (${selected.size} check${selected.size === 1 ? '' : 's'})`}
          </button>
          {running && <span className="pill warn">{running}</span>}
        </div>
      </div>

      {error && <pre className="log" role="alert">{error}</pre>}

      {results.map((r) => (
        <div className="tile stack" key={r.id}>
          <h3>{r.name}</h3>
          {r.error ? (
            <p className="pill bad">{r.error}</p>
          ) : (
            <>
              <p className="muted">{r.summary}</p>
              {(r.findings ?? []).map((f, i) => (
                <div key={i} className="stack" style={{ gap: 4, borderTop: '1px solid var(--sub-line)', paddingTop: 8 }}>
                  <div className="row">
                    <span className={`pill ${SEV[f.severity].cls}`}>{SEV[f.severity].label}</span>
                    <strong>{f.where}</strong>
                  </div>
                  {f.quote && <blockquote className="faint" style={{ margin: 0 }}>“{f.quote}”</blockquote>}
                  <p className="muted" style={{ margin: 0 }}>{f.note}</p>
                </div>
              ))}
            </>
          )}
        </div>
      ))}
    </div>
  )
}
