import { surface, white, tar, ink, mint, red, gold } from './pixels.js'
import { layout, scenery, drawCar, path, numbers, brakeLines } from './scene.js'
import { createCar, course, HZ } from './simulation.js'
import { compare, cutoffs, cuesFor, splitGaps, legCount, signed, timed } from './reference.js'
import { rounds, needed } from './campaign.js'
import { driving } from './driving.js'
import { plate, menus, modal, buttonsFor, preview, tools, lessonPanel, lessonDone, starRow } from './menus.js'

const cues = ['HOLD TO BRAKE','RELEASE TO TURN','TAP FOR GAS','FULL THROTTLE']
const tapCues = ['TAP TO BRAKE','TAP TO TURN','TAP FOR GAS','FULL THROTTLE']
const accents = [red,gold,mint,mint]

// The black panel in the top corner, with one clean yellow edge.
function banner(p,w,h) {
  if(p.oy) p.box(-p.ox,-p.oy,w+p.ox,p.oy,ink)
  for(let y=0;y<h;y++) {
    const width=w-Math.floor(y/3)
    p.bleed(0,y,width,1,ink)
    p.box(width,y,3,1,gold)
    p.box(width+3,y,3,1,ink)
  }
}

function instructions(p,tall,daily,taps) {
  const {height:h,width:w,box,pixel,text}=p
  const y=h-(tall?30:24)
  p.bleed(0,y-5,w,h-y+5,ink)
  const hint=daily?'SPACE/TOUCH - GO USES 1 TRY':'SPACE OR TOUCH'
  text(hint,w/2-hint.length*3,y-1,mint)
  const steps=taps?[['TAP','BRAKE'],['TAP','TURN'],['TAP','GAS']]:[['HOLD','BRAKE'],['RELEASE','TURN'],['TAP','GAS']]
  for(let i=0;i<3;i++) {
    const x= (tall?[30,90,150]:[52,161,267])[i]
    const [a,b]=steps[i]
    const c=accents[i]
    if (i) box(tall?i*60:i===1?101:221,y+10,1,h-y-12,tar)
    if (tall) {
      text(a,x-a.length*3,y+11)
      text(b,x-b.length*3,y+21,c)
    } else {
      const left=x-(a.length+b.length)*3-12
      if (i===0) {
        plate(p,left,y+11,11,11,c)
        box(left+3,y+13,2,5,ink)
        box(left+6,y+13,2,5,ink)
        pixel(left+3,y+19,ink)
        pixel(left+6,y+19,ink)
      } else if (i===1) {
        for(let j=0;j<=4;j++) box(left+j,y+16-j,1,1+2*j,c)
        box(left+5,y+15,5,3,c)
        box(left+8,y+17,3,5,c)
      } else {
        for(let j=-4;j<=4;j++) for(let k of [0,6]) box(left+4+k-Math.abs(j),y+16+j,3,1,c)
      }
      text(a,left+17,y+13)
      text(b,left+23+a.length*6,y+13,c)
    }
  }
}

function timing(p,tall,car,reference,regrip=false,early=false,{assist,taps}={}) {
  const {box,text,width:w,height:h}=p
  const phase=car.inputs.length
  const color=accents[phase]
  banner(p,tall?143:161,32)
  text(Math.round(car.speed*3.6),9,9,white,2,true)
  text('KM/H',51,15)
  box(81,8,1,16,tar)
  text((car.tick/HZ).toFixed(2)+' S',89,car.legs?18:12)
  if(car.legs) text('CORNER '+(car.leg+1)+(tall?'':'/'+car.legs.length),89,6,gold)
  const y=h-(tall?46:32)
  box(0,y,w,h-y,ink)
  const cue=early?'TOO EARLY':regrip?(tall?'RE-HOLD':'HOLD THEN RELEASE'):tall?[taps?'TAP BRAKE':'HOLD BRAKE',taps?'TAP TURN':'RELEASE','TAP GAS','FULL GAS'][phase]:(taps?tapCues:cues)[phase]
  const baseline=y+(tall?11:7)
  const x=tall?7:13
  text(cue,x,baseline,early?gold:color,2,true)
  if (phase===3) {
    for(let i=0;i<3;i++) for(let j=-5;j<=5;j++)
      box(w-47+i*12-Math.abs(j),baseline+7+j,5,1,mint)
    return
  }
  // Later in the week you judge the corner by its boards alone.
  const help=Math.min(2,(reference.help ?? 2)+(assist?1:0))
  if(!help) return
  const marks=cuesFor(car,reference)
  const remaining = Math.max(0,marks[phase]-car.tick)/HZ
  const now=remaining<=0.18
  const prompt=now?(tall?'NOW':'NOW!'):remaining.toFixed(1)+' S'
  const start = marks[phase-1] ?? car.splits.at(-1)?.tick ?? 0
  const fill = Math.min(1,Math.max(0,(car.tick-start)/Math.max(1,marks[phase]-start)))
  const bar=y+(tall?32:24)
  const right=w-x
  if(help<2) {
    // Only the bar is left.
  } else if(now) {
    const left=right-(tall?41:53)
    plate(p,left,baseline-3,right-left,19,color)
    text(prompt,left+4,baseline,ink,2)
  } else text(prompt,right-prompt.length*(tall?6:12),baseline+(tall?4:0),white,tall?1:2)
  box(x,bar,w-x*2,4,tar)
  box(x,bar,Math.round((w-x*2)*fill),4,color)
  box(right-2,bar-2,2,8,white)
}

