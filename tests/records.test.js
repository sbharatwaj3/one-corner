import assert from 'node:assert/strict'
import test from 'node:test'
import { dailyBook } from '../src/records.js'
import { navigation, cornerNumber } from '../src/navigation.js'
import { calendarDate, dailyCorner } from '../src/daily.js'
import { display } from '../src/ui.js'
import { camera, driving } from '../src/driving.js'
import { surface, ink, tar, mint, gold, white } from '../src/pixels.js'
import { Run } from '../src/run.js'
import { findReference } from '../src/reference.js'
import { HZ } from '../src/simulation.js'

const reference = findReference()

function store(entries = {}, { withKey = true, failWrite = false, failRead = false, failRemove = false } = {}) {
  const data = new Map(Object.entries(entries))
  const s = {
    get length() { return data.size },
    getItem(k) {
      if (failRead) throw new Error('blocked')
      return data.has(k) ? data.get(k) : null
    },
    setItem(k, v) {
      if (failWrite) throw new Error('quota')
      data.set(k, String(v))
    },
    removeItem(k) {
      if (failRemove) throw new Error('readonly')
      data.delete(k)
    }
  }
  if (withKey) s.key = i => [...data.keys()][i] ?? null
  return { storage: s, data }
}

function silentAudio() {
  const calls = []
  return {
    calls,
    start: () => calls.push('start'),
    pause: () => calls.push('pause'),
    update: () => calls.push('update'),
    finish: ok => calls.push(ok ? 'finish' : 'dnf'),
    stamp: () => calls.push('stamp'),
    beep: () => calls.push('beep')
  }
}

function withMotion(reduced, fn) {
  const prev = globalThis.window
  globalThis.window = {
    matchMedia: q => ({ matches: q === '(prefers-reduced-motion: reduce)' && reduced })
  }
  try { return fn() }
  finally {
    if (prev === undefined) delete globalThis.window
    else globalThis.window = prev
  }
}

function driveDaily(nav, now, inputs) {
  nav.activate('daily', now)
  nav.activate('start', now)
  nav.tick(now + 3000)
  const go = now + 3000
  for (const [i, tick] of inputs.entries()) {
    const at = go + tick * 1000 / HZ
    nav.tick(at)
    nav.input('Space', i !== 1, at)
  }
  nav.input('Space', false, go + inputs[2] * 1000 / HZ)
  nav.tick(go + 13000)
  return go + 13000
}

function pixelAt(p, x, y) { return p.data[y * p.width + x] }

test('consecutive daily dates give streak 2 and same-day improvements add no extra day or medal', () => {
  const { storage } = store()
  const d1 = new Date(2026, 2, 7, 12) // day before US spring DST
  const d2 = new Date(2026, 2, 8, 12) // 23-hour DST transition day
  const n1 = cornerNumber(d1), n2 = cornerNumber(d2)
  assert.equal(n2 - n1, 1)

  const book = dailyBook(storage)
  book.write(n1, [
    { reason: 'finish', time: 10.2, speed: 112, medal: 'BRONZE' },
    { reason: 'finish', time: 9.9, speed: 114, medal: 'GOLD' },
    { reason: 'finish', time: 10.0, speed: 121, medal: 'GOLD' }
  ])
  book.write(n2, [
    { reason: 'wide', time: 8.8, speed: 40, medal: null },
    { reason: 'finish', time: 10.05, speed: 116, medal: 'SILVER' }
  ])

  // Reopen browser with a fresh book instance on the same storage.
  const reopened = dailyBook(storage)
  const stats = reopened.history(n2)
  assert.equal(stats.streak, 2)
  assert.equal(stats.finishes, 2)
  assert.equal(stats.GOLD, 1)
  assert.equal(stats.SILVER, 1)
  assert.equal(stats.BRONZE, 0)
  assert.equal(stats.best, 121)
  assert.equal(stats.days.get(n1).best.medal, 'GOLD')
  assert.equal(stats.days.get(n1).speed, 121)
  assert.equal(stats.days.get(n2).best.medal, 'SILVER')
  assert.equal(stats.days.get(n2).speed, 116)

  // Yesterday's streak remains alive on the next morning until local midnight.
  const d3 = new Date(2026, 2, 9, 8)
  const nextMorning = reopened.history(cornerNumber(d3))
  assert.equal(nextMorning.streak, 2)

  // Completing a 3rd day across DST makes streak 3.
  reopened.write(cornerNumber(d3), [{ reason: 'finish', time: 10.1, speed: 110, medal: 'BRONZE' }])
  assert.equal(reopened.history(cornerNumber(d3)).streak, 3)

  // Fall-back 25-hour day also stays consecutive.
  const f1 = new Date(2026, 9, 31, 12), f2 = new Date(2026, 10, 1, 12)
  assert.equal(cornerNumber(f2) - cornerNumber(f1), 1)
})

