import { HZ, makeCourse, chain, replay } from './simulation.js'
import { findReference, searchLine, polish, compare, medals } from './reference.js'
import { rounds } from './campaign.js'
import { checked, drills } from './checked.js'

export const generation=3
// The harder weekly calendar starts on December 31, 2026. Every earlier
// date keeps the corner it always had.
export const weekly=365

// Convert local calendar fields to consecutive day numbers, even across DST.
const epoch=Date.UTC(2026,0,1)
export function cornerNumber(date) {
  return 1+(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-epoch)/86400000
}

export function calendarDate(number) {
  const date=new Date(epoch+(number-1)*86400000)
  const month='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[date.getUTCMonth()]
  const day=date.getUTCDate()
  return {number,day,label:month+' '+day,weekday:'SMTWTFS'[date.getUTCDay()]}
}

export function sequence(number) {
  let seed=number+0x9e3779b9
  return n=>{
    seed=(seed+0x6d2b79f5)|0
    let z=Math.imul(seed^(seed>>>15),seed|1)
    z^=z+Math.imul(z^(z>>>7),z|61)
    return ((z^(z>>>14))>>>0)%n
  }
}

const names=['CEDAR','EAGLE','FROST','CLOUD','ASPEN','WOLF','MIST','BEAR','FIR','RAVEN']
const places=['PASS','RIDGE','BEND','NOTCH','FALLS','CREEK','PEAK','GLEN','LAKE','SPUR']
export const title=pick=>names[pick(names.length)]+' '+places[pick(places.length)]

function candidate(pick) {
  const degrees=72+pick(37),radius=48+pick(33)
  const exit=27+pick(22)
  // Shorten the approach for long arcs and for slower, tighter bends.
  const approach=Math.round(292-radius*degrees*Math.PI/180-exit-(degrees-90)*0.95)+pick(15)-7
  return makeCourse({degrees,radius,approach,exit,direction:pick(2)?1:-1,name:title(pick)})
}

// Check for a usable hold, room to accelerate and a recoverable line
// when the player starts a little early and stays on the brakes too long.
// These cutoffs decided the original calendar, so they never change.
function suitable(ref) {
  if(!ref || ref.time<9 || ref.time>11) return false
  const [brake,turn,gas]=ref.inputs
  if(turn-brake<0.35*HZ || ref.time-gas/HZ<0.8) return false
  const gap=n=>{
    const run=replay([brake-n,turn+n,gas+n],undefined,ref.track)
    return run.reason==='finish' && run.offTime===0 && run.time-run.inputs[2]/HZ>=0.5 ?
      Number((run.time-ref.time).toFixed(2)) : Infinity
  }
  const late=gap(18)
  return replay([],undefined,ref.track).reason==='wide' && gap(5)<=0.15 && late>0.35 && late<=0.90
}

function originalCorner(number) {
  const pick=sequence(number)
  for(let index=0;index<128;index++) {
    const track=candidate(pick)
    if(track.approach<130 || track.approach>181) continue
    const ref=findReference(track)
    if(!suitable(ref)) continue
    // Hitting every cue always earned gold here, so it still does.
    const line=polish(ref)
    return {...line,gold:Math.max(medals.GOLD,compare(line,line).gap),generation:1,index}
  }
  throw Error('No suitable corner')
}

// Shapes. Lengths are metres, angles are degrees.
const shapes={
  BEND:pick=>({degrees:74+pick(33),radius:46+pick(20),approach:150+pick(24),exit:30+pick(18)}),
  'S-BEND':pick=>({degrees:62+pick(14),radius:40+pick(9),approach:132+pick(18),exit:28+pick(14),
    second:{link:8+pick(12),degrees:52+pick(14),radius:42+pick(10),turn:-1}}),
  DOUBLE:pick=>({degrees:42+pick(8),radius:52+pick(14),approach:130+pick(18),exit:28+pick(14),
    second:{link:14+pick(10),degrees:40+pick(10),radius:43+pick(7),turn:1}}),
  CHICANE:pick=>({degrees:64+pick(12),radius:28+pick(8),approach:142+pick(18),exit:30+pick(14),
    second:{link:7+pick(8),degrees:56+pick(13),radius:29+pick(8),turn:-1}})
}
const hazards={
  WET:()=>({wet:true}), CURB:()=>({kerb:true}), NARROW:()=>({halfWidth:16}),
  BUMPS:pick=>{ const far=56+pick(14); return {bumps:[far,far-22]} }
}

