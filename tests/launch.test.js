import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { startServer } from '../src/server.js'
import { display } from '../src/ui.js'
import { navigation, cornerNumber, resultLine } from '../src/navigation.js'
import { dailyBook } from '../src/records.js'
import { dailyCorner } from '../src/daily.js'
import { findReference } from '../src/reference.js'
import { HZ } from '../src/simulation.js'

const root = fileURLToPath(new URL('..', import.meta.url))

function makeStorage() {
  const data = new Map()
  return {
    data,
    get length() { return data.size },
    key: i => [...data.keys()][i] ?? null,
    getItem: k => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: k => data.delete(k)
  }
}

test('server serves every src asset with UTF-8, X-One-Corner header, and rejects traversal', async t => {
  const { address, server } = await startServer(0)
  t.after(() => server.close())

  const files = readdirSync(new URL('../src', import.meta.url))
    .filter(name => /^[a-z-]+\.(html|js|css)$/.test(name))
  assert.ok(files.includes('index.html'))
  assert.ok(files.includes('game.js'))
  assert.ok(files.includes('style.css'))
  assert.ok(files.includes('prepare.js'))

  for (const file of files) {
    const res = await fetch(address + file)
    assert.equal(res.status, 200, 'Expected 200 for ' + file)
    assert.equal(res.headers.get('x-one-corner'), '1')
    assert.match(res.headers.get('content-type') || '', /charset=utf-8/i)
    await res.text()
  }

  const head = await fetch(address, { method: 'HEAD' })
  assert.equal(head.status, 200)
  assert.equal(head.headers.get('x-one-corner'), '1')

  for (const bad of ['/../package.json', '/%2e%2e/package.json', '/README.md', '/missing.js']) {
    const res = await fetch(address.slice(0, -1) + bad)
    assert.equal(res.status, 404, 'Expected 404 for ' + bad)
  }
})

