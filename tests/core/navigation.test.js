import test from 'node:test'
import assert from 'node:assert/strict'
import {navigation,cornerNumber,resultLine} from '../../src/navigation.js'
import {findReference} from '../../src/reference.js'
import {display} from '../../src/ui.js'
import {HZ} from '../../src/simulation.js'

const ref=findReference()
const ms=tick=>tick*1000/HZ
function setup() {
  const calls=[]
  const audio=Object.fromEntries(['start','pause','update','stamp','finish','beep'].map(id=>[id,()=>calls.push(id)]))
  const clock={date:new Date(2026,2,8,23,59)}
  const focus=[]
  const nav=navigation(ref,audio,id=>{if(id) focus.push(id)},()=>clock.date)
  return {...nav,calls,clock,focus}
}

test('only a fresh daily GO spends a try, even across pause, restart, practice and midnight',()=>{
  const {state,activate,tick,clock}=setup()
  assert.equal(state.screen,'title')
  activate('daily')
  const day=state.number
  activate('start',0)
  for(const t of [0,1000,2000]) {
    tick(t)
    assert.equal(state.count,3-t/1000)
    assert.equal(state.run,null)
  }
  activate('pause',2800)
  tick(5000)
  assert.equal(state.used,0)
  activate('resume',5100)
  tick(8100)
  assert.equal(state.used,1)
  activate('pause',9100)
  activate('restart',9200)
  tick(12199)
  assert.equal(state.used,1)
  tick(12200)
  assert.equal(state.used,2)
  activate('back',12300)
  activate('menu')
  activate('practice')
  activate('start',13000)
  tick(16000)
  tick(31000)
  assert.match(resultLine(state),/Practice.*DNF/)
  assert.equal(state.used,2)
  activate('menu')
  activate('daily')
  clock.date=new Date(2026,2,9,0,1)
  activate('start',32000)
  tick(35000)
  assert.equal(state.number,day)
  assert.equal(state.used,3)
  tick(50000)
  activate('retry',50100)
  assert.equal(state.screen,'result')
  activate('menu')
  assert.equal(state.number,day+1)
  assert.equal(cornerNumber(clock.date),day+1)
  assert.equal(state.used,0)
})

test('help freezes the car, silences audio and restores focus after a safe countdown',()=>{
  const {state,activate,tick,calls,focus,input,blur}=setup()
  activate('daily')
  activate('start',0)
  tick(3000)
  input('Space',true,3000+ms(ref.inputs[0]))
  activate('help',5700,'drive')
  const car=state.run.car
  const frozen=car.tick
  input('Space',false,5800)
  tick(19000)
  assert.equal(car.tick,frozen)
  assert.equal(calls.at(-1),'pause')
  activate('back',19000)
  tick(21999)
  assert.equal(state.screen,'countdown')
  tick(22000)
  assert.equal(focus.at(-1),'drive')
  assert.equal(state.regrip,true)
  assert.equal(state.used,1)
  assert.equal(car.tick,frozen)
  input(1,true,22000)
  input(1,false,22000+ms(ref.inputs[1]-frozen))
  assert.deepEqual(car.inputs,ref.inputs.slice(0,2))
  activate('help',22500,'drive')
  blur(23000)
  activate('back',24000)
  assert.equal(state.screen,'paused')
  assert.equal(calls.at(-1),'pause')
})

test('muted reduced-motion runs skip the reveal, stay silent and report actual results',()=>{
  const {state,activate,tick,calls,input}=setup()
  activate('settings')
  activate('sound')
  activate('motion')
  activate('back')
  activate('practice')
  activate('start',0)
  tick(3000)
  ref.inputs.forEach((t,i)=>input(1,i!==1,3000+ms(t)))
  tick(13000)
  assert.equal(state.screen,'result')
  assert.equal(state.stats.best,ref.speed)
  assert.equal(state.stats.GOLD+state.stats.PERFECT,1)
  assert.match(resultLine(state),/Practice.*\d+\.\d\d s.*(GOLD|PERFECT).*\+\d\.\d\d s to perfect.*\d+\.\d\d km\/h/)
  assert.ok(calls.every(id=>id==='pause'))
  for(const tall of [true,false]) {
    const view=display(tall)
    const ui=view.draw(state)
    assert.deepEqual(ui.controls.map(c=>c.id),['retry','menu','share','help'])
    assert.match(ui.controls[0].label,/UNLIMITED/)
    const help=ui.controls.at(-1).rect
    for(const screen of ['title','guide','stats','settings','preview','countdown','paused','race','share','help']) {
      const page=view.draw({...state,screen,under:'stats',count:3,run:['race','paused'].includes(screen)?state.run:null})
      assert.deepEqual(page.controls.find(c=>c.id==='help').rect,help)
      for(const {rect:[x,y,w,h]} of page.controls)
        assert.ok(x>=0 && x+w<=view.p.width && y>=0 && y+h<=view.p.height)
    }
  }
})
