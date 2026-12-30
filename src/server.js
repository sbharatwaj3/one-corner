import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'

const host = '127.0.0.1'
const address = port => 'http://' + host + ':' + port + '/'
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript' }
async function serveFile(request, response) {
  const path = request.url.split('?')[0]
  const file = path === '/' ? '/index.html' : path
  const match = /^\/[a-z-]+\.(html|js|css)$/.exec(file)
  if (match && ['GET', 'HEAD'].includes(request.method)) {
    try {
      const body = await readFile(new URL('.' + file, import.meta.url))
      response.writeHead(200, {
        'X-One-Corner': '1',
        'Content-Type': types[match[1]] + '; charset=utf-8',
        'Cache-Control': 'no-cache'
      })
      response.end(body)
      return
    } catch { /* Unknown local file */ }
  }
  response.writeHead(404).end()
}

async function gameIsRunning(port) {
  try {
    const response = await fetch(address(port), {
      method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(1000)
    })
    return response.ok && response.headers.get('X-One-Corner') === '1'
  } catch {
    return false
  }
}

export async function startServer(port = 5187) {
  const server = createServer(serveFile)
  try {
    await once(server.listen(port, host), 'listening')
  } catch (error) {
    if (error.code !== 'EADDRINUSE' || port === 0) throw error
    // Keep the browser's storage origin when another launch already serves the game.
    if (await gameIsRunning(port)) return { address: address(port) }
    await once(server.listen(0, host), 'listening')
  }
  return { address: address(server.address().port), server }
}