test('a missed full day breaks the streak and the calendar distinguishes missed, completed and current dates', () => {
  const { storage } = store()
  const today = new Date(2026, 10, 20, 15)
  const n = cornerNumber(today)
  const book = dailyBook(storage)
  book.write(n - 4, [{ reason: 'finish', time: 10.0, speed: 115, medal: 'GOLD' }])
  book.write(n - 3, [{ reason: 'finish', time: 10.0, speed: 117, medal: 'GOLD' }])
  // n - 2 is missed completely
  book.write(n - 1, [{ reason: 'wide', time: 9.0, speed: 35, medal: null }]) // DNF does not continue streak

  const h = book.history(n)
  assert.equal(h.streak, 0)
  assert.equal(h.finishes, 2)

  // Completing today starts a fresh streak of 1, not 3.
  book.write(n, [{ reason: 'finish', time: 10.1, speed: 119, medal: 'SILVER' }])
  assert.equal(book.history(n).streak, 1)

  const nav = navigation(reference, silentAudio(), () => {}, () => today, book)
  nav.activate('stats', 0)
  assert.equal(nav.state.selected, n)
  assert.equal(nav.state.records.streak, 1)

  // Landscape calendar cell pixels distinguish done (mint), missed (tar), and today (gold border).
  const view = display(false)
  const ui = view.draw(nav.state)
  assert.match(ui.announcement, /Streak 1 DAY/)
  assert.match(ui.announcement, /SILVER/)
  assert.match(ui.announcement, /10\.10 S \/ 119\.00/)

  const cellTopLeft = i => [150 + (i % 7) * 23, 35 + 12 + Math.floor(i / 7) * 17]
  // Index 20 is today (done + gold border), index 19 is n-1 (DNF/not done -> tar fill), index 18 is n-2 (missed -> tar fill), index 17 is n-3 (done -> mint fill).
  const [tx, ty] = cellTopLeft(20)
  assert.equal(pixelAt(view.p, tx + 1, ty + 2), gold)
  assert.equal(pixelAt(view.p, tx + 4, ty + 3), mint)
  const [dx, dy] = cellTopLeft(17)
  assert.equal(pixelAt(view.p, dx + 4, dy + 3), mint)
  const [mx, my] = cellTopLeft(18)
  assert.equal(pixelAt(view.p, mx + 4, my + 3), tar)

  // Navigate to missed day, DNF day, and boundary clamping.
  nav.activate('previousDay') // n-1 (DNF)
  assert.match(view.draw(nav.state).announcement, /NO FINISH/)
  nav.activate('previousDay') // n-2 (missed)
  assert.match(view.draw(nav.state).announcement, /MISSED/)
  for (let i = 0; i < 30; i++) nav.activate('previousDay')
  assert.equal(nav.state.selected, n - 20)
  assert.equal(calendarDate(n - 20).number, n - 20)
  assert.equal(view.draw(nav.state).controls.find(c => c.id === 'previousDay').disabled, true)
  for (let i = 0; i < 30; i++) nav.activate('nextDay')
  assert.equal(nav.state.selected, n)
  assert.equal(view.draw(nav.state).controls.find(c => c.id === 'nextDay').disabled, true)

  // Help card on Stats explains the streak rule.
  nav.activate('help', 0)
  const help = view.draw(nav.state)
  assert.match(help.announcement, /STREAK/i)
  assert.match(help.announcement, /ONE MISSED DAY A WEEK IS FORGIVEN/i)
  assert.match(help.announcement, /A SECOND ONE RESETS IT/i)
})

