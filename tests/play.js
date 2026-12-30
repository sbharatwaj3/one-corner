// Play through the browser entry point with a virtual clock and in-memory canvas.
// Run directly with node tests/play.js. No browser automation package is needed.
import assert from 'node:assert/strict'
import {findReference} from '../src/reference.js'
import {HZ} from '../src/simulation.js'

class Control extends EventTarget {
  style = {}
  dataset = {}
  replaceChildren(...children) { this.children=children }
  select() { this.selected=true }
  setPointerCapture() {}
  setAttribute(key,value) { this[key]=value }
  getAttribute(key) { return this[key] }
  focus() { document.activeElement=this }
  fire(type, props) { this.dispatchEvent(Object.assign(new Event(type),props)) }
}

const controls = Object.fromEntries(['main','canvas','#controls','textarea','[role=status]'].map(key=>[key,new Control()]))
const buttons=()=>controls['#controls'].children
const get=id=>buttons().find(b=>b.dataset.id===id)
const click=id=>get(id).fire('click')
let now=0, nextFrame, lastFrame
controls.canvas.getContext=()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:frame=>{lastFrame=frame.data}
})
Object.assign(globalThis,{
  window:new Control(),
  document:Object.assign(new Control(),{querySelector:key=>controls[key],createElement:()=>new Control()}),
  innerWidth:1280,innerHeight:720,devicePixelRatio:1,
  requestAnimationFrame:fn=>{ nextFrame=fn }
})
performance.now=()=>now
await import('../src/game.js')
const ref=findReference()
const key=(type,code='Space',repeat=false)=>window.fire(type,{code,repeat})
const tap=(code='Space')=>{ key('keydown',code); key('keyup',code) }
let capture
function pointer(type) {
  if(type==='pointerdown') capture=get('drive')
  capture.fire(type,{button:0,isPrimary:true,pointerId:1})
}
function advance(at) {
  while (now+1000/60<at) {
    now+=1000/60
    nextFrame(now)
  }
  now=at
  nextFrame(now)
}
function expect(label) {
  assert.equal(buttons()[0]['aria-label'],label)
  console.log(Math.round(now)+'ms',controls['[role=status]'].textContent)
}

expect('DAILY CORNER')
assert.deepEqual(buttons().map(b=>b.dataset.id),['daily','practice','guide','stats','settings','help'])
advance(5000)
expect('DAILY CORNER')
tap('ArrowDown')
tap('ArrowDown')
assert.equal(document.activeElement,get('guide'))
click('help')
expect('BACK')
tap('Escape')
assert.equal(document.activeElement,get('guide'))
tap()
expect('BACK')
assert.match(controls['[role=status]'].textContent,/GOLD.*SILVER.*BRONZE.*No medal/)
tap('Escape')
click('practice')
expect('START RUN')
assert.equal(lastFrame.length,320*180*4)
assert.equal(new Set(new Uint32Array(lastFrame.buffer)).size,8)
get('help').focus()
click('help')
expect('BACK')
tap('Escape')
expect('START RUN')
assert.equal(document.activeElement,get('help'))
get('start').focus()
key('keydown')
advance(5500)
key('keydown','Space',true)
key('keyup')
advance(8000)
expect('HOLD TO BRAKE')
advance(9100)
window.fire('blur')
advance(13100)
expect('RESUME')
key('keydown')
key('keyup')
advance(16100)
for (const [i,tick] of ref.inputs.entries()) {
  advance(15000+tick*1000/HZ)
  key(i===1?'keyup':'keydown')
}
key('keyup')
advance(26000)
expect('TRY AGAIN / UNLIMITED')
assert.match(controls['[role=status]'].textContent,/GOLD/)
innerWidth=390
innerHeight=844
window.fire('resize')
assert.equal(lastFrame.length,180*320*4)
click('retry')
advance(29000)
expect('HOLD TO BRAKE')
advance(31600)
pointer('pointerdown')
expect('RELEASE TO TURN')
click('pause')
pointer('pointerup')
expect('RESUME')
click('help')
expect('BACK')
click('help')
expect('RESUME')
click('resume')
advance(34600)
expect('Hold again then release')
pointer('pointerdown')
advance(35500)
pointer('pointerup')
expect('TAP FOR GAS')
advance(40900)
pointer('pointerdown')
pointer('pointerup')
expect('FULL THROTTLE')
advance(44000)
expect('TRY AGAIN / UNLIMITED')
assert.match(controls['[role=status]'].textContent,/SILVER|BRONZE/)
key('keydown')
key('keyup')
advance(62000)
expect('TRY AGAIN / UNLIMITED')
assert.match(controls['[role=status]'].textContent,/RAN WIDE/)

// Hold the throttle through the stripe. Repeats and the eventual release
// must leave the reveal alone. A new press skips it without retrying.
for(const touch of [true,false]) {
  const press=()=>touch?pointer('pointerdown'):key('keydown')
  const release=()=>touch?pointer('pointerup'):key('keyup')
  const origin=now+3000
  if(touch) click('retry')
  else tap()
  advance(origin)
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
  if(touch) click('skip')
  else tap()
  expect('TRY AGAIN / UNLIMITED')
  assert.match(controls['[role=status]'].textContent,/GOLD/)
  const settled=lastFrame.slice()
  advance(now+1600)
  assert.deepEqual(lastFrame,settled)
}

click('menu')
click('daily')
expect('START RUN')
assert.match(controls['[role=status]'].textContent,/TRY 1 OF 3/)
click('start')
for(const count of [3,2,1]) {
  assert.match(controls['[role=status]'].textContent,new RegExp('Starting '+count))
  if(count===2) {
    click('help')
    advance(now+4400)
    click('back')
    assert.match(controls['[role=status]'].textContent,/Starting 2/)
  }
  advance(now+1000)
}
assert.equal(document.activeElement,get('drive'))
pointer('pointerdown')
pointer('pointercancel')
expect('RESUME')
click('restart')
advance(now+3000)
tap('Escape')
expect('RESUME')
tap('Escape')
advance(now+3000)
const origin=now
for(const [i,tick] of ref.inputs.entries()) {
  advance(origin+tick*1000/HZ)
  key(i===1?'keyup':'keydown')
}
advance(origin+13000)
key('keydown','Space',true)
key('keyup')
expect('TRY AGAIN / 1 LEFT')
assert.deepEqual(buttons().map(b=>b.dataset.id),['retry','menu','share','help'])
let copied
Object.defineProperty(navigator,'clipboard',{value:{writeText:async line=>{copied=line}}})
click('share')
await Promise.resolve()
assert.match(copied,/Daily #\d+.*try 2\/3.*GOLD.*120 km\/h/)
console.log(copied)
assert.equal(get('share')['aria-label'],'SHARE / COPIED')
navigator.clipboard.writeText=async()=>{throw Error('denied')}
click('share')
await new Promise(resolve=>setImmediate(resolve))
expect('BACK')
assert.equal(controls.textarea.value,copied)
assert.ok(controls.textarea.selected && !controls.textarea.hidden)
tap('Escape')
assert.equal(document.activeElement,get('share'))
click('retry')
advance(now+19000)
expect('TRY AGAIN / 0 LEFT')
assert.ok(get('retry').disabled)
click('menu')
click('daily')
expect('PRACTICE')
tap('Escape')
click('stats')
expect('BACK')
assert.match(controls['[role=status]'].textContent,/5 finishes in 7 runs/)
click('back')
click('settings')
click('sound')
click('motion')
assert.equal(get('sound')['aria-pressed'],'false')
assert.equal(get('motion')['aria-pressed'],'true')
tap('Escape')
expect('DAILY CORNER')
