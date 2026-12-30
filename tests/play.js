// Play through the browser entry point with a virtual clock and in-memory canvas.
// Run directly with node tests/play.js. No browser automation package is needed.
import assert from 'node:assert/strict'
import {findReference} from '../src/reference.js'
import {HZ} from '../src/simulation.js'

class Control extends EventTarget {
  style = {}
  setPointerCapture() {}
  setAttribute(key,value) { this[key]=value }
  focus() { document.activeElement=this }
  fire(type, props) { this.dispatchEvent(Object.assign(new Event(type),props)) }
}

const controls = Object.fromEntries(['main','canvas','#action','#pause','#utility','[role=status]'].map(key=>[key,new Control()]))
const action=controls['#action'], utility=controls['#utility']
let now=0, nextFrame, lastFrame
controls.canvas.getContext=()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:frame=>{lastFrame=frame.data}
})
Object.assign(globalThis,{
  window:new Control(),
  document:Object.assign(new Control(),{querySelector:key=>controls[key]}),
  innerWidth:1280,innerHeight:720,devicePixelRatio:1,
  requestAnimationFrame:fn=>{ nextFrame=fn }
})
performance.now=()=>now
await import('../src/game.js')
const ref=findReference()
const key=(type,code='Space',repeat=false)=>window.fire(type,{code,repeat})
const pointer=type=>action.fire(type,{button:0,isPrimary:true,pointerId:1})
function advance(at) {
  while (now+1000/60<at) {
    now+=1000/60
    nextFrame(now)
  }
  now=at
  nextFrame(now)
}
function expect(label) {
  assert.equal(action['aria-label'],label)
  console.log(Math.round(now)+'ms',controls['[role=status]'].textContent)
}

expect('START RUN')
assert.equal(lastFrame.length,320*180*4)
assert.equal(new Set(new Uint32Array(lastFrame.buffer)).size,8)
utility.focus()
utility.fire('click')
expect('BACK')
key('keydown','Escape')
expect('START RUN')
key('keydown')
advance(500)
key('keydown','Space',true)
key('keyup')
expect('HOLD TO BRAKE')
advance(1100)
window.fire('blur')
advance(5100)
expect('RESUME')
key('keydown')
key('keyup')
for (const [i,tick] of ref.inputs.entries()) {
  advance(4000+tick*1000/HZ)
  key(i===1?'keyup':'keydown')
}
key('keyup')
advance(15000)
expect('TRY AGAIN')
assert.match(controls['[role=status]'].textContent,/GOLD/)
innerWidth=390
innerHeight=844
window.fire('resize')
assert.equal(lastFrame.length,180*320*4)
pointer('pointerdown')
pointer('pointerup')
expect('HOLD TO BRAKE')
advance(17600)
pointer('pointerdown')
expect('RELEASE TO TURN')
controls['#pause'].fire('click')
pointer('pointerup')
expect('RESUME')
utility.fire('click')
expect('BACK')
utility.fire('click')
expect('RESUME')
pointer('pointerdown')
advance(18500)
pointer('pointerup')
expect('TAP FOR GAS')
advance(23900)
pointer('pointerdown')
pointer('pointerup')
expect('FULL THROTTLE')
advance(27000)
expect('TRY AGAIN')
assert.match(controls['[role=status]'].textContent,/SILVER|BRONZE/)
key('keydown')
key('keyup')
advance(42000)
expect('TRY AGAIN')
assert.match(controls['[role=status]'].textContent,/RAN WIDE/)

// Hold the throttle through the stripe. Repeats and the eventual release
// must leave the reveal alone. A new press skips it without retrying.
for(const touch of [true,false]) {
  const press=()=>touch?pointer('pointerdown'):key('keydown')
  const release=()=>touch?pointer('pointerup'):key('keyup')
  const origin=now
  press()
  release()
  for(const [i,tick] of ref.inputs.entries()) {
    advance(origin+tick*1000/HZ)
    if(i===1) release()
    else press()
  }
  advance(origin+ref.time*1000+250)
  expect('SHOW RESULT')
  if(!touch) key('keydown','Space',true)
  release()
  expect('SHOW RESULT')
  press()
  release()
  expect('TRY AGAIN')
  assert.match(controls['[role=status]'].textContent,/GOLD/)
  const settled=lastFrame.slice()
  advance(now+1600)
  assert.deepEqual(lastFrame,settled)
}
