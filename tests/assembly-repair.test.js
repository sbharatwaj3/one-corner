import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { compare } from '../src/reference.js'
import { dailyCorner, practiceCorner } from '../src/daily.js'
import { display } from '../src/ui.js'
import { Run } from '../src/run.js'
import { act, HZ } from '../src/simulation.js'
import { surface } from '../src/pixels.js'

// Start the real browser entry point with stand-in DOM elements and a virtual clock.
let instance = 0
async function openGame(t) {
  class Element extends EventTarget {
    style = {}
    dataset = {}
    replaceChildren(...children) { this.children = children }
    select() {}
    setPointerCapture() {}
    setAttribute(key, value) { this[key] = value }
    getAttribute(key) { return this[key] }
    focus() { document.activeElement = this }
    fire(type, props) { this.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props)) }
  }
  const parts = Object.fromEntries(['main', 'canvas', '#controls', 'textarea', '[role=status]'].map(k => [k, new Element()]))
  let now = 0, next
  parts.canvas.getContext = () => ({
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {}
  })
  const saved = new Map()
  const put = (key, value) => Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
  put('window', new Element())
  put('document', Object.assign(new Element(), { querySelector: k => parts[k], createElement: () => new Element() }))
  put('innerWidth', 1366)
  put('innerHeight', 768)
  put('devicePixelRatio', 1)
  put('requestAnimationFrame', fn => { next = fn })
  put('localStorage', { setItem: (k, v) => saved.set(k, v), getItem: k => saved.get(k) ?? null, removeItem: k => saved.delete(k) })
  const realNow = performance.now
  performance.now = () => now
  t.after(() => { performance.now = realNow })
  await import('../src/game.js?repair=' + (++instance))
  const buttons = () => parts['#controls'].children
  return {
    buttons,
    focused: () => document.activeElement?.dataset?.id,
    status: () => parts['[role=status]'].textContent,
    click: id => buttons().find(b => b.dataset.id === id).fire('click'),
    down: code => window.fire('keydown', { code, key: code, repeat: false }),
    up: code => window.fire('keyup', { code, key: code }),
    wait(ms) {
      const end = now + ms
      while (now < end) { now = Math.min(end, now + 1000 / 60); next(now) }
    }
  }
}

function viewShowsText(view, label) {
  const blank = 255, width = label.length * 6 - 1
  const sample = surface(width, 7)
  sample.data.fill(blank)
  sample.text(label, 0, 0, 1)
  const on = [], off = []
  sample.data.forEach((c, i) => (c === blank ? off : on).push([i % width, Math.floor(i / width)]))
  const { data, width: w, height: h } = view.p
  for (let y = 0; y <= h - 7; y++) for (let x = 0; x <= w - width; x++) {
    const at = ([i, j]) => data[(y + j) * w + x + i]
    const color = at(on[0])
    if (on.every(p => at(p) === color) && off.every(p => at(p) !== color)) return true
  }
  return false
}

test('arrow keys do not steal focus from driving controls during race or lesson', async t => {
  const game = await openGame(t)
  // A first visit points at the lesson. Menus still respond to arrow keys.
  assert.equal(game.focused(), 'practice')
  game.down('ArrowUp')
  game.up('ArrowUp')
  assert.equal(game.focused(), 'campaign')

  // First practice entry opens the lesson.
  game.click('practice')
  assert.equal(game.focused(), 'drive')
  for (const arrow of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
    game.down(arrow)
    game.up(arrow)
    assert.equal(game.focused(), 'drive', arrow + ' moved focus during lesson')
  }
  t.mock.method(Math, 'random', () => 0)
  const [brake] = practiceCorner(undefined, 0).inputs
  game.click('skipLesson')
  game.click('start')
  game.wait(3100)
  assert.equal(game.focused(), 'drive')
  assert.equal(game.buttons()[0]['aria-label'], 'HOLD TO BRAKE')

  for (const arrow of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
    game.down(arrow)
    game.up(arrow)
    assert.equal(game.focused(), 'drive', arrow + ' moved focus during race')
  }

  // A press long before the braking zone does nothing.
  game.down('Space')
  assert.equal(game.buttons()[0]['aria-label'], 'HOLD TO BRAKE')
  game.up('Space')
  game.wait(1000 * brake / HZ - 400)
  game.down('Space')
  assert.equal(game.buttons()[0]['aria-label'], 'RELEASE TO TURN')
  // Pressing and releasing an arrow key while holding Space keeps braking active.
  game.down('ArrowLeft')
  game.up('ArrowLeft')
  assert.equal(game.buttons()[0]['aria-label'], 'RELEASE TO TURN')
  game.up('Space')
  assert.equal(game.buttons()[0]['aria-label'], 'TAP FOR GAS')
})