function legend(p,tall,right,note,mapped) {
  const y=tall?235:p.height-24
  if(!tall) p.bleed(0,y,p.width,p.height-y,ink)
  const x=tall?(right?88:8):10, top=y+9
  p.box(x,top+2,18,2,gold)
  p.text('YOU',x+24,top)
  const target=tall?x:68, row=tall?top+12:top
  for(let i=0;i<3;i++) p.box(target+i*7,row+2,4,2,mint)
  p.text('PERFECT',target+24,row)
  if(tall) p.bleed(0,271,180,17,ink)
  p.text(note,tall?18:165,tall?277:top,mapped?white:gold)
}

function lastTry(p,tall,state,ui) {
  const {best,ready,until,temporary}=state
  const top=tall?246:154
  p.bleed(0,top,p.width,p.height-top,ink)
  const x=tall?8:11
  const line=best?best.time.toFixed(2)+' S / '+best.speed.toFixed(2)+(tall?'':' KM/H'):'NO FINISH'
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
  if(medal) p.text(medal,tall?132:148,top+15,white)
  ui.announcement+=' Best. '+line+' '+(medal||'')+'. '+(ready?'New corner ready.':'Next corner at local midnight.')
  if(temporary) p.text('NO SAVES',tall?124:202,top+(tall?29:1),red)
}

export const impact = 1000
export const revealDuration = 1320

function stamp(p,x,y,medal,elapsed) {
  const {box,text}=p
  const c=({PERFECT:mint,GOLD:gold,SILVER:white,BRONZE:red})[medal]
  const radius=elapsed<0?Math.round(10-elapsed/24):elapsed<60?8:10
  // Folded ribbon tails behind three distinct medal silhouettes.
  for(let j=4;j<14;j++) {
    const inset=j>10?j-10:0
    box(x-8,y+j,7-inset,1,red)
    box(x+2+inset,y+j,7-inset,1,red)
  }
  for(let j=-radius;j<=radius;j++) {
    const r = medal==='GOLD' || medal==='PERFECT' ? Math.round(Math.sqrt((radius+0.25)**2-j*j)) :
      medal==='SILVER' ? radius-Math.abs(j) : radius-Math.max(0,Math.abs(j)-radius+3)
    box(x-r,y+j,2*r+1,1,elapsed>=0 && elapsed<55?white:c)
    if(j===-radius+2 && medal!=='SILVER') box(x-r+1,y+j,r,1,white)
  }
  text(({PERFECT:'*',GOLD:'1',SILVER:'2',BRONZE:'3'})[medal],x-2,y-3,ink)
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
  const [target,part]=speed.toFixed(2).split('.')
  const t=Math.min(1,Math.max(0,(elapsed-155)/740))
  const reading=Number(target)*(1-(1-t)**2)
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
    p.full.data.set(digits.data.subarray(row*w,(row+1)*w),(y+p.oy+row)*p.full.width+x+p.ox)
  const units=x+target.length*18+5
  const tall=p.width===180
  p.text(tall?'KM/H':done?'EXIT':'LAST',units,y+1,white)
  p.text('.'+part+(tall?'':' KM/H'),units,y+13,gold)
}

