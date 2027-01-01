import { colors } from './pixels.js'
import { lessonReference } from './reference.js'
import { display } from './ui.js'
import { sound } from './sound.js'
import { navigation, resultLine } from './navigation.js'
import { towards } from './arrows.js'
import { dailyCorner, practiceCorner } from './daily.js'

const main=document.querySelector('main')
const canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d',{alpha:false})
const controls=document.querySelector('#controls')
const fallback=document.querySelector('textarea')
const status=document.querySelector('[role=status]')
const palette=colors.map(hex=>parseInt('ff'+hex.slice(5)+hex.slice(3,5)+hex.slice(1,3),16))
const audio=sound()
// Warm the preview off the main thread. Restricted browsers can still
// run the same bounded search locally without worker support.
function prepareLine(request,solve) {
  let worker
  try { worker=new Worker(new URL('./prepare.js',import.meta.url),{type:'module'}) }
  catch { return solve() }
  return new Promise(resolve=>{
    const timeout=setTimeout(fallback,5000)
    function fallback() {
      done(solve())
    }
    function done(line) {
      clearTimeout(timeout)
      worker.terminate()
      resolve(line)
    }
    worker.onmessage=event=>done(event.data)
    worker.onerror=event=>{event.preventDefault(); fallback()}
    worker.onmessageerror=fallback
    try { worker.postMessage(request) }
    catch { fallback() }
  })
}
let cachedDay, cachedLine
function prepare(number) {
  if(number===cachedDay) return cachedLine
  cachedDay=number
  cachedLine=prepareLine(number,()=>dailyCorner(number))
  cachedLine.then?.(line=>{if(number===cachedDay) cachedLine=line})
  return cachedLine
}
function preparePractice({name}) {
  const seed=Math.floor(Math.random()*2**31)
  return prepareLine({name,seed},()=>practiceCorner({name},seed))
}
const nav=navigation(lessonReference(),audio,paint,undefined,undefined,prepare,preparePractice)
const {state}=nav
let view, frame, pixels, buttons=[], previous, lastScreen, shownAt=0
const keys=new Set()
const focused=()=>document.activeElement?.dataset?.id
// The canvas draws the highlight, so it has to know what has focus.
function focus(button) {
  if(!button) return
  if(button.dataset?.id) state.focus=button.dataset.id
  button.focus({preventScroll:true})
}

function resize() {
  // Use the largest whole-pixel scale that fits the menus, then draw as
  // many extra pixels as it takes to reach every edge of the window.
  const portrait=innerHeight>innerWidth
  const ratio=devicePixelRatio
  const wide=innerWidth*ratio,high=innerHeight*ratio
  const fit=Math.min(wide/(portrait?180:320),high/(portrait?320:180))
  const scale=fit>=1?Math.floor(fit):fit || 1
  const even=(n,least)=>Math.max(least,2*Math.ceil(n/scale/2-1e-6))
  const width=even(wide,portrait?180:320),height=even(high,portrait?320:180)
  if (!view || view.portrait!==portrait || view.p.width!==width || view.p.height!==height)
    view={...display(portrait,width,height),portrait}
  canvas.width=width
  canvas.height=height
  frame=ctx.createImageData(width,height)
  pixels=new Uint32Array(frame.data.buffer)
  main.style.width=width*scale/ratio+'px'
  main.style.height=height*scale/ratio+'px'
  main.style.left=Math.floor((wide-width*scale)/2)/ratio+'px'
  main.style.top=Math.floor((high-height*scale)/2)/ratio+'px'
  paint(undefined,true)
}

function place(element,[x,y,w,h]) {
  element.style.cssText='left:'+100*x/canvas.width+'%;top:'+100*y/canvas.height+
    '%;width:'+100*w/canvas.width+'%;height:'+100*h/canvas.height+'%'
}

function copyResult() {
  const line=resultLine(state)
  const {screen,run,number}=state
  const report=ok=>{
    if(state.screen!==screen || state.run!==run || state.number!==number) return
    if(ok) {
      state.copied=true
      state.copiedUntil=performance.now()+1800
      paint()
    } else {
      state.copied=false
      fallback.value=line
      nav.activate('share')
    }
  }
  try { navigator.clipboard.writeText(line).then(()=>report(true),()=>report(false)) }
  catch { report(false) }
}

function activate(id) {
  if(id==='share') copyResult()
  else nav.activate(id,performance.now(),focused())
}

function makeButton(id) {
  const button=document.createElement('button')
  button.dataset.id=id
  if(id==='drive') {
    button.addEventListener('contextmenu',event=>event.preventDefault())
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0 || !event.isPrimary) return
      event.preventDefault()
      focus(button)
      button.setPointerCapture(event.pointerId)
      nav.input(event.pointerId,true,performance.now())
    })
    button.addEventListener('pointerup',event=>{
      if(!['race','lesson'].includes(state.screen)) return
      if(state.screen==='race' && state.sound) audio.start()
      nav.input(event.pointerId,false,performance.now())
    })
    button.addEventListener('pointercancel',()=>nav.blur(performance.now()))
    button.addEventListener('click',event=>{
      if(event.detail===0) {
        nav.input('assist',true,performance.now())
        nav.input('assist',false,performance.now())
      }
    })
  } else {
    // The highlight follows the mouse, except while the keys are driving.
    button.addEventListener('pointerenter',event=>{
      if(event.pointerType!=='mouse' || button.disabled || !buttons.includes(button)) return
      if(['race','lesson','countdown'].includes(state.screen) || state.focus===id) return
      focus(button)
      paint()
    })
    // A pointer opening help should not steal focus from the current choice.
    if(id==='help') button.addEventListener('pointerdown',event=>event.preventDefault())
    button.addEventListener('click',event=>{
      if(event.detail>0 && state.screen==='result' && state.reduced && performance.now()-shownAt<600) return
      if(buttons.includes(button) && !button.disabled) activate(id)
    })
  }
  return button
}

