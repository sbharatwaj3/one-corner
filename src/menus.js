import {ink,tar,white,mint,gold,red,pine} from './pixels.js'
import {drawCar} from './scene.js'
import {vista} from './vista.js'
import {calendarDate,week,weekdayOf} from './daily.js'
import {rounds,needed,solo} from './campaign.js'
import {stars,rules} from './records.js'

export function plate(p,x,y,w,h,c) {
  p.box(x+2,y,w-4,h,c)
  p.box(x,y+2,w,h-4,c)
  p.box(x+1,y+1,w-2,h-2,c)
}
function center(p,label,x,y,c=white,size=1) {
  p.text(label,x-label.length*3*size,y,c,size)
}

// The green highlight follows ui.focus. Without one it marks the main choice.
export function buttonsFor(page,focus) {
  const controls=[]
  const ui={controls,page,focus,add,button,lit}
  function lit(id,primary=false) {
    return focus?id===focus:primary
  }
  function add(id,[x,y,w,h],label,disabled=false,pressed) {
    controls.push({id,rect:[x+ui.page.ox,y+ui.page.oy,w,h],label,disabled,pressed})
  }
  function button(id,rect,label,primary=false,sub='',disabled=false) {
    const p=ui.page
    const [x,y,w,h]=rect
    const on=lit(id,primary)
    const bg=disabled?pine:on?mint:tar
    const fg=on && !disabled?ink:white
    plate(p,x-1,y-1,w+2,h+2,ink)
    plate(p,...rect,bg)
    const cx=x+Math.floor(w/2)
    center(p,label,cx,y+Math.floor((h-(sub?17:7))/2),fg)
    if(sub) center(p,sub,cx,y+13,fg)
    add(id,rect,label+(sub?' / '+sub:''),disabled)
  }
  return ui
}

export function tools(p,ui,screen) {
  const x=p.width-28
  if(screen==='race' || screen==='lesson' || screen==='countdown') {
    plate(p,x,31,22,22,ui.lit('pause')?mint:ink)
    const c=ui.lit('pause')?ink:white
    p.box(x+6,37,3,10,c)
    p.box(x+13,37,3,10,c)
    ui.add('pause',[x,31,22,22],'Pause')
  }
  const on=ui.lit('help')
  plate(p,x,6,22,22,ink)
  plate(p,x+1,7,20,20,on?mint:tar)
  p.text('?',x+6,10,on?ink:white,2)
  ui.add('help',[x,6,22,22],screen==='help'?'Close help':'Help')
}

const entries=[
  ['daily','DAILY CORNER',[2047,1945,1945,1639,1639,1945,1945,2047,1536,1536,1536]],
  ['campaign','CAMPAIGN',[508,2047,1533,1533,1022,248,112,32,112,508,508]],
  ['practice','PRACTICE',[32,112,112,248,0,508,508,0,1022,0,2047]],
  ['guide','HOW TO PLAY',[0,0x38e,0x7ff,0x421,0x421,0x421,0x421,0x421,0x7ff,0x70,0]],
  ['stats','STATS',[0,7,7,7,119,119,119,1911,1911,1911,1911]],
  ['settings','SETTINGS',[112,886,1022,508,1935,1935,1935,508,1022,886,112]]
]

function title(p,ui,state) {
  const tall=p.width===180
  const {box,text}=p
  vista(p)
  const x=tall?10:14,y=tall?128:12,size=tall?2:3
  const second=tall?x+44:x+62
  for(const shadow of [true,false]) {
    const top=y+(shadow?size:0)
    text('ONE',x,top,shadow?pine:white,size,true)
    text('CORNER',second,top,shadow?pine:gold,size,true)
  }
  const tag=y+(tall?25:32)
  for(let i=0;i<5;i++) for(let j=0;j<3;j++) if((i+j)%2===0) box(x+i*3,tag+j*3,3,3,white)
  const left=3-(state.used ?? 0)
  const status=left===0?'DONE':left===1?'1 TRY':left+' TRIES'
  // A streak of two or more days is worth showing off.
  text(state.streak>1?state.streak+' DAY STREAK':'DAILY #'+state.number,x+22,tag+1)
  text(status,x+99,tag+1,gold)
  const width=tall?160:130
  entries.forEach(([id,label,icon],i)=>{
    const top=(tall?172:63)+i*(tall?24:19)
    const h=tall?21:17
    const on=ui.lit(id,!i)
    const col=on?ink:white
    const cy=top+Math.floor(h/2)
    plate(p,x,top,width,h,on?mint:tar)
    icon.forEach((row,j)=>{
      for(let k=0;k<11;k++) if(row&(1024>>k)) p.pixel(x+9+k,cy-5+j,col)
    })
    text(label,x+28,cy-3,col)
    if(id==='practice' && !state.learned) {
      plate(p,x+width-51,cy-6,35,13,gold)
      text('LEARN',x+width-48,cy-3,ink)
    }
    for(let j=-3;j<=3;j++) box(x+width-10-Math.abs(j),cy+j,2,1,col)
    ui.add(id,[x,top,width,h],label)
  })
  ui.announcement='One Corner. Today’s corner #'+state.number+'. '+status+'. '+
    (state.learned?'Choose a mode or How to Play.':'Start with Practice for a guided lesson.')
  if(state.temporary || state.damaged || state.rescued) {
    const left=tall?6:206
    plate(p,left,7,81,16,ink)
    center(p,state.rescued?'RECOVERED':state.temporary?'NO SAVES':'SAVE ERROR',left+41,12,red)
    if(state.rescued) ui.announcement+=' Something went wrong, so you are back at the menu.'
    ui.announcement+=storageWarning(state)
  }
}