// What each corner cost against the perfect run, such as SPLITS +0.02 +0.31 OUT.
function splitNote(run,reference) {
  const gaps=splitGaps(run,reference).map(signed)
  if(run.reason!=='finish') gaps[gaps.length-1]='OUT'
  return 'SPLITS '+gaps.join(' ')
}
function splitColor(run,reference) {
  const gaps=splitGaps(run,reference), out=run.reason!=='finish'
  const worst=out?gaps.length-1:gaps.indexOf(Math.max(...gaps))
  return i=>i>=gaps.length?tar:i===worst && (out || gaps[i]>0.05)?red:gaps[i]<=0.05?mint:white
}
// Panels for a right-hander sit at the bottom. A linked run keeps them on top.
const lower=track=>track.direction<0 && !track.legs

// A word above the car for each input. Hits glow green, misses say by how much.
function callout(p,cam,run,reduced) {
  const age=(run.car.tick-run.call.tick)/HZ
  if(age>0.75) return
  const label=timed(run.call.off), hit=label==='SPOT ON'
  const c=hit?mint:label==='GOOD'?white:gold, w=label.length*6+9
  const rise=reduced?0:Math.round(5*(1-Math.min(1,age/0.1))**2)
  const x=cam.x-Math.floor(w/2), y=(cam.y<68?cam.y+22:cam.y-34)+rise
  plate(p,x-1,y-1,w+2,15,hit?mint:ink)
  plate(p,x,y,w,13,ink)
  p.text(label,x+5,y+3,c)
  if(!hit || reduced || age>0.3) return
  for(let i=0;i<10;i++) {
    const a=i*Math.PI/5, d=17+age*50
    p.box(cam.x+Math.round(d*Math.cos(a)),cam.y+Math.round(d*Math.sin(a)),2,2,i%2?white:mint)
  }
}

// What to chase after this run, in the order it matters.
function goalNote({assist,lacking,round,stars}, run, reference) {
  const {gap,medal}=compare(run,reference), cut=cutoffs(reference)
  const near=run.reason==='finish' && !run.offTime && Object.keys(cut).filter(id=>gap>cut[id]+0.005).at(-1)
  if(near && gap-cut[near]<=0.055) return 'SO CLOSE! '+Math.max(0.01,gap-cut[near]).toFixed(2)+' FROM '+near
  if(!medal && lacking>=1 && (assist || lacking>=2) && (reference.help ?? 2)<2) return 'TIMING HELP NEXT TRY'
  const short=round && round<rounds.length?needed(round+1)-stars:0
  return short>0?short+(short>1?' STARS':' STAR')+' OPENS ROUND '+(round+1):''
}

// How far away the next medal is.
export function chase(run,reference) {
  const {gap,medal}=compare(run,reference)
  if(run.reason!=='finish' || run.offTime || medal==='PERFECT') return ''
  const cut=cutoffs(reference)
  const next=Object.keys(cut).filter(id=>gap>cut[id]+0.005).at(-1)
  return next?next+' -'+Math.max(0.01,gap-cut[next]).toFixed(2):''
}

function results(p,tall,state,reveal,digits) {
  const {text}=p
  const {run,reference,mark,record,round}=state
  const ideal=reference.best ?? reference
  const r=run.car.result
  const {gap,medal,tip}=compare(r,reference)
  const done=r.reason==='finish'
  const reasons={wide:'RAN WIDE',inside:'CUT INSIDE',stopped:'STOPPED',timeout:'TIME UP'}
  const heading=medal || reasons[r.reason] || (r.offTime?'OFF ROAD':r.inputs.length<3*legCount(reference.track)?'NO GAS':'NO MEDAL')
  const right=lower(reference.track)
  const x=tall?(right?88:8):10,y=tall?108:(right?60:8)
  if(tall) plate(p,x-6,y-8,97,166,ink)
  else if(right) p.bleed(0,y-6,195,102,ink)
  else banner(p,216,100)
  speedDigits(p,digits,x,y,r.speed,reveal,done)
  const badgeX=tall?x+11:x+120, badgeY=y+(tall?39:10)
  const since=reveal-impact
  if(medal && since>=-110) {
    stamp(p,badgeX,badgeY,medal,since)
    if(since>=0) text(medal,badgeX+(tall?18:16),badgeY-3,white)
  } else if(!medal && since>=0) text(heading,badgeX-(tall?10:8),badgeY-3,red)
  if(since>=0) {
    const under=badgeX+(medal?(tall?18:16):tall?-10:-8), second=badgeY+7
    if(round && done) starRow(p,{medal},under,second)
    const left=under+(round && done?25:0)
    if(record && (mark || medal)) text(round?'NEW':'NEW BEST',left,second,mint)
    else if(done && mark) text((round?'':'BEST ')+signed(r.time-mark.time),left,second,white)
  }
  const row=y+(tall?61:29)
  text('YOU',x,row,gold)
  text(r.time.toFixed(2)+' S',x+38,row)
  text('IDEAL',x,row+12,mint)
  text(ideal.time.toFixed(2)+' S',x+38,row+12)
  const roundedGap=Number(gap.toFixed(2)) || 0
  const diff=done?signed(gap)+' S':'DNF'
  text('GAP',tall?x:x+104,tall?row+24:row)
  text(diff,tall?x+38:x+104,tall?row+24:row+12,roundedGap<=0 && done?mint:white)
  if (tall) {
    const cut=tip.length>14?tip.lastIndexOf(' ',14):tip.length
    text(tip.slice(0,cut),x,y+104)
    text(tip.slice(cut+1),x,y+115)
  } else text(tip,x,y+55)
  return {
    announcement:heading+' '+r.speed.toFixed(2)+' km/h. '+r.time.toFixed(2)+' seconds. '+tip+'.'+
      (record && mark?' New best.':'')}
}

