import { HZ, replay } from './simulation.js'

// Search a usable line with enough shoulder clearance for the whole car.
// The grid is in simulation ticks. Refine near the quickest clean candidate.
export function findReference() {
  let best
  function search(center, stride, range) {
    for (let i = -range; i <= range; i++) {
      const brake = center[0] + i * stride
      for (let j = -range; j <= range; j++) {
        const turn = center[1] + j * stride
        if (turn - brake < 0.6 * HZ) continue
        for (let k = -range; k <= range; k++) {
          const gas = center[2] + k * 3 * stride
          const run = replay([brake, turn, gas])
          if (run.reason !== 'finish' || run.inputs.length < 3 ||
              run.peakWide > 11 || run.peakInside > 12) continue
          if (!best || run.time < best.time) best = run
        }
      }
    }
  }
  search([336, 456, 960], 18, 4)
  if (!best) throw new Error('No clean line found')
  search(best.inputs, 4, 3)
  const trace = []
  return { ...replay(best.inputs, trace), trace }
}

export function compare(run, reference) {
  const gap = run.time - reference.time
  const complete = run.reason === 'finish' && run.inputs.length === 3
  const medal = !complete || run.offTime > 0 ? null :
    gap <= 0.2 ? 'GOLD' : gap <= 0.65 ? 'SILVER' : gap <= 1.25 ? 'BRONZE' : null
  return { gap, medal, tip: advice(run, reference) }
}

function advice(run, reference) {
  if (!run.inputs.length) return 'HOLD TO BRAKE AT THE 60'
  if (run.inputs.length === 1) return 'RELEASE TO START TURNING'
  if (run.inputs.length === 2 && run.reason === 'finish') return 'TAP FOR GAS AFTER APEX'
  if (run.peakInside > 14) return 'TURN IN A LITTLE LATER'
  const [brake, turn, gas] = run.inputs.map((tick, i) => (tick - reference.inputs[i]) / HZ)
  if (brake > 0.15) return 'BRAKE EARLIER AT THE 60'
  if (turn < -0.14) return 'HOLD THE BRAKE LONGER'
  if (turn > 0.14) return 'RELEASE THE BRAKE SOONER'
  if (brake < -0.15) return 'START BRAKING LATER'
  if (gas === undefined) return 'TAP FOR GAS AFTER APEX'
  if (gas < -0.18) return 'WAIT LONGER BEFORE GAS'
  if (gas > 0.18) return 'GET ON THE GAS SOONER'
  if (run.reason !== 'finish' || run.offTime > 0) return 'BRAKE A LITTLE EARLIER'
  return 'ALL THREE CUES ON TIME'
}
