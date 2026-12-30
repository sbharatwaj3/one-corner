// Play through the browser entry point with a virtual clock and in-memory canvas.
// Run directly with node tests/play.js. No browser automation package is needed.
import assert from 'node:assert/strict'
import {HZ} from '../src/simulation.js'
import {dailyCorner,practiceCorner} from '../src/daily.js'
import {cornerNumber} from '../src/navigation.js'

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
const saved=new Map()
Object.defineProperty(globalThis,'localStorage',{value:{
  setItem:(k,v)=>saved.set(k,v),getItem:k=>saved.get(k)??null,removeItem:k=>saved.delete(k)
}})
await import('../src/game.js')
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

// Free runs show how far away the next medal is.
function settled() {
  assert.match(buttons()[0]['aria-label'],/^TRY AGAIN \/ (UNLIMITED|(TOP|PERFECT|GOLD|SILVER|BRONZE) -\d\.\d\d)$/)
  console.log(Math.round(now)+'ms',controls['[role=status]'].textContent)
}
expect('DAILY CORNER')
assert.deepEqual(buttons().map(b=>b.dataset.id),['daily','campaign','practice','guide','stats','settings','help'])
advance(5000)
expect('DAILY CORNER')
tap('ArrowDown')
tap('ArrowDown')
tap('ArrowDown')
assert.equal(document.activeElement,get('guide'))
click('help')
expect('BACK')
tap('Escape')
assert.equal(document.activeElement,get('guide'))
tap()
expect('REPLAY LESSON')
assert.equal(get('back')['aria-label'],'BACK')
assert.match(controls['[role=status]'].textContent,/PERFECT.*GOLD.*SILVER.*BRONZE.*OFF ROAD/)
tap('Escape')
function learn(touch) {
  const press=()=>touch?pointer('pointerdown'):key('keydown')
  const release=()=>touch?pointer('pointerup'):key('keyup')
  for(const [i,cue] of ['HOLD NOW / BRAKE','RELEASE NOW / TURN IN','TAP NOW / THROTTLE'].entries()) {
    advance(now+[4000,2000,6500][i])
    expect(cue)
    const frame=lastFrame.slice()
    advance(now+10000)
    assert.deepEqual(lastFrame,frame)
    if(i===1) release()
    else press()
  }
  release()
  advance(now+2000)
  expect('FREE PRACTICE')
  assert.match(controls['[role=status]'].textContent,/Lesson complete.*119\.87 KM/)
}
tap('ArrowUp')
assert.equal(document.activeElement,get('practice'))
tap()
expect('GET READY / BRAKE')
learn(false)
// Pin the random draw so later runs can test precise timing errors.
const random=Math.random
Math.random=()=>1/2**32
tap()
Math.random=random
const ref=practiceCorner(undefined,0)
expect('START RUN')
assert.ok(controls['[role=status]'].textContent.includes(ref.track.name))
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
advance(now+500)
key('keydown','Space',true)
key('keyup')
advance(now+2500)
expect('HOLD TO BRAKE')
advance(now+1100)
window.fire('blur')
advance(now+4000)
expect('RESUME')
key('keydown')
key('keyup')
advance(now+3000)
const start=now-1100
for (const [i,tick] of ref.inputs.entries()) {
  advance(start+tick*1000/HZ)
  key(i===1?'keyup':'keydown')
}
key('keyup')
advance(start+13000)
settled()
assert.match(controls['[role=status]'].textContent,/GOLD|PERFECT/)
innerWidth=390
innerHeight=844
window.fire('resize')
// 390 x 844 fits a 2x picture, 196 x 422 once it reaches every edge.
assert.equal(lastFrame.length,196*422*4)
click('retry')
advance(now+3000)
expect('HOLD TO BRAKE')
const [brake,turn,gas]=ref.inputs
const pausedStart=now+3000
advance(now+(brake-18)*1000/HZ)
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
advance(now+3000)
expect('Hold again then release')
pointer('pointerdown')
advance(pausedStart+(turn+18)*1000/HZ)
pointer('pointerup')
expect('TAP FOR GAS')
advance(pausedStart+(gas+18)*1000/HZ)
pointer('pointerdown')
pointer('pointerup')
expect('FULL THROTTLE')
advance(pausedStart+13000)
settled()
assert.match(controls['[role=status]'].textContent,/SILVER|BRONZE/)
key('keydown')
key('keyup')
advance(now+18000)
settled()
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
  settled()
  assert.match(controls['[role=status]'].textContent,/GOLD|PERFECT/)
  const still=lastFrame.slice()
  advance(now+1600)
  assert.deepEqual(lastFrame,still)
}

controls.canvas.fire('pointerdown',{isPrimary:true,pointerId:3,clientX:40,clientY:130})
controls.canvas.fire('pointerup',{pointerId:3,clientX:205,clientY:142})
expect('START RUN')
assert.ok(controls['[role=status]'].textContent.includes(ref.track.name))
click('back')
click('guide')
click('lesson')
learn(true)
click('free')
expect('START RUN')
const description=controls['[role=status]'].textContent
click('new')
expect('START RUN')
assert.notEqual(controls['[role=status]'].textContent,description)
click('back')
assert.deepEqual([...saved.keys()],['one-corner.lesson'])
click('daily')
const daily=dailyCorner(cornerNumber(new Date()))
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
tap()
advance(now+3000)
const origin=now
for(const [i,tick] of daily.inputs.entries()) {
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
assert.match(copied,/Daily #\d+.*try 2\/3.*(GOLD|PERFECT)/)
assert.ok(copied.endsWith(daily.speed.toFixed(2)+' km/h'))
assert.ok(copied.includes(daily.track.name))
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
assert.match(controls['[role=status]'].textContent,/Best\. \d+\.\d\d S \/ \d+\.\d\d/)
tap('Escape')
expect('PRACTICE')
assert.match(controls['[role=status]'].textContent,/Best finish.*(GOLD|PERFECT)/)
click('menu')
click('daily')
expect('PRACTICE')
click('practice')
expect('START RUN')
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
await import('../src/game.js?reload')
click('practice')
expect('START RUN')
click('back')
click('guide')
click('lesson')
click('skipLesson')
expect('START RUN')
click('back')
click('daily')
expect('PRACTICE')
assert.match(controls['[role=status]'].textContent,/Best finish.*(GOLD|PERFECT)/)

// Exercise the browser's asynchronous module entry point in-process.
// Hold its response until after the player has asked to see the map.
saved.clear()
let sendDay
globalThis.Worker=class {
  constructor(url,options) {
    assert.equal(options.type,'module')
    sendDay=async()=>{
      globalThis.self={postMessage:data=>this.onmessage({data:structuredClone(data)})}
      await import(url)
      self.onmessage({data:this.number})
    }
  }
  postMessage(number) { this.number=number }
  terminate() {}
}
await import('../src/game.js?async')
click('daily')
expect('BACK')
assert.match(controls['[role=status]'].textContent,/Preparing/)
await sendDay()
expect('START RUN')
assert.ok(controls['[role=status]'].textContent.includes(daily.track.name))
