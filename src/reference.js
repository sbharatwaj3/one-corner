import { HZ, replay, tyreLimit, course } from './simulation.js'

export const legCount=track=>track.legs?.length ?? 1

// A tap latches the throttle. Require half a second of powered driving
// before the interpolated finish, then rank eligible runs by time alone.
function poweredExit(run) {
  // Linked corners only need every input. Coasting there costs far too much.
  if(run.legs) return run.legs.every(leg=>leg.inputs.length===3)
  return run.inputs.length === 3 && run.inputs[1]>run.inputs[0] && run.time - run.inputs[2] / HZ >= 0.5
}

function cleanFinish(run) {
  return run.reason === 'finish' && run.offTime === 0
}

// Pine Pass never changes. Replay the solved lesson once instead of
// searching over a thousand lines before the first menu can appear.
export function lessonReference() {
  const trace=[]
  return {...replay([313,373,1008],trace,course),trace,track:course}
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

// PERFECT worked at 0.03 until a practised player hit it most Mondays. Old saves keep their medal.
export const medals={PERFECT:0.01,GOLD:0.20,SILVER:0.40,BRONZE:0.95}
// Three corners add up three sets of small mistakes.
const linked={PERFECT:0.10,GOLD:0.45,SILVER:1.00,BRONZE:3.00}
export function cutoffs({track,gold}) {
  const all=track?.legs?linked:medals
  return {...all,GOLD:gold ?? all.GOLD}
}

// When to brake, release and tap in the corner the car is in now. The first
// corner always starts the same way. Later ones depend on the speed you carried
// in, so their cues follow the car: arrive slower and the brakes come later.
export function cuesFor(car, reference) {
  const from=3*car.leg, plan=reference.inputs.slice(from,from+3)
  if(!car.leg) return plan
  const {tick,x,speed:v,inputs}=car
  const brakes=car.track.wet?6.4:7.5
  const [[brakeX,v0],[turnX]]=reference.legs[car.leg].marks
  const room=brakeX+(v0*v0-v*v)/(2*brakes)-x
  const brake=inputs[0] ?? tick+Math.round(room/Math.max(v,5)*HZ)
  // Time to the turn-in point with the brakes on, or since passing it.
  const ahead=turnX-x
  const wait=ahead>0?(v-Math.sqrt(Math.max(0,v*v-2*brakes*ahead)))/brakes:ahead/Math.max(v,5)
  const turn=inputs[1] ?? (inputs.length?tick+Math.round(wait*HZ):brake+plan[1]-plan[0])
  return [brake,turn,inputs[2] ?? turn+plan[2]-plan[1]]
}

// How well an input was timed, in seconds from its cue.
export const spotOn=0.04
export function timed(off) {
  return Math.abs(off)<=spotOn?'SPOT ON':Math.abs(off)<=0.1?'GOOD':
    (off<0?'EARLY ':'LATE ')+Math.abs(off).toFixed(2)
}

// How far behind the perfect run each corner put you.
export function splitGaps(run, {best}) {
  const took=(legs,i)=>legs[i].time-(legs[i-1]?.time ?? 0)
  return run.legs.map((_,i)=>took(run.legs,i)-took(best.legs,i))
}
// A brief slide onto the grass still finishes. It can never be gold.
export const slide=0.6

export function compare(run, reference) {
  const ideal=reference.best ?? reference
  // Compare the two times the way the result card shows them.
  const hundredths=n=>Math.round(Number(n.toFixed(2))*100)
  const gap=(hundredths(run.time)-hundredths(ideal.time))/100
  const cut=cutoffs(reference)
  const tidy=run.offTime===0
  const medal = run.reason!=='finish' || run.offTime>slide || !poweredExit(run) ? null :
    tidy && gap <= cut.PERFECT ? 'PERFECT' : tidy && gap <= cut.GOLD ? 'GOLD' :
    gap <= cut.SILVER ? 'SILVER' : gap <= cut.BRONZE ? 'BRONZE' : null
  return { gap, medal, get tip() { return (run.legs?coach:advice)(run, reference, medal) } }
}

// Name the corner that ended a linked run, or the one that cost the most.
function coach(run, reference, medal) {
  if(medal==='PERFECT') return 'THAT WAS THE LINE'
  const {legs}=run, last=legs.length-1
  if(run.reason==='finish') {
    const lazy=legs.findIndex(leg=>leg.inputs.length<3)
    if(lazy>=0) return 'CORNER '+(lazy+1)+' NEEDS GAS'
    if(run.offTime) return 'STAY ON THE ROAD FOR GOLD'
    const gaps=splitGaps(run,reference), worst=gaps.indexOf(Math.max(...gaps))
    return 'CORNER '+(worst+1)+' COST '+Math.max(0.01,gaps[worst]).toFixed(2)+' S'
  }
  // Compare where each input came, allowing for a different arrival speed.
  const [brake,turn]=legs[last].marks, [plannedBrake,plannedTurn]=reference.legs[last].marks
  const brakes=reference.track.wet?6.4:7.5
  const late=brake && brake[0]-plannedBrake[0]-(plannedBrake[1]**2-brake[1]**2)/(2*brakes)
  const fix=!brake || late>1.5?'BRAKE EARLIER':!turn?'RELEASE TO TURN':
    run.peakInside>tyreLimit(reference.track)?'TURN IN LATER':turn[1]>plannedTurn[1]+0.4?'HOLD LONGER':
    turn[0]>plannedTurn[0]+4?'RELEASE SOONER':'WAIT FOR GAS'
  return 'CORNER '+(last+1)+' '+fix
}

function advice(run, reference, medal) {
  if (!run.inputs.length) return ['BRAKE AT THE RED LINE','BRAKE AS THE BAR FILLS','HOLD TO BRAKE AT NOW'][reference.help ?? 2]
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
