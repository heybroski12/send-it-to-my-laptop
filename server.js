const express = require('express')
const QR = require('qrcode')
const { randomBytes } = require('node:crypto')
const os = require('node:os')
const app = express()
const port = Number(process.env.PORT || 3000)
const limit = 25 * 1024 * 1024
const addresses = Object.values(os.networkInterfaces()).flat()
  .filter(i => !i.internal && i.family === 'IPv4').map(i => i.address)
const senders = new Map()
const receivers = new Map()
const token = () => randomBytes(24).toString('hex')

app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  res.set('Referrer-Policy', 'no-referrer')
  res.set('X-Content-Type-Options', 'nosniff')
  next()
})
app.use(express.static(__dirname + '/public'))

function clear(s) {
  clearTimeout(s.timer)
  senders.delete(s.send)
  receivers.delete(s.receive)
  s.data = null
}

app.post('/session', async (req, res) => {
  if (receivers.size >= 200) return res.sendStatus(503)
  const base = new URL(process.env.PUBLIC_URL || req.protocol + '://' + req.get('host'))
  if (['localhost','127.0.0.1','[::1]'].includes(base.hostname)) {
    if (!addresses.length) return res.status(503).send('Connect to Wi-Fi and try again.')
    base.hostname = addresses[0]
  }
  const s = { send: token(), receive: token(), expires: Date.now() + 600000 }
  s.url = base.origin + '/#send/' + s.send
  s.qr = await QR.toDataURL(s.url, { width: 600, margin: 4 })
  s.timer = setTimeout(() => clear(s), 600000)
  senders.set(s.send, s)
  receivers.set(s.receive, s)
  res.json({ receive: s.receive })
})

function lookup(map) {
  return (req, res, next) => {
    const s = map.get(req.params.key)
    if (!s || Date.now() >= s.expires) return res.sendStatus(410)
    req.transfer = s
    next()
  }
}
app.use('/receive/:key', lookup(receivers))
app.use('/send/:key', lookup(senders))
app.get('/receive/:key', (req, res) => {
  const s = req.transfer
  res.json(s.data ? { name: s.name, size: s.data.length } : { qr: s.qr, url: s.url })
})
app.delete('/receive/:key', (req, res) => {
  clear(req.transfer)
  res.sendStatus(204)
})
app.get('/receive/:key/download', (req, res) => {
  const s = req.transfer
  if (!s.data) return res.sendStatus(404)
  res.attachment(s.name).type('application/octet-stream').send(s.data)
})
app.get('/send/:key', (req, res) => res.json({ ready: !!req.transfer.data }))

// Reserve space before reading the request. Release it even if the phone disconnects.
const pending = new Set()
app.post('/send/:key', (req, res) => {
  const s = req.transfer
  if (s.data) return res.sendStatus(409)
  if (pending.has(s)) return res.sendStatus(423)
  const size = Number(req.get('content-length'))
  if (size > limit) return res.sendStatus(413)
  if (!Number.isInteger(size) || size < 1 || !req.is('application/octet-stream'))
    return res.sendStatus(400)
  const name = req.query.name
  if (typeof name !== 'string' || !name.trim() || name.length > 255 || /[\\/\x00-\x1f\x7f]/.test(name))
    return res.sendStatus(400)
  if (pending.size + [...receivers.values()].filter(item => item.data).length >= 8)
    return res.sendStatus(503)
  pending.add(s)
  express.raw({ limit })(req, res, err => {
    pending.delete(s)
    if (err) return res.sendStatus(err.status || 400)
    if (!senders.has(s.send) || Date.now() >= s.expires) return res.sendStatus(410)
    s.name = name
    s.data = req.body
    res.sendStatus(201)
  })
})

app.listen(port, '0.0.0.0', () => {
  console.log('Open on laptop:')
  for (const ip of [...addresses, 'localhost']) console.log('http://' + ip + ':' + port)
})
