import test from 'node:test'
import assert from 'node:assert/strict'
import {dailyBook,stars} from '../src/records.js'
import {navigation,resultLine} from '../src/navigation.js'
import {lessonReference,findReference,compare} from '../src/reference.js'
import {dailyCorner,campaignCorner} from '../src/daily.js'
import {replay,createCar,act,step} from '../src/simulation.js'
import {display} from '../src/ui.js'
import {rounds} from '../src/campaign.js'
import {tar,white,red} from '../src/pixels.js'

function game(data=new Map(),prepare,practice) {
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
  const audio={pause(){},start(){},update(){},finish(){},beep(){},stamp(){}}
  const book=dailyBook(storage)
  return {...navigation(lessonReference(),audio,()=>{},()=>new Date(2027,0,4),book,prepare,practice),book}
}

test('title asphalt stays clean and curb paint is continuous across wide layouts',()=>{
  for(const [w,h] of [[428,180],[500,208],[640,360]]) {
    const view=display(false,w,h)
    view.draw({screen:'title',number:369,used:0})
    const at=(x,y)=>view.p.data[(y+(h-180)/2)*w+w-180+x]
    for(let x=-50;x<5;x++) for(let y=119;y<155;y++) assert.equal(at(x,y),tar)
    for(let x=0;x<180;x++) {
      // The car shadow falls over the inner edge. Sample the six exposed
      // pixels on the outside of the curb, stopping at the viewport.
      const edge=130+Math.floor((180-x)*0.30)+Math.floor((180-x)*0.05)
      for(let y=edge-6;y<Math.min(edge,180);y++) assert.ok([red,white].includes(at(x,y)))
    }
  }
})

test('fast lesson startup exactly matches the simulation search, including the trace',()=>{
  assert.deepEqual(lessonReference(),findReference())
})

test('the first daily lesson can be skipped or finished without spending a start',()=>{
  for(const skip of [false,true]) {
    const {state,activate,tick,input,book}=game()
    activate('daily')
    const track=state.reference.track.name
    for(const portrait of [true,false]) {
      const ui=display(portrait).draw(state)
      assert.ok(ui.controls.some(c=>c.id==='learnDaily'))
      assert.match(ui.announcement,/spent at GO/)
    }
    state.ghost=[[1,2],[2,3]]
    activate('learnDaily')
    assert.equal(state.ghost,null)
    if(skip) activate('skipLesson')
    else {
      for(let i=1;i<=3;i++) {
        tick(i*10000)
        input('Space',i!==2,i*10000)
      }
      tick(40000)
      assert.equal(state.screen,'lessonDone')
      activate('free')
    }
    assert.equal(book.lessonComplete(),!skip)
    assert.equal(state.screen,'preview')
    assert.equal(state.reference.track.name,track)
    assert.equal(state.daily,true)
    assert.equal(book.read(state.number).length,0)
  }
})

test('late practice work cannot replace a daily preview or its help',async()=>{
  const practice=Promise.withResolvers(),daily=Promise.withResolvers()
  const {state,activate}=game(new Map([['one-corner.lesson','done']]),()=>daily.promise,()=>practice.promise)
  activate('practice')
  activate('back')
  activate('daily')
  activate('help')
  practice.resolve(campaignCorner(1))
  await Promise.resolve()
  assert.equal(state.under,'loading')
  daily.resolve(dailyCorner(state.number))
  await Promise.resolve()
  assert.equal(state.under,'preview')
  activate('back')
  assert.equal(state.reference.number,state.number)
})

test('daily best is shareable after reload and manual copy returns to the summary',()=>{
  const data=new Map()
  const {book,state:{number}}=game(data)
  book.write(number,[{reason:'finish',time:9.3,speed:120,medal:'SILVER'},null,null])
  const {activate,state}=game(data)
  activate('daily')
  assert.match(resultLine(state),/Daily #369 .*Best of 3 .*SILVER .*9.30 s .*120.00 km/)
  for(const portrait of [true,false]) {
    const view=display(portrait)
    assert.ok(view.draw(state).controls.some(c=>c.id==='share'))
    activate('share')
    assert.ok(view.draw(state).field)
    activate('back')
    assert.equal(state.screen,'complete')
  }
})

test('corrupt retained medals and nonexistent rounds cannot distort campaign progression',()=>{
  const r={reason:'finish',time:10,speed:100,medal:'GOLD',kept:'constructor'}
  const data=new Map([['one-corner.campaign',JSON.stringify({1:r,19:r,'01':r})]])
  const {book}=game(data)
  const results=book.campaign()
  assert.deepEqual(Object.keys(results),['1'])
  assert.equal(stars(results[1]),3)
  assert.equal(book.damaged,true)
})

test('no-cue challenges give advice the player can actually follow',()=>{
  for(const n of [371,374,375]) {
    const ref=dailyCorner(n)
    const {tip}=compare(replay([],undefined,ref.track),ref)
    assert.match(tip,ref.help===1?/BAR/:/BEFORE THE RED BOARD/)
  }
  // The red board stands 60 m out. Every boards-only corner brakes before it.
  const days=Array.from({length:60},(_,i)=>[374+7*i,375+7*i]).flat().map(dailyCorner)
  for(const ref of [...days,...rounds.map((_,i)=>campaignCorner(i+1))].filter(r=>r.help===0)) {
    const car=createCar(ref.track)
    for(let k=0;!car.result;step(car)) if(ref.inputs[k]===car.tick) {
      if(k%3===0) assert.ok(car.track.bend-car.x>=59.5,ref.track.name)
      act(car,k++%3===1?'up':'down')
    }
  }
})
