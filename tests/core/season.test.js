import test from 'node:test'
import assert from 'node:assert/strict'
import {dailyCorner,campaignCorner,practiceCorner,week,weekdayOf,weekly} from '../../src/daily.js'
import {checked,drills} from '../../src/checked.js'
import {rounds,needed} from '../../src/campaign.js'
import {HZ,replay,makeCourse,pointAt,road,corners} from '../../src/simulation.js'
import {compare,findReference} from '../../src/reference.js'
import {navigation,resultLine} from '../../src/navigation.js'
import {dailyBook,stars} from '../../src/records.js'
import {display,chase} from '../../src/ui.js'
import {towards} from '../../src/arrows.js'
import {surface,ink} from '../../src/pixels.js'

const pine=findReference()
const silent={pause(){},start(){},update(){},finish(){},stamp(){},beep(){}}
const golden=medal=>medal==='GOLD' || medal==='PERFECT'
const inputsOf=(ref,shift=0)=>ref.inputs.map(n=>n+shift)
function storage(entries=[['one-corner.lesson','done']]) {
  const map=new Map(entries)
  return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
}
function open({store=storage(),date=new Date(2027,0,4,12)}={}) {
  const clock={date}
  const nav=navigation(pine,silent,()=>{},()=>clock.date,dailyBook(store))
  return {...nav,store,clock,now:0}
}
// Start from a preview or a retry and hit the given ticks.
function run(game,id,ticks) {
  game.activate(id,game.now)
  while(game.state.screen==='countdown') game.tick(game.now+=50)
  const origin=game.state.run.origin
  ticks.forEach((n,i)=>game.input('Space',i!==1,origin+n*1000/HZ+0.01))
  if(ticks.length===3) game.input('Space',false,origin+ticks[2]*1000/HZ+1)
  game.now=origin+16000
  game.tick(game.now)
  game.tick(game.now+=3000)
  assert.equal(game.state.screen,'result')
  return compare(game.state.run.car.result,game.state.reference)
}

test('a year of weekday corners: hitting every cue earns gold, perfect is reachable, coasting fails',()=>{
  const seen=new Set()
  for(let number=weekly;number<weekly+364;number++) {
    const ref=dailyCorner(number)
    const plan=week[weekdayOf(number)]
    assert.equal(ref.shape,plan.shape)
    assert.deepEqual(ref.catches,plan.catches)
    const {track,best}=ref
    assert.equal(!!track.wet,plan.catches.includes('WET'))
    assert.equal(!!track.kerb,plan.catches.includes('CURB'))
    assert.equal(!!track.bumps,plan.catches.includes('BUMPS'))
    const cued=replay(ref.inputs,undefined,track), ideal=replay(best.inputs,undefined,track)
    assert.ok(golden(compare(cued,ref).medal),'#'+number)
    assert.equal(compare(ideal,ref).medal,'PERFECT','#'+number)
    assert.equal(compare(replay([],undefined,track),ref).medal,null)
    assert.ok(ref.gold>=0.04 && ref.gold<=0.2 && ref.time<13)
    seen.add(JSON.stringify([track.degrees,track.radius,track.approach,track.exit,track.direction,track.second]))
  }
  assert.equal(seen.size,364,'no two days share a corner')
  assert.ok(checked.every(rows=>rows.length>=52))
  // January 4, 2027 is a Monday.
  assert.equal(week[weekdayOf(dailyCorner(369).number)].day,'MONDAY')
  assert.deepEqual(dailyCorner(400),dailyCorner(400))
})

