import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ } from '../../src/simulation.js'
import { Run } from '../../src/run.js'
import { findReference } from '../../src/reference.js'
import { camera } from '../../src/driving.js'
import { display, revealDuration } from '../../src/ui.js'
import { mint, gold, colors } from '../../src/pixels.js'

const reference=findReference()
const [brake,turn,gas]=reference.inputs
const ms=tick=>1000*tick/HZ
function play(inputs,until=15*HZ) {
  const run=new Run(0)
  inputs.forEach((tick,i)=>{
    if(tick<=until) run.input(ms(tick),i===1?'up':'down')
  })
  run.advance(ms(until))
  return run
}

test('a clean pass leaves very little rubber, overloading the tyres marks both late braking and early gas',()=>{
  const clean=play(reference.inputs)
  const quick=play([brake,turn,gas-24])
  assert.equal(clean.car.offTime,0)
  assert.equal(quick.car.offTime,0)
  assert.ok(clean.skids.length<5 && quick.skids.length<15)
  for(const inputs of [[brake+36,turn,gas],[brake,turn,gas-180]]) {
    const run=play(inputs)
    assert.ok(run.car.offTime>0)
    assert.ok(run.skids.filter(mark=>mark.slip>0.6).length>=20)
    const sampled=new Run(0)
    for(let tick=0;tick<=15*HZ;tick+=2){
      const i=sampled.car.inputs.length
      if(inputs[i]<=tick) sampled.input(ms(inputs[i]),i===1?'up':'down')
      sampled.advance(ms(tick))
    }
    assert.deepEqual(sampled.skids,run.skids)
  }
})

test('curb motion is localized to tyre contact, stays within one pixel and leaves the HUD still',()=>{
  const run=play([280,380,gas],6.8*HZ)
  const clean=play(reference.inputs,6.8*HZ)
  assert.equal(run.car.curb,true)
  assert.equal(clean.car.curb,false)
  for(const tall of [false,true]) {
    const view=display(tall)
    const still={...run.car,curb:false}
    const pos=camera(tall,still)
    const offsets=new Set()
    for(let i=0;i<12;i++) {
      const car={...run.car,tick:run.car.tick+i}
      const cam=camera(tall,car)
      const delta=tall?cam.left-pos.left:cam.top-pos.top
      assert.ok(Math.abs(delta)<=1)
      offsets.add(delta)
      view.draw({screen:'race',run:{...run,car},reference})
      const {width:w,data}=view.p
      const shaken=data.slice()
      // Keep the cue clock identical so the progress bar doesn't move.
      view.draw({screen:'race',run:{...run,car:{...car,curb:false}},reference})
      assert.deepEqual(shaken.slice(-w*30),data.slice(-w*30))
      // The top banner covers the speed and time only. The rest is scenery.
      for(let row=0;row<30;row++) {
        const left=row*w
        assert.deepEqual(shaken.slice(left,left+132),data.slice(left,left+132))
      }
      if(delta) assert.notDeepEqual(shaken,data)
    }
    assert.equal(offsets.size,3)
  }
})

test('the mint apex marker stays clear of the instruments from braking through release on both layouts',()=>{
  for(const tall of [false,true]) {
    const view=display(tall)
    const approach=play(reference.inputs,brake)
    for(let tick=brake;tick<=turn;tick+=4) {
      approach.advance(ms(tick))
      view.draw({screen:'race',run:approach,reference})
      // Find the hollow 9-pixel mint diamond in the actual rendered frame.
      const {width:w,height:h,data}=view.p
      let found=false
      for(let y=5;y<h-50&&!found;y++) for(let x=5;x<w-5;x++) {
        const at=y*w+x
        if(data[at-4*w]===mint && data[at+4*w]===mint &&
           data[at-4]===mint && data[at+4]===mint && data[at]!==mint) found=true
      }
      assert.ok(found,'missing apex at tick '+tick)
    }
  }
})

test('the finish draws both paths over time, rolls the exit speed and settles within three seconds',()=>{
  const run=play(reference.inputs)
  const view=display(false)
  const {width:w,data}=view.p
  function paint(reveal) {
    const ui=view.draw({screen:'result',run,reference,reveal})
    assert.ok(data.every(i=>i<colors.length))
    const speed=data.slice(8*w,29*w).filter((_,i)=>i%w<65)
    const road=data.slice(105*w,145*w)
    return {label:ui.label,speed,amber:road.filter(c=>c===gold).length,green:road.filter(c=>c===mint).length}
  }
  assert.ok(revealDuration<=3000)
  const before=paint(160),during=paint(415),end=paint(revealDuration)
  assert.equal(during.label,'SHOW RESULT')
  assert.equal(end.label,'TRY AGAIN')
  assert.ok(during.amber>before.amber && during.green>before.green)
  assert.ok(end.amber>during.amber)
  assert.notDeepEqual(during.speed,end.speed)
  assert.deepEqual(end,paint(3000))
})
