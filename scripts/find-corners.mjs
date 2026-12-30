// Finds and solves corners for src/checked.js, so the game never has to
// search while you wait. Prints one JSON row for each corner:
//   [seed, brake, release, gas, best brake, best release, best gas, gold in hundredths]
//   node scripts/find-corners.mjs <weekday 0-6> <count> [first seed]
//   node scripts/find-corners.mjs S-BEND+WET <count> [first seed] [gold chance]
// Give a comma-separated list of seeds to solve just those.
import { replay, HZ } from '../src/simulation.js'
import { compare, searchLine, medals } from '../src/reference.js'
import { week, sequence, title, buildTrack, usable } from '../src/daily.js'

// A decent player, about 50 ms off on every input, should find gold within
// three tries this often, from Monday to Sunday.
const odds=[0.75,0.67,0.58,0.50,0.42,0.33,0.25]
const [kind,count,first='1',chance]=process.argv.slice(2)
const day=week[kind]
const [shape,...catches]=day?[day.shape,...day.catches]:kind.split('+')
const wanted=day?odds[kind]:Number(chance) || 0

function player(ref,seed,runs,ms) {
  const pick=sequence(seed)
  const normal=()=>Math.sqrt(-2*Math.log((pick(1e6)+1)/1e6))*Math.cos(2*Math.PI*pick(1e6)/1e6)
  return Array.from({length:runs},()=>
    replay(ref.inputs.map(n=>n+Math.round(ms/1000*HZ*normal())),undefined,ref.track))
}

const golden=medal=>medal==='GOLD' || medal==='PERFECT'
// How often three tries at this precision bring at least one gold.
function threeTries(ref,ms,seed,runs=100) {
  const hits=player(ref,seed,runs,ms).filter(run=>golden(compare(run,ref).medal)).length
  return 1-(1-hits/runs)**3
}

function solve(seed) {
  const pick=sequence(seed)
  title(pick)
  const ref=searchLine(buildTrack(shape,catches,pick))
  if(!usable(ref)) return
  // Daily cues point halfway to the best line. If they marked only the safe
  // line, a precise player would do worse than a lucky one.
  if(day) ref.inputs=ref.inputs.map((n,i)=>Math.round((n+ref.best.inputs[i])/2))
  ref.gold=medals.GOLD
  const cued=replay(ref.inputs,undefined,ref.track)
  const {gap,medal}=compare(cued,ref)
  if(!golden(medal)) return
  if(wanted) {
    // Place the cutoff where the wanted share of runs would earn gold, but
    // always reward hitting every cue and leave room for Perfect.
    const gaps=player(ref,4711,240,50).map(run=>{
      const {gap,medal}=compare(run,ref)
      return run.offTime===0 && medal ? gap : Infinity
    }).sort((a,b)=>a-b)
    ref.gold=Math.min(medals.GOLD,Math.max(gaps[Math.round((1-(1-wanted)**(1/3))*240)],gap,0.04))
  }
  // Judge it with a different set of runs from the ones that set the cutoff.
  const tally={}
  for(const run of player(ref,seed+1e6,300,50)) {
    const {medal}=compare(run,ref)
    tally[medal]=(tally[medal] || 0)+1
  }
  if((tally.null || 0)>75 || (tally.PERFECT || 0)>30) return
  if(day) {
    const steady=threeTries(ref,50,seed+1e6,300)
    if(steady>wanted+0.13 || steady<wanted-0.12) return
    // Precision has to pay.
    if(threeTries(ref,15,seed)<steady || threeTries(ref,30,seed)<threeTries(ref,80,seed)) return
  }
  return [seed,...ref.inputs,...ref.best.inputs,Math.round(ref.gold*100)]
}

const seeds=first.split(',').map(Number)
let found=0
for(let i=0;found<Number(count) && (seeds.length===1 || i<seeds.length);i++) {
  const row=solve(seeds.length>1?seeds[i]:seeds[0]+i)
  if(!row) continue
  found++
  console.log(JSON.stringify(row))
}