function storageWarning(state) {
  if(state.temporary) return ' Storage unavailable. Progress and settings cannot be saved after reload.'
  return state.damaged?' Damaged saves were ignored.':''
}

// Spell out what a corner brings, such as S-BEND / WET / CURB.
function catchList({shape='BEND',catches=[]}) {
  return [shape==='BEND'?'ONE BEND':shape,...catches]
}
function turning({degrees,direction,second,legs}) {
  if(legs) return legs.map(leg=>leg.direction<0?'R':'L').join('-')
  const [first,then]=direction<0?['RIGHT','LEFT']:['LEFT','RIGHT']
  return second?first+'-'+(second.turn<0?then:first):degrees+'° '+first
}
// Seven pips fill up from Monday to Sunday.
function pips(p,number,x,y) {
  for(let i=0;i<7;i++) p.box(x+i*4,y,3,7,i<=weekdayOf(number)?i>4?red:gold:tar)
}

export function preview(p,ui,{daily,round,number,used,reference,temporary,rival,results,learned}) {
  const tall=p.width===180
  const {track,help=2}=reference
  const {name,direction}=track
  const right=direction<0 && !track.legs
  const turn=turning(track)
  const mode=daily?'DAILY #'+number:round?'ROUND '+round+'/'+rounds.length:'PRACTICE'
  const list=catchList(reference)
  const best=rival?'BEST '+(rival.medal || rival.time.toFixed(2)+' S'):'UNLIMITED'
  const offerLesson=daily && !learned
  const tries=daily?'TRY '+(used+1)+' OF 3':best
  const guide=['RED LINE ONLY','LINE AND BAR',''][help]
  const note=round?rounds[round-1].note:guide
  const x=tall?(right?100:8):12,y=tall?100:(right?66:8)
  const panelWidth=180
  plate(p,x-6,y-6,tall?84:panelWidth+12,tall?(round || (daily && !offerLesson)?168:191):91,ink)
  p.text(mode,x,y+(tall?0:3),gold)
  if(tall) {
    name.split(' ').forEach((word,i)=>p.text(word,x,y+13+i*17,white,2,true))
    p.text(turn,x,y+50)
    const split=list.slice(0,2).join(' ').length>12?1:2
    p.text(list.slice(0,split).join(' '),x,y+63,gold)
    p.text(list.slice(split).join(' '),x,y+74,gold)
    p.text(tries,x,y+87,mint)
  } else {
    p.text(name,x,y+16,white,2,true)
    p.text(turn,x+panelWidth-6*turn.length,y+3)
    p.text(list.join(' / '),x,y+36,gold)
    if(!round) p.text(tries,x,y+48,mint)
    else if(stars(results?.[round])) starRow(p,results[round],x+panelWidth-20,y+36)
  }
  if(daily && !(tall && (guide || temporary))) pips(p,number,tall?x:x+66,y+(tall?99:48))
  if(daily && temporary) p.text('NO SAVES',tall?x:x+113,y+(tall?99:48),red)
  else if(tall && (daily || round)) p.text(guide.replace(' ONLY',''),x,y+99)
  else if(!tall && note) p.text(note,round?x:x+panelWidth-6*note.length,y+48,round?mint:white)
  const top=y+(tall?110:61)
  if(offerLesson) {
    ui.button('start',tall?[x,top,71,21]:[x,top,74,21],'START RUN',true)
    ui.button('learnDaily',tall?[x,top+25,71,21]:[x+78,top,58,21],'LESSON')
    ui.button('back',tall?[x,top+50,71,21]:[x+140,top,40,21],'BACK')
  } else if(daily || round) {
    ui.button('start',tall?[x,top,71,21]:[x,top,100,21],'START RUN',true)
    ui.button('back',tall?[x,top+26,71,21]:[x+105,top,75,21],round?'ROUNDS':'BACK')
  } else {
    ui.button('start',tall?[x,top,71,21]:[x,top,68,21],'START RUN',true)
    ui.button('new',tall?[x,top+25,71,21]:[x+72,top,70,21],'NEW CORNER')
    ui.button('back',tall?[x,top+50,71,21]:[x+146,top,34,21],'BACK')
  }
  ui.announcement=mode+'. '+name+', '+turn+', '+list.join(', ')+'. '+tries+'. '+(note?note+(note.endsWith('.')?' ':'. '):'')+
    'Hold Space or touch the track to brake, release to turn, tap for gas.'
  if(daily) ui.announcement+=' Difficulty '+(weekdayOf(number)+1)+' of 7. A try is spent at GO.'+
    (offerLesson?' Learn the controls for free with Lesson.':'')
  if(daily && temporary) ui.announcement+=' Storage unavailable. Progress lasts until reload.'
}

