import { useEffect, useState } from 'react'

interface Preset {
  id: string
  name: string
  brand1: string
  brand2: string
  brand3: string
  ratios: number[]
}

interface Branding {
  palette: string
  brand1?: string
  brand2?: string
  brand3?: string
  logo?: string
  logoAlt?: string
}

/** WCAG contrast of a hex color on white (mirrors the server check). */
function ratioOnWhite(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return 0
  const n = parseInt(m[1], 16)
  const ch = (v: number): number => {
    const s = v / 255
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  const lum = 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255)
  return 1.05 / (lum + 0.05)
}

const CUSTOM_FIELDS: { key: 'brand1' | 'brand2' | 'brand3'; label: string; min: number }[] = [
  { key: 'brand1', label: 'Primary (header band, buttons)', min: 4.5 },
  { key: 'brand2', label: 'Secondary', min: 4.5 },
  { key: 'brand3', label: 'Accent (marks and lines)', min: 3 }
]

export default function BrandingTab({ slug, busy, onRebuild }: {
  slug: string
  busy: boolean
  onRebuild: (stages: string[]) => void
}): JSX.Element {
  const [presets, setPresets] = useState<Preset[]>([])
  const [branding, setBranding] = useState<Branding | null>(null)
  const [problems, setProblems] = useState<string[]>([])
  const [saved, setSaved] = useState(false)
  const [logoStamp, setLogoStamp] = useState(0)

  useEffect(() => {
    void fetch('/api/branding/presets').then(async (r) => setPresets(await r.json()))
    void fetch(`/api/branding/${slug}`).then(async (r) => setBranding(await r.json()))
  }, [slug])

  if (!branding) return <p className="muted">Loading…</p>

  async function save(patch: Partial<Branding>): Promise<void> {
    setProblems([])
    setSaved(false)
    const res = await fetch(`/api/branding/${slug}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch)
    })
    const data = await res.json()
    if (!res.ok) {
      setProblems((data as { problems?: string[] }).problems ?? ['Could not save'])
      return
    }
    setBranding(data as Branding)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  async function uploadLogo(file: File): Promise<void> {
    setProblems([])
    const fd = new FormData()
    fd.append('file', file)
    const res = await fetch(`/api/branding/${slug}/logo`, { method: 'POST', body: fd })
    const data = await res.json()
    if (!res.ok) {
      setProblems([(data as { error?: string }).error ?? 'Upload failed'])
      return
    }
    setBranding(data as Branding)
    setLogoStamp(Date.now())
  }

  const custom = branding.palette === 'custom'

  return (
    <div className="stack" style={{ maxWidth: 900 }}>
      <div className="tile stack">
        <h3>Color palette</h3>
        <p className="faint">
          Colors are checked against WCAG before they're accepted (the primary carries white text, so it
          needs 4.5:1 on white; the accent draws meaningful lines, so 3:1). The Display-settings button's
          accessibility palettes keep working on top of any choice here.
        </p>
        <div className="grid">
          {presets.map((p) => (
            <button
              key={p.id}
              className={`tile stack ${branding.palette === p.id ? 'primary' : ''}`}
              style={{ textAlign: 'left' }}
              aria-pressed={branding.palette === p.id}
              onClick={() => void save({ palette: p.id })}
            >
              <span className="row">
                {[p.brand1, p.brand2, p.brand3].map((c) => (
                  <span key={c} aria-hidden style={{ width: 34, height: 34, borderRadius: 8, background: c, border: '2px solid #fff' }} />
                ))}
              </span>
              <strong>{p.name}</strong>
              <span className="faint">{p.brand1} · {p.brand2} · {p.brand3}</span>
            </button>
          ))}
          <button
            className={`tile stack ${custom ? 'primary' : ''}`}
            style={{ textAlign: 'left' }}
            aria-pressed={custom}
            onClick={() => void save({ palette: 'custom', brand1: branding.brand1 ?? '#001E62', brand2: branding.brand2 ?? '#1b3f94', brand3: branding.brand3 ?? '#D50032' })}
          >
            <strong>Custom…</strong>
            <span className="faint">Pick your own three colors</span>
          </button>
        </div>

        {custom && (
          <div className="stack">
            {CUSTOM_FIELDS.map(({ key, label, min }) => {
              const value = branding[key] ?? '#000000'
              const r = ratioOnWhite(value)
              const pass = r >= min
              return (
                <div className="row" key={key}>
                  <input
                    type="color"
                    value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'}
                    aria-label={label}
                    onChange={(e) => setBranding({ ...branding, [key]: e.target.value })}
                  />
                  <label style={{ minWidth: 240 }}>{label}</label>
                  <code>{value}</code>
                  <span className={`pill ${pass ? 'ok' : 'bad'}`}>
                    {pass ? '✓' : '✕'} {r.toFixed(2)}:1 on white (needs {min}:1)
                  </span>
                </div>
              )
            })}
            <div className="row">
              <button className="primary" onClick={() => void save({ palette: 'custom', brand1: branding.brand1, brand2: branding.brand2, brand3: branding.brand3 })}>
                Save custom palette
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="tile stack">
        <h3>Logo</h3>
        <p className="faint">
          Shows beside the lesson title on the page and ships inside every package. Alt text is required —
          it's what screen readers announce.
        </p>
        {branding.logo ? (
          <div className="row">
            <img
              src={`/api/branding/${slug}/logo/file?t=${logoStamp}`}
              alt=""
              style={{ height: 64, background: '#fff', borderRadius: 10, padding: 5 }}
            />
            <button className="danger" onClick={() => void fetch(`/api/branding/${slug}/logo`, { method: 'DELETE' }).then(async (r) => setBranding(await r.json()))}>
              Remove logo
            </button>
          </div>
        ) : null}
        <div className="row">
          <label className="btn">
            {branding.logo ? 'Replace logo' : 'Upload logo'}
            <input type="file" accept=".png,.svg,.jpg,.jpeg,.webp" hidden onChange={(e) => e.target.files?.[0] && void uploadLogo(e.target.files[0])} />
          </label>
          <label htmlFor="logoalt">Alt text</label>
          <input
            id="logoalt"
            type="text"
            style={{ maxWidth: 320 }}
            defaultValue={branding.logoAlt ?? ''}
            placeholder="e.g. Blendability Lab logo"
            onBlur={(e) => branding.logo && void save({ logoAlt: e.target.value })}
          />
        </div>
      </div>

      {problems.length > 0 && (
        <div className="tile" role="alert">
          <ul>{problems.map((p, i) => <li key={i} className="muted">{p}</li>)}</ul>
        </div>
      )}
      <div className="row">
        {saved && <span className="pill ok">saved — applies at the next build</span>}
        <button disabled={busy} onClick={() => onRebuild(['build', 'dist', 'shots'])}>
          Apply to built lesson now (rebuild page)
        </button>
      </div>
    </div>
  )
}
