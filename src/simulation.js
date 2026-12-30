export const HZ = 120
export const DT = 1 / HZ
// Work in a left-hand frame for distances. Mirror world Y and yaw for rights.
// A second corner {link,degrees,radius,turn} turns the same way (1) or back (-1).
// Bumps [from,to] are distances before turn-in. A sharp car pulls harder,
// tops out higher and slows more off the throttle, so late gas costs time. The first calendar and
// the lesson keep the gentler car they were solved with.
export function makeCourse({name='PINE PASS', direction=1, degrees=90, radius=64, approach=149, exit=34,
  second, wet, bumps, kerb, halfWidth=18, sharp}={}) {
  const start=32, bend=start+approach
  const angle=degrees*Math.PI/180
  const cos=degrees===90?0:Math.cos(angle), sin=Math.sin(angle)
  const arc=radius*angle
  const one={name,direction,degrees,radius,approach,exit,start,bend,angle,cos,sin,arc,
    halfWidth, finishX:bend+radius*sin+exit*cos, finish:radius*(1-cos)+exit*sin}
  if(wet) one.wet=true
  if(kerb) one.kerb=true
  if(bumps) one.bumps=bumps
  if(sharp) one.sharp=true
  if(!second) return Object.freeze(one)
  const next={...second,angle:second.degrees*Math.PI/180}
  next.arc=next.radius*next.angle
  const out=angle+next.turn*next.angle
  Object.assign(one,{second:next,cos:Math.cos(out),sin:Math.sin(out),cos1:cos,sin1:sin})
  // Keep where each piece starts. The simulation looks these up every step.
  one.joints=[arc,arc+next.link,corners(one)].map(s=>pointAt(one,s,0))
  const [x,y]=pointAt(one,corners(one)+exit,0)
  return Object.freeze({...one,finishX:x,finish:y})
}

// Several corners in one run. Each leg is a course of its own, placed where the
// one before it ends: [x, y, heading] of its rolling start on the shared map.
export function chain(parts,shared) {
  let place=[32,0,0]
  const legs=parts.map(part=>{
    const leg=Object.freeze({...makeCourse({...shared,...part}),place})
    place=[...toMap(leg,leg.finishX,leg.direction*leg.finish),
      place[2]+leg.direction*Math.atan2(leg.sin,leg.cos)]
    return leg
  })
  return Object.freeze({...legs[0],legs})
}

// Between a leg's own frame and the shared map. A lone corner is its own map.
export function toMap({place,start},x,y) {
  if(!place) return [x,y]
  const [px,py,a]=place, cos=Math.cos(a), sin=Math.sin(a)
  return [px+(x-start)*cos-y*sin,py+(x-start)*sin+y*cos]
}
export function fromMap({place,start},x,y) {
  if(!place) return [x,y]
  const [px,py,a]=place, cos=Math.cos(a), sin=Math.sin(a)
  return [start+(x-px)*cos+(y-py)*sin,(y-py)*cos-(x-px)*sin]
}
export function onMap(car) {
  const {place}=car.track
  if(!place) return car
  const [x,y]=toMap(car.track,car.x,car.y)
  return {...car,x,y,heading:car.heading+place[2]}
}

// Distance from turn-in to the start of the exit straight.
export function corners({arc,second}) {
  return second?arc+second.link+second.arc:arc
}

// A point in the left-hand frame, offset to the right of the centre line.
export function pointAt(track,s,offset) {
  const {bend,radius,arc,angle,second}=track
  let x=bend,y=0,a=0
  function forward(d) { x+=d*Math.cos(a); y+=d*Math.sin(a) }
  function around(r,d,turn) {
    const next=a+turn*d/r
    x+=turn*r*(Math.sin(next)-Math.sin(a))
    y+=turn*r*(Math.cos(a)-Math.cos(next))
    a=next
  }
  if(s<=0) forward(s)
  else {
    around(radius,Math.min(s,arc),1)
    s-=arc
    if(second && s>0) {
      forward(Math.min(s,second.link))
      s-=second.link
      if(s>0) {
        around(second.radius,Math.min(s,second.arc),second.turn)
        s-=second.arc
      }
    }
    if(s>0) forward(s)
  }
  return [x+offset*Math.sin(a),y-offset*Math.cos(a),a]
}

// Which side of the centre line is outside: 1 for right, -1 for left.
export function outside({arc,second},s) {
  return second && second.turn<0 && s>arc+second.link/2 ? -1 : 1
}
export const course = makeCourse()
// Allow for tyre width at the paint.
export const tyreLimit = track => track.halfWidth - 4
// Leave enough runoff outside the bend for understeer to play out.
const runoff = 27
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

