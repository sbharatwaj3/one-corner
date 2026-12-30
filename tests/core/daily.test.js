import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dailyCorner,weekly} from '../../src/daily.js'
import {dailyCorner as regenerate} from '../../src/daily.js?restart'
import {HZ,replay} from '../../src/simulation.js'
import {compare,findReference} from '../../src/reference.js'
import {cornerNumber,navigation} from '../../src/navigation.js'
import {dailyBook} from '../../src/records.js'
import {display} from '../../src/ui.js'

test('the original calendar keeps every corner, and timing errors still cost medals',t=>{
  const layouts=new Set(), turns=new Set()
  const scores=[0,0,0], gold=[0,0,0], bronze=[0,0,0]
  let fastest=Infinity,slowest=0
  const frozen=JSON.parse(readFileSync(new URL('../fixtures/days-2026.json',import.meta.url)))
  for(let day=1;day<weekly;day++) {
    const number=cornerNumber(new Date(2026,0,day,12))
    assert.equal(number,day)
    const ref=dailyCorner(number)
    const fresh=regenerate(cornerNumber(new Date(2026,0,day,20)))
    assert.deepEqual(fresh,ref)
    assert.equal(ref.number,number)
    const {track}=ref
    assert.deepEqual([track.name,track.degrees,track.radius,track.approach,track.exit,track.direction,...ref.inputs],frozen[day-1])
    const {direction,degrees,radius,approach,exit}=track
    layouts.add([direction,degrees,radius,approach,exit].join('/'))
    turns.add(direction)
    fastest=Math.min(fastest,ref.time)
    slowest=Math.max(slowest,ref.time)
    const play=ticks=>replay(ticks,undefined,track)
    const run=play(ref.inputs)
    assert.equal(run.time,ref.time)
    assert.equal(run.reason,'finish')
    assert.match(compare(run,ref).medal,/GOLD|PERFECT/)
    assert.equal(play([]).reason,'wide')
    for(const inputs of [[],[ref.inputs[1],ref.inputs[1],ref.inputs[2]]])
      assert.equal(compare(play(inputs),ref).medal,null)
    // Every sign combination, including errors in opposite directions.
    for(const [j,ms] of [40,80,150].entries()) {
      const delta=Math.round(ms*HZ/1000)
      for(let mask=0;mask<8;mask++) {
        const perturbed=ref.inputs.map((n,i)=>n+(mask&(1<<i)?delta:-delta))
        const {medal}=compare(play(perturbed),ref)
        scores[j]+=({PERFECT:3,GOLD:3,SILVER:2,BRONZE:1})[medal]||0
        if(medal==='GOLD' || medal==='PERFECT') gold[j]++
        if(medal==='BRONZE') bronze[j]++
      }
    }
  }
  t.diagnostic(JSON.stringify({layouts:layouts.size,fastest,slowest,scores,gold,bronze}))
  assert.equal(layouts.size,364)
  assert.equal(turns.size,2)
  assert.ok(fastest>=9 && slowest<=11)
  assert.ok(scores[0]>scores[1] && scores[1]>scores[2])
  assert.ok(gold[0]>365*4 && gold[2]<365)
  assert.ok(bronze[2]>=365 && bronze[0]<bronze[2])
})

const practice=findReference()
const audio={pause(){},start(){},update(){},finish(){},stamp(){},beep(){}}
function storage() {
  const map=new Map()
  return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)}
}
function open(store,date=()=>new Date(2026,0,2),prepare) {
  const nav=navigation(practice,audio,()=>{},date,dailyBook(store),prepare)
  nav.activate('daily')
  return nav
}
function start(nav) {
  nav.activate('start',0)
  nav.tick(3000)
}
function finish(nav) {
  nav.state.reference.inputs.forEach((n,i)=>nav.input(1,i!==1,3000+n*1000/HZ))
  nav.tick(15000)
}

test('closing before GO is free, starts survive reload and a fourth GO is blocked even in a stale tab',()=>{
  const store=storage()
  const abandoned=open(store)
  abandoned.activate('start',0)
  abandoned.tick(2999)
  const first=open(store)
  assert.equal(first.state.used,0)
  start(first)
  const second=open(store)
  assert.equal(second.state.used,1)
  start(second)
  second.activate('pause',3500)
  second.activate('restart',4000)
  second.tick(6999)
  assert.equal(open(store).state.used,2)
  second.tick(7000)
  second.activate('pause',7100)
  const view=display(false)
  const restart=view.draw(second.state).controls.find(c=>c.id==='restart')
  assert.ok(restart.disabled)
  second.activate('restart',7200)
  assert.equal(second.state.screen,'paused')
  abandoned.tick(3000)
  assert.equal(abandoned.state.screen,'complete')
  const last=open(store)
  assert.equal(last.state.used,3)
  assert.match(view.draw(last.state).announcement,/No finish/)
  last.activate('practice')
  start(last)
  finish(last)
  assert.equal(last.state.run.car.result.reason,'finish')
  assert.equal(open(store).state.best,undefined)
})

