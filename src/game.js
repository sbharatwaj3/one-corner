import { colors } from './pixels.js'
import { Run } from './run.js'
import { findReference } from './reference.js'
import { display } from './ui.js'

const main = document.querySelector('main')
const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d', {alpha:false})
const action = document.querySelector('#action')
const utility = document.querySelector('#utility')
const pauseButton = document.querySelector('#pause')
const status = document.querySelector('[role=status]')
const palette = colors.map(hex => parseInt('ff'+hex.slice(5)+hex.slice(3,5)+hex.slice(1,3),16))
const state = { screen:'ready', run:null, reference:findReference() }
let view, frame, pixels, pausedAt, previous
let held = null
function resize() {
  view = display(innerHeight > innerWidth)
  const {width,height} = view.p
  canvas.width = width
  canvas.height = height
  frame = ctx.createImageData(width,height)
  pixels = new Uint32Array(frame.data.buffer)
  const ratio = devicePixelRatio
  const fit = Math.min(innerWidth/width,innerHeight/height) * ratio
  const scale = (fit >= 1 ? Math.floor(fit) : fit) / ratio
  main.style.width = width*scale + 'px'
  main.style.height = height*scale + 'px'
  paint()
}

function place(button, rect, label) {
  const [x,y,w,h] = rect
  button.style.cssText = 'left:'+100*x/canvas.width+'%;top:'+100*y/canvas.height+
    '%;width:'+100*w/canvas.width+'%;height:'+100*h/canvas.height+'%'
  button.setAttribute('aria-label',label)
}

function paint() {
  const ui = view.draw(state)
  const data = view.p.data
  for (let i=0;i<data.length;i++) pixels[i] = palette[data[i]]
  ctx.putImageData(frame,0,0)
  const control = state.screen==='help'?'Back':'Help'
  if (previous !== ui.label+control+canvas.width) {
    place(action,ui.action,ui.label)
    place(utility,ui.utility,control)
    pauseButton.hidden = state.screen!=='race'
    if (!pauseButton.hidden) place(pauseButton,ui.pauseRect,'Pause')
    status.textContent = ui.announcement || ui.label
    previous = ui.label+control+canvas.width
  }
}

function show(screen) {
  held = null
  const returnFocus = [utility,pauseButton].includes(document.activeElement)
  state.screen = screen
  paint()
  if (returnFocus) action.focus({preventScroll:true})
}

function pause() {
  if (state.screen !== 'race') return
  pausedAt = performance.now()
  state.run.advance(pausedAt)
  show(state.run.car.result ? 'result' : 'paused')
}

let back
function secondary() {
  if (state.screen==='race') pause()
  if (state.screen==='help') show(back)
  else {
    back = state.screen
    show('help')
  }
}

function press(source) {
  if (held !== null) return
  const now = performance.now()
  switch (state.screen) {
    case 'ready':
    case 'result':
      state.run = new Run(now)
      show('race')
      break
    case 'race':
      held = source
      state.run.input(now,'down')
      paint()
      break
    case 'paused':
      state.run.origin += now - pausedAt
      show('race')
      if (state.run.car.inputs.length===1 && source!=='resume') held = source
      break
    case 'help':
      show(back)
  }
}
function release(source) {
  if (held !== source) return
  held = null
  if (state.screen==='race') {
    state.run.input(performance.now(),'up')
    paint()
  }
}

action.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.isPrimary) return
  event.preventDefault()
  action.setPointerCapture(event.pointerId)
  press(event.pointerId)
})
action.addEventListener('pointerup', event => release(event.pointerId))
action.addEventListener('pointercancel', pause)
action.addEventListener('click', event => {
  if (event.detail === 0) {
    press('assist')
    release('assist')
  }
})
pauseButton.addEventListener('click', pause)
utility.addEventListener('click', secondary)
window.addEventListener('keydown', event => {
  if (event.code === 'Space' || event.code === 'Enter') {
    if (event.target===utility || event.target===pauseButton) return
    event.preventDefault()
    if (!event.repeat) press(event.code)
  } else if (!event.repeat && event.code==='Escape') {
    if (state.screen==='paused') press('resume')
    else if (state.screen==='race') pause()
    else if (state.screen==='help') secondary()
  } else if (!event.repeat && event.key==='?') secondary()
})
window.addEventListener('keyup', event => release(event.code))
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
window.addEventListener('resize',resize)
function animate(now) {
  if (state.screen==='race') {
    state.run.advance(now)
    if (state.run.car.result) show('result')
    else paint()
  }
  requestAnimationFrame(animate)
}
resize()
requestAnimationFrame(animate)
