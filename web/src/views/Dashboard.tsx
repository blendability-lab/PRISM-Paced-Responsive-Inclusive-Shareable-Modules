import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, type ModuleInfo } from '../api'

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

export default function Dashboard(): JSX.Element {
  const [modules, setModules] = useState<ModuleInfo[] | null>(null)
  const [setupNeeded, setSetupNeeded] = useState(0)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const navigate = useNavigate()

  const refresh = (): void => {
    api.modules().then(setModules).catch((e) => setError(e.message))
    api.doctor().then((c) => setSetupNeeded(c.filter((x) => !x.ok && !x.optional).length)).catch(() => undefined)
  }
  useEffect(refresh, [])

  async function create(): Promise<void> {
    const slug = slugify(title)
    if (!slug) return
    try {
      await api.createModule(slug, title.trim())
      navigate(`/modules/${slug}/wizard`)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="stack">
      <div className="row spread">
        <h1>Lessons</h1>
        <button className="primary" onClick={() => setCreating((v) => !v)}>
          New lesson
        </button>
      </div>

      {creating && (
        <div className="tile stack" style={{ maxWidth: 480 }}>
          <label htmlFor="newtitle">Lesson title</label>
          <input
            id="newtitle"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void create()}
            placeholder="e.g. Pairing Before Teaching"
          />
          <div className="row">
            <button className="primary" onClick={() => void create()} disabled={!slugify(title)}>
              Create {slugify(title) ? `“${slugify(title)}”` : ''}
            </button>
            <button onClick={() => setCreating(false)}>Cancel</button>
          </div>
          <p className="faint">
            Creates a draft module and opens the wizard: sources → script → scenes → build.
          </p>
        </div>
      )}

      {setupNeeded > 0 && (
        <div className="tile row spread" role="alert">
          <div>
            <strong>Finish setup first</strong>
            <p className="faint" style={{ margin: 0 }}>
              {setupNeeded} item{setupNeeded > 1 ? 's' : ''} to fix before lessons can build — one-click fixes on the Setup page
              (or run <code>npm run setup</code> in a terminal).
            </p>
          </div>
          <Link className="btn primary" to="/doctor">Open Setup →</Link>
        </div>
      )}

      {error && <p className="pill bad" role="alert">{error}</p>}

      {modules === null ? (
        <p className="muted">Loading…</p>
      ) : modules.length === 0 ? (
        <p className="muted">No lessons yet. Create one to get started.</p>
      ) : (
        <div className="grid">
          {modules.map((m) => (
            <div className="tile stack" key={m.slug}>
              <h2>
                <Link to={`/modules/${m.slug}`}>{m.title}</Link>
              </h2>
              <div className="row">
                {m.builtAt ? (
                  <span className="pill ok">built {new Date(m.builtAt).toLocaleDateString()}</span>
                ) : (
                  <span className="pill">not built</span>
                )}
                {m.lastJob?.testPassed === true && <span className="pill ok">test passed</span>}
                {m.lastJob?.testPassed === false && <span className="pill bad">test failed</span>}
                {(m.lastJob?.state === 'running' || m.lastJob?.state === 'queued') && (
                  <span className="pill warn">building…</span>
                )}
              </div>
              <p className="faint">
                {m.dist.length ? `${m.dist.length} package${m.dist.length > 1 ? 's' : ''} ready` : 'no packages yet'}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
