import { surface, white, pine, tar, ink, mint, red, gold } from './pixels.js'
import { layout, scenery, drawCar, path } from './scene.js'
import { createCar, HZ } from './simulation.js'
import { compare } from './reference.js'
import { driving } from './driving.js'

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

function instructions(p,tall) {
  const {height:h,width:w,box,pixel,text}=p
  const y=h-(tall?30:24)
  box(0,y,w,h-y,ink)
  const steps=[['HOLD','BRAKE'],['RELEASE','TURN'],['TAP','GAS']]
  for(let i=0;i<3;i++) {
    const x= (tall?[30,90,150]:[52,161,267])[i]
    const [a,b]=steps[i]
    const c=accents[i]
    if (i) box(tall?i*60:i===1?101:221,y+6,1,h-y-12,tar)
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
  const {box,text,width:w,height:h}=p
  const phase=car.inputs.length
  const color=accents[phase]
  banner(p,tall?143:161,32)
  text(Math.round(car.speed*3.6),9,9,white,2,true)
  text('KM/H',51,15)
  box(81,8,1,16,tar)
  text((car.tick/HZ).toFixed(2)+' S',89,12)
  const y=h-(tall?46:32)
  box(0,y,w,h-y,ink)
  const cue=tall?['HOLD BRAKE','RELEASE','TAP GAS','FULL GAS'][phase]:cues[phase]
  const baseline=y+(tall?11:7)
  const x=tall?7:13
  text(cue,x,baseline,color,2,true)
  if (phase===3) {
    for(let i=0;i<3;i++) for(let j=-5;j<=5;j++)
      box(w-47+i*12-Math.abs(j),baseline+7+j,5,1,mint)
    return
  }
  const remaining = (reference.inputs[phase]-car.tick)/HZ
  const now=remaining<=0.18
  const prompt=now?(tall?'NOW':'NOW!'):remaining.toFixed(1)+' S'
  const start = reference.inputs[phase-1] || 0
  const fill = Math.min(1,Math.max(0,(car.tick-start)/(reference.inputs[phase]-start)))
  const bar=y+(tall?32:24)
  const right=w-x
  if(now) {
    const left=right-(tall?41:53)
    plate(p,left,baseline-3,right-left,19,color)
    text(prompt,left+4,baseline,ink,2)
  } else text(prompt,right-prompt.length*(tall?6:12),baseline+(tall?4:0),white,tall?1:2)
  box(x,bar,w-x*2,4,tar)
  box(x,bar,Math.round((w-x*2)*fill),4,color)
  box(right-2,bar-2,2,8,white)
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

export const impact = 1000
export const revealDuration = 1320

function stamp(p,x,y,medal,elapsed) {
  const {box,text}=p
  const c=({GOLD:gold,SILVER:white,BRONZE:red})[medal]
  const radius=elapsed<0?Math.round(10-elapsed/24):elapsed<60?8:10
  // Folded ribbon tails behind three distinct medal silhouettes.
  for(let j=4;j<14;j++) {
    const inset=j>10?j-10:0
    box(x-8,y+j,7-inset,1,red)
    box(x+2+inset,y+j,7-inset,1,red)
  }
  for(let j=-radius;j<=radius;j++) {
    const r = medal==='GOLD' ? Math.round(Math.sqrt((radius+0.25)**2-j*j)) :
      medal==='SILVER' ? radius-Math.abs(j) : radius-Math.max(0,Math.abs(j)-radius+3)
    box(x-r,y+j,2*r+1,1,elapsed>=0 && elapsed<55?white:c)
    if(j===-radius+2 && medal!=='SILVER') box(x-r+1,y+j,r,1,white)
  }
  text(({GOLD:'1',SILVER:'2',BRONZE:'3'})[medal],x-2,y-3,ink)
  if(elapsed>=0 && elapsed<300) for(let i=0;i<10;i++) {
    const angle=i*Math.PI/5
    const d=11+elapsed/13
    const ray=6*(1-elapsed/300)
    const pos=r=>[x+Math.round(r*Math.cos(angle)),y+Math.round(r*Math.sin(angle))]
    p.line(...pos(d),...pos(d+ray),i%2?white:gold)
  }
}

function speedDigits(p,digits,x,y,speed,elapsed,done) {
  digits.data.fill(ink)
  const target=String(Math.round(speed))
  const t=Math.min(1,Math.max(0,(elapsed-155)/740))
  const reading=Math.round(speed)*(1-(1-t)**2)
  for(let i=0;i<target.length;i++) {
    // Roll higher places only as the lower digits carry.
    const place=10**(target.length-i-1)
    const digit=Math.floor(reading/place)
    const scroll=Math.round(Math.max(0,reading%place-place+1)*24)
    digits.text(digit%10,18*i,-scroll,gold,3,true)
    if(scroll) digits.text((digit+1)%10,18*i,24-scroll,gold,3,true)
  }
  const w=digits.width
  for(let row=0;row<digits.height;row++)
    p.data.set(digits.data.subarray(row*w,(row+1)*w),(y+row)*p.width+x)
  const units=x+target.length*18+5
  p.text(done?'EXIT':'LAST',units,y+1,white)
  p.text('KM/H',units,y+13,gold)
}

function results(p,tall,run,reference,reveal,digits) {
  const {text}=p
  const r=run.car.result
  const {gap,medal,tip}=compare(r,reference)
  const done=r.reason==='finish'
  const reasons={wide:'RAN WIDE',inside:'CUT INSIDE',stopped:'STOPPED',timeout:'TIME UP'}
  const heading=medal || reasons[r.reason] || (r.offTime?'OFF ROAD':r.inputs.length<3?'NO GAS':'NO MEDAL')
  const x=tall?8:10,y=tall?115:8
  if(tall) plate(p,2,y-8,99,175,ink)
  else banner(p,205,100)
  speedDigits(p,digits,x,y,r.speed,reveal,done)
  const badgeX=tall?x+11:x+108, badgeY=y+(tall?39:10)
  const since=reveal-impact
  if(medal && since>=-110) {
    stamp(p,badgeX,badgeY,medal,since)
    if(since>=0) text(medal,badgeX+18,badgeY-3,white)
  } else if(!medal && since>=0) text(heading,badgeX-(tall?10:4),badgeY-3,red)
  const row=y+(tall?61:29)
  text('YOU',x,row,gold)
  text(r.time.toFixed(2)+' S',x+38,row)
  text('IDEAL',x,row+12,mint)
  text(reference.time.toFixed(2)+' S',x+38,row+12)
  const diff=done?(gap>=0?'+':'')+gap.toFixed(2)+' S':'DNF'
  text('GAP',tall?x:x+104,tall?row+24:row)
  text(diff,tall?x+38:x+104,tall?row+24:row+12,gap<=0 && done?mint:white)
  if (tall) {
    const cut=tip.length>14?tip.lastIndexOf(' ',14):tip.length
    text(tip.slice(0,cut),x,y+104)
    text(tip.slice(cut+1),x,y+115)
  } else text(tip,x,y+55)
  return {action:[x,tall?y+136:y+66,tall?85:121,21],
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
  const drive=driving(p,portrait)
  const digits=surface(58,21)
  const {box,text,width:w}=p
  function draw({screen,run,reference,reveal=revealDuration}) {
    const car=run?.car || createCar()
    const revealing=screen==='result' && reveal<revealDuration
    const crossing=revealing && reveal<155 && car.result.reason==='finish'
    let cam
    if (screen==='race' || crossing || (run && !car.result)) cam=drive(run,reference,crossing?reveal:0)
    else {
      p.data.set(screen==='result'?clean.data:bg.data)
      const t=revealing?Math.max(0,reveal-155):revealDuration
      path(p,view,reference.trace,mint,true,Math.min(1,t/550))
      if (run) {
        const lead=path(p,view,run.trace,gold,false,Math.min(1,Math.max(0,(t-60)/690)))
        if(lead && revealing && t<750) {
          box(lead[0]-2,lead[1]-2,5,5,gold)
          box(lead[0]-1,lead[1]-1,3,3,white)
        }
      }
      if(screen!=='result') drawCar(p,view,car)
    }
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
        const {x,y}=cam
        const left=portrait?x-11:x-12, top=portrait?y-35:y-23
        plate(p,left,top,24,13,ink)
        text('GO!',left+4,top+3,mint)
      }
      action=[0,0,w,p.height]
      label=cues[car.inputs.length]
    } else if(screen==='result') {
      if (crossing) timing(p,portrait,car,reference)
      if (revealing) {
        action=[0,0,w,p.height]
        label='SHOW RESULT'
      } else {
        label='TRY AGAIN'
      }
      if (!crossing) {
        const result=results(p,portrait,run,reference,reveal,digits)
        if (!revealing) {
          action=result.action
          announcement=result.announcement
        }
      }
    } else {
      action=overlay(p,portrait,screen==='paused',screen==='paused' && car.inputs.length===1)
      label=screen==='paused'?'RESUME':'BACK'
      announcement=(screen==='paused'?'Paused. ':'How to play. ')+
        'Hold Space or the track to brake, release to turn, then tap for gas. Watch for Now. '+label
    }
    if(screen==='result') {
      if (!crossing) legend(p,portrait)
    } else if(screen!=='race') instructions(p,portrait)
    if(screen!=='race' && !revealing) button(p,action,label)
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