// World axes point right and up. Distance along the arc starts at turn-in.
export function road(x, y, track=course) {
  const {bend,radius,arc,sin,cos,direction}=track
  y*=direction
  if(track.second) return nearest(x,y,track)
  const dx=x-bend, dy=y-radius
  const along=dx*cos+dy*sin
  if (dx <= 0 && (along<=0 || -dx>along)) return { s: dx, offset: -y }
  if (along>=0) return { s: arc+along, offset: dx*sin-dy*cos-radius }
  return {
    s: radius * Math.atan2(x - bend, radius - y),
    offset: Math.hypot(x - bend, radius - y) - radius
  }
}

// Project onto each piece of a two-corner sequence and keep the closest.
function nearest(x,y,track) {
  const {bend,radius,arc,angle,second,exit,joints}=track
  let s=x-bend, offset=-y
  if(s>0) { s=0; offset=Infinity }
  function keep(at,side) {
    if(Math.abs(side)<Math.abs(offset)) { s=at; offset=side }
  }
  function straight([px,py,a],from,length) {
    const dx=x-px,dy=y-py,along=dx*Math.cos(a)+dy*Math.sin(a)
    if(along>=0 && along<=length) keep(from+along,dx*Math.sin(a)-dy*Math.cos(a))
  }
  function bow([px,py,a],from,r,span,turn) {
    const dx=x-(px-turn*r*Math.sin(a)), dy=y-(py+turn*r*Math.cos(a))
    const turned=turn*(Math.atan2(turn*dx,-turn*dy)-a)
    const theta=Math.atan2(Math.sin(turned),Math.cos(turned))
    if(theta>=0 && theta<=span) keep(from+r*theta,turn*(Math.hypot(dx,dy)-r))
  }
  bow([bend,0,0],0,radius,angle,1)
  straight(joints[0],arc,second.link)
  bow(joints[1],arc+second.link,second.radius,second.angle,second.turn)
  straight(joints[2],corners(track),exit+400)
  // Deep inside a bend no piece may face the point. Fall back to the approach.
  if(offset===Infinity) { s=0; offset=400 }
  return {s,offset}
}

export function createCar(track=course) {
  return {
    track: track.legs?.[0] ?? track, legs: track.legs, leg: 0, splits: [],
    tick: 0, x: track.start, y: -5*track.direction, heading: 0, speed: 32, load: 0,
    inputs: [], marks: [], offTime: 0, peakWide: 0, peakInside: 0, result: null,
    slip: 0, curb: false, dirt: false
  }
}

export function act(car, action) {
  if (car.result || action !== ['down', 'up', 'down'][car.inputs.length]) return false
  if (action === 'up') car.turnX = car.x
  car.inputs.push(car.tick)
  car.marks.push([car.x,car.speed])
  return true
}

function steering(car, s) {
  const {bend,radius,arc,sin,cos,direction}=car.track
  // Pursue the inside of the bend, then open the line towards the exit.
  const ahead = 39
  const target = clamp(s + ahead, 26, arc)
  const angle = target / radius
  // A later turn-in leaves less room to cut toward the kerb.
  const entry = clamp((car.turnX - (bend - 39)) * 0.65, -9, 11)
  const k = car.track.halfWidth/18
  const aimRadius = radius + k*(3 - (13 - entry) * Math.sin(Math.PI*target/arc))
  if(car.track.second) return follow(car,s,entry,k)
  const beyond=Math.max(0,s+ahead-arc)
  const dx = bend + aimRadius * Math.sin(angle) + beyond*cos - car.x
  const dy = direction*(radius - aimRadius * Math.cos(angle) + beyond*sin) - car.y
  const angleError = Math.atan2(dy, dx) - car.heading
  return 2 * Math.sin(angleError) / Math.max(10, Math.hypot(dx, dy))
}

// The same pursuit through two corners: apex, cross the road, apex again.
function follow(car,s,entry,k) {
  const {arc,second,direction}=car.track
  const {link,turn}=second
  const target=Math.max(s+28,20)
  const u=(target-arc-link)/second.arc
  const line=target<=arc ? 3-(13-entry)*Math.sin(Math.PI*target/arc) :
    u<0 ? 3+(turn*3-3)*(target-arc)/link :
    turn*(3-(u<1?11*Math.sin(Math.PI*u):0))
  const [x,y]=pointAt(car.track,target,k*line)
  const dx=x-car.x, dy=direction*y-car.y
  return 2*Math.sin(Math.atan2(dy,dx)-car.heading)/Math.max(10,Math.hypot(dx,dy))
}

// Later legs arrive at any angle. Settle into the lane before the brakes.
function settle({x,y,heading,track}) {
  const dx=39, dy=-5*track.direction-y
  return 2*Math.sin(Math.atan2(dy,dx)-heading)/Math.hypot(dx,dy)
}

const split=(car,time)=>({time,tick:car.tick,speed:car.speed*3.6,inputs:car.inputs,marks:car.marks})

// Carry position, angle and speed over the line into the next corner.
function handover(car, time) {
  const next=car.legs[car.leg+1]
  car.splits=[...car.splits,split(car,time)]
  const [x,y]=toMap(car.track,car.x,car.y)
  car.heading+=car.track.place[2]-next.place[2]
  ;[car.x,car.y]=fromMap(next,x,y)
  car.track=next
  car.leg++
  car.inputs=[]
  car.marks=[]
  car.peakWide=car.peakInside=0
}

