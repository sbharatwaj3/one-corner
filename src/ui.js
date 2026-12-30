import { surface, white, tar, ink, mint, red, gold } from './pixels.js'
import { layout, scenery, drawCar, path } from './scene.js'
import { createCar, course, HZ } from './simulation.js'
import { compare } from './reference.js'
import { driving } from './driving.js'
import { plate, menus, modal, buttonsFor, preview, tools, lessonPanel, lessonDone } from './menus.js'

const cues = ['HOLD TO BRAKE','RELEASE TO TURN','TAP FOR GAS','FULL THROTTLE']
const accents = [red,gold,mint,mint]

function banner(p,w,h) {
  for(let y=0;y<h;y++) {
    const width=w-Math.floor(y/3)
    p.box(0,y,width,1,ink)
    p.box(width,y,3,1,gold)
    p.box(width+4,y,2,1,ink)
  }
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

function timing(p,tall,car,reference,regrip=false) {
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
  const cue=regrip?(tall?'RE-HOLD':'HOLD THEN RELEASE'):tall?['HOLD BRAKE','RELEASE','TAP GAS','FULL GAS'][phase]:cues[phase]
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

function legend(p,tall,right,practice) {
  const y=tall?235:p.height-24
  if(!tall) p.box(0,y,p.width,p.height-y,ink)
  const x=tall?(right?88:8):practice?10:66, top=y+9
  p.box(x,top+2,18,2,gold)
  p.text(tall || practice?'YOU':'YOUR LINE',x+24,top)
  const target=tall?x:practice?68:174, row=tall?top+12:top
  for(let i=0;i<3;i++) p.box(target+i*7,row+2,4,2,mint)
  p.text(tall || practice?'PERFECT':'PERFECT LINE',target+24,row)
  if(practice) {
    if(tall) p.box(0,271,180,17,ink)
    p.text('MAP / ESC OR SWIPE RIGHT',tall?18:165,tall?277:top,white)
  }
}

function lastTry(p,tall,state,ui) {
  const {best,ready,until,temporary}=state
  const top=tall?246:154
  p.box(0,top,p.width,p.height-top,ink)
  const x=tall?8:11
  const line=best?best.time.toFixed(2)+' S / '+Math.round(best.speed)+' KM/H':'NO FINISH'
  p.text('BEST',x,top+5,gold)
  p.text(line,x+32,top+5)
  p.text(ready?'NEW CORNER READY':'NEXT IN '+until,x,top+15,mint)
  const left=tall?8:202,row=top+(tall?29:10)
  p.box(left,row+2,11,2,gold)
  p.text('YOU',left+16,row)
  p.box(left+43,row+2,5,2,mint)
  p.box(left+50,row+2,4,2,mint)
  p.text('PERFECT',left+60,row)
  const medal=best?.medal
  if(medal) p.text(medal,tall?124:156,top+(tall?15:5),white)
  ui.announcement+=' Best. '+line+' '+(medal||'')+'. '+(ready?'New corner ready.':'Next corner at local midnight.')
  if(temporary) p.text('NO SAVES',tall?124:146,top+(tall?29:15),red)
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
  const right=reference.track.direction<0
  const x=tall?(right?88:8):10,y=tall?108:(right?60:8)
  if(tall) plate(p,x-6,y-8,97,166,ink)
  else if(right) plate(p,0,y-6,195,100,ink)
  else banner(p,216,100)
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
  const roundedGap=Number(gap.toFixed(2)) || 0
  const diff=done?(roundedGap>=0?'+':'')+roundedGap.toFixed(2)+' S':'DNF'
  text('GAP',tall?x:x+104,tall?row+24:row)
  text(diff,tall?x+38:x+104,tall?row+24:row+12,roundedGap<=0 && done?mint:white)
  if (tall) {
    const cut=tip.length>14?tip.lastIndexOf(' ',14):tip.length
    text(tip.slice(0,cut),x,y+104)
    text(tip.slice(cut+1),x,y+115)
  } else text(tip,x,y+55)
  return {
    announcement:heading+' '+Math.round(r.speed)+' km/h. '+r.time.toFixed(2)+' seconds. '+tip+'.'}
}

export function display(portrait) {
  const p=surface(portrait?180:320,portrait?320:180)
  let view,bg,clean,drive
  const digits=surface(58,21)
  const {box,text,width:w}=p
  function draw(state) {
    const {run,reference,reduced}=state
    const reveal=reduced?revealDuration:state.reveal??revealDuration
    const screen=state.screen==='help'?state.under:state.screen
    const ui=buttonsFor(p)
    const track=reference?.track || course
    const car=run?.car || createCar(track)
    const menu=['title','guide','stats','settings','reset','loading','complete'].includes(screen)
    const fixed=!!(reduced && run && !car.result)
    if(!menu && (view?.track!==track || view.fixed!==fixed)) {
      view=layout(portrait,track,fixed)
      view.fixed=fixed
      bg=scenery(view)
      if(!fixed) clean=scenery(view,false)
      drive=null
    }
    const revealing=screen==='result' && reveal<revealDuration
    const crossing=revealing && reveal<155 && car.result.reason==='finish'
    if(menu) {
      menus(p,ui,screen,state,stamp)
    } else if(screen==='race' || crossing || (run && !car.result)) {
      let cam
      if(fixed) {
        p.data.set(bg.data)
        path(p,view,reference.trace,mint,true)
        drawCar(p,view,car)
        const [x,y]=view.project(car.x,car.y)
        cam={x,y}
      } else {
        drive??=driving(p,portrait,track)
        cam=drive(run,reference,crossing?reveal:0)
      }
      if(run.cues) lessonPanel(p,ui,state)
      else timing(p,portrait,car,reference,state.regrip)
      if(fixed && (car.curb || car.dirt || car.slip>0.2)) {
        const note=car.curb?'CURB':car.dirt?'OFF ROAD':'SLIDING'
        const y=portrait?109:58
        plate(p,4,y,note.length*6+11,15,ink)
        text(note,10,y+4,gold)
      }
      if(screen==='race') {
        if(car.tick<0.8*HZ) {
          const left=cam.x-12,top=cam.y-(portrait?35:track.direction<0?-16:23)
          plate(p,left,top,24,13,ink)
          text('GO!',left+4,top+3,mint)
        }
        ui.add('drive',[0,0,w,p.height],state.regrip?'Hold again then release':cues[car.inputs.length])
      }
    } else {
      p.data.set(screen==='result'?clean.data:bg.data)
      const t=revealing?Math.max(0,reveal-155):revealDuration
      path(p,view,reference.trace,mint,true,Math.min(1,t/550))
      if(screen==='lessonDone') {
        drawCar(p,view,car)
        lessonDone(p,ui,state)
      } else if(run) {
        const lead=path(p,view,run.trace,gold,false,Math.min(1,Math.max(0,(t-60)/690)))
        if(lead && revealing && t<750) {
          box(lead[0]-2,lead[1]-2,5,5,gold)
          box(lead[0]-1,lead[1]-1,3,3,white)
        }
        ui.announcement=results(p,portrait,run,reference,reveal,digits).announcement
        if(state.daily && state.used===3) lastTry(p,portrait,state,ui)
        else legend(p,portrait,track.direction<0,state.daily===false)
      } else {
        drawCar(p,view,car)
        const [x,y]=view.project(car.x,car.y)
        for(let i=0;i<4;i++) box(x-3+i,y-(portrait?19:14)+i,7-i*2,1,gold)
        instructions(p,portrait)
        if(screen==='preview') preview(p,ui,state)
      }
    }
    if(screen==='result') {
      if(revealing) ui.add('skip',[0,0,w,p.height],'SHOW RESULT')
      else {
        const left=state.daily?(3-state.used)+' LEFT':'UNLIMITED'
        const y=portrait?292:(track.direction<0?125:73),x=portrait?4:10
        const bw=portrait?72:84
        const spent=state.daily && state.used>=3
        if(portrait) box(0,288,180,32,ink)
        ui.button('retry',[x,y,bw,23],'TRY AGAIN',true,left,spent)
        ui.button('menu',[x+bw+4,y,40,23],'MENU',spent)
        ui.button('share',[x+bw+48,y,portrait?52:46,23],state.copied?'COPIED':'SHARE')
        ui.announcement+=' '+left+'.'
        if(!state.daily) ui.announcement+=' Escape or swipe right to return to the practice map.'
        if(state.daily && state.temporary) {
          if(!spent) {
            const left=portrait?(track.direction<0?97:8):4
            plate(p,left,portrait?267:159,60,16,ink)
            text('NO SAVES',left+6,portrait?271:164,red)
          }
          ui.announcement+=' Storage unavailable. Progress lasts until reload.'
        }
        if(state.copied) {
          ui.controls.at(-1).label='SHARE / COPIED'
          ui.announcement+=' Copied to clipboard.'
        }
      }
    }
    if(['paused','countdown','help','share'].includes(state.screen)) modal(p,ui,state)
    tools(p,ui,state.screen)
    return {...ui,label:ui.controls[0].label.split(' / ')[0]}
  }
  return {p,draw}
}