function star(p,x,y,c) {
  p.text('*',x,y,c)
}
// One to three stars. Perfect turns them green.
export function starRow(p,result,x,y) {
  const won=stars(result)
  for(let i=0;i<3;i++) star(p,x+i*7,y,i>=won?pine:result.medal==='PERFECT'?mint:gold)
}

function campaignScreen(p,ui,state) {
  const tall=p.width===180
  const {text}=p
  const {results,stars:total,focus,page=0}=state, most=3*rounds.length
  text(total+'/'+most,tall?112:220,15,gold)
  star(p,tall?144:252,15,gold)
  const w=tall?50:46,h=tall?43:41
  rounds.slice(page*solo,(page+1)*solo).forEach((_,i)=>{
    const n=page*solo+i+1,id='round'+n,open=needed(n)<=total
    const x=tall?10+i%3*55:10+i%6*51, y=tall?38+Math.floor(i/3)*48:36+Math.floor(i/6)*46
    const on=open && ui.lit(id)
    plate(p,x,y,w,h,on?mint:open?tar:ink)
    if(!open) for(let j=0;j<w;j+=4) {
      p.box(x+j,y,2,1,tar)
      p.box(x+j,y+h-1,2,1,tar)
    }
    text(n,x+w/2-6*String(n).length,y+7,on?ink:open?white:tar,2,true)
    if(open) {
      plate(p,x+w/2-14,y+26,28,11,ink)
      starRow(p,results[n],x+w/2-10,y+28)
    } else {
      text(needed(n),x+w/2-(needed(n)>9?10:7),y+28,tar)
      star(p,x+w/2+4,y+28,tar)
    }
    ui.add(id,[x,y,w,h],'ROUND '+n+' / '+(open?rounds[n-1].name+' / '+stars(results[n])+' STARS':'NEEDS '+needed(n)+' STARS'),!open)
  })
  const picked=Number(/^round(\d+)$/.exec(focus)?.[1])
  const y=tall?235:131
  if(picked) {
    const it=rounds[picked-1],best=results[picked]
    text(it.name,10,y,gold)
    const list=catchList(it).join(' / ')
    text(list,tall?10:310-list.length*6,tall?y+12:y)
    text(it.note,10,y+(tall?24:12),mint)
    const line=best?.time.toFixed(2)+' S'
    if(best?.rules===rules) text(line,tall?170-line.length*6:310-line.length*6,tall?y:y+12)
  } else text(page?'LINKED CORNERS':'STARS OPEN THE NEXT ROUNDS',10,y,gold)
  const intro=tall?['THREE CORNERS, ONE RUN.','BRAKE, TURN AND GAS','THREE TIMES. A FAST EXIT','CARRIES INTO THE NEXT.']:
    ['THREE CORNERS, ONE RUN.','BRAKE, TURN AND GAS THREE TIMES.','A FAST EXIT CARRIES INTO THE NEXT.']
  if(page) intro.forEach((line,i)=>text(line,10,(tall?152:88)+i*13))
  ui.button('page',tall?[10,282,98,26]:[128,152,102,22],page?'ROUNDS 1-'+solo:'ROUNDS '+(solo+1)+'-'+rounds.length)
  ui.button('back',tall?[114,282,56,26]:[236,152,74,22],'BACK')
  if(!tall) text('GOLD: 3 STARS',10,160)
  ui.announcement='Campaign. '+total+' of '+most+' stars. '+(page?'Linked corners: three corners in one run. ':'')+
    (picked?'Round '+picked+', '+rounds[picked-1].name+'. '+rounds[picked-1].note:'')+storageWarning(state)
}

