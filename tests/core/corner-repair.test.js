import test from 'node:test'
import assert from 'node:assert/strict'
import { findReference, compare } from '../../src/reference.js'
import { HZ, replay } from '../../src/simulation.js'

const reference = findReference()
const [brake, turn, gas] = reference.inputs

test('the throttle must power the exit for half a second, even on a fast line', () => {
  for (const release of [turn, turn + 12, turn + 36]) {
    const coast = replay([brake, release])
    assert.equal(coast.reason, 'finish')
    assert.equal(coast.offTime, 0)
    const crossing = Math.ceil(coast.time * HZ)
    for (const lead of [1, 6, 24, 48, 60, 72, 90]) {
      const tap = crossing - lead
      const run = replay([brake, release, tap])
      assert.equal(run.offTime, 0)
      assert.ok(run.time < reference.time + 1.25)
      const { medal, tip } = compare(run, reference)
      if (run.time - tap / HZ < 0.5) {
        assert.equal(medal, null)
        assert.match(tip, /GAS SOONER/)
      } else assert.ok(medal)
    }
  }
})

test('short brake holds and earlier clean exits stay within gold of the target', () => {
  for (let start = 294; start <= 324; start += 3) {
    for (let hold = 42; hold <= 72; hold += 3) {
      for (let tap = 960; tap <= 1068; tap += 12) {
        const run = replay([start, start + hold, tap])
        if (run.reason === 'finish' && run.offTime === 0) {
          assert.ok(reference.time - run.time <= 0.2, run.inputs.join(','))
        }
      }
    }
  }
})

test('advice names the change that saves time, and warns about gas that runs wide', () => {
  const early = replay([brake, turn, gas - 24])
  assert.equal(early.offTime, 0)
  assert.ok(early.time < reference.time && early.speed > reference.speed)
  assert.equal(compare(early, reference).medal, 'PERFECT')
  const slow = replay([brake, turn, gas + 60])
  assert.match(compare(slow, reference).tip, /^GAS 0\.50 S SOONER$/)
  const wide = replay([brake, turn, gas - HZ])
  assert.ok(wide.offTime > 0)
  assert.match(compare(wide, reference).tip, /WAIT/)
})

test('late braking shows progressively wider paths even beyond the road edge', () => {
  let previous = reference.peakWide
  for (let delay = 6; delay <= 48; delay += 3) {
    const run = replay([brake + delay, turn, gas])
    assert.ok(run.peakWide > previous, 'brake delay ' + delay)
    previous = run.peakWide
  }
})