// Canvas and focusable controls share the same rectangles. Keep the same
// DOM nodes across animation frames, input changes and window resizes.
function paint(requested,resized=false) {
  let ui=view.draw(state)
  const changed=lastScreen!==state.screen
  // Point a first-time player at the lesson.
  if(changed && !requested && state.screen==='title' && !state.learned) requested='practice'
  const signature=ui.controls.map(c=>c.id).join('/')
  const replace=changed || signature!==previous
  if(replace) {
    buttons=ui.controls.map(c=>makeButton(c.id))
    controls.replaceChildren(...buttons)
    if(changed) shownAt=performance.now()
    lastScreen=state.screen
    previous=signature
  }
  for(const [i,c] of ui.controls.entries()) {
    const button=buttons[i]
    if(replace || resized) place(button,c.rect)
    if(button.getAttribute('aria-label')!==c.label) button.setAttribute('aria-label',c.label)
    if(c.pressed!==undefined) button.setAttribute('aria-pressed',String(c.pressed))
    if(button.disabled!==!!c.disabled) button.disabled=!!c.disabled
  }
  fallback.hidden=!ui.field
  if(ui.field) place(fallback,ui.field)
  if(replace || requested) {
    if(ui.field && !requested) {
      focus(fallback)
      fallback.select()
    } else focus(buttons.find(b=>b.dataset.id===requested && !b.disabled) || buttons.find(b=>!b.disabled))
    // Draw again now that the highlight has moved.
    ui=view.draw(state)
  }
  const message=ui.announcement || ui.controls[0].label
  if(status.textContent!==message) status.textContent=message
  const data=view.p.data
  for(let i=0;i<data.length;i++) pixels[i]=palette[data[i]]
  ctx.putImageData(frame,0,0)
}

window.addEventListener('keydown',event=>{
  const {code,key}=event
  if(event.altKey || event.ctrlKey || event.metaKey) return
  const select=code==='Space' || code==='Enter' || code==='NumpadEnter'
  const arrow=['ArrowDown','ArrowRight','ArrowUp','ArrowLeft'].includes(code)
  const retry=code==='KeyR'
  if(!select && !arrow && !retry && code!=='Escape' && code!=='Pause' && key!=='?') return
  if(event.target===fallback && (arrow || select || retry)) return
  event.preventDefault()
  if(event.repeat || keys.has(code)) return
  keys.add(code)
  if(arrow) {
    if(state.screen==='race' || state.screen==='lesson') return
    const next=towards(code,view.draw(state).controls,focused())
    focus(buttons.find(b=>b.dataset.id===next))
    paint()
  } else if(retry) {
    // A daily try is precious, so R never throws one away mid-run.
    if(state.screen==='result' && (!state.daily || state.used<3)) activate('retry')
    else if(state.screen==='race' && !state.daily) activate('restart')
  } else if(key==='?') activate('help')
  else if(code==='Escape') activate('back')
  else if(code==='Pause') {
    if(state.screen==='paused') activate('resume')
    else if(['race','lesson','countdown'].includes(state.screen)) activate('back')
  } else {
    const id=focused() || buttons.find(b=>!b.disabled)?.dataset.id
    // Without the reveal, a late tap for gas would land on a result button.
    if(state.screen==='result' && state.reduced && performance.now()-shownAt<600) return
    if(id==='drive') nav.input(code,true,performance.now())
    else if(id) activate(id)
  }
})
window.addEventListener('keyup',event=>{
  keys.delete(event.code)
  nav.input(event.code,false,performance.now())
})
// A horizontal drag across the result map is the touch equivalent of
// Escape. Buttons keep their normal tap behaviour.
let swipe
canvas.addEventListener('pointerdown',event=>{
  if(event.isPrimary && state.screen==='result' && !state.daily) {
    swipe={id:event.pointerId,x:event.clientX,y:event.clientY,run:state.run}
    canvas.setPointerCapture(event.pointerId)
  }
})
canvas.addEventListener('pointercancel',()=>{swipe=null})
canvas.addEventListener('pointerup',event=>{
  if(!swipe || swipe.id!==event.pointerId) return
  const {x,y,run}=swipe
  swipe=null
  const dx=event.clientX-x
  if(state.screen==='result' && run===state.run && dx>40 && dx>2*Math.abs(event.clientY-y)) activate('back')
})
function blur() {
  keys.clear()
  nav.blur(performance.now())
}
window.addEventListener('blur',blur)
document.addEventListener('visibilitychange',()=>{ if(document.hidden) blur() })
window.addEventListener('resize',resize)
// Keyboard and assistive focus changes move the highlight too.
controls.addEventListener?.('focusin',event=>{
  const id=event.target.dataset?.id
  if(!id || id===state.focus) return
  state.focus=id
  paint()
})
// Ask for the next frame first, so one failure can never stop the game.
function animate(now) {
  requestAnimationFrame(animate)
  nav.tick(now)
}
let rescuedAt=-Infinity
window.addEventListener('error',()=>{
  const now=performance.now()
  if(now-rescuedAt<1000) return
  rescuedAt=now
  keys.clear()
  nav.rescue()
})
resize()
document.querySelector('#startup')?.remove()
prepare(state.number)
requestAnimationFrame(animate)