export function buildTrack(shape,catches,pick,name) {
  const direction=pick(2)?1:-1
  const parts=catches.map(id=>hazards[id](pick))
  return makeCourse(Object.assign(shapes[shape](pick),...parts,{direction,name,sharp:true}))
}

export function usable(ref) {
  if(!ref || ref.time>13) return false
  const [brake,turn,gas]=ref.inputs
  const [first,release]=ref.best.inputs
  return brake>=1.6*HZ && turn-brake>=0.35*HZ && release-first>=0.2*HZ && ref.time-gas/HZ>=0.6 &&
    ref.time-ref.best.time>=(ref.track.second?.turn===1?0.03:0.05) && ref.time-ref.best.time<=0.16 &&
    compare(replay([],undefined,ref.track),ref).medal===null
}

// What each weekday brings. Help 2 counts down to each cue, 1 shows only
// the bar, and 0 leaves you the trackside boards.
export const week=[
  {day:'MONDAY',shape:'BEND',catches:['CURB'],help:2},
  {day:'TUESDAY',shape:'BEND',catches:['BUMPS'],help:2},
  {day:'WEDNESDAY',shape:'BEND',catches:['WET','CURB'],help:1},
  {day:'THURSDAY',shape:'S-BEND',catches:[],help:1},
  {day:'FRIDAY',shape:'DOUBLE',catches:['CURB'],help:1},
  {day:'SATURDAY',shape:'CHICANE',catches:['CURB','NARROW'],help:0},
  {day:'SUNDAY',shape:'S-BEND',catches:['WET','CURB','BUMPS'],help:0}
]
export const weekdayOf=number=>((number+2)%7+7)%7

// Cues lean from the safe line towards the best one. If they marked only the
// safe line, a precise player would do worse than a lucky one.
export const lean=(safe,best,share=0.7)=>safe.map((n,i)=>Math.round(n+(best[i]-n)*share))

function drive(inputs,track) {
  const trace=[]
  return {...replay(inputs,trace,track),trace}
}

// Rebuild a corner that was solved ahead of time.
function solved(shape,catches,[seed,b,t,g,b2,t2,g2,gold],name) {
  const pick=sequence(seed)
  const own=title(pick)
  const track=buildTrack(shape,catches,pick,name || own)
  return {...drive([b,t,g],track),best:drive([b2,t2,g2],track),gold:gold/100,track,shape,catches,generation}
}

// Three corners in one run: [direction, degrees, radius, approach, exit] each.
export function linkedTrack(legs,catches,name) {
  const shared=Object.assign({name,sharp:true},...catches.map(id=>hazards[id](()=>7)))
  return chain(legs.map(([direction,degrees,radius,approach,exit])=>
    ({direction,degrees,radius,approach,exit})),shared)
}
function linked({name,shape,catches,legs,cues,best,gold}) {
  const track=linkedTrack(legs,catches,name)
  return {...drive(cues,track),best:drive(best,track),gold:gold/100,track,shape,catches,generation}
}

export function dailyCorner(number) {
  if(number<weekly) return {...originalCorner(number),number}
  const level=weekdayOf(number)
  const {shape,catches,help}=week[level], rows=checked[level]
  // shortcut: each weekday repeats after 59 weeks, add rows with scripts/find-corners.mjs
  const row=rows[Math.floor((number-weekly)/7)%rows.length]
  return {...solved(shape,catches,row),number,help}
}

export function campaignCorner(round) {
  const it=rounds[round-1]
  return {...(it.legs?linked(it):solved(it.shape,it.catches,it.row,it.name)),round,help:it.help}
}

// Mostly fresh single bends, with a solved sequence every third time.
export function practiceCorner(previous,seed=Math.floor(Math.random()*2**31)) {
  const pick=sequence(seed)
  for(;;) {
    let ref
    if(pick(3)===0) {
      const [shape,catches,row]=drills[pick(drills.length)]
      ref=solved(shape,catches,row)
    } else {
      const catches=Object.keys(hazards).filter(()=>pick(4)===0).slice(0,2)
      const name=title(pick)
      const line=searchLine(buildTrack('BEND',catches,pick,name))
      if(!usable(line)) continue
      ref={...line,...drive(lean(line.inputs,line.best.inputs),line.track),shape:'BEND',catches,gold:0.12,generation}
      if(!['PERFECT','GOLD'].includes(compare(ref,ref).medal)) continue
    }
    if(ref.track.name!==previous?.name) return ref
  }
}
