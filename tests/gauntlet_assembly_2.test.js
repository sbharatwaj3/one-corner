import test from 'node:test'
import assert from 'node:assert/strict'

// Start the real browser entry point on a virtual clock with stand-in page elements.
async function openGame(t) {
  class Element extends EventTarget {
    style={}
    dataset={}
    replaceChildren(...children) { this.children=children }
    select() {}
    setPointerCapture() {}
    setAttribute(key,value) { this[key]=value }
    getAttribute(key) { return this[key] }
    focus() { document.activeElement=this }
    fire(type,props) { this.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),props)) }
  }
  const parts=Object.fromEntries(['main','canvas','#controls','textarea','[role=status]'].map(k=>[k,new Element()]))
  let now=0,next
  parts.canvas.getContext=()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}), putImageData() {}
  })
  const saved=new Map()
  const put=(key,value)=>Object.defineProperty(globalThis,key,{value,configurable:true,writable:true})
  put('window',new Element())
  put('document',Object.assign(new Element(),{querySelector:k=>parts[k],createElement:()=>new Element()}))
  put('innerWidth',1366)
  put('innerHeight',768)
  put('devicePixelRatio',1)
  put('requestAnimationFrame',fn=>{next=fn})
  put('localStorage',{setItem:(k,v)=>saved.set(k,v),getItem:k=>saved.get(k)??null,removeItem:k=>saved.delete(k)})
  const realNow=performance.now
  performance.now=()=>now
  t.after(()=>{performance.now=realNow})
  await import('../src/game.js?gauntlet')
  const buttons=()=>parts['#controls'].children
  return {
    buttons,
    status:()=>parts['[role=status]'].textContent,
    click:id=>buttons().find(b=>b.dataset.id===id).fire('click'),
    down:code=>window.fire('keydown',{code,key:code,repeat:false}),
    up:code=>window.fire('keyup',{code,key:code}),
    wait(ms) {
      const end=now+ms
      while(now<end) { now=Math.min(end,now+1000/60); next(now) }
    }
  }
}

// "Make the corner playable using Space or a held pointer, with a clear ready state and a quick retry."
// After one arrow key press during a run, holding Space opens the pause menu instead of braking.
test('holding Space still brakes after an arrow key was pressed while driving',async t=>{
  const game=await openGame(t)
  const {dailyCorner,cornerNumber}=await import('../src/daily.js')
  const reference=dailyCorner(cornerNumber(new Date()))
  game.click('daily')
  game.click('start')
  game.wait(3100)
  assert.equal(game.buttons()[0]['aria-label'],'HOLD TO BRAKE')
  game.down('ArrowRight')
  game.up('ArrowRight')
  // Wait for the braking zone. Presses long before it are ignored.
  game.wait(1000*(reference.inputs[0]-60)/120)
  game.down('Space')
  assert.equal(game.buttons()[0]['aria-label'],'RELEASE TO TURN','Space should brake, but the screen says: '+game.status())
})

// "Use elapsed time across a fixed finish line for medal thresholds, with exit speed as the prominent result."
// "Show the time gap and one useful observation about the player's timing." How to Play promises "GOLD 0.20".
// A finish 0.203 s behind is shown as "+0.20 S" but gets Silver, so the screen contradicts the stated Gold limit.
test('a result that shows a gap of +0.20 S is awarded the Gold that How to Play promises for it',async()=>{
  const {dailyCorner}=await import('../src/daily.js')
  const {display}=await import('../src/ui.js')
  const {surface}=await import('../src/pixels.js')
  const {Run}=await import('../src/run.js')
  const {act}=await import('../src/simulation.js')
  const reference=dailyCorner(363)
  const run=new Run(0,reference.track)
  const late=[0,9,9]
  reference.inputs.forEach((tick,i)=>{
    run.advanceTo(tick+late[i])
    act(run.car,i===1?'up':'down')
  })
  run.advanceTo(15*120)
  assert.equal(run.car.result.reason,'finish')
  assert.equal(run.car.result.offTime,0)
  const base={number:363,used:1,attempt:1,daily:true,reference,run:null,stats:{},reduced:true}
  const view=display(false)
  const guide=view.draw({...base,screen:'guide'}).announcement
  const {announcement}=view.draw({...base,run,screen:'result'})
  // Look for the same lettering in any single color anywhere on the finished screen.
  function shows(label) {
    const blank=255,width=label.length*6-1
    const sample=surface(width,7)
    sample.data.fill(blank)
    sample.text(label,0,0,1)
    const on=[],off=[]
    sample.data.forEach((c,i)=>(c===blank?off:on).push([i%width,Math.floor(i/width)]))
    const {data,width:w,height:h}=view.p
    for(let y=0;y<=h-7;y++) for(let x=0;x<=w-width;x++) {
      const at=([i,j])=>data[(y+j)*w+x+i]
      const color=at(on[0])
      if(on.every(p=>at(p)===color) && off.every(p=>at(p)!==color)) return true
    }
    return false
  }
  assert.match(guide,/GOLD 0\.20/)
  assert.ok(shows('+0.20 S'))
  assert.ok(announcement.startsWith('GOLD'),
    'The gap on screen reads +0.20 S, the stated Gold limit, but the result is: '+announcement)
})

// "At 360 by 640 and 1366 by 768 browser sizes, essential text, controls and track information remain visible and sharp."
// Holds: panels and buttons leave the reference line in view on the preview and on the result.
test('the perfect line stays in view beside the panels in both layouts',async()=>{
  const {dailyCorner}=await import('../src/daily.js')
  const {display}=await import('../src/ui.js')
  const {layout}=await import('../src/scene.js')
  const {mint,gold}=await import('../src/pixels.js')
  const {Run}=await import('../src/run.js')
  const {act}=await import('../src/simulation.js')
  for(const portrait of [false,true]) {
    const view=display(portrait),{width:w,data}=view.p
    for(let number=363;number<383;number++) {
      const reference=dailyCorner(number)
      const run=new Run(0,reference.track)
      reference.inputs.forEach((tick,i)=>{ run.advanceTo(tick); act(run.car,i===1?'up':'down') })
      run.advanceTo(15*120)
      const map=layout(portrait,reference.track)
      const base={number,used:1,attempt:1,daily:true,reference,stats:{},reduced:true}
      for(const state of [{...base,run:null,screen:'preview'},{...base,run,screen:'result'}]) {
        view.draw(state)
        const hidden=reference.trace.filter(point=>{
          const [x,y]=map.project(...point)
          for(let j=-7;j<=7;j++) for(let i=-7;i<=7;i++)
            if(x+i>=0 && x+i<w && [mint,gold].includes(data[(y+j)*w+x+i])) return false
          return true
        })
        assert.ok(hidden.length<=reference.trace.length*0.1,
          '#'+number+' '+state.screen+' hides '+hidden.length+' of '+reference.trace.length+' points')
      }
    }
  }
})