function dailyStatus(p,ui,screen,state,stamp) {
  const {number,best,until,ready,temporary}=state
  const tall=p.width===180
  const x=tall?15:12,y=tall?129:9
  vista(p)
  const next=week[weekdayOf(number+1)]
  p.text(state.daily?'DAILY #'+number:'PRACTICE',x,y,gold)
  if(screen==='loading') {
    p.text('CHECKING',x,y+21,white,2,true)
    p.text('THE LINE...',x,y+40,mint,2,true)
    ui.button('back',[x,y+86,130,23],'BACK')
    ui.announcement='Preparing the racing line.'
    return
  }
  p.text('3/3',x+113,y,white)
  p.box(x,y+14,131,1,tar)
  p.text(ready?'DAILY BEST':"TODAY'S BEST",x,y+22)
  if(best) {
    const speed=best.speed.toFixed(2)
    const [whole,part]=speed.split('.')
    p.text(whole,x,y+36,gold,3,true)
    p.text('KM/H',x+whole.length*18+5,y+38)
    p.text('.'+part,x+whole.length*18+5,y+50,gold)
    if(best.medal) stamp(p,x+115,y+43,best.medal,400)
    p.text((best.medal||'NO MEDAL')+' / '+best.time.toFixed(2)+' S',x,y+65)
    ui.announcement='Best finish. '+speed+' km/h, '+(best.medal||'no medal')+', '+best.time.toFixed(2)+' seconds.'
  } else {
    p.text('NO FINISH',x,y+39,white,2,true)
    p.text('ALL TRIES USED',x,y+65,gold)
    ui.announcement='No finish. All tries used.'
  }
  p.box(x,y+81,131,1,tar)
  p.text(ready?'NEW CORNER READY':'NEXT CORNER',x,y+90,mint)
  if(!ready) p.text(until,x+81,y+90)
  const teaser=next.day+': '+next.shape
  if(temporary) p.text('NOT SAVED ON RELOAD',x,y+104,red)
  else if(!ready) p.text(teaser,x,y+104,gold)
  const top=y+(tall?120:115),w=tall?150:132
  ui.button(ready?'daily':'practice',[x,top,w,22],ready?'DAILY CORNER':'PRACTICE',true)
  if(ready) ui.button('practice',[x,top+26,w-49,21],'PRACTICE')
  else if(best) {
    ui.button('share',[x,top+26,w-49,21],state.copied?'COPIED':'SHARE BEST')
    if(state.copied) ui.announcement+=' Copied to clipboard.'
  }
  ui.button('menu',ready || best?[x+w-45,top+26,45,21]:[x,top+26,w,21],'MENU')
  ui.announcement+=' '+(ready?'New daily corner ready.':'Next corner at local midnight. '+teaser+'.')+
    (temporary?' Storage unavailable. Progress lasts until reload.':'')
}

function illustration(p,x,y,i) {
  const {box,line}=p
  plate(p,x,y,49,31,tar)
  const c=[red,gold,mint][i]
  if(i===1) {
    for(let j=0;j<4;j++) {
      box(x+1+5*j,y+29-j*j,3,1,mint)
      box(x+31+j*3,y+10-j*3,2,2,mint)
    }
    line(x+8,y+11,x+16,y+3,gold)
    box(x+8,y+3,9,2,gold)
    box(x+15,y+3,2,9,gold)
  } else {
    for(let j=0;j<4;j++) box(x+2+12*j,y+3,7,2,white)
    for(let j=-1;j<=1;j++) box(x+3+3*Math.abs(j),y+17+j*4,13,2,c)
    if(!i) {
      box(x+39,y+10,7,14,red)
      box(x+41,y+12,3,6,white)
      box(x+41,y+20,3,2,white)
    }
  }
  drawCar(p,{project:()=>[x+(i===1?25:27),y+17]}, {heading:i===1?0.77:0, inputs:i===0?[0]:[]})
  if(i===2) for(let j=-4;j<=4;j++) box(x+45-Math.abs(j),y+17+j,3,1,mint)
}

export function lessonPanel(p,ui,{run,regrip,early}) {
  const tall=p.height>p.width
  const {box,text,width:w,height:h}=p
  const {car,waiting,cues}=run
  const phase=car.inputs.length
  // Keep the braking picture up while the player holds. After release,
  // let them see the turn before introducing the throttle.
  const braking=phase===1 && (!waiting || regrip)
  const turning=phase===2 && car.tick-cues[1]<(cues[2]-cues[1])/2
  const step=braking?0:turning?1:Math.min(phase,2)
  const color=[red,gold,mint][step]
  const ready=waiting || regrip
  const title=phase===3?'EXIT':['BRAKE','TURN IN','THROTTLE'][step]
  let cue='GET READY'
  if(early) cue='LIFT FIRST'
  else if(regrip) cue='HOLD AGAIN'
  else if(waiting) cue=['HOLD NOW','RELEASE NOW','TAP NOW'][phase]
  else if(braking) cue='HOLD STEADY'
  else if(turning) cue='TURNING'
  else if(phase===3) cue=Math.round(car.speed*3.6)+' KM/H'
  const left=tall?9:65, top=tall?46:23
  plate(p,4,4,tall?143:phase===3?167:205,tall?71:48,ink)
  illustration(p,9,9,step)
  text('LESSON '+(step+1)+'/3',65,10,white)
  text(title,tall?65:136,tall?25:10,color)
  text(cue,left,top,early?gold:ready?color:white,2,true)
  if(phase<3) {
    const start=cues[phase-1] || 0
    const progress=(car.tick-start)/(cues[phase]-start)
    const width=tall?133:195,y=tall?67:44
    box(9,y,width,3,tar)
    box(9,y,Math.round(width*progress),3,color)
    box(7+width,y-1,2,5,white)
  }

  const pad=[Math.floor(w/2)-(tall?83:108),h-(tall?49:35),tall?166:216,tall?42:30]
  const [x,y,pw,ph]=pad,mid=x+pw/2
  const pressed=phase===1 && !regrip
  let label='WAIT FOR THE CUE'
  if(early) label='TOO EARLY'
  else if(phase===3) label='FULL THROTTLE'
  else if(pressed) label=ready?'RELEASE':'BRAKING'
  else if(ready) label='SPACE OR TOUCH HERE'
  const bg=early?gold:ready?mint:pressed?gold:tar
  plate(p,x-2,y-2,pw+4,ph+4,ink)
  plate(p,...pad,bg)
  const fg=bg===tar?white:ink
  center(p,label,mid,y+ph/2-3,fg)
  for(const side of [-1,1]) for(let i=0;i<3;i++)
    box(mid+side*(pw/2-10-i*4)-1,y+ph/2-5,2,11,fg)
  ui.announcement=phase===3?'Full throttle.':cue+'. '+title+'. '+label+'.'
  ui.add('drive',pad,phase===3?'FULL THROTTLE':cue+' / '+title)
  if(phase<3) ui.button('skipLesson',tall?[7,79,78,22]:[213,6,75,22],'SKIP LESSON')
}

