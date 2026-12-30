import { surface, white, pine, tar, ink, mint, red, gold } from './pixels.js'
import { layout, scenery, drawCar, path } from './scene.js'
import { createCar, HZ } from './simulation.js'
import { compare } from './reference.js'

const cues = ['HOLD TO BRAKE','RELEASE TO TURN','TAP FOR GAS','FULL THROTTLE']
const accents = [red,gold,mint,mint]

function plate(p,x,y,w,h,c) {
  p.box(x+2,y,w-4,h,c)
  p.box(x,y+2,w,h-4,c)
  p.box(x+1,y+1,w-2,h-2,c)
}

function button(p,rect,label) {
  const [x,y,w,h]=rect
  plate(p,x-2,y-2,w+4,h+6,ink)
  plate(p,x,y+2,w,h,pine)
  plate(p,x,y,w,h,mint)
  for(let i=-4;i<=4;i++) p.box(x+8,y+10+i,6-Math.abs(i),1,ink)
  p.text(label,x+19,y+7,ink)
  if (w>90) {
    plate(p,x+w-43,y+4,38,13,ink)
    p.text('SPACE',x+w-39,y+7,white)
  }
}

function banner(p,w,h) {
  for(let y=0;y<h;y++) {
    const width=w-Math.floor(y/3)
    p.box(0,y,width,1,ink)
    p.box(width,y,3,1,gold)
    p.box(width+4,y,2,1,ink)
  }
}

function title(p,tall) {
  const {text,box}=p
  if (tall) {
    plate(p,1,112,81,111,ink)
    text('ONE',5,122,white,2,true)
    text('CORNER',5,140,gold,2,true)
    text('PINE PASS',6,163)
    text('90° LEFT',6,175)
    return [4,193,75,21]
  }
  banner(p,200,52)
  for (const shadow of [true,false]) {
    text('ONE',10,shadow?13:10,shadow?pine:white,3,true)
    text('CORNER',72,shadow?13:10,shadow?pine:gold,3,true)
  }
  for(let i=0;i<4;i++) for(let j=0;j<3;j++) {
    if((i+j)%2===0) box(13+i*3,38+j*3,3,3,white)
  }
  text('PINE PASS',31,39)
  text('/',93,39,tar)
  text('90° LEFT',106,39)
  return [13,59,121,21]
}

function instructions(p,tall,phase) {
  const {height:h,width:w,box,pixel,text}=p
  const y=h-(tall?30:24)
  box(0,y,w,h-y,ink)
  const steps=[['HOLD','BRAKE'],['RELEASE','TURN'],['TAP','GAS']]
  for(let i=0;i<3;i++) {
    const x= (tall?[30,90,150]:[52,161,267])[i]
    const [a,b]=steps[i]
    const c=accents[i]
    if (i) box(tall?i*60:i===1?101:221,y+6,1,h-y-12,tar)
    if (phase===i) box(x-19,y,38,2,c)
    if (tall) {
      text(a,x-a.length*3,y+6)
      text(b,x-b.length*3,y+17,c)
    } else {
      const left=x-(a.length+b.length)*3-12
      if (i===0) {
        plate(p,left,y+7,11,11,c)
        box(left+3,y+9,2,5,ink)
        box(left+6,y+9,2,5,ink)
        pixel(left+3,y+15,ink)
        pixel(left+6,y+15,ink)
      } else if (i===1) {
        for(let j=0;j<=4;j++) box(left+j,y+12-j,1,1+2*j,c)
        box(left+5,y+11,5,3,c)
        box(left+8,y+13,3,5,c)
      } else {
        for(let j=-4;j<=4;j++) for(let k of [0,6]) box(left+4+k-Math.abs(j),y+12+j,3,1,c)
      }
      text(a,left+17,y+9)
      text(b,left+23+a.length*6,y+9,c)
    }
  }
}

function timing(p,tall,car,reference) {
  const phase=car.inputs.length
  const x=tall?5:12, y=tall?135:10
  const w=tall?74:143
  if (tall) plate(p,1,y-9,82,83,ink)
  else banner(p,181,74)
  const {box,text}=p
  const remaining = (reference.inputs[phase]-car.tick)/HZ
  const color=accents[phase]
  text(Math.round(car.speed*3.6),x,y,white,2)
  text('KM/H',x+39,y+7,white)
  text((car.tick/HZ).toFixed(2)+' S',tall?x:x+100,tall?y+20:y+7,white)
  const baseline=tall?y+35:y+25
  const cue=tall?['HOLD BRAKE','RELEASE TURN','TAP GAS','FULL GAS'][phase]:cues[phase]
  text(cue,x,baseline,color)
  if (phase===3) return
  const start = reference.inputs[phase-1] || 0
  const duration = (reference.inputs[phase]-start)/HZ
  const fill = Math.min(1,Math.max(0,1-remaining/duration))
  const prompt = remaining<=0.18 ? 'NOW!' : remaining.toFixed(1)+' S'
  text(prompt,x+w-prompt.length*6,tall?baseline+23:baseline,remaining<=0.18?color:white)
  box(x,baseline+14,w,5,tar)
  box(x,baseline+14,Math.round(w*fill),5,color)
  box(x+w-1,baseline+12,1,9,white)
}

function legend(p,tall) {
  const y=p.height-(tall?30:24)
  p.box(0,y,p.width,p.height-y,ink)
  const x=tall?10:66, top=y+(tall?11:9)
  p.box(x,top+2,18,2,gold)
  p.text(tall?'YOU':'YOUR LINE',x+24,top)
  const right=tall?69:174
  for(let i=0;i<3;i++) p.box(right+i*7,top+2,4,2,mint)
  p.text('PERFECT LINE',right+24,top)
}