const canAdvance=({round,stars})=>round<rounds.length && needed(round+1)<=stars

// The picture fills whatever size it is given. Menus keep a 320 x 180 or
// 180 x 320 page and sit against an edge or in the middle of it.
export function display(portrait,width=portrait?180:320,height=portrait?320:180) {
  const p=surface(width,height)
  const pw=portrait?180:320,ph=portrait?320:180
  const mx=Math.floor((width-pw)/2),my=Math.floor((height-ph)/2)
  const middle=p.page(mx,my,pw,ph)
  const side=p.page(0,my,pw,ph)
  const top=p.page(0,0,pw,ph)
  const bottom=p.page(0,height-ph,pw,ph)
  const low=p.page(mx,height-ph,pw,ph)
  let view,bg,clean,drive,painted
  const digits=surface(58,21)
  const {box,text,width:w}=p
  function draw(state) {
    const {run,reference,reduced}=state
    const reveal=reduced?revealDuration:state.reveal??revealDuration
    const layer=state.screen==='help'?state.under:state.screen
    const screen=layer==='share' && state.shareFrom==='complete'?'complete':layer
    const ui=buttonsFor(p,state.focus)
    // Draw and place controls in the same part of the screen.
    const on=page=>ui.page=page
    const track=reference?.track || course
    const car=run?.car || createCar(track)
    const corner=portrait?middle:lower(track)?bottom:top
    const menu=['title','campaign','guide','stats','settings','reset','loading','complete'].includes(screen)
    // A whole linked run is too small to drive on, so it always scrolls.
    const fixed=!!(reduced && run && !car.result && !track.legs)
    if(!menu && (view?.track!==track || view.fixed!==fixed)) {
      view=layout(portrait,track,fixed,width,height)
      view.fixed=fixed
      bg=scenery(view)
      if(!fixed) clean=scenery(view,false)
      painted=null
      drive=null
    }
    if(!menu && reference.trace && painted!==reference) {
      if(painted) bg=scenery(view)
      if(!view.mini) brakeLines(bg,view,reference)
      painted=reference
    }
    // Draw the big map before GO, not during the first moments of the run.
    if(track.legs && screen==='countdown') drive??=driving(p,portrait,track,mx,my)
    const revealing=screen==='result' && reveal<revealDuration
    const crossing=revealing && reveal<155 && car.result.reason==='finish'
    if(menu) {
      const scenic=['title','reset','loading','complete'].includes(screen)
      menus(on(scenic && !portrait?side:middle),ui,screen,state,stamp)
    } else if(screen==='race' || crossing || (run && !car.result)) {
      let cam
      if(fixed) {
        p.data.set(bg.data)
        path(p,view,(reference.best ?? reference).trace,mint,true)
        drawCar(p,view,car)
        const [x,y]=view.project(car.x,car.y)
        cam={x,y}
      } else {
        drive??=driving(p,portrait,track,mx,my)
        cam=drive(run,reference,crossing?reveal:0,reduced,state.ghost)
      }
      if(run.cues) lessonPanel(on(p),ui,state)
      else timing(p,portrait,car,reference,state.regrip,state.early || car.tick-run.early<0.6*HZ,state)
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
        const line=car.splits.at(-1)
        if(line && car.tick-line.tick<1.4*HZ) {
          const gap=line.time-reference.best.legs[car.leg-1].time, label=signed(gap)
          // Below the car when the clock is right above it.
          const y=cam.y<68?cam.y+22:cam.y-34
          plate(p,cam.x-20,y,label.length*6+8,13,ink)
          text(label,cam.x-16,y+3,gap<=0.05*car.leg?mint:white)
        }
        if(run.call) callout(p,cam,run,reduced)
        on(p)
        ui.add('drive',[0,0,w,p.height],state.regrip?'Hold again then release':(state.taps?tapCues:cues)[car.inputs.length])
      }
    } else {
      p.data.set(screen==='result'?clean.data:bg.data)
      const t=revealing?Math.max(0,reveal-155):revealDuration
      path(p,view,(reference.best ?? reference).trace,mint,true,Math.min(1,t/550))
      if(screen==='lessonDone') {
        drawCar(p,view,car)
        lessonDone(on(portrait?middle:top),ui,state)
      } else if(run) {
        const lead=path(p,view,run.trace,gold,false,Math.min(1,Math.max(0,(t-60)/690)))
        if(lead && revealing && t<750) {
          box(lead[0]-2,lead[1]-2,5,5,gold)
          box(lead[0]-1,lead[1]-1,3,3,white)
        }
        if(track.legs) numbers(p,view,revealing?undefined:splitColor(car.result,reference))
        ui.announcement=results(corner,portrait,state,reveal,digits).announcement
        const under=portrait?middle:low
        const goal=goalNote(state,car.result,reference)
        if(goal) ui.announcement+=' '+goal+'.'
        if(state.daily && state.used===3) lastTry(under,portrait,state,ui)
        else if(state.daily) legend(under,portrait,lower(track),revealing?'':goal || chase(run.car.result,reference),false)
        else if(state.milestone) {
          legend(under,portrait,false,state.milestone,false)
          ui.announcement+=' '+state.milestone
        }
        else if(state.opened) legend(under,portrait,lower(track),'ROUND '+state.opened+' IS OPEN',false)
        else if(!revealing && goal) legend(under,portrait,lower(track),goal,false)
        else if(track.legs) legend(under,portrait,false,revealing?'':splitNote(car.result,reference),true)
        else legend(under,portrait,lower(track),'MAP / ESC OR SWIPE RIGHT',true)
      } else {
        if(track.legs) numbers(p,view)
        drawCar(p,view,car)
        const [x,y]=view.project(car.x,car.y)
        for(let i=0;i<4;i++) box(x-3+i,y-(portrait?19:14)+i,7-i*2,1,gold)
        instructions(portrait?middle:low,portrait,state.daily,state.taps)
        if(screen==='preview') preview(on(corner),ui,state)
      }
    }
    if(screen==='result') {
      if(revealing) {
        on(p)
        ui.add('skip',[0,0,w,p.height],'SHOW RESULT')
      } else {
        const at=on(corner)
        const goal=chase(run.car.result,reference)
        const left=state.daily?(3-state.used)+' LEFT':goal || 'UNLIMITED'
        const y=portrait?292:(lower(track)?125:73),x=portrait?4:10
        const bw=portrait?72:84
        const spent=state.daily && state.used>=3
        if(portrait) at.bleed(0,288,180,32,ink)
        ui.button('retry',[x,y,bw,23],'TRY AGAIN',true,left.length*6>bw?left.replace('PERFECT','TOP'):left,spent)
        const [id,label]=!state.round?['menu','MENU']:canAdvance(state)?['next','NEXT']:['rounds','ROUNDS']
        ui.button(id,[x+bw+4,y,40,23],label,spent)
        ui.button('share',[x+bw+48,y,portrait?52:46,23],state.copied?'COPIED':'SHARE')
        ui.announcement+=' '+left+'.'
        if(!state.daily) ui.announcement+=' Escape or swipe right to return to the map.'
        if(state.daily && state.temporary) {
          if(!spent) {
            const left=portrait?(track.direction<0?97:8):4
            const page=portrait?middle:low
            plate(page,left,portrait?267:159,60,16,ink)
            page.text('NO SAVES',left+6,portrait?271:164,red)
          }
          ui.announcement+=' Storage unavailable. Progress lasts until reload.'
        }
        if(state.copied) {
          ui.controls.at(-1).label='SHARE / COPIED'
          ui.announcement+=' Copied to clipboard.'
        }
      }
    }
    if(['paused','countdown','help','share'].includes(state.screen)) modal(on(p),ui,state)
    tools(on(p),ui,state.screen)
    return {...ui,label:ui.controls[0].label.split(' / ')[0]}
  }
  return {p,draw}
}