export function lessonDone(p,ui,{run,temporary,after}) {
  const tall=p.width===180
  const {text}=p
  const x=tall?10:12,y=tall?202:8
  const speed=run.car.result.speed.toFixed(2)+' KM/H'
  plate(p,x-6,y-6,172,118,ink)
  for(let i=0;i<5;i++) for(let j=0;j<3;j++) if((i+j)%2===0)
    p.box(x+i*3,y+1+j*3,3,3,white)
  text('LESSON COMPLETE',x+21,y+2,mint)
  text(speed,x,y+16,gold,2,true)
  text('BRAKING GAVE YOU GRIP.',x,y+39)
  text('YOU HELD THE LINE AND',x,y+51)
  text('POWERED OUT CLEANLY.',x,y+63)
  if(temporary) text('NOT SAVED ON RELOAD',x,y+76,red)
  ui.button('free',[x,y+87,160,22],after==='campaign'?'START CAMPAIGN':after==='daily'?'DAILY CORNER':'FREE PRACTICE',true)
  ui.announcement='Lesson complete. '+speed+' exit. Braking gave you grip. You held the line and powered out cleanly.'+
    (temporary?' Storage unavailable. Progress lasts until reload.':'')
}

function guide(p,ui) {
  const tall=p.width===180
  const steps=[['1 BRAKE','HOLD SPACE','AT THE RED LINE'],['2 TURN IN','RELEASE TO','START TURNING'],['3 THROTTLE','TAP ONCE','ON EXIT']]
  p.text('BEAT THE CLOCK',tall?12:163,tall?30:16,gold)
  steps.forEach(([name,a,b],i)=>{
    const x=tall?10:12+103*i, y=tall?44+43*i:34
    illustration(p,x+(tall?0:20),y,i)
    const c=[red,gold,mint][i]
    if(tall) {
      p.text(name,x+59,y,c)
      p.text(a,x+59,y+12)
      p.text(b,x+59,y+22)
    } else {
      center(p,name,x+45,y+37,c)
      center(p,a,x+45,y+49)
      center(p,b,x+45,y+59)
    }
  })
  const y=tall?173:102
  p.box(10,y,p.width-20,1,tar)
  p.text(tall?'SECONDS OFF PERFECT':'SECONDS BEHIND THE PERFECT LINE',12,y+(tall?8:6),mint)
  const medals=['PERFECT 0.01','GOLD 0.20','SILVER 0.40','BRONZE 0.95']
  medals.forEach((label,i)=>p.text(label,tall?12:[12,98,166,242][i],y+(tall?20+i*11:17),[mint,gold,white,red][i]))
  const notes=tall?['MEDAL TIMES VARY BY TRACK.','OFF ROAD: SILVER AT BEST.']:
    ['MEDAL TIMES VARY. AIM FOR NOW OR A FULL BAR.','OFF ROAD: SILVER AT BEST. PRESS R TO RETRY.']
  notes.forEach((line,i)=>p.text(line,12,y+(tall?70:28)+i*(tall?12:10)))
  ui.announcement=steps.flat().join(' ')+'. Seconds behind the perfect line. '+medals.join(', ')+'. '+notes.join(' ')
}