test('gold gets rarer from Monday to Sunday and precision always pays',()=>{
  let seed=7
  const random=()=>(seed=seed*48271%2147483647)/2147483647
  const noise=ms=>Math.round(ms*HZ/1000*Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random()))
  const rate=(ref,ms)=>{
    let hits=0
    for(let i=0;i<60;i++) if(golden(compare(replay(ref.inputs.map(n=>n+noise(ms)),undefined,ref.track),ref).medal)) hits++
    return hits/60
  }
  const golds=week.map((_,day)=>{
    const refs=Array.from({length:8},(_,i)=>dailyCorner(369+day+7*i))
    const mean=ms=>refs.reduce((sum,ref)=>sum+rate(ref,ms),0)/refs.length
    const steady=mean(20),decent=mean(50),loose=mean(90)
    assert.ok(steady>decent && decent>loose,[day,steady,decent,loose].join(' '))
    return decent
  })
  assert.ok(golds[0]>golds[3]+0.08 && golds[3]>golds[6],golds.join(' '))
  assert.ok(golds[0]<0.55 && golds[6]<0.25)
})

test('sequences measure the road through both bends, and catches change the drive',()=>{
  for(const [direction,turn] of [[1,1],[1,-1],[-1,1],[-1,-1]]) {
    const track=makeCourse({direction,degrees:62,radius:44,second:{link:12,degrees:55,radius:40,turn}})
    for(let s=-60;s<corners(track)+30;s+=7) for(const offset of [-9,0,9]) {
      const [x,y]=pointAt(track,s,offset), at=road(x,y*direction,track)
      assert.ok(Math.abs(at.s-s)<1e-6 && Math.abs(at.offset-offset)<1e-6)
    }
  }
  const base={degrees:85,radius:55,approach:160,exit:35}
  const [brake,turn,gas]=[340,440,1010]
  const dry=replay([brake,turn,gas],undefined,makeCourse(base))
  const wet=replay([brake,turn,gas],undefined,makeCourse({...base,wet:true}))
  const bumpy=replay([brake,turn,gas],undefined,makeCourse({...base,bumps:[60,38]}))
  assert.ok(wet.peakWide>dry.peakWide+1 && bumpy.peakWide>dry.peakWide+1)
  // Cutting in is worse on a tall curb.
  const cut=[brake-30,turn-30,gas]
  const flat=replay(cut,undefined,makeCourse(base)), tall=replay(cut,undefined,makeCourse({...base,kerb:true}))
  assert.ok(flat.peakInside>14)
  assert.ok(tall.reason!=='finish' || tall.time>flat.time+0.1)
})

test('campaign stars open rounds, survive a reload and never touch the daily',()=>{
  const game=open()
  const {state,activate}=game
  activate('campaign')
  assert.equal(state.screen,'campaign')
  const view=display(false)
  let ui=view.draw({...state,focus:'round1'})
  assert.equal(ui.controls.filter(c=>c.id.startsWith('round') && !c.disabled).length,1)
  activate('round2')
  assert.equal(state.screen,'campaign','a locked round stays shut')
  let total=0
  for(let n=1;n<=rounds.length;n++) {
    activate('round'+n)
    assert.equal(state.screen,'preview')
    assert.equal(state.reference.track.name,rounds[n-1].name)
    const {medal}=run(game,'start',inputsOf(state.reference))
    assert.ok(golden(medal),'round '+n)
    total+=3
    assert.equal(state.stars,total)
    if(n===1) assert.equal(state.opened,2)
    ui=view.draw(state)
    assert.equal(ui.controls[1].id,n<12?'next':'rounds')
    if(n<12) {
      activate('next')
      assert.equal(state.round,n+1)
    }
    activate('back')
    if(state.screen==='preview') activate('back')
    assert.equal(state.screen,'campaign')
  }
  assert.ok(needed(12)<=11*3)
  assert.match(resultLine({...state,run:{car:{result:{reason:'wide',time:5,speed:90,inputs:[1]}}}}),/Campaign round 12/)
  // A worse run never costs a star.
  activate('round1')
  run(game,'start',[])
  const again=open({store:game.store})
  again.activate('campaign')
  assert.equal(again.state.stars,36)
  assert.deepEqual([...game.store.map.keys()].filter(k=>k.includes('daily')),[])
  // One damaged round does not take the rest with it.
  const saved=JSON.parse(game.store.map.get('one-corner.campaign'))
  saved[3]={reason:'finish',time:'fast'}
  game.store.map.set('one-corner.campaign',JSON.stringify(saved))
  const damaged=open({store:game.store})
  damaged.activate('campaign')
  assert.equal(damaged.state.stars,33)
  assert.equal(damaged.state.damaged,true)
  damaged.activate('menu')
  damaged.activate('settings')
  damaged.activate('reset')
  damaged.activate('confirmReset')
  assert.equal(game.store.map.has('one-corner.campaign'),false)
})