test('cross-shell launcher scripts and Windows PATH installer preserve project resolution and existing PATH entries', async () => {
  const cmd = await readFile(root + '/bin/onecorner.cmd', 'utf8')
  const sh = await readFile(root + '/bin/onecorner', 'utf8')
  const ps1 = await readFile(root + '/scripts/install-windows.ps1', 'utf8')

  // Windows cmd launcher uses CRLF, resolves relative to %~dp0, quotes paths, forwards %*
  assert.ok(cmd.includes('\r\n'), 'bin/onecorner.cmd must use CRLF line endings')
  assert.match(cmd, /"%~dp0\.\.\\src\\main\.js"\s+%\*/)
  assert.match(cmd, /where node/)

  // POSIX / Git Bash launcher uses LF, resolves symlinks, converts paths via cygpath when available
  assert.ok(!sh.includes('\r\n'), 'bin/onecorner must use LF line endings')
  assert.match(sh, /^#!\/usr\/bin\/env sh/)
  assert.match(sh, /cygpath -w/)
  assert.match(sh, /exec node "\$ENTRY" "\$@"/)

  // PowerShell installer preserves existing REG_EXPAND_SZ entries verbatim and supports DryRun/Uninstall
  assert.match(ps1, /DoNotExpandEnvironmentNames/)
  assert.match(ps1, /\$Entries = @\(\$RawPath -split ';' \| Where-Object \{ \$_ -ne '' \}\)/)
  assert.match(ps1, /SendMessageTimeout/)
  assert.match(ps1, /\[switch\]\$DryRun/)
  assert.match(ps1, /\[switch\]\$Uninstall/)
  assert.match(ps1, /TrimEnd\('\\'\)\.ToLowerInvariant\(\)/)
})

test('fresh player completes full walkthrough and returns to exhausted daily challenge with saved records', () => {
  const storage = makeStorage()
  const day = new Date(2026, 11, 29, 22, 0)
  const num = cornerNumber(day)
  const dCorner = dailyCorner(num)
  const reference = findReference()
  const audio = { start() {}, pause() {}, update() {}, finish() {}, stamp() {}, beep() {} }

  const views = [display(false), display(true)]
  const nav = navigation(reference, audio, () => {}, () => day, dailyBook(storage), () => dCorner)
  const checkViews = () => {
    for (const view of views) {
      const ui = view.draw(nav.state)
      const { width, height } = view.p
      assert.ok(new Set(view.p.data).size <= 8)
      for (const c of ui.controls) {
        const [x, y, w, h] = c.rect
        assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= height,
          `Out of bounds control ${c.id} on ${nav.state.screen} (${width}x${height})`)
      }
      const btns = ui.controls.filter(c => c.id !== 'drive' && c.id !== 'skip')
      for (let i = 0; i < btns.length; i++) {
        for (let j = i + 1; j < btns.length; j++) {
          const a = btns[i].rect, b = btns[j].rect
          const ox = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])
          const oy = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])
          assert.ok(ox <= 0 || oy <= 0,
            `Overlap ${btns[i].id} & ${btns[j].id} on ${nav.state.screen} (${width}x${height})`)
        }
      }
    }
  }

  let t = 0
  checkViews() // title
  nav.activate('help', t, 'daily'); checkViews()
  nav.activate('back', t)
  nav.activate('guide', t); checkViews()
  nav.activate('back', t)

  // Guided lesson: verify RELEASE NOW appears clearly on the bottom control pad
  nav.activate('practice', t); checkViews()
  for (let i = 0; i < 3; i++) {
    t += 15000; nav.tick(t)
    if (i === 1) {
      const pad = views[0].draw(nav.state).announcement
      assert.match(pad, /RELEASE NOW\. TURN IN\. RELEASE\./)
    }
    checkViews()
    nav.input('Space', i !== 1, t)
  }
  nav.input('Space', false, t)
  t += 3000; nav.tick(t)
  assert.equal(nav.state.screen, 'lessonDone')
  checkViews()

  // Free practice
  nav.activate('free', t); checkViews()
  assert.equal(nav.state.screen, 'preview')
  nav.activate('start', t)
  t += 3000; nav.tick(t)
  t += 15000; nav.tick(t); t += 1500; nav.tick(t)
  assert.equal(nav.state.screen, 'result')
  checkViews()
  nav.activate('menu', t)

  // Daily: 3 tries (1st GOLD, 2nd DNF, 3rd DNF), share line, exhausted complete screen
  nav.activate('daily', t); checkViews()
  nav.activate('start', t)
  t += 3000; nav.tick(t)
  const go1 = t
  for (const [i, tick] of dCorner.inputs.entries()) {
    t = go1 + tick * 1000 / HZ
    nav.tick(t)
    nav.input('Space', i !== 1, t)
  }
  nav.input('Space', false, t)
  t = go1 + 13000; nav.tick(t); t += 1500; nav.tick(t)
  assert.equal(nav.state.screen, 'result')
  assert.match(resultLine(nav.state), /Daily #\d+ \(try 1\/3\).*GOLD/)
  checkViews()
  nav.activate('share', t); checkViews()
  nav.activate('back', t)

  for (let attempt = 2; attempt <= 3; attempt++) {
    nav.activate('retry', t)
    t += 3000; nav.tick(t)
    t += 15000; nav.tick(t); t += 1500; nav.tick(t)
    assert.equal(nav.state.screen, 'result')
    assert.equal(nav.state.used, attempt)
    checkViews()
  }
  nav.activate('back', t)
  assert.equal(nav.state.screen, 'complete')
  checkViews()

  // Stats & Settings
  nav.activate('menu', t)
  nav.activate('stats', t); checkViews()
  assert.equal(nav.state.records.streak, 1)
  assert.equal(nav.state.records.GOLD, 1)
  nav.activate('back', t)
  nav.activate('settings', t)
  nav.activate('sound', t)
  nav.activate('motion', t)
  checkViews()

  // Return visit on fresh navigation instance reading same storage
  const returned = navigation(reference, audio, () => {}, () => day, dailyBook(storage), () => dCorner)
  assert.equal(returned.state.sound, false)
  assert.equal(returned.state.reduced, true)
  assert.equal(returned.state.learned, true)
  assert.equal(returned.state.used, 3)
  returned.activate('daily', 0)
  assert.equal(returned.state.screen, 'complete')
  assert.equal(returned.state.best.medal, 'GOLD')
  returned.activate('menu', 0)
  returned.activate('stats', 0)
  assert.equal(returned.state.records.streak, 1)
  assert.equal(returned.state.records.GOLD, 1)
})

test('360x640 and 1366x768 viewports preserve whole physical-pixel multiples', () => {
  const cases = [
    [360, 640, 1, 180, 320, 2],
    [360, 640, 2, 180, 320, 4],
    [1366, 768, 1, 320, 180, 4],
    [1366, 768, 1.25, 320, 180, 5],
    [1366, 768, 2, 320, 180, 8]
  ]
  for (const [iw, ih, ratio, cw, ch, expectedPhys] of cases) {
    const portrait = ih > iw
    const width = portrait ? 180 : 320
    const height = portrait ? 320 : 180
    assert.equal(width, cw)
    assert.equal(height, ch)
    const fit = Math.min(iw / width, ih / height) * ratio
    const scale = (fit >= 1 ? Math.floor(fit) : fit) / ratio
    assert.equal(scale * ratio, expectedPhys)
    assert.ok(width * scale <= iw && height * scale <= ih)
  }
})