function statsScreen(p,ui,state,stamp) {
  const {text,box}=p
  const tall=p.width===180
  const {number,selected=number,stats}=state
  const s=state.records || {days:new Map(),streak:0,finishes:0,best:0,saved:new Set(),PERFECT:0,GOLD:0,SILVER:0,BRONZE:0}
  text('DAILY STATS',10,11,white,2,true)
  const speed=s.finishes?s.best.toFixed(2):'--'
  const [whole,part]=speed.split('.')
  const days=s.streak===1?'DAY':'DAYS'
  const metrics=[['STREAK',s.streak,days,gold],[tall?'EXIT KM/H':'BEST EXIT',whole,part?'.'+part+(tall?'':' KM/H'):'',mint]]
  metrics.forEach(([label,value,unit,color],i)=>{
    const x=tall?10+i*82:10,y=tall?38:35+i*34
    text(label,x,y)
    const size=String(value).length>4?1:2
    text(value,x,y+11,color,size,true)
    text(unit,x+String(value).length*6*size+5,y+18,color)
    if(!tall) {
      // Racing stripes lead into the two personal bests.
      for(let j=0;j<3;j++) for(let k=0;k<14;k++)
        box(127-j*7-Math.floor(k/3),y+11+k,4,1,j===0?color:tar)
    }
  })
  const medals=['PERFECT','GOLD','SILVER','BRONZE']
  box(10,tall?72:99,tall?160:124,1,tar)
  medals.forEach((medal,i)=>{
    const x=tall?30+i*40:25+i*32,y=tall?89:117
    stamp(p,x,y,medal,400)
    center(p,String(s[medal]),x+1,y+20,gold)
  })

  const left=tall?10:150,top=tall?135:14
  const dates=Array.from({length:21},(_,i)=>calendarDate(number-20+i))
  text(dates[0].label+' - '+dates.at(-1).label,left+(tall?0:22),top,gold)
  const row=top+(tall?15:21)
  dates.forEach(({number:day,day:digit,weekday},i)=>{
    const x=left+i%7*23,y=row+12+Math.floor(i/7)*17
    if(i<7) center(p,weekday,x+10,row)
    const done=s.days.get(day)?.best
    const today=day===number
    const kept=s.saved.has(day)
    const bg=done?mint:kept?pine:today?ink:tar
    plate(p,x,y,20,14,today?gold:day===selected?white:bg)
    if(today || day===selected) plate(p,x+2,y+2,16,10,bg)
    center(p,String(digit),x+10,y+4,done?ink:today?gold:white)
  })
  for(const [offset,c,label] of s.saved.size?[[0,mint,'DONE'],[47,tar,'MISSED'],[106,pine,'SAVED']]:
    [[0,mint,'DONE'],[47,tar,'MISSED'],[112,gold,'TODAY']]) {
    box(left+offset,row+67,8,8,c)
    if(c===gold) box(left+offset+2,row+69,4,4,ink)
    text(label,left+offset+12,row+68)
  }
  const item=s.days.get(selected)
  const date=calendarDate(selected).label
  const result=item?.best?item.best.medal || 'NO MEDAL':item?'NO FINISH':selected===number?'NO RUN YET':'MISSED'
  const detail=item?.best?item.best.time.toFixed(2)+' S / '+item.best.speed.toFixed(2):
    s.saved.has(selected)?'STREAK SAVED':''
  const bar=row+83
  center(p,detail?date+' / '+result:date,left+79,bar+2,white)
  center(p,detail || result,left+79,bar+14,detail?mint:gold)

  let note=s.finishes?s.finishes+(s.finishes===1?' DAILY FINISH':' DAILY FINISHES'):'FINISH A DAILY CORNER'
  if(state.damaged) note='DAMAGED SAVES IGNORED'
  if(state.temporary) note='NO SAVES AFTER RELOAD'
  text(note,10,tall?267:160,state.temporary || state.damaged?red:gold)
  ui.button('back',tall?[10,282,160,26]:[150,151,158,22],'BACK',true)
  for(const side of [-1,1]) {
    const x=left+(side===1?134:0)
    const disabled=selected===(side===1?number:number-20)
    const id=side===1?'nextDay':'previousDay',on=!disabled && ui.lit(id)
    plate(p,x,bar,24,23,disabled?pine:on?mint:tar)
    for(let j=-4;j<=4;j++) box(x+11+side*(2-Math.abs(j)),bar+11+j,2,1,on?ink:white)
    ui.add(id,[x,bar,24,23],side===1?'Next day':'Previous day',disabled)
  }
  ui.announcement='Daily stats. Streak '+s.streak+' '+days+'. Best exit '+speed+' km/h. '+
    medals.map(m=>s[m]+' '+m).join(', ')+'. '+note+'. '+date+'. '+result+
    (detail?'. '+detail:'')+'. '+
    (stats.runs?'This session across both modes. '+stats.finishes+' finishes in '+stats.runs+' runs.':'')+
    storageWarning(state)
}

function settingsScreen(p,ui,state) {
  const tall=p.width===180
  const {text,box,width:w}=p
  const caption=state.resetNotice || (state.temporary?'NO SAVES AFTER RELOAD':
    state.damaged?'DAMAGED SAVES IGNORED':'SAVED ON THIS DEVICE')
  text(caption,tall?10:145,tall?36:15,state.temporary || state.damaged?red:gold)
  const labels=['SOUND','REDUCED MOTION','TAP CONTROLS']
  const notes=['ENGINE AND RACE EFFECTS','NO SHAKE OR REVEAL','TAP TO BRAKE, TAP TO TURN']
  const ids=['sound','motion','taps']
  for(const [i,on] of [state.sound,state.reduced,!!state.taps].entries()) {
    const y=tall?52+i*48:33+i*29
    const h=tall?29:25
    const width=tall?160:152
    const cy=y+Math.floor(h/2)
    const lit=ui.lit(ids[i]),c=lit?ink:white
    plate(p,10,y,width,h,lit?mint:tar)
    if(i===0) {
      box(17,cy-3,4,7,c)
      for(let k=0;k<5;k++) box(20+k,cy-2-k,1,5+2*k,c)
      for(let k=-3;k<=3;k++) p.pixel(29-Math.floor(Math.abs(k)/2),cy+k,c)
    } else if(i===1) {
      for(let k=-4;k<=4;k++) for(const dx of [0,6])
        box(21+dx-Math.abs(k),cy+k,3,1,c)
    } else {
      box(21,cy-4,3,8,c)
      box(17,cy+3,11,2,c)
    }
    text(labels[i],35,cy-3,c)
    plate(p,width-29,cy-8,34,16,on && !lit?mint:ink)
    center(p,on?'ON':'OFF',width-12,cy-3,on?lit?mint:ink:white)
    ui.add(ids[i],[10,y,width,h],labels[i],false,on)
    text(notes[i],tall?11:170,tall?y+h+5:cy-3)
  }
  const y=tall?200:125
  box(10,y,w-20,1,tar)
  const reset=tall?[10,220,160,26]:[10,137,144,26]
  const lit=ui.lit('reset')
  plate(p,...reset,lit?mint:tar)
  box(10,reset[1]+3,3,20,red)
  center(p,'RESET DATA',10+reset[2]/2,reset[1]+10,lit?ink:white)
  ui.add('reset',reset,'RESET DATA')
  if(tall) text('CONFIRM BEFORE ERASING',11,255)
  ui.button('back',tall?[10,282,160,26]:[166,137,144,26],'BACK',true)
  ui.announcement='Settings. Sound '+(state.sound?'on':'off')+'. Reduced motion '+
    (state.reduced?'on':'off')+'. Tap controls '+(state.taps?'on':'off')+'. '+caption+'. Reset data requires confirmation.'+storageWarning(state)
}

