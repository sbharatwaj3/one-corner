import { HZ, replay, tyreLimit } from './simulation.js'

// A tap latches the throttle. Require half a second of powered driving
// before the interpolated finish, then rank eligible runs by time alone.
function poweredExit(run) {
  return run.inputs.length === 3 && run.time - run.inputs[2] / HZ >= 0.5
}

function cleanFinish(run) {
  return run.reason === 'finish' && run.offTime === 0
}

// Search a usable line with enough shoulder clearance for the whole car.
// The grid is in simulation ticks. Refine near the quickest clean candidate.
export function findReference() {
  let best
  const clearanceLimit = tyreLimit - 1
  function search(center, stride, range) {
    for (let i = -range; i <= range; i++) {
      const brake = center[0] + i * stride
      for (let j = -range; j <= range; j++) {
        const turn = center[1] + j * stride
        if (turn <= brake) continue
        for (let k = -range; k <= range; k++) {
          const gas = center[2] + k * 3 * stride
          const run = replay([brake, turn, gas])
          if (!cleanFinish(run) || !poweredExit(run) ||
              Math.max(run.peakWide, run.peakInside) > clearanceLimit) continue
          if (!best || run.time < best.time) best = run
        }
      }
    }
  }
  search([336, 396, 960], 12, 4)
  if (!best) throw new Error('No clean line found')
  search(best.inputs, 3, 3)
  search(best.inputs, 1, 2)
  const trace = []
  return { ...replay(best.inputs, trace), trace }
}

export function compare(run, reference) {
  const gap = run.time - reference.time
  const medal = !cleanFinish(run) || !poweredExit(run) ? null :
    gap <= 0.2 ? 'GOLD' : gap <= 0.65 ? 'SILVER' : gap <= 1.25 ? 'BRONZE' : null
  return { gap, medal, tip: advice(run, reference) }
}

function advice(run, reference) {
  if (!run.inputs.length) return 'HOLD TO BRAKE AT THE 60'
  if (run.inputs.length === 1) return 'RELEASE TO START TURNING'
  if (run.inputs.length === 2 && run.reason === 'finish') return 'TAP FOR GAS AFTER APEX'
  if (cleanFinish(run) && !poweredExit(run)) return 'GET ON THE GAS SOONER'
  if (run.peakInside > tyreLimit) return 'TURN IN A LITTLE LATER'
  const [brake, turn, gas] = run.inputs.map((tick, i) => (tick - reference.inputs[i]) / HZ)
  if (brake > 0.15) return 'BRAKE EARLIER AT THE 60'
  if (turn < -0.14) return 'HOLD THE BRAKE LONGER'
  if (turn > 0.14) return 'RELEASE THE BRAKE SOONER'
  if (brake < -0.15) return 'START BRAKING LATER'
  if (gas === undefined) return 'TAP FOR GAS AFTER APEX'
  if (gas < -0.18) return cleanFinish(run) ? 'KEEP THAT EARLY GAS' : 'WAIT LONGER BEFORE GAS'
  if (gas > 0.18) return 'GET ON THE GAS SOONER'
  if (!cleanFinish(run)) return 'BRAKE A LITTLE EARLIER'
  return 'ALL THREE CUES ON TIME'
}