test('best persists on crossing before reveal, including across a later miss and a slower finish',()=>{
  const store=storage()
  const first=open(store)
  start(first)
  finish(first)
  assert.equal(first.state.reveal,0)
  const second=open(store)
  assert.match(second.state.best.medal,/GOLD|PERFECT/)
  start(second)
  second.tick(18000)
  const last=open(store)
  start(last)
  const [a,b,c]=last.state.reference.inputs
  for(const [i,n] of [a-18,b+18,c+18].entries()) last.input(1,i!==1,3000+n*1000/HZ)
  last.tick(18000)
  last.tick(20000)
  for(const tall of [true,false]) {
    const {controls,announcement}=display(tall).draw(last.state)
    assert.deepEqual(controls.map(c=>c.id),['retry','menu','share','help'])
    assert.ok(controls[0].disabled && !controls[1].disabled && !controls[2].disabled)
    assert.match(announcement,/BRONZE.*Best.*0 LEFT/)
  }
  last.activate('back')
  assert.equal(last.state.screen,'complete')
  const reload=open(store)
  assert.equal(reload.state.screen,'complete')
  assert.equal(reload.state.best.time,first.state.run.car.result.time)
  assert.equal(reload.state.best.attempt,1)
})

test('local midnight and both daylight transitions grant three fresh starts without moving an active race',()=>{
  const old=process.env.TZ
  try {
    process.env.TZ='America/New_York'
    for(const [month,day,hours] of [[2,8,23],[10,1,25]]) {
      const store=storage()
      let date=new Date(2026,month,day)
      const today=()=>date
      const number=cornerNumber(date)
      const nav=open(store,today)
      start(nav)
      finish(nav)
      assert.equal(nav.state.until,hours+':00:00')
      date=new Date(2026,month,day,23,59,58)
      start(open(store,today))
      const last=open(store,today)
      start(last)
      const locked=last.state.reference
      const complete=open(store,today)
      assert.equal(complete.state.until,'00:00:02')
      date=new Date(2026,month,day,23,59,59)
      complete.tick(1000)
      assert.equal(complete.state.until,'00:00:01')
      date=new Date(2026,month,day+1)
      complete.tick(2000)
      assert.equal(complete.state.ready,true)
      assert.equal(display(false).draw(complete.state).controls[0].id,'daily')
      finish(last)
      assert.equal(last.state.number,number)
      assert.equal(last.state.reference,locked)
      assert.equal(last.state.used,3)
      complete.activate('daily')
      assert.equal(complete.state.number,number+1)
      assert.equal(complete.state.used,0)
      for(let i=0;i<3;i++) {
        const n=open(store,today)
        start(n)
        assert.equal(n.state.screen,'race')
        assert.equal(n.state.used,i+1)
      }
      assert.equal(open(store,today).state.screen,'complete')
    }
  } finally {
    if(old===undefined) delete process.env.TZ
    else process.env.TZ=old
  }
})

test('blocked storage is visible and session tries still apply',()=>{
  const nav=open({setItem(){throw Error('blocked')}})
  assert.match(display(false).draw(nav.state).announcement,/Storage unavailable/)
  for(let i=0;i<3;i++) {
    start(nav)
    nav.activate('pause',3100)
    nav.activate('menu')
    nav.activate('daily')
  }
  assert.equal(nav.state.screen,'complete')
})

test('running out of space preserves previously spent tries and the current session result',()=>{
  const store=storage()
  start(open(store))
  const nav=open(store)
  store.setItem=()=>{throw Error('full')}
  start(nav)
  assert.equal(nav.state.temporary,true)
  finish(nav)
  nav.activate('menu')
  nav.activate('daily')
  assert.equal(nav.state.used,2)
  assert.match(nav.state.best.medal,/GOLD|PERFECT/)
  assert.equal(open(store).state.used,1)
})

test('leaving a pending preview prevents late preparation from stealing the menu',async()=>{
  let done
  const nav=open(storage(),undefined,()=>new Promise(resolve=>{done=resolve}))
  assert.equal(nav.state.screen,'loading')
  nav.activate('back')
  done(dailyCorner(2))
  await Promise.resolve()
  assert.equal(nav.state.screen,'title')
})
