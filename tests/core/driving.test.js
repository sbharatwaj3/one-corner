import test from 'node:test'
import assert from 'node:assert/strict'
import { replay, HZ, DT, road, course } from '../../src/simulation.js'
import { findReference, compare } from '../../src/reference.js'
import { Run } from '../../src/run.js'

const ref = findReference()
const [brake, turn, gas] = ref.inputs

test('the reference crosses the finish cleanly in 9–11 seconds and replays for Perfect', () => {
  assert.equal(HZ, 120)
  const run = new Run(0)
  run.input(brake * 1000/HZ, 'down')
  run.input(turn * 1000/HZ, 'up')
  run.input(gas * 1000/HZ, 'down')
  run.advance(15000)
  const { car } = run
  assert.equal(car.result.reason, 'finish')
  assert.ok(car.y >= course.finish && car.y < course.finish + car.speed*DT)
  assert.ok(Math.abs(road(car.x,car.y).offset) < course.halfWidth)
  assert.equal(car.offTime, 0)
  assert.ok(ref.time >= 9 && ref.time <= 11)
  assert.ok(Math.abs(car.result.time-ref.time) <= DT)
  assert.equal(compare(car.result,ref).medal,'PERFECT')
})

test('a late brake understeers, extra braking costs time even with a fast exit', () => {
  const late = replay([brake+48,turn,gas])
  assert.ok(late.peakWide > ref.peakWide + 10)
  assert.ok(late.offTime > 0)
  assert.equal(compare(late,ref).medal,null)
  const excess = replay([brake,turn+60,gas])
  assert.equal(excess.reason,'finish')
  assert.ok(excess.time > ref.time + 0.5)
  assert.ok(excess.speed > ref.speed)
  assert.notEqual(compare(excess,ref).medal,'GOLD')
})

test('early and late release change the line, and early gas pushes the car wide', () => {
  const early = replay([brake,turn-48,gas])
  const late = replay([brake,turn+72,gas])
  assert.ok(early.peakWide > late.peakWide + 10)
  assert.ok(late.peakInside < ref.peakInside - 4)
  const premature = replay([brake,turn,gas-240])
  assert.ok(premature.peakWide > ref.peakWide + 8)
  assert.ok(premature.offTime > 0)
  assert.equal(compare(premature,ref).medal,null)
})

test('missed inputs and extreme timings always resolve without shortcut medals', () => {
  for (const inputs of [[],[brake],[brake,turn],[0,1,2],[540,610,1000],[0,470]]) {
    const run = replay(inputs)
    assert.ok(run.time > 0 && run.time <= 15)
    const info = compare(run,ref)
    assert.equal(info.medal,null)
    assert.ok(info.tip.length>0)
  }
  assert.equal(replay([brake]).reason,'stopped')
  assert.equal(replay([brake,turn]).reason,'finish')
})

test('render cadence does not change inputs between frames, trace or finish', () => {
  function play(fps) {
    const run = new Run(0)
    const keys = [[2647,'down'],[3294,'up'],[8893,'down']]
    for(let f=1; f<=15*fps; f++) {
      const now = f*1000/fps
      while (keys.length && keys[0][0]<=now) run.input(...keys.shift())
      run.advance(now)
    }
    return run
  }
  const baseline = play(120)
  assert.equal(baseline.car.result.reason,'finish')
  assert.deepEqual(baseline.car.inputs,[317,395,1067])
  for (const fps of [30,60]) assert.deepEqual(play(fps),baseline)
})