function end(car, reason, time = car.tick * DT) {
  car.result = {
    reason, time, speed: car.speed * 3.6, inputs: [...car.splits,car].flatMap(leg=>leg.inputs),
    offTime: car.offTime, peakWide: car.peakWide, peakInside: car.peakInside
  }
  if(car.legs) car.result.legs=[...car.splits,split(car,time)]
}

export function step(car) {
  if (car.result) return
  const phase = car.inputs.length
  const braking = phase === 1
  const gas = phase === 3
  const {track}=car
  const {exit,sin,cos,direction,wet,bumps,kerb,halfWidth}=track
  const arc=corners(track)
  const at = road(car.x, car.y,track)
  const s=at.s, side=outside(track,s), offset=at.offset*side
  // Once an outside tyre leaves the asphalt both drag and lateral grip change.
  const dirt = Math.abs(offset) > halfWidth - 4
  car.dirt = dirt
  // The outside barrier has a strip of grass before it. On the inside
  // the raised kerb starts right at the paint. Allow for tyre width.
  car.curb = (s > -12 && s < arc+11 && offset <= 4.5-halfWidth && offset >= -1-halfWidth) ||
    (offset >= halfWidth+3.5 && offset <= halfWidth+8)
  if (dirt) car.offTime += DT
  // Tyres skip over bumps, so braking there does far less.
  car.bump = !!bumps && s>-bumps[0] && s<-bumps[1]
  const accel = braking ? (wet?-6.4:-7.5)*(car.bump?0.4:1) :
    gas ? (wet?5.6:6.5)*(track.sharp?1.3:1) : phase === 2 ? (track.sharp?-1:-0.52) : 0
  // A raised curb trips a car that cuts in too far.
  const tripped = kerb && car.curb && offset<0
  if(tripped) car.speed = Math.max(0,car.speed-11*DT)
  car.load += ((-accel / 7.5) - car.load) * DT * 5
  car.speed = clamp(car.speed + DT * (accel - (dirt ? 0.48 * car.speed : 0)), 0, track.sharp?44:36)
  if (phase >= 2 || car.leg) {
    const speedLoss = 1 / (1 + Math.max(0,car.speed-27)*0.045)
    const grip = 5.8 * (1 + 0.24 * car.load) * speedLoss * (dirt ? 0.65 : 1) * (wet ? (gas?0.84:0.88) : 1)
    const maxTurn = grip / Math.max(5, car.speed)
    const requested = (phase<2 ? settle(car) : steering(car, s)) * car.speed
    // Estimate tyre scrub from sustained excess steering demand. On
    // exit the pursuit target is straight ahead along the road and
    // demands an increasingly sharp correction back to the centre.
    const excess = Math.abs(requested) / maxTurn - 2.25 - Math.max(0, s - arc) * 0.22
    const scrub = clamp(excess / 1.8, 0, 1) * Math.min(1, car.speed / 24)
    car.slip += (scrub - car.slip) * DT * 10
    const yaw = clamp(requested, -maxTurn, maxTurn)
    car.heading += yaw * DT
    if(tripped) {
      car.heading -= side*direction*0.35*DT
      car.slip=Math.max(car.slip,0.5)
    }
  }
  const prevX=car.x, prevY = car.y
  car.x += Math.cos(car.heading) * car.speed * DT
  car.y += Math.sin(car.heading) * car.speed * DT
  car.tick++
  car.peakWide = Math.max(car.peakWide, offset)
  car.peakInside = Math.max(car.peakInside, -offset)
  const forward=(car.x-prevX)*cos+(car.y-prevY)*direction*sin
  if (s>=arc && s+forward>=arc+exit && forward>0) {
    const time = (car.tick - (s+forward-arc-exit)/forward) * DT
    if (Math.abs(offset) > halfWidth) end(car, 'wide', time)
    else if (car.legs?.[car.leg+1]) handover(car, time)
    else end(car, 'finish', time)
  } else if (offset > halfWidth + runoff) end(car, 'wide')
  else if (offset < -halfWidth - 12) end(car, 'inside')
  else if (car.speed < 1) end(car, 'stopped')
  else if (car.tick >= (car.legs?45:15) * HZ) end(car, 'timeout')
}

// A line search can give up (clean) as soon as a tyre leaves the road.
export function replay(ticks, trace, track=course, clean=false) {
  const car = createCar(track)
  let next = 0
  const point = () => trace.push(toMap(car.track, car.x, car.y))
  while (!car.result) {
    if (clean && car.offTime) return
    while (ticks[next] === car.tick && act(car, car.inputs.length === 1 ? 'up' : 'down')) next++
    if (trace && car.tick % 4 === 0) point()
    step(car)
  }
  if (trace) point()
  return car.result
}
