const $ = selector => document.querySelector(selector)
const [role, key] = location.hash.slice(1).split('/')
const receiving = role === 'receive'
const endpoint = '/' + role + '/' + key
const error = $('[role=alert]')
const send = $('#send')
const picker = $('#file')
const progress = $('progress')
let timer
let finished = false

window.onhashchange = () => location.reload()

function show(id) {
  for (const section of document.querySelectorAll('section'))
    section.hidden = section.id !== id
}

function finish(title, text) {
  finished = true
  clearTimeout(timer)
  error.textContent = ''
  show('message')
  $('#message h1').textContent = title
  $('#message p').textContent = text
  $('#message a').hidden = !receiving
}

function expired() {
  finish('Session expired or cleared', 'Start a new transfer on your laptop and scan the new QR code.')
}

function accepted() {
  finish('Ready to download on your laptop.', 'You can close this page.')
}

function size(bytes) {
  if (bytes < 1024) return bytes + ' bytes'
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / 1048576).toFixed(2) + ' MB'
}

$('#start').onclick = async function () {
  this.disabled = true
  try {
    const response = await fetch('/session', { method: 'POST' })
    if (!response.ok) throw Error()
    location.hash = 'receive/' + (await response.json()).receive
  } catch {
    this.disabled = false
    error.textContent = 'Could not start a session. Check your connection and try again.'
  }
}

$('#clear').onclick = async () => {
  try {
    const response = await fetch(endpoint, { method: 'DELETE' })
    if (!response.ok && response.status !== 410) throw Error()
    finish('Transfer cleared', 'The link no longer works.')
  } catch {
    error.textContent = 'Could not clear. Check your connection and try again.'
  }
}

async function check() {
  try {
    const response = await fetch(endpoint)
    if (finished) return
    if (response.status === 410) return expired()
    if (!response.ok) throw Error()
    const state = await response.json()
    if (finished) return
    if (error.textContent.startsWith('Reconnecting')) error.textContent = ''
    if (receiving) {
      $('#waiting').hidden = !!state.name
      $('#ready').hidden = !state.name
      if (state.name) {
        $('#status').textContent = 'File received'
        $('#details').textContent = state.name + ' · ' + size(state.size)
        $('#download').href = endpoint + '/download'
      } else if (!$('#qr').src) {
        $('#qr').src = state.qr
        $('#link').href = state.url
        $('#link').target = '_blank'
      }
    } else if (state.ready) return accepted()
  } catch {
    if (!finished) error.textContent = 'Reconnecting… Check your network.'
  }
  if (!finished) timer = setTimeout(check, receiving ? 1200 : 4000)
}

picker.onchange = () => {
  const file = picker.files[0]
  $('#choice').textContent = file ? file.name + ' · ' + size(file.size) : '＋ Choose a file'
  error.textContent = ''
  if (file && !file.size) error.textContent = 'Choose a non-empty file.'
  if (file?.size > 25 * 1024 * 1024) error.textContent = 'File too large. Choose a file up to 25 MB.'
  send.disabled = !file || !!error.textContent
}

send.onclick = () => {
  const file = picker.files[0]
  send.disabled = picker.disabled = true
  error.textContent = ''
  progress.hidden = false
  progress.value = 0
  send.textContent = 'Sending…'
  const xhr = new XMLHttpRequest()
  xhr.open('POST', endpoint + '?name=' + encodeURIComponent(file.name))
  xhr.setRequestHeader('Content-Type', 'application/octet-stream')
  xhr.timeout = 300000
  xhr.upload.onprogress = event => {
    progress.value = Math.round(100 * event.loaded / file.size)
    send.textContent = 'Sending ' + progress.value + '%'
  }
  xhr.onloadend = () => {
    if (finished) return
    if (xhr.status === 201 || xhr.status === 409) return accepted()
    if (xhr.status === 410) return expired()
    send.disabled = picker.disabled = false
    progress.hidden = true
    send.textContent = 'Retry upload'
    error.textContent = ({
      413: 'File too large. Choose a file up to 25 MB.',
      400: 'Check the filename or choose another file.',
      503: 'Server full. Try again shortly.',
      423: 'An upload is in progress. Try again shortly.'
    })[xhr.status] || 'Upload interrupted. Check your connection and retry.'
  }
  xhr.send(file)
}

if ((receiving || role === 'send') && key) {
  show(receiving ? 'receiver' : 'sender')
  check()
} else show('home')