test('medal thresholds match the rounded hundredth-second gap shown on the result screen', () => {
  const reference = {
    time: 10,
    inputs: [3 * HZ, 3.5 * HZ, 8 * HZ],
    track: { direction: 1, name: 'TEST BEND', degrees: 90 }
  }
  const finish = time => ({
    reason: 'finish',
    offTime: 0,
    peakInside: 0,
    speed: 120,
    time,
    inputs: [3 * HZ, 3.5 * HZ + 12, 8 * HZ]
  })
  const cases = [
    [10.014, 'PERFECT', '+0.01 S'],
    [10.016, 'GOLD', '+0.02 S'],
    [10.036, 'GOLD', '+0.04 S'],
    [10.200, 'GOLD', '+0.20 S'],
    [10.204, 'GOLD', '+0.20 S'],
    [10.206, 'SILVER', '+0.21 S'],
    [10.403, 'SILVER', '+0.40 S'],
    [10.406, 'BRONZE', '+0.41 S'],
    [10.953, 'BRONZE', '+0.95 S'],
    [10.956, null, '+0.96 S'],
    [9.997, 'PERFECT', '+0.00 S'],
    [9.976, 'PERFECT', '-0.02 S']
  ]
  for (const [time, expectedMedal, expectedLabel] of cases) {
    const result = finish(time)
    const { medal, tip } = compare(result, reference)
    assert.equal(medal, expectedMedal, 'time ' + time)
    if (expectedMedal === 'GOLD') assert.notEqual(tip, 'BRAKE FOR LESS TIME', 'time ' + time)
    const view = display(false)
    view.draw({
      number: 1,
      used: 1,
      attempt: 1,
      daily: true,
      reference: { ...reference, trace: [[0, 0], [10, 0]] },
      run: { car: { result, inputs: result.inputs }, trace: [[0, 0], [10, 0]] },
      stats: {},
      reduced: true,
      screen: 'result'
    })
    assert.ok(viewShowsText(view, expectedLabel), 'expected display to show ' + expectedLabel + ' for time ' + time)
  }

  // Verify the daily #363 scenario matches the displayed +0.20 S Gold cutoff.
  const dailyRef = dailyCorner(363)
  const run = new Run(0, dailyRef.track)
  const late = [0, 9, 9]
  dailyRef.inputs.forEach((tick, i) => {
    run.advanceTo(tick + late[i])
    act(run.car, i === 1 ? 'up' : 'down')
  })
  run.advanceTo(15 * HZ)
  const view = display(false)
  const { announcement } = view.draw({
    number: 363,
    used: 1,
    attempt: 1,
    daily: true,
    reference: dailyRef,
    run,
    stats: {},
    reduced: true,
    screen: 'result'
  })
  assert.ok(viewShowsText(view, '+0.20 S'))
  assert.ok(announcement.startsWith('GOLD'), announcement)
  assert.doesNotMatch(announcement, /BRAKE FOR LESS TIME/)
})

