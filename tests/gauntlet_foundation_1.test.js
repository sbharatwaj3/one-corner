import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

async function load() {
  const simulation = await import('../src/simulation.js')
  const { findReference, compare } = await import('../src/reference.js')
  const { Run } = await import('../src/run.js')
  return { ...simulation, compare, Run, reference: findReference() }
}

// "Never braking, never releasing and never applying throttle each produce a result
// within 15 seconds and cannot earn a medal through a shortcut."
// Coasting the whole corner and touching the throttle one step before the line gives the
// very same time and exit speed as never touching it, yet it is awarded GOLD.
test('coasting through the corner and tapping gas on the finish line does not earn a medal', async () => {
  const { replay, compare, reference, HZ } = await load()
  const [brake, turn] = reference.inputs
  const coast = replay([brake, turn])
  assert.equal(compare(coast, reference).medal, null)
  const lastStep = Math.ceil(coast.time * HZ) - 1
  const tapped = replay([brake, turn, lastStep])
  // The late tap changed nothing about how the corner was driven.
  assert.ok(Math.abs(tapped.time - coast.time) < 0.01)
  assert.ok(Math.abs(tapped.speed - coast.speed) < 1)
  assert.equal(compare(tapped, reference).medal, null,
    'exit at ' + tapped.speed.toFixed(0) + ' km/h without using the throttle (reference ' +
    reference.speed.toFixed(0) + ' km/h) was given a medal')
})

// "Drive a complete corner and see how your line compares with the perfect one."
// "Find an achievable reference line for each corner by searching input timings through
// the same simulation the player uses."
// A clean run with slightly different timings beats the line shown as PERFECT by about a
// third of a second, more than the whole gold margin, so the "ideal" is not the ideal.
test('no clean run near the perfect line beats it by more than the gold margin', async () => {
  const { replay, compare, reference } = await load()
  const [brake, turn, gas] = reference.inputs
  let best = reference
  for (let i = -36; i <= 36; i += 6) {
    for (let j = -60; j <= 36; j += 6) {
      for (let k = -120; k <= 60; k += 12) {
        const run = replay([brake + i, turn + j, gas + k])
        if (run.offTime === 0 && compare(run, reference).medal && run.time < best.time) best = run
      }
    }
  }
  assert.ok(reference.time - best.time <= 0.2,
    'clean inputs ' + best.inputs + ' finish in ' + best.time.toFixed(2) + ' s at ' +
    best.speed.toFixed(0) + ' km/h; the perfect line needs ' + reference.time.toFixed(2) +
    ' s at ' + reference.speed.toFixed(0) + ' km/h')
})

// "Show the time gap and one useful observation about the player's timing." and
// "Finish with an overlay comparing both lines, exit speed, elapsed time, medal and one
// actionable tip."
// A clean run with earlier gas is quicker and leaves faster than the perfect line, but the
// tip says WAIT LONGER BEFORE GAS, and following it makes both numbers worse.
test('the tip does not tell a player to wait with the gas when waiting is slower', async () => {
  const { replay, compare, reference } = await load()
  const [brake, turn, gas] = reference.inputs
  const misled = []
  for (let earlier = 24; earlier <= 60; earlier += 6) {
    const run = replay([brake, turn, gas - earlier])
    const waited = replay([brake, turn, gas - earlier + 12])
    const cleanAndBetter = run.reason === 'finish' && run.offTime === 0 &&
      run.time < reference.time && run.speed > reference.speed
    const waitingHurts = waited.time > run.time && waited.speed < run.speed
    const { tip } = compare(run, reference)
    if (cleanAndBetter && waitingHurts && /WAIT/.test(tip)) {
      misled.push(run.time.toFixed(2) + ' s at ' + run.speed.toFixed(0) + ' km/h: ' + tip)
    }
  }
  assert.deepEqual(misled, [])
})

// "Starting the program opens a playable 90-degree corner within a few seconds, with no
// configuration." and "The automatic start prints the address and serves without opening
// anything."
// Starting it again while an earlier start is still running (the browser tab was closed, the
// server was not) stops with an EADDRINUSE error and never offers the game.
test('starting the program again while it is already running still offers the game', { timeout: 20000 }, async () => {
  const main = fileURLToPath(new URL('../src/main.js', import.meta.url))
  const children = []
  // Resolves once the program prints its address, or once it has ended.
  function launch() {
    const child = spawn(process.execPath, [main, '--no-open'], { windowsHide: true })
    const closed = new Promise(resolve => child.on('close', resolve))
    children.push({ child, closed })
    return new Promise((resolve, reject) => {
      let out = '', err = ''
      child.on('error', reject)
      child.stderr.on('data', data => { err += data })
      child.stdout.on('data', data => {
        out += data
        if (/http:\/\/\S+/.test(out)) resolve({ out, err })
      })
      closed.then(() => resolve({ out, err }))
    })
  }
  try {
    await launch()
    const second = await launch()
    assert.match(second.out, /http:\/\/\S+/, 'second start only said: ' + second.err.trim())
  } finally {
    for (const { child } of children) child.kill()
    await Promise.all(children.map(({ closed }) => closed))
  }
})

// "Late braking produces a visibly wider line than a clean run, while excessive braking
// loses time."
// Holds: every extra delay runs wider and every longer brake is slower.
test('later braking always runs wider and longer braking is always slower', async () => {
  const { replay, reference } = await load()
  const [brake, turn, gas] = reference.inputs
  let wide = reference.peakWide, time = reference.time
  for (let delay = 6; delay <= 36; delay += 6) {
    const late = replay([brake + delay, turn, gas])
    assert.ok(late.peakWide > wide)
    wide = late.peakWide
    const excess = replay([brake, turn + delay, gas])
    assert.ok(excess.time > time)
    time = excess.time
  }
  assert.ok(wide > reference.peakWide + 10)
})

// "The same three input timings produce the same result at simulated display rates of 30,
// 60 and 120 frames per second."
// Holds, also with a clock that does not start at zero and inputs that fall between frames.
test('the display rate does not change the result with a late, fractional clock', async () => {
  const { Run, reference, HZ } = await load()
  const origin = 987654.321
  function play(fps) {
    const run = new Run(origin)
    const keys = reference.inputs.map((tick, i) =>
      [origin + (tick + 0.4) * 1000 / HZ, ['down', 'up', 'down'][i]])
    for (let frame = 1; frame <= 16 * fps; frame++) {
      const now = origin + frame * 1000 / fps
      while (keys.length && keys[0][0] <= now) run.input(...keys.shift())
      run.advance(now)
    }
    return run.car.result
  }
  const baseline = play(120)
  assert.deepEqual(baseline.inputs, reference.inputs)
  assert.equal(baseline.time, reference.time)
  for (const fps of [30, 60]) assert.deepEqual(play(fps), baseline)
})
