// Finds and solves three-corner runs for the later rounds in src/campaign.js.
//   node scripts/find-linked.mjs <CATCH+CATCH or -> <count> [first seed] [gold chance]
// Gold chance is how often one try by a good player, about 40 ms off on every
// input, should earn gold. Prints one JSON object for each run.
import { HZ, act, step, createCar, replay, tyreLimit, pointAt, toMap, corners, road } from '../src/simulation.js'
import { compare, cuesFor } from '../src/reference.js'
import { sequence, linkedTrack, lean } from '../src/daily.js'

const [kind='-',count='1',first='1',chance='0.3']=process.argv.slice(2)
const catches=kind==='-'?[]:kind.split('+')

function plan(pick) {
  return [0,1,2].map(i=>[pick(2)?1:-1,62+pick(35),46+pick(20),150+pick(20),i<2?72+pick(20):40+pick(12)])
}

// Roads must never touch, not even the parts before the start and after the
// finish that only the camera sees.
function crosses(track) {
  const roads=track.legs.map((leg,i)=>{
    const points=[]
    for(let s=i?-leg.approach:-leg.approach-170;s<corners(leg)+leg.exit+(i===2?170:0);s+=12) {
      const [x,y]=pointAt(leg,s,0)
      points.push([toMap(leg,x,leg.direction*y),s])
    }
    return points
  })
  // Neighbours meet at the line, so compare them only well away from it.
  return roads.some((a,i)=>roads.some((b,j)=>j>i && a.some(([[x,y],s])=>b.some(([[u,v],t])=>
    Math.hypot(x-u,y-v)<80 && !(j===i+1 && s>-40 && t<0)))))
}

const copy=car=>({...car,inputs:car.inputs.slice(),marks:car.marks.slice()})
// Drive one leg from a car at its line. Inputs are ticks after that line.
function leg(from,inputs) {
  const car=copy(from), start=car.tick, room=tyreLimit(from.track)-6
  let excess=0
  const margin=(car,from)=>{
    const {s,offset}=road(car.x,car.y,car.track)
    if(s>from) excess=Math.max(excess,Math.abs(offset)-room)
  }
  while(!car.result && car.leg===from.leg) {
    if(inputs[car.inputs.length]===car.tick-start) act(car,car.inputs.length===1?'up':'down')
    if(car.tick%4===0) margin(car,-60)
    step(car)
    if(car.offTime) return
  }
  if(car.result && car.result.reason!=='finish') return
  // It has to settle into the next straight without touching the grass.
  const after=copy(car)
  for(let n=0;n<1.5*HZ && !after.result;n++) {
    step(after)
    if(from.leg<2 && n%8===0) margin(after,-Infinity)
  }
  if(after.offTime) return
  const {time,speed}=(car.result?.legs ?? car.splits)[from.leg]
  // Speed over the line is worth time in the next corner.
  return {car,inputs,excess,cost:time-(from.leg<2?0.02*speed/3.6:0)+excess/5}
}
const moves=n=>[[n,0,0],[-n,0,0],[0,n,0],[0,-n,0],[n,n,0],[-n,-n,0],[n,-n,0],[-n,n,0],[0,0,2*n],[0,0,-2*n],[0,n,-2*n],[0,-n,2*n]]

// The quickest line that keeps six metres in hand, so a small slip costs time
// and not the whole run.
function safeLeg(from,track) {
  const middle=Math.round((track.approach-40)*HZ/from.speed)
  let best
  for(let turn=middle-10;turn<=middle+170;turn+=10) for(let hold=50;hold<=250;hold+=20) for(let wait=280;wait<=640;wait+=40) {
    const r=turn>hold+HZ*0.9 && leg(from,[turn-hold,turn,turn+wait])
    if(r && (!best || r.cost<best.cost)) best=r
  }
  if(!best) return
  for(const n of [8,4,2,1]) for(let moved=true;moved;) {
    moved=false
    for(const m of moves(n)) {
      const r=leg(from,best.inputs.map((t,i)=>t+m[i]))
      if(r && r.cost<best.cost) { best=r; moved=true }
    }
  }
  return best.excess<0.5?best:undefined
}

// Each leg's inputs count from its own line, so a change early in the run
// does not throw away the rest.
function whole(track,legs) {
  let car=createCar(track)
  for(const inputs of legs) {
    const r=leg(car,inputs)
    if(!r) return
    car=r.car
  }
  return car.result
}

function solve(seed) {
  const pick=sequence(seed), shape=plan(pick)
  const track=linkedTrack(shape,catches,'')
  if(crosses(track)) return
  let car=createCar(track)
  const safe=[]
  for(const part of track.legs) {
    const r=safeLeg(car,part)
    if(!r || r.inputs[1]-r.inputs[0]<0.35*HZ) return
    safe.push(r.inputs)
    car=r.car
  }
  // Now let every corner use all of the road, judged by the total time.
  let best=safe, time=whole(track,safe)?.time
  if(!time) return
  for(const n of [6,3,1]) for(let moved=true;moved;) {
    moved=false
    for(let k=0;k<3;k++) for(const m of moves(n)) {
      const legs=best.map((l,i)=>i===k?l.map((t,j)=>t+m[j]):l)
      const run=whole(track,legs)
      if(run && run.time<time-1e-9) { best=legs; time=run.time; moved=true }
    }
  }
  const middle=safe.map((l,i)=>lean(l,best[i],0.5)), cued=whole(track,middle)
  if(!cued || best.some(([b,t])=>t-b<0.25*HZ)) return
  const ref={...cued,track,best:whole(track,best)}
  const gold=quantile(ref,Number(chance))
  // Perfect has to be within reach of someone who follows the cues.
  if(!gold || cued.time-time>Math.min(gold,0.21) || replay([],undefined,track).reason!=='wide') return
  return {legs:shape,cues:cued.inputs,best:ref.best.inputs,gold:Math.round(gold*100)}
}

// A player reacts to the cues they see, each a little early or late.
function attempt(ref,normal,ms) {
  const car=createCar(ref.track), error=()=>Math.round(ms/1000*HZ*normal())
  let seen=-1,off
  while(!car.result) {
    const at=3*car.leg+car.inputs.length
    if(at!==seen) {
      seen=at
      off=error()
    }
    if(car.inputs.length<3 && car.tick>=cuesFor(car,ref)[car.inputs.length]+off) act(car,car.inputs.length===1?'up':'down')
    step(car)
  }
  return car.result
}
export function sample(ref,ms,runs,seed=4711) {
  const pick=sequence(seed)
  const normal=()=>Math.sqrt(-2*Math.log((pick(1e6)+1)/1e6))*Math.cos(2*Math.PI*pick(1e6)/1e6)
  return Array.from({length:runs},()=>attempt(ref,normal,ms))
}
// Reject runs that throw a good player off the road too often.
function quantile(ref,share) {
  const runs=sample(ref,40,200), clean=run=>run.reason==='finish' && !run.offTime
  if(runs.filter(run=>run.reason!=='finish').length>30 || runs.filter(clean).length<110) return 0
  const gaps=runs.map(run=>clean(run)?compare(run,ref).gap:Infinity).sort((a,b)=>a-b)
  return Math.min(0.8,gaps[Math.floor(share*200)])
}

if(process.argv[1]?.endsWith('find-linked.mjs')) {
  let found=0
  for(let seed=Number(first);found<Number(count);seed++) {
    const run=solve(seed)
    if(!run) continue
    found++
    console.log(JSON.stringify({seed,...run}))
  }
}
