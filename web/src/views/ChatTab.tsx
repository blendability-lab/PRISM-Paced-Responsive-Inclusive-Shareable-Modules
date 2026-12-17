import { useEffect, useRef, useState } from 'react'

interface Msg {
  role: 'user' | 'assistant'
  content: string
}

export default function ChatTab({ slug }: { slug: string }): JSX.Element {
  const [personas, setPersonas] = useState<{ id: string; name: string }[]>([])
  const [persona, setPersona] = useState('expert')
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void fetch('/api/chat/personas').then(async (r) => setPersonas(await r.json()))
  }, [])
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [messages])

  async function send(): Promise<void> {
    const text = input.trim()
    if (!text || busy) return
    setError('')
    setInput('')
    const history = [...messages, { role: 'user' as const, content: text }]
    setMessages([...history, { role: 'assistant', content: '' }])
    setBusy(true)
    try {
      const res = await fetch(`/api/chat/${slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ persona, messages: history })
      })
      if (!res.ok || !res.body) throw new Error(`Chat failed (${res.status})`)
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buf = ''
      let event = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })
        let i: number
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i)
          buf = buf.slice(i + 1)
          if (line.startsWith('event: ')) event = line.slice(7).trim()
          else if (line.startsWith('data: ')) {
            const data = JSON.parse(line.slice(6))
            if (event === 'token') {
              setMessages((prev) => {
                const next = [...prev]
                next[next.length - 1] = { role: 'assistant', content: next[next.length - 1].content + String(data) }
                return next
              })
            } else if (event === 'error') {
              setError(String(data))
            }
          }
        }
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack" style={{ maxWidth: 860 }}>
      <div className="row">
        <label htmlFor="persona">Talk to</label>
        <select
          id="persona"
          style={{ maxWidth: 260 }}
          value={persona}
          onChange={(e) => {
            setPersona(e.target.value)
            setMessages([])
          }}
        >
          {personas.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <span className="faint">They've read this lesson. Conversation stays on this computer.</span>
        {messages.length > 0 && <button onClick={() => setMessages([])}>Clear</button>}
      </div>
      <div ref={scrollRef} className="log" style={{ minHeight: 220, maxHeight: 460 }} aria-live="polite">
        {messages.length === 0
          ? 'Ask how the lesson lands — "What would trip up a brand-new learner here?", "Is scene 6 accurate?", "Where am I being too abstract?"'
          : messages.map((m, i) => `${m.role === 'user' ? 'You' : personas.find((p) => p.id === persona)?.name ?? 'Them'}: ${m.content}`).join('\n\n')}
      </div>
      {error && <p className="pill bad" role="alert">{error}</p>}
      <div className="row">
        <input
          type="text"
          value={input}
          style={{ flex: 1 }}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void send()}
          placeholder="Ask about this lesson…"
          aria-label="Message"
        />
        <button className="primary" onClick={() => void send()} disabled={busy || !input.trim()}>
          {busy ? '…' : 'Send'}
        </button>
      </div>
    </div>
  )
}
