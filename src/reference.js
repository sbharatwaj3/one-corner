import { HZ, replay, tyreLimit, course } from './simulation.js'

// A tap latches the throttle. Require half a second of powered driving
// before the interpolated finish, then rank eligible runs by time alone.
function poweredExit(run) {
  return run.inputs.length === 3 && run.inputs[1]>run.inputs[0] && run.time - run.inputs[2] / HZ >= 0.5
}

function cleanFinish(run) {
  return run.reason === 'finish' && run.offTime === 0
}

// Search a usable line with enough shoulder clearance for the whole car.
// The grid is in simulation ticks. Refine near the quickest clean candidate.
export function findReference(track=course) {
  let best
  const clearanceLimit = tyreLimit - 1
  function search(center, stride, range, gasStride=3*stride) {
    for (let i = -range; i <= range; i++) {
      const brake = center[0] + i * stride
      for (let j = -range; j <= range; j++) {
        const turn = center[1] + j * stride
        if (turn <= brake) continue
        for (let k = -range; k <= range; k++) {
          const gas = center[2] + k * gasStride
          const run = replay([brake, turn, gas],undefined,track)
          if (!cleanFinish(run) || !poweredExit(run) ||
              Math.max(run.peakWide, run.peakInside) > clearanceLimit) continue
          if (!best || run.time < best.time) best = run
        }
      }
    }
  }
  if(track===course) {
    search([336, 396, 960], 12, 4)
    if (!best) throw new Error('No clean line found')
    search(best.inputs, 3, 3)
    search(best.inputs, 1, 2)
  } else {
    // Seed a smaller grid near turn-in. Brake duration increases with
    // deflection and decreases with radius. Refine to a single tick.
    const turn=Math.round((track.approach-48)*HZ/32)
    const hold=Math.round(62+(track.degrees-90)*2-(track.radius-64)*0.65)
    const gas=Math.round(turn+(48+track.arc+track.exit-32)*HZ/(30-hold/16))
    search([turn-hold,turn,gas],16,1,65)
    if(!best) return null
    search(best.inputs,7,1,36)
    search(best.inputs,3,1,18)
    search(best.inputs,1,1,8)
  }
  const trace = []
  return { ...replay(best.inputs, trace,track), trace, track }
}

export function compare(run, reference) {
  const gap = run.time - reference.time
  // Match medal cutoffs to the hundredth-second gap shown on the result card.
  const displayedGap = Number(gap.toFixed(2))
  const medal = !cleanFinish(run) || !poweredExit(run) ? null :
    displayedGap <= 0.15 ? 'GOLD' : displayedGap <= 0.35 ? 'SILVER' : displayedGap <= 0.90 ? 'BRONZE' : null
  return { gap, medal, tip: advice(run, reference, displayedGap) }
}

function advice(run, reference, displayedGap) {
  if (!run.inputs.length) return 'HOLD TO BRAKE AT NOW'
  if (run.inputs[0]===run.inputs[1]) return 'HOLD THE BRAKE LONGER'
  if (run.inputs.length === 1) return 'RELEASE TO START TURNING'
  if (run.inputs.length === 2 && run.reason === 'finish') return 'TAP FOR GAS AFTER APEX'
  if (cleanFinish(run) && !poweredExit(run)) return 'GET ON THE GAS SOONER'
  if (run.peakInside > tyreLimit) return 'TURN IN A LITTLE LATER'
  const [brake, turn, gas] = run.inputs.map((tick, i) => (tick - reference.inputs[i]) / HZ)
  if (brake > 0.15) return 'BRAKE EARLIER AT NOW'
  if (turn < -0.14) return 'HOLD THE BRAKE LONGER'
  if (turn > 0.14) return 'RELEASE THE BRAKE SOONER'
  if (brake < -0.15) return 'START BRAKING LATER'
  if (gas === undefined) return 'TAP FOR GAS AFTER APEX'
  if (gas < -0.18) return cleanFinish(run) ? 'KEEP THAT EARLY GAS' : 'WAIT LONGER BEFORE GAS'
  if (gas > 0.18) return 'GET ON THE GAS SOONER'
  if (!cleanFinish(run)) return 'BRAKE A LITTLE EARLIER'
  if (displayedGap>0.15 && turn-brake>0.07) return 'BRAKE FOR LESS TIME'
  return 'ALL THREE CUES ON TIME'
}