test('best exit speeds, medals and preferences survive closing and reopening', () => {
  const { storage } = store()
  const day = new Date(2026, 11, 29, 10)
  const num = cornerNumber(day)
  const corner = dailyCorner(num)

  const a1 = silentAudio()
  const nav1 = navigation(reference, a1, () => {}, () => day, dailyBook(storage), () => corner)
  nav1.activate('settings', 0)
  nav1.activate('sound', 0)
  nav1.activate('motion', 0)
  assert.equal(nav1.state.sound, false)
  assert.equal(nav1.state.reduced, true)
  nav1.activate('back', 0)

  // Play a completed GOLD daily run with sound off and reduced motion on.
  const end = driveDaily(nav1, 1000, corner.inputs)
  assert.equal(a1.calls.includes('update'), false)
  assert.equal(a1.calls.includes('finish'), false)
  assert.equal(a1.calls.includes('stamp'), false)

  // Reopen on the same storage.
  const a2 = silentAudio()
  const nav2 = navigation(reference, a2, () => {}, () => day, dailyBook(storage), () => corner)
  assert.equal(nav2.state.sound, false)
  assert.equal(nav2.state.reduced, true)
  assert.equal(nav2.state.used, 1)
  assert.equal(nav2.state.best.medal, 'GOLD')
  nav2.activate('stats', end)
  assert.equal(nav2.state.records.streak, 1)
  assert.equal(nav2.state.records.GOLD, 1)
  assert.equal(Math.round(nav2.state.records.best), Math.round(corner.speed))
})

test('sound off silences immediately and reduced motion removes shake and animated reveals without hiding info', () => {
  const { storage } = store()
  const audio = silentAudio()
  const nav = withMotion(true, () =>
    navigation(reference, audio, () => {}, () => new Date(2026, 11, 29), dailyBook(storage))
  )
  // Initial system preference for reduced motion is respected.
  assert.equal(nav.state.reduced, true)
  assert.equal(nav.state.sound, true)

  // Sound off immediately invokes audio.pause() to silence active sound.
  nav.activate('settings', 0)
  audio.calls.length = 0
  nav.activate('sound', 0)
  assert.equal(nav.state.sound, false)
  assert.deepEqual(audio.calls, ['pause'])

  // Curb shake is suppressed under reduced motion.
  const curbCar = { x: 180, y: 12, tick: 0, curb: true, track: reference.track }
  const camNormal = camera(false, curbCar, false)
  const camReduced = camera(false, curbCar, true)
  assert.notDeepEqual(camNormal, camReduced)
  const camReducedNext = camera(false, { ...curbCar, tick: 6 }, true)
  assert.equal(camReduced.left, camReducedNext.left)
  assert.equal(camReduced.top, camReducedNext.top)

  // Driving frame with reduced motion matches at curb without shake.
  const p = surface(320, 180)
  const run = new Run(0, reference.track)
  const drive = driving(p, false, reference.track)
  const c1 = drive({ ...run, car: { ...run.car, curb: true, tick: 3 } }, reference, 0, true)
  const c2 = drive({ ...run, car: { ...run.car, curb: true, tick: 9 } }, reference, 0, true)
  assert.equal(c1.x, c2.x)
  assert.equal(c1.y, c2.y)

  // Result screen with reduced motion skips rolling animation immediately and hides no info.
  nav.activate('back', 0)
  nav.activate('daily', 0)
  const dayCorner = dailyCorner(cornerNumber(new Date(2026, 11, 29)))
  const navR = navigation(reference, audio, () => {}, () => new Date(2026, 11, 29), dailyBook(storage), () => dayCorner)
  driveDaily(navR, 0, dayCorner.inputs)
  assert.equal(navR.state.reveal, 1320)
  const view = display(false)
  const ui = view.draw(navR.state)
  assert.ok(ui.controls.some(c => c.id === 'retry'))
  assert.ok(ui.controls.some(c => c.id === 'menu'))
  assert.ok(ui.controls.some(c => c.id === 'share'))
  assert.match(ui.announcement, /GOLD|PERFECT/)
  assert.ok(ui.announcement.includes(dayCorner.speed.toFixed(2) + ' km/h'))
})

