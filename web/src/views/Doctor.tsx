import { useEffect, useRef, useState } from 'react'
import { api, subscribeSSE, type Check } from '../api'

export default function Doctor(): JSX.Element {
  const [checks, setChecks] = useState<Check[] | null>(null)
  const [fixing, setFixing] = useState<string | null>(null)
  const [log, setLog] = useState<string[]>([])
  const [settings, setSettings] = useState<{ app: Record<string, string>; engine: Record<string, unknown> } | null>(null)
  const logRef = useRef<HTMLDivElement>(null)

  const refresh = (): void => {
    api.doctor().then(setChecks).catch(() => setChecks([]))
    api.settings().then(setSettings).catch(() => undefined)
  }
  useEffect(refresh, [])
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [log])

  function fix(id: string): void {
    setFixing(id)
    setLog([])
    subscribeSSE(`/api/doctor/fix/${id}?x=${Date.now()}`, {
      log: (l) => setLog((prev) => [...prev, String(l)]),
      end: () => {
        setFixing(null)
        refresh()
      }
    })
  }

  async function saveVoice(patch: Record<string, unknown>): Promise<void> {
    const next = await api.saveSettings({ engine: patch })
    setSettings(next)
  }

  async function saveApp(patch: Record<string, unknown>): Promise<void> {
    const next = await api.saveSettings({ app: patch })
    setSettings(next)
  }

  return (
    <div className="stack" style={{ maxWidth: 860 }}>
      <h1>Setup</h1>
      <p className="muted">
        Everything runs on this computer. Fix the items below once and you’re set; nothing is sent to any
        outside service.
      </p>

      {checks === null ? (
        <p className="muted">Checking…</p>
      ) : (
        <div className="stack">
          {checks.map((c) => (
            <div className="tile row spread" key={c.id}>
              <div>
                <strong>
                  {c.ok ? '✓ ' : c.optional ? '○ ' : '✕ '}
                  {c.label}
                </strong>
                <p className="faint" style={{ margin: 0 }}>{c.detail}</p>
              </div>
              <div className="row">
                {c.ok ? (
                  <span className="pill ok">ready</span>
                ) : c.fixable ? (
                  <button className="primary" disabled={fixing !== null} onClick={() => fix(c.id)}>
                    {fixing === c.id ? 'Fixing…' : 'Fix'}
                  </button>
                ) : (
                  <span className={`pill ${c.optional ? 'warn' : 'bad'}`}>
                    {c.optional ? 'optional' : 'needs install'}
                  </span>
                )}
              </div>
            </div>
          ))}
          <div className="row">
            <button onClick={refresh} disabled={fixing !== null}>
              Re-check everything
            </button>
          </div>
        </div>
      )}

      {(fixing || log.length > 0) && (
        <div className="log" ref={logRef} aria-label="Fix progress" aria-live="polite">
          {log.join('\n') || '…'}
        </div>
      )}

      {settings && (
        <div className="tile stack">
          <h2>Voice & models</h2>
          <div className="row">
            <label htmlFor="voice">Narration voice</label>
            <input
              id="voice"
              type="text"
              style={{ maxWidth: 160 }}
              defaultValue={String(settings.engine.voice ?? 'af_heart')}
              onBlur={(e) => void saveVoice({ voice: e.target.value })}
            />
            <label htmlFor="speed">Speed</label>
            <input
              id="speed"
              type="text"
              style={{ maxWidth: 80 }}
              defaultValue={String(settings.engine.speed ?? 0.95)}
              onBlur={(e) => void saveVoice({ speed: Number(e.target.value) || 0.95 })}
            />
            <label htmlFor="author">Author name</label>
            <input
              id="author"
              type="text"
              style={{ maxWidth: 220 }}
              defaultValue={String(settings.engine.author ?? '')}
              onBlur={(e) => void saveVoice({ author: e.target.value })}
            />
          </div>
          <p className="faint">
            Keep one voice across every lesson so learners hear the same narrator throughout.
          </p>
          <div className="row">
            <label htmlFor="scriptModel">Script model (Ollama)</label>
            <input
              id="scriptModel"
              type="text"
              style={{ maxWidth: 200 }}
              defaultValue={settings.app.scriptModel}
              onBlur={(e) => void saveApp({ scriptModel: e.target.value })}
            />
            <label htmlFor="codeModel">Drawing model (Ollama)</label>
            <input
              id="codeModel"
              type="text"
              style={{ maxWidth: 200 }}
              defaultValue={settings.app.codeModel}
              onBlur={(e) => void saveApp({ codeModel: e.target.value })}
            />
          </div>
        </div>
      )}
    </div>
  )
}