function stamp(p,x,y,medal) {
  const {box}=p
  const c=({GOLD:gold,SILVER:white,BRONZE:red})[medal]
  for (let j=-7;j<=7;j++) {
    const r=medal==='GOLD'?Math.round(Math.sqrt(56-j*j)):medal==='SILVER'?8-Math.abs(j):7
    box(x-r,y+j,2*r+1,1,c)
  }
  p.text(({GOLD:'1',SILVER:'2',BRONZE:'3'})[medal],x-2,y-3,ink)
}

function results(p,tall,run,reference) {
  const {text}=p
  const r=run.car.result
  const {gap,medal,tip}=compare(r,reference)
  const done=r.reason==='finish'
  const reasons={wide:'RAN WIDE',inside:'CUT INSIDE',stopped:'STOPPED',timeout:'TIME UP'}
  const heading=medal || reasons[r.reason] || (r.offTime?'OFF ROAD':r.inputs.length<3?'NO GAS':'NO MEDAL')
  const x=tall?9:10,y=tall?118:8
  if(tall) plate(p,2,y-8,98,167,ink)
  else banner(p,190,93)
  if (medal) stamp(p,x+7,y+7,medal)
  text(heading,x+(medal?21:0),y+4,medal?white:red)
  const speedX=tall?x:x+81,speedY=tall?y+21:y
  const speed=String(Math.round(r.speed))
  text(speed,speedX,speedY,gold,2)
  text('KM/H',speedX+speed.length*12+3,speedY+7,gold)
  const row=tall?y+43:y+22
  text('YOU',x,row,gold)
  text(r.time.toFixed(2)+' S',x+38,row)
  text('IDEAL',x,row+12,mint)
  text(reference.time.toFixed(2)+' S',x+38,row+12)
  const diff=done?(gap>=0?'+':'')+gap.toFixed(2)+' S':'DNF'
  text(diff,tall?x:x+99,tall?row+24:row+6,gap<=0 && done?mint:white)
  if (tall) {
    const cut=tip.length>14?tip.lastIndexOf(' ',14):tip.length
    text(tip.slice(0,cut),x,y+83)
    text(tip.slice(cut+1),x,y+94)
  } else text(tip,x,y+49)
  return {action:[x,tall?y+118:y+62,tall?81:121,21],
    announcement:heading+' '+Math.round(r.speed)+' km/h. '+r.time.toFixed(2)+' seconds. '+tip+'. Try again.'}
}

function overlay(p,tall,paused,braking) {
  const x=tall?6:72, y=tall?88:25
  plate(p,x-2,y-2,172,129,white)
  plate(p,x,y,168,125,ink)
  const {text}=p
  text(paused?'PAUSED':'HOW TO PLAY',x+10,y+10,white,2,true)
  text(braking?'HOLD SPACE OR RESUME':'SPACE OR TOUCH THE TRACK',x+10,y+33)
  text('HOLD AT THE RED BOARD',x+10,y+48,red)
  text('RELEASE TO TURN LEFT',x+10,y+60,gold)
  text('TAP FOR GAS ON EXIT',x+10,y+72,mint)
  text("ACT WHEN YOU SEE 'NOW!'",x+10,y+85)
  return [x+10,y+98,121,21]
}

export function display(portrait) {
  const view=layout(portrait)
  const p=surface(view.width,view.height)
  const bg=scenery(view)
  const clean=scenery(view,false)
  const {box,text,width:w}=p
  function draw({screen,run,reference}) {
    p.data.set(screen==='result'?clean.data:bg.data)
    const car=run?.car || createCar()
    path(p,view,reference.trace,mint,true)
    if (run) path(p,view,run.trace,gold)
    if(screen!=='result') drawCar(p,view,car)
    let action,label,announcement
    if(screen==='ready') {
      action=title(p,portrait)
      label='START RUN'
      announcement='Pine Pass. Press Space or select Start Run. Hold to brake, release to turn, then tap to accelerate.'
      const [x,y]=view.project(car.x,car.y)
      for(let i=0;i<4;i++) box(x-3+i,y-(portrait?19:14)+i,7-i*2,1,gold)
    } else if(screen==='race') {
      timing(p,portrait,car,reference)
      if (car.tick < 0.8*HZ) {
        const [x,y]=view.project(car.x,car.y)
        const left=portrait?x-11:x-12, top=portrait?y-35:y-23
        plate(p,left,top,24,13,ink)
        text('GO!',left+4,top+3,mint)
      }
      action=[0,0,w,p.height]
      label=cues[car.inputs.length]
    } else if(screen==='result') {
      const result=results(p,portrait,run,reference)
      action=result.action
      announcement=result.announcement
      label='TRY AGAIN'
    } else {
      action=overlay(p,portrait,screen==='paused',screen==='paused' && car.inputs.length===1)
      label=screen==='paused'?'RESUME':'BACK'
      announcement=(screen==='paused'?'Paused. ':'How to play. ')+
        'Hold Space or the track to brake, release to turn, then tap for gas. Watch for Now. '+label
    }
    if(screen==='result') legend(p,portrait)
    else instructions(p,portrait,screen==='race'?car.inputs.length:-1)
    if(screen!=='race') button(p,action,label)
    const utility=[w-28,6,22,22]
    const pauseRect=[w-28,31,22,22]
    if(screen==='race') {
      plate(p,...pauseRect,ink)
      box(w-22,37,3,10,white)
      box(w-15,37,3,10,white)
    }
    plate(p,...utility,ink)
    if(screen==='help') text('X',w-19,14)
    else text('?',w-22,10,white,2)
    return {action,label,utility,pauseRect,announcement}
  }
  return {p,draw}
}