test('cancelling reset preserves all data, confirming restores fresh progress and initial settings', () => {
  const { storage, data } = store()
  const day = new Date(2026, 11, 29, 12)
  const n = cornerNumber(day)
  const book = dailyBook(storage)
  book.write(n, [{ reason: 'finish', time: 10.0, speed: 120, medal: 'GOLD' }])
  book.write(n - 1, [{ reason: 'finish', time: 10.2, speed: 112, medal: 'SILVER' }])
  book.completeLesson()
  book.saveSettings({ sound: false, reduced: false })

  const focuses = []
  const nav = withMotion(true, () =>
    navigation(reference, silentAudio(), f => focuses.push(f), () => day, dailyBook(storage))
  )
  assert.equal(nav.state.sound, false)
  assert.equal(nav.state.reduced, false)
  assert.equal(nav.state.learned, true)

  // Verify double-tap safety: Reset Data button overlaps Cancel on Reset screen in both layouts.
  for (const portrait of [false, true]) {
    const view = display(portrait)
    nav.activate('settings', 0)
    const resetRect = view.draw(nav.state).controls.find(c => c.id === 'reset').rect
    nav.activate('reset', 0)
    const cancelRect = view.draw(nav.state).controls.find(c => c.id === 'cancel').rect
    const midX = resetRect[0] + resetRect[2] / 2
    const midY = resetRect[1] + resetRect[3] / 2
    assert.ok(midX >= cancelRect[0] && midX <= cancelRect[0] + cancelRect[2])
    assert.ok(midY >= cancelRect[1] && midY <= cancelRect[1] + cancelRect[3])
    nav.activate('cancel', 0)
  }

  // Cancelling via Escape also preserves everything.
  nav.activate('reset', 0)
  assert.equal(focuses.at(-1), 'cancel')
  nav.activate('back', 0)
  assert.equal(focuses.at(-1), 'reset')
  assert.equal(nav.state.sound, false)
  assert.equal(nav.state.reduced, false)
  assert.equal(nav.state.learned, true)
  assert.equal(nav.state.used, 1)
  assert.equal(dailyBook(storage).history(n).streak, 2)

  // Confirming reset clears all keys and restores initial settings (respecting system reduced motion).
  withMotion(true, () => {
    nav.activate('reset', 0)
    nav.activate('confirmReset', 0)
  })
  assert.equal(nav.state.resetNotice, 'DATA RESET')
  assert.equal(nav.state.sound, true)
  assert.equal(nav.state.reduced, true)
  assert.equal(nav.state.learned, false)
  assert.equal(nav.state.used, 0)
  assert.equal(nav.state.best, undefined)
  assert.equal(data.size, 0)
  assert.equal(dailyBook(storage).history(n).streak, 0)
})

test('missing, corrupt and unavailable storage are handled gracefully with clear warnings', () => {
  // 1. Corrupt records and settings: salvages valid slots, rejects impossible/non-finish medals.
  const corrupt = store({
    'one-corner.daily.10': '{not json',
    'one-corner.daily.11': JSON.stringify({ slots: 'bad' }),
    'one-corner.daily.12': JSON.stringify({
      slots: [
        { reason: 'finish', time: 10.0, speed: 118, medal: 'GOLD' },
        { reason: 'wide', time: 8.5, speed: 30, medal: 'GOLD' },
        { reason: 'finish', time: 99, speed: 200, medal: 'DIAMOND' }
      ]
    }),
    'one-corner.daily.20': JSON.stringify({
      slots: [{ reason: 'finish', time: 9.8, speed: 125, medal: 'GOLD' }]
    }), // future date relative to day 13
    'one-corner.settings': JSON.stringify({ sound: false, reduced: 'yes' }),
    'one-corner.days': JSON.stringify([10, 'oops', 12])
  })
  const b1 = dailyBook(corrupt.storage)
  const s1 = b1.settings()
  assert.equal(s1.sound, false)
  assert.equal(typeof s1.reduced, 'boolean')
  assert.equal(b1.damaged, true)
  const h1 = b1.history(13)
  assert.equal(h1.finishes, 1)
  assert.equal(h1.GOLD, 1)
  assert.equal(h1.best, 118)
  assert.equal(h1.streak, 1)
  assert.equal(h1.days.has(20), false)

  // 2. Minimal storage without .key() still indexes and resets all days.
  const minimal = store({}, { withKey: false })
  const b2 = dailyBook(minimal.storage)
  b2.write(5, [{ reason: 'finish', time: 10.0, speed: 110, medal: 'BRONZE' }])
  assert.equal(dailyBook(minimal.storage).history(5).finishes, 1)
  assert.equal(b2.reset(), true)
  assert.equal(minimal.data.size, 0)

  // 3. Completely unavailable storage stays playable and warns visibly.
  const blocked = store({}, { failRead: true, failWrite: true, failRemove: true })
  const nav = navigation(reference, silentAudio(), () => {}, () => new Date(2026, 0, 5), dailyBook(blocked.storage))
  assert.equal(nav.state.temporary, true)
  const view = display(false)
  assert.match(view.draw(nav.state).announcement, /Storage unavailable/i)
  nav.activate('stats', 0)
  assert.match(view.draw(nav.state).announcement, /NO SAVES AFTER RELOAD/)
  nav.activate('settings', 0)
  assert.match(view.draw(nav.state).announcement, /NO SAVES AFTER RELOAD/)
  nav.activate('sound', 0)
  assert.equal(nav.state.sound, false)
  nav.activate('reset', 0)
  nav.activate('confirmReset', 0)
  assert.equal(nav.state.resetNotice, 'SESSION RESET ONLY')
})
