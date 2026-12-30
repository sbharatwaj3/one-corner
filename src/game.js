import { colors } from './pixels.js'
import { findReference } from './reference.js'
import { display } from './ui.js'
import { sound } from './sound.js'
import { navigation, resultLine } from './navigation.js'
import { dailyCorner } from './daily.js'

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
let cachedDay, cachedLine
function prepare(number) {
  if(number===cachedDay) return cachedLine
  cachedDay=number
  let worker
  try { worker=new Worker(new URL('./prepare.js',import.meta.url),{type:'module'}) }
  catch { return cachedLine=dailyCorner(number) }
  return cachedLine=new Promise(resolve=>{
    function done(line) {
      worker.terminate()
      if(number===cachedDay) cachedLine=line
      resolve(line)
    }
    worker.onmessage=event=>done(event.data)
    worker.onerror=event=>{event.preventDefault(); done(dailyCorner(number))}
    worker.postMessage(number)
  })
}
const nav=navigation(findReference(),audio,paint,undefined,undefined,prepare)
const {state}=nav
let view, frame, pixels, buttons=[], previous, lastScreen
const keys=new Set()
const focused=()=>document.activeElement?.dataset?.id
const focus=button=>button?.focus({preventScroll:true})

function resize() {
  const portrait=innerHeight>innerWidth
  if (!view || portrait !== (view.p.height>view.p.width)) view=display(portrait)
  const {width,height}=view.p
  canvas.width=width
  canvas.height=height
  frame=ctx.createImageData(width,height)
  pixels=new Uint32Array(frame.data.buffer)
  const ratio=devicePixelRatio
  const fit=Math.min(innerWidth/width,innerHeight/height)*ratio
  const scale=(fit>=1?Math.floor(fit):fit)/ratio
  main.style.width=width*scale+'px'
  main.style.height=height*scale+'px'
  paint(undefined,true)
}

function place(element,[x,y,w,h]) {
  element.style.cssText='left:'+100*x/canvas.width+'%;top:'+100*y/canvas.height+
    '%;width:'+100*w/canvas.width+'%;height:'+100*h/canvas.height+'%'
}

function copyResult() {
  const line=resultLine(state)
  const run=state.run
  const report=ok=>{
    if(state.screen!=='result' || state.run!==run) return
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
    // A pointer opening help should not steal focus from the current choice.
    if(id==='help') button.addEventListener('pointerdown',event=>event.preventDefault())
    button.addEventListener('click',()=>{
      if(buttons.includes(button) && !button.disabled) activate(id)
    })
  }
  return button
}

// Canvas and focusable controls share the same rectangles. Keep the same
// DOM nodes across animation frames, input changes and window resizes.
function paint(requested,resized=false) {
  const ui=view.draw(state)
  const data=view.p.data
  for(let i=0;i<data.length;i++) pixels[i]=palette[data[i]]
  ctx.putImageData(frame,0,0)
  const changed=lastScreen!==state.screen
  const signature=ui.controls.map(c=>c.id).join('/')
  const replace=changed || signature!==previous
  if(replace) {
    buttons=ui.controls.map(c=>makeButton(c.id))
    controls.replaceChildren(...buttons)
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
  const message=ui.announcement || ui.controls[0].label
  if(status.textContent!==message) status.textContent=message
  fallback.hidden=!ui.field
  if(ui.field) place(fallback,ui.field)
  if(replace || requested) {
    if(ui.field && !requested) {
      focus(fallback)
      fallback.select()
    } else focus(buttons.find(b=>b.dataset.id===requested && !b.disabled) || buttons.find(b=>!b.disabled))
  }
}

window.addEventListener('keydown',event=>{
  const {code,key}=event
  if(event.altKey || event.ctrlKey || event.metaKey) return
  const select=code==='Space' || code==='Enter' || code==='NumpadEnter'
  const arrow=['ArrowDown','ArrowRight','ArrowUp','ArrowLeft'].includes(code)
  if(!select && !arrow && code!=='Escape' && code!=='Pause' && key!=='?') return
  if(event.target===fallback && (arrow || select)) return
  event.preventDefault()
  if(event.repeat || keys.has(code)) return
  keys.add(code)
  if(arrow) {
    if(state.screen==='race' || state.screen==='lesson') return
    const enabled=buttons.filter(b=>!b.disabled)
    const delta=code==='ArrowDown' || code==='ArrowRight'?1:-1
    const index=enabled.indexOf(document.activeElement)
    focus(enabled[index<0?(delta>0?0:enabled.length-1):(index+delta+enabled.length)%enabled.length])
  } else if(key==='?') activate('help')
  else if(code==='Escape') activate('back')
  else if(code==='Pause') {
    if(['race','lesson','countdown','paused'].includes(state.screen)) activate('back')
  } else {
    const id=focused() || buttons.find(b=>!b.disabled)?.dataset.id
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
function animate(now) {
  nav.tick(now)
  requestAnimationFrame(animate)
}
resize()
prepare(state.number)
requestAnimationFrame(animate)
