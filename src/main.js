import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'

const host = '127.0.0.1'
const port = 5187
const address = 'http://' + host + ':' + port + '/'
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript' }
const server = createServer(async (request, response) => {
  const path = request.url.split('?')[0]
  const file = path === '/' ? '/index.html' : path
  const match = /^\/[a-z-]+\.(html|js|css)$/.exec(file)
  if (match && ['GET', 'HEAD'].includes(request.method)) {
    try {
      const body = await readFile(new URL('.' + file, import.meta.url))
      response.writeHead(200, {
        'Content-Type': types[match[1]] + '; charset=utf-8',
        'Cache-Control': 'no-cache'
      })
      response.end(body)
      return
    } catch { /* Unknown local file */ }
  }
  response.writeHead(404).end()
})

function openBrowser() {
  const [command, ...args] = process.platform === 'win32'
    ? ['rundll32.exe', 'url.dll,FileProtocolHandler', address]
    : [process.platform === 'darwin' ? 'open' : 'xdg-open', address]
  const child = spawn(command, args, { stdio: 'ignore', detached: true, windowsHide: true })
  const fallback = () => console.warn('Open ' + address + ' in your browser.')
  child.on('error', fallback)
  child.on('exit', code => { if (code) fallback() })
  child.unref()
}

server.on('error', error => {
  console.error('Could not serve ' + address + ' (' + error.code + ')')
  process.exitCode = 1
})
server.listen(port, host, () => {
  console.log('One Corner  ' + address)
  if (!process.argv.includes('--no-open')) openBrowser()
})
