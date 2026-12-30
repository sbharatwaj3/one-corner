import { HZ, makeCourse, replay } from './simulation.js'
import { findReference, compare } from './reference.js'

export const generation=1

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

function sequence(number) {
  let seed=number+Math.imul(generation,0x9e3779b9)
  return n=>{
    seed=(seed+0x6d2b79f5)|0
    let z=Math.imul(seed^(seed>>>15),seed|1)
    z^=z+Math.imul(z^(z>>>7),z|61)
    return ((z^(z>>>14))>>>0)%n
  }
}

const names=['CEDAR','EAGLE','FROST','CLOUD','ASPEN','WOLF','MIST','BEAR','FIR','RAVEN']
const places=['PASS','RIDGE','BEND','NOTCH','FALLS','CREEK','PEAK','GLEN','LAKE','SPUR']

function candidate(pick) {
  const degrees=72+pick(37),radius=48+pick(33)
  const exit=27+pick(22)
  // Shorten the approach for long arcs and for slower, tighter bends.
  const approach=Math.round(292-radius*degrees*Math.PI/180-exit-(degrees-90)*0.95)+pick(15)-7
  return makeCourse({degrees,radius,approach,exit,direction:pick(2)?1:-1,
    name:names[pick(names.length)]+' '+places[pick(places.length)]})
}

// Check for a usable hold, room to accelerate and a recoverable line
// when the player starts a little early and stays on the brakes too long.
function suitable(ref) {
  if(!ref || ref.time<9 || ref.time>11 || compare(ref,ref).medal!=='GOLD') return false
  const [brake,turn,gas]=ref.inputs
  if(turn-brake<0.35*HZ || ref.time-gas/HZ<0.8) return false
  const medal=ticks=>compare(replay(ticks,undefined,ref.track),ref).medal
  return replay([],undefined,ref.track).reason==='wide' &&
    medal([brake-5,turn+5,gas+5])==='GOLD' &&
    medal([brake-18,turn+18,gas+18])==='BRONZE'
}

function checkedCorner(seed,previous) {
  const pick=sequence(seed)
  for(let index=0;index<128;index++) {
    const track=candidate(pick)
    if(track.approach<130 || track.approach>181) continue
    if(previous && (track.name===previous.name ||
      (track.direction===previous.direction && track.degrees===previous.degrees))) continue
    const ref=findReference(track)
    if(!suitable(ref)) continue
    return {...ref,generation,index}
  }
  throw Error('No suitable corner')
}

export function dailyCorner(number) {
  return {...checkedCorner(number),number}
}

export function practiceCorner(previous) {
  return checkedCorner(Math.floor(Math.random()*2**32),previous)
}