test('each catch is met in the campaign and named on the preview',()=>{
  const met=new Set(rounds.flatMap(r=>[r.shape,...r.catches]))
  for(const {shape,catches} of week) for(const id of [shape,...catches]) assert.ok(met.has(id),id)
  for(const [i,{shape,catches}] of rounds.entries()) {
    const ref=campaignCorner(i+1)
    assert.ok(golden(compare(replay(ref.inputs,undefined,ref.track),ref).medal))
    for(const tall of [false,true]) {
      const {announcement}=display(tall).draw({screen:'preview',round:i+1,reference:ref,daily:false,run:null})
      for(const id of [shape==='BEND'?'ONE BEND':shape,...catches]) assert.ok(announcement.includes(id))
    }
  }
  for(const [shape,catches,row] of drills) assert.ok(shape && Array.isArray(catches) && row.length===8)
  for(let seed=0;seed<24;seed++) {
    const ref=practiceCorner(undefined,seed)
    assert.equal(compare(replay(ref.best.inputs,undefined,ref.track),ref).medal,'PERFECT')
  }
})

test('presses long before the braking zone are ignored and cannot burn a daily try',()=>{
  const game=open()
  const {state,activate,tick,input}=game
  activate('daily')
  activate('start',0)
  tick(3000)
  for(let i=0;i<6;i++) {
    input('Space',true,3050+i*200)
    assert.equal(state.early,true)
    input('Space',false,3100+i*200)
  }
  assert.deepEqual(state.run.car.inputs,[])
  state.reference.inputs.forEach((n,i)=>input('Space',i!==1,3000+n*1000/HZ+0.01))
  tick(19000)
  assert.ok(golden(state.best.medal))
})

test('a run that can no longer finish ends within seconds',()=>{
  let longest=0
  for(const number of [369,370,371,372,373,374,375]) {
    const ref=dailyCorner(number)
    for(const [hold,wait] of [[6,6],[10,40],[200,20],[320,10],[25,300]]) {
      const game=open({date:new Date(2026,0,number,12)})
      game.activate('daily')
      game.activate('start',0)
      game.tick(3000)
      const at=[ref.inputs[0]-60,ref.inputs[0]-60+hold,ref.inputs[0]-60+hold+wait]
      at.forEach((n,i)=>game.input('Space',i!==1,3000+n*1000/HZ+0.01))
      let now=3000+at[2]*1000/HZ
      const from=now
      while(game.state.screen==='race') game.tick(now+=16)
      const {reason}=game.state.run.car.result
      if(reason!=='finish') longest=Math.max(longest,now-from)
      // The result is the one the full simulation gives.
      assert.deepEqual(game.state.run.car.result,replay(game.state.run.car.inputs,undefined,ref.track))
    }
  }
  assert.ok(longest>0 && longest<=3100,'waited '+longest+' ms')
})

test('every retry counts 3, 2, 1 and the ghost is your best run',()=>{
  const game=open()
  const {state,activate,tick}=game
  activate('campaign')
  activate('round1')
  run(game,'start',inputsOf(state.reference,6))
  assert.equal(state.ghost,null)
  activate('retry',game.now)
  assert.equal(state.count,3)
  tick(game.now+3000)
  assert.equal(state.screen,'race')
  const trace=[]
  replay(state.rival.inputs,trace,state.reference.track)
  assert.deepEqual(state.ghost,trace)
  activate('menu')
  activate('daily')
  run(game,'start',inputsOf(state.reference))
  activate('retry',game.now)
  assert.equal(state.count,3)
  tick(game.now+3000)
  assert.ok(state.ghost.length>50)
  // A damaged save cannot break the next run.
  const [key,value]=[...game.store.map].find(([k])=>k.startsWith('one-corner.daily.'))
  game.store.map.set(key,value.replaceAll(/"inputs":\[[^\]]*\]/g,'"inputs":["x",null,3]'))
  activate('pause',game.now+3100)
  activate('restart',game.now+3200)
  tick(game.now+6200)
  assert.equal(state.screen,'race')
  assert.equal(state.ghost,null)
})

