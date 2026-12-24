// Dev-only SMS sink (FR-1005, vendor open — OQ-006). The API's `http` providers post `{ to, text }` (SMS) and
// `{ to, template, params }` (Zalo ZNS) here; GET / lists the last messages (auto-refresh) and GET /messages returns
// them as JSON, so a tester reads an OTP or an activation link. Memory only, nothing leaves the machine. Synthetic accounts only: never point real traffic at it.
import { createServer } from 'node:http'

const MAX = 50
const messages = []
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const page = () =>
  `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="3"><title>SMS sink</title>
<body style="font:15px/1.5 system-ui;margin:24px;max-width:720px"><h1>SMS sink (dev)</h1>${
    messages.map((m) => `<p><b>${esc(m.to)}</b> · ${esc(m.at)}<br>${esc(m.text)}</p>`).join('') || '<p>Chưa có tin.</p>'
  }`

createServer((req, res) => {
  if (req.method === 'POST') {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > 10_000) req.destroy()
    })
    req.on('end', () => {
      try {
        const { to, text, template, params } = JSON.parse(body)
        const shown = template ? `ZNS ${template}: ${JSON.stringify(params)}` : String(text)
        messages.unshift({ at: new Date().toISOString(), to: String(to), text: shown })
        if (messages.length > MAX) messages.pop()
        res.writeHead(204).end()
      } catch {
        res.writeHead(400).end()
      }
    })
    return
  }
  if (req.url === '/messages') {
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(messages))
    return
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page())
}).listen(Number(process.env.PORT ?? 8080))
