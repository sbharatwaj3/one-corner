import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { startServer } from '../../src/server.js'

test('relaunch reuses the same address and serves the game there', async t => {
  const first = await startServer(0)
  t.after(() => first.server.close())
  const second = await startServer(first.server.address().port)
  if (second.server) t.after(() => second.server.close())
  assert.equal(second.address, first.address)
  const page = await fetch(second.address)
  assert.equal(page.status, 200)
  assert.match(await page.text(), /src="game.js"/)
})

test('an unrelated listener cannot be mistaken for the game', async t => {
  const other = createServer((req, res) => res.end('another app'))
  await once(other.listen(0, '127.0.0.1'), 'listening')
  t.after(() => other.close())
  const port = other.address().port
  const game = await startServer(port)
  assert.ok(game.server)
  t.after(() => game.server.close())
  assert.notEqual(game.server.address().port, port)
  const script = await fetch(game.address + 'game.js')
  assert.equal(script.status, 200)
  assert.match(script.headers.get('content-type'), /javascript/)
  await script.text()
})