test('one missed day a week is forgiven, before and after you play today',()=>{
  const finish=[{reason:'finish',time:10,speed:110,medal:'GOLD'}]
  const history=(days,today)=>{
    const book=dailyBook(storage([]))
    for(const day of days) book.write(day,finish)
    return book.history(today)
  }
  // 369 is a Monday.
  let h=history([369,370,372],372)
  assert.equal(h.streak,3)
  assert.deepEqual([...h.saved],[371])
  assert.equal(history([369,370],372).streak,2,'yesterday was missed, today is still open')
  assert.equal(history([369,371,373],373).streak,2,'a second miss in the same week ends it')
  assert.equal(history([369,372],372).streak,1,'two days in a row are not forgiven')
  h=history([373,374,376,377],377)
  assert.equal(h.streak,4,'Sunday missed')
  assert.equal(history([371,373,374,375,377],377).streak,5,'one miss in each of two weeks')
  assert.equal(history([],377).streak,0)
})

test('Escape always leads home, and the arrows reach every choice on every screen',()=>{
  const views=[display(false),display(true),display(false,500,206),display(true,256,342)]
  const visited=new Set()
  function check(game) {
    const {state}=game
    visited.add(state.screen)
    for(const view of views) {
      const {controls}=view.draw(state)
      for(const {rect:[x,y,w,h],id} of controls)
        assert.ok(x>=0 && y>=0 && x+w<=view.p.width && y+h<=view.p.height,state.screen+' '+id)
      if(state.screen==='race' || state.screen==='lesson') continue
      const open=controls.filter(c=>!c.disabled).map(c=>c.id)
      for(const start of open) {
        const reached=new Set([start]), queue=[start]
        while(queue.length) {
          const from=queue.pop()
          for(const code of ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']) {
            const next=towards(code,controls,from)
            assert.ok(open.includes(next))
            if(!reached.has(next)) { reached.add(next); queue.push(next) }
          }
        }
        assert.equal(reached.size,open.length,state.screen+' from '+start)
      }
    }
  }
  const paths={
    title:[],guide:['guide'],stats:['stats'],settings:['settings'],reset:['settings','reset'],
    campaign:['campaign'],round:['campaign','round1'],practice:['practice'],daily:['daily'],
    countdown:['daily','start'],race:['daily','start',4000],paused:['daily','start',4000,'pause'],
    result:['daily','start',19000,22000],free:['practice','start',19000,22000],stars:['campaign','round1','start',19000,22000],
    help:['settings','help'],lesson:['guide','lesson'],lessonPaused:['guide','lesson','pause'],share:['practice','start',19000,22000,'share'],
    complete:['daily','start',19000,22000,'retry',42000,60000,'retry',80000,99000,'back']
  }
  for(const [name,steps] of Object.entries(paths)) {
    const game=open()
    let now=0
    for(const step of steps) typeof step==='number' ? game.tick(now=step) : game.activate(step,now)
    if(name==='race') game.tick(now=4100)
    check(game)
    let presses=0
    while(game.state.screen!=='title') {
      game.activate('back',now+=10)
      assert.ok(++presses<=5,name+' is stuck on '+game.state.screen)
    }
  }
  for(const screen of ['title','campaign','guide','stats','settings','reset','preview','countdown','race','paused','result','complete','help','lesson','share'])
    assert.ok(visited.has(screen),screen)
})