function resetScreen(p,ui,state) {
  const tall=p.width===180
  const {text}=p
  vista(p)
  const x=tall?12:10,y=tall?127:11
  text('RESET DATA?',x,y,white,2,true)
  const lines=['ERASE DAILY TRIES,','STREAK, MEDALS, STARS','AND LESSON PROGRESS.','RESTORE SETTINGS.']
  lines.forEach((line,i)=>text(line,x,y+25+i*12))
  const warning='THIS CANNOT BE UNDONE.'
  text(warning,x,y+78,red)
  const width=tall?156:136
  const top=y+(tall?105:96)
  // A second tap on the original Reset button must land on Cancel.
  const eraseY=tall?top+31:top
  ui.button('cancel',[x,tall?top:top+31,width,25],'CANCEL',true)
  const armed=ui.lit('confirmReset')
  plate(p,x,eraseY,width,25,armed?red:tar)
  center(p,'ERASE DATA',x+width/2,eraseY+9,armed?ink:red)
  ui.add('confirmReset',[x,eraseY,width,25],'ERASE DATA')
  ui.announcement='Reset data? '+lines.join(' ')+' '+warning+' Cancel keeps all data.'+storageWarning(state)
}

export function menus(p,ui,screen,state,stamp) {
  if(screen==='title') return title(p,ui,state)
  if(screen==='complete' || screen==='loading') return dailyStatus(p,ui,screen,state,stamp)
  const tall=p.width===180
  const {text}=p
  if(screen!=='reset') p.data.fill(ink)
  if(screen==='reset') return resetScreen(p,ui,state)
  if(screen==='stats') return statsScreen(p,ui,state,stamp)
  text(entries.find(([id])=>id===screen)[1],10,11,white,2,true)
  if(screen==='guide') {
    guide(p,ui)
    ui.button('lesson',tall?[10,282,100,26]:[155,151,100,23],'REPLAY LESSON',true)
    ui.button('back',tall?[114,282,56,26]:[259,151,49,23],'BACK')
    return
  }
  if(screen==='campaign') return campaignScreen(p,ui,state)
  settingsScreen(p,ui,state)
}

const cards={
  title:['ONE CORNER','RACE THE CLOCK WITH','SPACE OR TOUCH. PRACTICE','IS FREE. DAILY GIVES','YOU THREE TRIES.'],
  campaign:['CAMPAIGN','BRONZE IS ONE STAR,','SILVER TWO, GOLD THREE.','PERFECT TURNS THEM','GREEN. RETRY FREELY.'],
  loading:['PREVIEW','CHECKING YOUR CORNER','AND FINDING A CLEAN','LINE TO THE FINISH.'],
  preview:['THE LINE','THE GREEN LINE IS BEST.','HOLD SPACE OR TOUCH,','RELEASE, THEN TAP.','WATCH FOR NOW!'],
  complete:['DAILY','BEST MEDAL WINS, THEN','SHORTEST TIME. RETURN','AT LOCAL MIDNIGHT FOR','THREE FRESH TRIES.'],
  guide:['TIMING','ACT ON EACH NOW CUE.','THE CAR STEERS FOR YOU.','BRAKE TOO LATE AND YOU','WILL RUN WIDE.'],
  lesson:['LESSON','THE CAR WAITS AT NOW.','USE SPACE OR THE PAD','AT THE BOTTOM. TAKE','YOUR TIME.'],
  lessonDone:['PRACTICE','NOW TRY AT FULL SPEED.','RETRY THE SAME BEND OR','GO BACK TO THE MAP FOR','A NEW CORNER.'],
  stats:['STREAK','FINISH ONE DAILY PER','DAY. ONE MISSED DAY A','WEEK IS FORGIVEN. A','SECOND ONE RESETS IT.'],
  settings:['SETTINGS','SOUND OFF MUTES AUDIO.','REDUCED MOTION STOPS','SHAKE AND SKIPS THE','RESULT ANIMATION.'],
  reset:['RESET DATA','CANCEL KEEPS ALL DATA.','ERASE DELETES YOUR','RECORDS HERE. YOU','CANNOT UNDO THIS.'],
  countdown:['GET READY','WAIT FOR GO. THEN HOLD','AT THE FIRST NOW CUE.','RESUMING NEVER COSTS','AN EXTRA TRY.'],
  race:['DRIVING','HOLD TO BRAKE. RELEASE','TO TURN. TAP FOR GAS.','WHITE CAR: YOUR BEST.','ESC PAUSES. R RETRIES.'],
  paused:['PAUSED','ENTER RESUMES. ESC','LEAVES THE RUN.','DAILY TRIES ARE SPENT','AT GO.'],
  result:['RESULT','AMBER IS YOUR LINE.','GREEN IS THE TARGET.','R STARTS ANOTHER TRY.','SHARE COPIES YOUR RUN.'],
  share:['COPY','SELECT THE RESULT AND','COPY IT BY HAND.','BACK RETURNS TO YOUR','RESULT.']
}

