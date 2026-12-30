import test from 'node:test'
import assert from 'node:assert/strict'
import { navigation } from '../../src/navigation.js'
import { dailyBook } from '../../src/records.js'
import { dailyCorner } from '../../src/daily.js'
import { findReference, compare } from '../../src/reference.js'
import { HZ, replay } from '../../src/simulation.js'
import { camera } from '../../src/driving.js'
import { display } from '../../src/ui.js'

const pine=findReference()
const ms=tick=>tick*1000/HZ
function store() {
  const data=new Map()
  return {data,getItem:key=>data.get(key)??null,setItem:(key,v)=>data.set(key,v),removeItem:key=>data.delete(key)}
}
function open(storage,reference=pine) {
  const audio={pause(){},start(){},finish(){},stamp(){},update(){}}
  return navigation(reference,audio,()=>{},()=>new Date(2026,0,5),dailyBook(storage))
}
function learn(nav,now,source) {
  const {state,input,tick}=nav
  assert.equal(state.screen,'lesson')
  const ref=state.reference
  const views=[display(false),display(true)]
  for(const [i,cue] of ['HOLD NOW','RELEASE NOW','TAP NOW'].entries()) {
    const car=state.run.car
    const segment=ms(ref.inputs[i]-car.tick)
    tick(now+segment)
    // At normal speed we would already be at the decision. Instead
    // there is still at least half a second of slow motion to see it.
    const before=car.tick
    tick(now+segment+500)
    assert.ok(car.tick>before && car.tick-before<=HZ/10 && car.tick<ref.inputs[i])
    now+=segment+2000
    tick(now)
    for(const view of views) {
      const {controls,announcement}=view.draw(state)
      assert.equal(announcement.match(/(HOLD|RELEASE|TAP) NOW/g)?.join(),cue)
      const {rect:[x,y,w,h]}=controls.find(c=>c.id==='drive')
      const cam=camera(view.p.width===180,car)
      assert.ok(cam.y+20<y && w>=100 && h>=28)
      assert.ok(x>=0 && x+w<=view.p.width && y+h<=view.p.height)
    }
    const still=structuredClone(car)
    now+=10000
    tick(now)
    input('wrong source',false,now)
    assert.deepEqual(car,still)
    assert.equal(car.tick,ref.inputs[i])
    input(source,i!==1,now)
    assert.deepEqual(car.inputs,ref.inputs.slice(0,i+1))
  }
  input(source,false,now)
  tick(now+5000)
  assert.equal(state.screen,'lessonDone')
  assert.equal(state.run.car.result.time,ref.time)
  assert.equal(state.run.car.result.speed,ref.speed)
  return now+5000
}

test('the lesson stops at the supplied reference ticks and remembers only completed drives',()=>{
  const storage=store()
  const first=open(storage)
  first.activate('practice',300)
  first.activate('skipLesson',1200)
  assert.equal(first.state.screen,'preview')
  assert.ok(first.state.reference!==pine)
  const nav=open(storage)
  nav.activate('practice',2000)
  learn(nav,2000,'Space')
  assert.equal(nav.state.stats.runs,0)
  const next=open(storage,dailyCorner(9))
  next.activate('practice')
  assert.equal(next.state.screen,'preview')
  next.activate('back')
  next.activate('guide')
  const replayButton=display(false).draw(next.state).controls.find(c=>c.label==='REPLAY LESSON')
  next.activate(replayButton.id,500)
  learn(next,500,17)
  storage.data.clear()
  const cleared=open(storage)
  cleared.activate('practice')
  assert.equal(cleared.state.screen,'lesson')
})

test('early input, losing focus under braking and opening help cannot bypass or strand a cue',()=>{
  const {activate,input,tick,blur,state}=open(store())
  const view=display(false)
  activate('practice',0)
  input(1,true,100)
  tick(5000)
  assert.match(view.draw(state).announcement,/LIFT FIRST/)
  input(1,false,5100)
  assert.deepEqual(state.run.car.inputs,[])
  input(1,true,6000)
  input(1,false,6150)
  const frozen=state.run.car.tick
  tick(20000)
  assert.equal(state.run.car.tick,frozen)
  assert.match(view.draw(state).announcement,/HOLD AGAIN/)
  input(2,true,20000)
  tick(30000)
  blur(31000)
  input(2,false,32000)
  activate('resume',33000)
  tick(36000)
  assert.match(view.draw(state).announcement,/HOLD AGAIN/)
  input(3,true,37000)
  assert.match(view.draw(state).announcement,/RELEASE NOW/)
  input(2,false,38000)
  assert.equal(state.run.car.inputs.length,1)
  input(3,false,39000)
  tick(50000)
  activate('help',50000,'drive')
  activate('back',60000)
  tick(63000)
  assert.match(view.draw(state).announcement,/TAP NOW/)
  input(3,true,64000)
  tick(67000)
  assert.equal(state.screen,'lessonDone')
  assert.deepEqual(state.run.car.inputs,pine.inputs)
})

test('twenty free runs, ten consecutive retries and new maps leave a real daily finish intact',()=>{
  const storage=store()
  const nav=open(storage)
  const {activate,tick,input,state}=nav
  const view=display(true)
  let now=0
  function race(id) {
    activate(id,now)
    now+=3000
    tick(now)
    const ref=state.reference
    ref.inputs.forEach((n,i)=>input(1,i!==1,now+ms(n)))
    tick(now+15000)
    now+=17000
    tick(now)
    assert.equal(state.screen,'result')
    assert.equal(compare(state.run.car.result,ref).medal,'GOLD')
  }
  activate('daily')
  race('start')
  const best=state.best
  const records=()=>[...storage.data].filter(([key])=>key.startsWith('one-corner.daily.'))
  const saved=records()
  assert.equal(saved.length,1)
  activate('menu')
  activate('practice',now)
  now=learn(nav,now,'Space')
  activate('free')
  let ref=state.reference
  for(let i=0;i<20;i++) {
    if(i>10) {
      activate('back')
      assert.equal(state.screen,'preview')
      assert.equal(state.reference,ref)
      const change=view.draw(state).controls.find(c=>c.label==='NEW CORNER')
      activate(change.id)
      const next=state.reference
      assert.notEqual(next.track.name,ref.track.name)
      assert.ok(next.track.direction!==ref.track.direction || next.track.degrees!==ref.track.degrees)
      const [a,b,c]=next.inputs
      const play=ticks=>replay(ticks,undefined,next.track)
      assert.equal(play([]).reason,'wide')
      assert.equal(compare(play([a-18,b+18,c+18]),next).medal,'BRONZE')
      ref=next
    }
    race(i>0 && i<=10?'retry':'start')
    assert.equal(state.reference,ref)
    assert.equal(state.run.car.track,ref.track)
    assert.deepEqual(view.draw(state).controls.map(c=>c.id),['retry','menu','share','help'])
    assert.equal(state.used,1)
    assert.deepEqual(records(),saved)
  }
  assert.equal(state.stats.runs,21)
  const reload=open(storage)
  reload.activate('daily')
  assert.equal(reload.state.used,1)
  assert.deepEqual(reload.state.best,best)
})

test('unavailable lesson storage is reported and completion lasts for this session',()=>{
  const nav=open({setItem(){throw Error('blocked')}})
  nav.activate('practice',0)
  learn(nav,0,1)
  assert.match(display(true).draw(nav.state).announcement,/Storage unavailable/)
  nav.activate('free')
  nav.activate('back')
  nav.activate('practice')
  assert.equal(nav.state.screen,'preview')
})