test('the picture fills any size and keeps every control on it',()=>{
  const ref=dailyCorner(375)
  for(const [tall,w,h] of [[false,320,180],[false,384,190],[false,492,186],[false,342,256],[false,640,360],[true,180,320],[true,196,422],[true,256,342]]) {
    const view=display(tall,w,h)
    assert.equal(view.p.data.length,w*h)
    const {controls}=view.draw({screen:'title',number:375})
    assert.equal(controls.length,7)
    // The title art reaches the right edge and the menu panel the left one.
    const {data}=view.p
    if(!tall) for(let y=0;y<h;y++) assert.equal(data[y*w],0)
    // One solid yellow edge, three pixels wide, on every row of the panel.
    if(!tall) for(let y=0;y<h;y++) {
      const row=data.subarray(y*w,(y+1)*w), left=row.findIndex((c,x)=>x>150-0.4*Math.abs(y) && c===4 && row[x+1]===4 && row[x+2]===4 && row[x+3]===0 && row[x-1]===0)
      assert.ok(left>0,'row '+y)
    }
    view.draw({screen:'preview',number:375,daily:true,used:0,reference:ref,run:null})
  }
})

test('the next medal is always named with the distance left',()=>{
  const ref={time:10,gold:0.1}
  const at=(time,more={})=>chase({time,reason:'finish',offTime:0,inputs:[1,2,3],...more},ref)
  assert.equal(at(10.05),'PERFECT -0.03')
  assert.equal(at(10.13),'GOLD -0.03')
  assert.equal(at(10.5),'SILVER -0.10')
  assert.equal(at(11),'BRONZE -0.05')
  assert.equal(at(10.01),'')
  assert.equal(at(10.13,{reason:'wide'}),'')
  assert.equal(stars({medal:'PERFECT'}),3)
  assert.equal(stars({medal:'BRONZE'}),1)
  assert.equal(stars(undefined),0)
})

test('each start plays three beeps and a higher one for GO, and none with sound off',()=>{
  const calls=[]
  const audio={...silent,beep:go=>calls.push(go?'GO':'beep')}
  const nav=navigation(pine,audio,()=>{},()=>new Date(2027,0,4,12),dailyBook(storage()))
  const start=(id,now)=>{
    calls.length=0
    nav.activate(id,now)
    for(let t=now;t<=now+3100;t+=50) nav.tick(t)
    assert.equal(nav.state.screen,'race')
  }
  nav.activate('campaign')
  nav.activate('round1')
  start('start',0)
  assert.deepEqual(calls,['beep','beep','beep','GO'])
  start('restart',4000)
  assert.deepEqual(calls,['beep','beep','beep','GO'])
  nav.state.sound=false
  start('restart',8000)
  assert.deepEqual(calls,[])
})

test('campaign notes, catches and stars never print over each other',()=>{
  const width=text=>text.length*6-1
  // True when the label is on screen with nothing else drawn through it.
  function shows({p:{data,width:w,height:h}},label) {
    const sample=surface(width(label),7)
    sample.data.fill(255)
    sample.text(label,0,0,1)
    const on=[],off=[]
    sample.data.forEach((c,i)=>(c===255?off:on).push([i%sample.width,Math.floor(i/sample.width)]))
    for(let y=0;y<=h-7;y++) for(let x=0;x<=w-sample.width;x++) {
      const at=([i,j])=>data[(y+j)*w+x+i], color=at(on[0])
      if(color!==ink && on.every(q=>at(q)===color) && off.every(q=>at(q)===ink)) return true
    }
    return false
  }
  for(const [i,{note,shape,catches}] of rounds.entries()) for(const medal of [null,'BRONZE','PERFECT']) {
    const view=display(false)
    view.draw({screen:'preview',round:i+1,reference:campaignCorner(i+1),daily:false,run:null,rival:medal && {medal,time:9}})
    assert.ok(shows(view,note),'round '+(i+1)+' '+note)
    assert.ok(shows(view,[shape==='BEND'?'ONE BEND':shape,...catches].join(' / ')),'round '+(i+1)+' catches')
  }
})
