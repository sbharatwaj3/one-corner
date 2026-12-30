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
  const clearanceLimit = tyreLimit(track) - 1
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

function clean(ticks,track) {
  const [brake,turn,gas]=ticks
  if(brake<0 || turn<=brake || gas<=turn) return
  const run=replay(ticks,undefined,track,true)
  return run && cleanFinish(run) && poweredExit(run) ? run : undefined
}

function climb(from,track,strides,usable) {
  let best=from
  for(const n of strides) for(let moved=true;moved;) {
    moved=false
    const [brake,turn,gas]=best.inputs
    for(const [i,j,k] of [[n,0,0],[-n,0,0],[0,n,0],[0,-n,0],[n,n,0],[-n,-n,0],[n,-n,0],[-n,n,0],
      [0,0,2*n],[0,0,-2*n],[0,n,-2*n],[0,-n,2*n]]) {
      const run=clean([brake+i,turn+j,gas+k],track)
      if(run && run.time<best.time && usable(run)) { best=run; moved=true }
    }
  }
  return best
}

// The cues follow a line with room to spare. The very best line uses all
// of the road, so a Perfect means going beyond the cues.
export function polish(ref) {
  const {track}=ref
  const {inputs,time,speed}=climb(ref,track,[6,3,1],()=>true)
  const trace=[]
  replay(inputs,trace,track)
  return {...ref,best:{inputs,time,speed,trace}}
}

// Search corner sequences and hazards, where no formula predicts the hold.
export function searchLine(track) {
  const room=tyreLimit(track)-1
  const roomy=run=>Math.max(run.peakWide,run.peakInside)<=room
  const middle=Math.round((track.approach-40)*HZ/32)
  let safe
  for(let turn=middle-40;turn<=middle+80;turn+=16) for(let hold=40;hold<=200;hold+=20)
    for(const wait of [140,260,400,560]) {
      const run=clean([turn-hold,turn,turn+wait],track)
      if(run && roomy(run) && (!safe || run.time<safe.time)) safe=run
    }
  // Nothing worth refining if the corner hardly needs the brakes.
  if(!safe || safe.inputs[1]-safe.inputs[0]<0.3*HZ) return null
  safe=climb(safe,track,[8,4,2,1],roomy)
  const trace=[]
  return polish({...replay(safe.inputs,trace,track),trace,track})
}

export function signed(gap) {
  const n=Number(gap.toFixed(2)) || 0
  return (n>=0?'+':'')+n.toFixed(2)
}

export const medals={PERFECT:0.02,GOLD:0.20,SILVER:0.40,BRONZE:0.95}
// A brief slide onto the grass still finishes. It can never be gold.
export const slide=0.6

export function compare(run, reference) {
  const ideal=reference.best ?? reference
  // Compare the two times the way the result card shows them.
  const hundredths=n=>Math.round(Number(n.toFixed(2))*100)
  const gap=(hundredths(run.time)-hundredths(ideal.time))/100
  const gold=reference.gold ?? medals.GOLD
  const tidy=run.offTime===0
  const medal = run.reason!=='finish' || run.offTime>slide || !poweredExit(run) ? null :
    tidy && gap <= medals.PERFECT ? 'PERFECT' : tidy && gap <= gold ? 'GOLD' :
    gap <= medals.SILVER ? 'SILVER' : gap <= medals.BRONZE ? 'BRONZE' : null
  return { gap, medal, get tip() { return advice(run, reference, medal) } }
}

function advice(run, reference, medal) {
  if (!run.inputs.length) return 'HOLD TO BRAKE AT NOW'
  if (run.inputs[0]===run.inputs[1]) return 'HOLD THE BRAKE LONGER'
  if (run.inputs.length === 1) return 'RELEASE TO START TURNING'
  if (run.inputs.length === 2 && run.reason === 'finish') return 'TAP FOR GAS AFTER APEX'
  if (cleanFinish(run) && !poweredExit(run)) return 'GET ON THE GAS SOONER'
  if (medal==='PERFECT') return 'THAT WAS THE LINE'
  if (cleanFinish(run)) return gain(run, reference)
  if (run.reason==='finish') return 'STAY ON THE ROAD FOR GOLD'
  if (run.peakInside > tyreLimit(reference.track)) return 'TURN IN A LITTLE LATER'
  const [brake, turn, gas] = run.inputs.map((tick, i) => (tick - reference.inputs[i]) / HZ)
  if (brake > 0.05) return 'BRAKE '+brake.toFixed(2)+' S EARLIER'
  if (turn < -0.05) return 'HOLD ON '+(-turn).toFixed(2)+' S LONGER'
  if (turn > 0.14) return 'RELEASE '+turn.toFixed(2)+' S SOONER'
  if (gas < -0.05) return 'WAIT '+(-gas).toFixed(2)+' S FOR GAS'
  return 'BRAKE A LITTLE EARLIER'
}

// Try moving one input, or the whole braking zone, onto the best line.
// Name the single change that would have saved the most time.
function gain(run, reference) {
  const {inputs}=reference.best ?? reference
  const [b,t,g]=run.inputs
  const [db,dt,dg]=inputs.map((tick,i)=>tick-run.inputs[i])
  const choices=[
    [[b+db,t,g],db,'BRAKE','LATER','EARLIER'],
    [[b,t+dt,g],dt,'RELEASE','LATER','SOONER'],
    [[b,t,g+dg],dg,'GAS','LATER','SOONER'],
    [[b+db,t+db,g],db,'BRAKE ZONE','LATER','SOONER']
  ]
  let best=run.time-0.005,tip='SO CLOSE. ONCE MORE'
  for(const [ticks,shift,name,later,sooner] of choices) {
    const next=clean(ticks,reference.track)
    if(!shift || !next || next.time>=best) continue
    best=next.time
    tip=name+' '+Math.max(0.01,Math.abs(shift)/HZ).toFixed(2)+' S '+(shift>0?later:sooner)
  }
  return tip
}