export function modal(p,ui,state) {
  const {width:w,height:h,box,text}=p
  const {screen,run,daily,used}=state
  ui.controls.length=0
  ui.announcement=''
  if(screen==='countdown') {
    const x=w/2,y=h/2
    plate(p,x-48,y-36,96,72,ink)
    center(p,run?'RESUMING':daily?'TRY '+(used+1)+' OF 3':state.round?'ROUND '+state.round:'PRACTICE',x,y-28,white)
    center(p,String(state.count),x,y-13,[ink,mint,gold,red][state.count],5)
    for(let j=0;j<3;j++) box(x-16+j*12,y+27,8,3,j<4-state.count?mint:tar)
    ui.announcement=(run?'Resuming ':'Starting ')+state.count
    return
  }
  for(let j=0;j<h;j++) for(let i=j%2;i<w;i+=2) p.pixel(i,j,ink)
  const x=w/2-80,y=h/2-65
  plate(p,x-2,y-2,164,134,white)
  plate(p,x,y,160,130,ink)
  if(screen==='paused') {
    text('PAUSED',x+12,y+10,white,2,true)
    const tries=used===2?'1 DAILY TRY LEFT':(3-used)+' DAILY TRIES LEFT'
    const note=run?.car.inputs.length===1?'RE-HOLD BRAKE AT GO':daily?tries:run?.cues?'GUIDED LESSON':state.round?'ROUND '+state.round+' / UNLIMITED':'UNLIMITED PRACTICE'
    text(note,x+12,y+31,gold)
    ui.button('resume',[x+12,y+47,136,21],'RESUME',true)
    const cost=daily?(used>=3?'NO TRIES LEFT':'1 TRY AT GO'):''
    ui.button('restart',[x+12,y+73,136,22],'RESTART',false,cost,daily && used>=3)
    ui.button('menu',[x+12,y+99,136,21],'MAIN MENU')
    ui.announcement='Paused. '+note+(daily?'. Restart. '+cost:'')
  } else {
    if(screen==='help') {
      const [name,...lines]=cards[state.under]
      const assistance=state.reference?.help ?? 2
      if(state.under==='preview') {
        lines[3]=['BRAKE AT THE RED LINE.','ACT AS EACH BAR FILLS.','ACT AT EACH NOW CUE.'][assistance]
      }
      if(state.under==='countdown' && assistance<2) {
        lines[1]=assistance?'AS THE BAR FILLS.':'AT THE RED LINE.'
      }
      if(state.under==='race' && daily) lines[3]='ESC PAUSES THE RUN.'
      if(state.under==='lessonDone' && state.after!=='practice') {
        lines.splice(0,4,'NOW TRY AT FULL SPEED.',state.after==='daily'?'GO USES ONE DAILY TRY.':'WIN STARS FOR MEDALS.')
      }
      if(daily && state.under==='result' && used===3) {
        lines[2]='ESC FOR DAILY BEST.'
        lines[3]='MENU GOES HOME.'
      }
      if(!daily && state.under==='result') {
        lines[2]='R RETRIES. ESC OR SWIPE'
        lines[3]='RIGHT FOR THE MAP.'
      }
      if(!daily && !state.round && state.under==='preview' && assistance===2) {
        lines[3]='NEW CORNER CHANGES MAP.'
      }
      text(name,x+10,y+12,gold,2,true)
      lines.forEach((line,i)=>text(line,x+10,y+39+i*13))
      ui.announcement=name+'. '+lines.join(' ')
    } else {
      text('COPY RESULT',x+10,y+10,gold,2,true)
      text('SELECT AND COPY BELOW',x+10,y+32)
      ui.field=[x+9,y+45,142,47]
      ui.announcement='Clipboard unavailable. Select and copy your result.'
    }
    ui.button('back',[x+10,y+99,140,22],'BACK',true)
  }
}
