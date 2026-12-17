import type { Response } from 'express'

/** Set up a Server-Sent Events response. Returns helpers to send and close. */
export function openSSE(res: Response): {
  send: (event: string, data: unknown) => void
  close: () => void
} {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  })
  res.flushHeaders?.()
  let open = true
  const send = (event: string, data: unknown): void => {
    if (!open) return
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  }
  const close = (): void => {
    if (!open) return
    open = false
    res.end()
  }
  res.on('close', () => {
    open = false
  })
  return { send, close }
}