test('.gitattributes preserves CRLF for Windows launchers and LF for POSIX launcher', async () => {
  const root = new URL('..', import.meta.url)
  // Git reads the root file first, then bin/.gitattributes, and the last matching rule wins.
  // Patterns without a slash match file names; patterns with one are relative to their own file.
  const rules = []
  for (const dir of ['', 'bin/']) {
    const attrs = await readFile(new URL(dir + '.gitattributes', root), 'utf8')
    for (const line of attrs.split(/\r?\n/).map(line => line.trim())) {
      if (!line || line.startsWith('#')) continue
      const [pattern, ...values] = line.split(/\s+/)
      const source = pattern.replace(/^\//, '').replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')
      rules.push({ dir, whole: pattern.includes('/'), match: new RegExp('^' + source + '$'), values })
    }
  }
  const effective = path => {
    const found = {}
    for (const { dir, whole, match, values } of rules) {
      if (!match.test(whole ? path.slice(dir.length) : path.split('/').pop())) continue
      for (const value of values) {
        const [key, setting = true] = value.split('=')
        found[key] = setting
      }
    }
    return found
  }

  assert.deepEqual(effective('bin/onecorner.cmd'), { text: true, eol: 'crlf' }, 'bin/*.cmd must be checked out as CRLF text')
  assert.deepEqual(effective('bin/onecorner.bat'), { text: true, eol: 'crlf' }, 'bin/*.bat must be checked out as CRLF text')
  assert.deepEqual(effective('bin/onecorner'), { text: true, eol: 'lf' }, 'bin/onecorner must be checked out as LF text')

  const cmd = await readFile(new URL('bin/onecorner.cmd', root), 'utf8')
  assert.ok(cmd.includes('\r\n'), 'bin/onecorner.cmd must use CRLF line endings')
  assert.equal(cmd.replace(/\r\n/g, '').includes('\n'), false, 'bin/onecorner.cmd must not contain bare LF')
  assert.equal(cmd.replace(/\r\n/g, '').includes('\r'), false, 'bin/onecorner.cmd must not contain bare CR')

  const sh = await readFile(new URL('bin/onecorner', root), 'utf8')
  assert.equal(sh.includes('\r'), false, 'bin/onecorner must use LF line endings only')
})

test('R retries, hover moves the highlight, and an unexpected error returns to a working menu', async t => {
  const game = await openGame(t)
  t.mock.method(Math, 'random', () => 0)
  game.buttons().find(b => b.dataset.id === 'stats').fire('pointerenter', { pointerType: 'mouse' })
  assert.equal(game.focused(), 'stats')
  game.click('practice')
  game.click('skipLesson')
  game.click('start')
  game.wait(19000)
  assert.equal(game.buttons()[0].dataset.id, 'retry')
  game.down('KeyR')
  game.up('KeyR')
  assert.match(game.status(), /Starting 1/)
  game.wait(3100)
  assert.equal(game.focused(), 'drive')
  // R restarts a free run, but never throws away a daily try.
  game.down('KeyR')
  game.up('KeyR')
  assert.match(game.status(), /Starting 1/)
  game.down('Escape')
  game.up('Escape')
  game.down('Escape')
  game.up('Escape')
  game.click('back')
  game.click('daily')
  game.click('start')
  game.wait(3500)
  game.down('KeyR')
  game.up('KeyR')
  assert.equal(game.focused(), 'drive')

  // With reduced motion, a tap just as a run ends must not press a button.
  game.down('Escape')
  game.up('Escape')
  game.click('menu')
  game.click('settings')
  game.click('motion')
  game.click('back')
  game.click('practice')
  game.click('start')
  game.wait(3000)
  while (game.focused() === 'drive') game.wait(20)
  game.down('Space')
  game.up('Space')
  assert.equal(game.focused(), 'retry')
  game.wait(700)
  game.down('Space')
  game.up('Space')
  assert.match(game.status(), /Starting 1/)

  window.dispatchEvent(new Event('error'))
  assert.equal(game.focused(), 'daily')
  game.wait(500)
  game.click('daily')
  assert.match(game.status(), /TRY 2 OF 3/)
})
