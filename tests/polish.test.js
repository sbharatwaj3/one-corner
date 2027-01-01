// Checks for the polish pass: timing call-outs, help that returns, tap controls
// and a human-like player meeting every round.
import test from 'node:test'
import assert from 'node:assert/strict'
import {HZ,act,createCar,step} from '../src/simulation.js'
import {compare,cuesFor,timed,lessonReference} from '../src/reference.js'
import {campaignCorner,dailyCorner,week,weekdayOf} from '../src/daily.js'
import {navigation} from '../src/navigation.js'
import {dailyBook} from '../src/records.js'
import {rounds} from '../src/campaign.js'
import {display} from '../src/ui.js'
import {red} from '../src/pixels.js'

const silent={start(){},pause(){},update(){},finish(){},stamp(){},beep(){}}
function store() {
  const map=new Map([['one-corner.lesson','done']])
  return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
}
const open=(storage=store(),audio=silent)=>navigation(lessonReference(),audio,()=>{},()=>new Date(2027,0,4,12),dailyBook(storage))

test('each input is called spot on, good, early or late',()=>{
  assert.deepEqual([0,0.04,-0.09,-0.2,0.31].map(timed),['SPOT ON','SPOT ON','GOOD','EARLY 0.20','LATE 0.31'])
  const heard=[]
  const {state,activate,tick,input}=open(store(),{...silent,call:hit=>heard.push(hit)})
  activate('campaign')
  activate('round1')
  activate('start',0)
  tick(3000)
  const [brake,turn]=state.reference.inputs, at=n=>3000+n*1000/HZ+0.01
  input('Space',true,at(brake))
  assert.equal(timed(state.run.call.off),'SPOT ON')
  input('Space',false,at(turn+30))
  assert.equal(timed(state.run.call.off),'LATE 0.25')
  assert.deepEqual(heard,[true,false])
})

test('two tries without a medal bring the timing bar back, and a medal takes it away',()=>{
  const nav=open(), {state,activate,tick}=nav
  const results=JSON.stringify(Object.fromEntries(Array.from({length:12},(_,i)=>[i+1,{reason:'finish',time:10,speed:100,medal:'GOLD'}])))
  const saved=store()
  saved.map.set('one-corner.campaign',results)
  const game=open(saved), view=display(false)
  game.activate('campaign')
  game.activate('round9')
  let now=0
  const miss=id=>{ game.activate(id,now); game.tick(now+=3000); game.tick(now+=20000); game.tick(now+=2000) }
  miss('start')
  assert.match(view.draw(game.state).announcement,/CUT|WIDE|STOPPED/i)
  assert.doesNotMatch(view.draw(game.state).announcement,/TIMING HELP/)
  miss('retry')
  assert.match(view.draw(game.state).announcement,/TIMING HELP NEXT TRY/)
  game.activate('retry',now)
  assert.equal(game.state.assist,true)
  game.activate('back',now)
  game.activate('back',now)
  game.activate('back',now)
  game.activate('round9')
  game.activate('start',now)
  assert.equal(game.state.assist,false)
  assert.ok(state && activate && tick)
})

test('tap controls drive a whole corner with nothing held, and the choice is saved',()=>{
  const saved=store(), first=open(saved)
  first.activate('settings')
  first.activate('taps')
  const {state,activate,tick,input}=open(saved)
  assert.equal(state.taps,true)
  activate('campaign')
  activate('round1')
  activate('start',0)
  tick(3000)
  for(const n of state.reference.inputs) {
    const at=3000+n*1000/HZ+0.01
    input('Space',true,at)
    input('Space',false,at+60)
  }
  tick(20000)
  assert.match(compare(state.run.car.result,state.reference).medal,/GOLD|PERFECT/)
})

test('tap controls finish the lesson too',()=>{
  const {state,activate,tick,input}=open()
  state.taps=true
  activate('guide')
  activate('lesson',0)
  let now=0
  for(let taps=0;state.screen==='lesson' && now<90000;now+=50) {
    tick(now)
    if(state.screen==='lesson' && state.run.waiting && taps<3) { taps++; input('Space',true,now); input('Space',false,now+20) }
  }
  assert.equal(state.screen,'lessonDone')
})

test('the braking point is painted red across the road on every preview',()=>{
  for(const ref of [campaignCorner(1),campaignCorner(9),dailyCorner(374)]) {
    const view=display(false), reds=p=>p.data.reduce((n,c)=>n+(c===red),0)
    view.draw({screen:'preview',round:1,reference:{...ref,trace:undefined},daily:false,run:null})
    const plain=reds(view.p)
    const painted=display(false)
    painted.draw({screen:'preview',round:1,reference:ref,daily:false,run:null})
    assert.ok(reds(painted.p)>plain+20,ref.track.name)
  }
})

// A newcomer: timing spread and habit-late by help level, slips, and learning between tries.
const random=seed=>()=>{
  let t=seed+=0x6D2B79F5
  t=Math.imul(t^t>>>15,t|1)
  t^=t+Math.imul(t^t>>>7,t|61)
  return ((t^t>>>14)>>>0)/4294967296
}
function human(ref,r,k,assist,{sd,late,slip}) {
  const help=Math.min(2,ref.help+(assist?1:0)), car=createCar(ref.track)
  let key,off
  while(!car.result && car.tick<50*HZ) {
    const phase=car.inputs.length
    if(phase<3) {
      if(key!==car.leg*3+phase) {
        key=car.leg*3+phase
        // The painted line makes braking as readable as the bar.
        const level=phase || help?help:1
        const normal=Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r())
        off=((normal*sd[level]+late[level])*k+(r()<slip?0.2+r()/2:0))*HZ
      }
      if(car.tick>=cuesFor(car,ref)[phase]+off && (!phase || car.tick>car.inputs[phase-1]+6)) act(car,phase===1?'up':'down')
    }
    step(car)
  }
  return compare(car.result ?? {reason:'timeout',time:45,offTime:0,inputs:[]},ref).medal
}
const newcomer={sd:[0.30,0.13,0.095],late:[0.08,0.04,0.035],slip:0.06}
const skilled={sd:[0.075,0.045,0.033],late:[0,0,0],slip:0.005}
function rate(ref,who,wins,people=150) {
  let won=0
  for(let i=0;i<people;i++) {
    const r=random(i*7919+13)
    for(let attempt=0,k=1,lacking=0;attempt<3;attempt++,k*=0.82) {
      const medal=human(ref,r,k,lacking>=2,who)
      if(wins(medal)) { won++; break }
      lacking=medal?0:lacking+1
    }
  }
  return won/people
}

test('a newcomer wins a medal within three tries on every round, with no sudden wall',()=>{
  const wins=rounds.map((_,i)=>rate(campaignCorner(i+1),newcomer,Boolean))
  assert.ok(wins[0]>=0.85,'round 1 '+wins[0])
  wins.forEach((w,i)=>{
    assert.ok(w>=0.5,'round '+(i+1)+' '+w)
    if(i) assert.ok(wins[i-1]-w<=0.2,'round '+i+' to '+(i+1)+': '+wins[i-1]+' to '+w)
  })
})

test('Perfect is rare on a daily even for a skilled player, and never out of reach',()=>{
  const days=[369,370,371,372,373,374,375,377,379,381,382]
  const rates=days.map(n=>rate(dailyCorner(n),skilled,m=>m==='PERFECT'))
  const mean=rates.reduce((a,b)=>a+b)/days.length
  assert.ok(mean>0.04 && mean<0.25,'mean '+mean)
  assert.ok(new Set(days.map(weekdayOf)).size===week.length)
})
