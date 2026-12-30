import {ink,tar,white,mint,gold,red,pine} from './pixels.js'
import {drawCar} from './scene.js'
import {vista} from './vista.js'

export function plate(p,x,y,w,h,c) {
  p.box(x+2,y,w-4,h,c)
  p.box(x,y+2,w,h-4,c)
  p.box(x+1,y+1,w-2,h-2,c)
}
function center(p,label,x,y,c=white,size=1) {
  p.text(label,x-label.length*3*size,y,c,size)
}

export function buttonsFor(p) {
  const controls=[]
  function add(id,rect,label,disabled=false,pressed) {
    controls.push({id,rect,label,disabled,pressed})
  }
  function button(id,rect,label,primary=false,sub='',disabled=false) {
    const [x,y,w,h]=rect
    const bg=disabled?pine:primary?mint:tar
    const fg=disabled?white:primary?ink:white
    plate(p,x-1,y-1,w+2,h+2,ink)
    plate(p,...rect,bg)
    const cx=x+Math.floor(w/2)
    center(p,label,cx,y+Math.floor((h-(sub?17:7))/2),fg)
    if(sub) center(p,sub,cx,y+13,fg)
    add(id,rect,label+(sub?' / '+sub:''),disabled)
  }
  return {controls,add,button}
}

export function tools(p,ui,screen) {
  const x=p.width-28
  if(screen==='race' || screen==='lesson' || screen==='countdown') {
    plate(p,x,31,22,22,ink)
    p.box(x+6,37,3,10,white)
    p.box(x+13,37,3,10,white)
    ui.add('pause',[x,31,22,22],'Pause')
  }
  plate(p,x,6,22,22,ink)
  plate(p,x+1,7,20,20,tar)
  p.text('?',x+6,10,white,2)
  ui.add('help',[x,6,22,22],screen==='help'?'Close help':'Help')
}

const entries=[
  ['daily','DAILY CORNER',[0x7fe,0x6cc,0x6cc,0x533,0x533,0x6cc,0x6cc,0x400,0x400,0x400,0x400]],
  ['practice','PRACTICE',[32,112,112,248,0,508,508,0,1022,0,2047]],
  ['guide','HOW TO PLAY',[0,0x38e,0x7ff,0x421,0x421,0x421,0x421,0x421,0x7ff,0x70,0]],
  ['stats','STATS',[0,7,7,7,119,119,119,1911,1911,1911,1911]],
  ['settings','SETTINGS',[112,634,1022,508,1935,1935,1935,508,1022,634,112]]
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
  text("TODAY'S CORNER",x+22,tag+1)
  text('#'+state.number,x+111,tag+1,gold)
  const width=tall?160:130
  entries.forEach(([id,label,icon],i)=>{
    const top=(tall?172:63)+i*(tall?29:23)
    const h=tall?25:20
    const col=i?white:ink
    const cy=top+Math.floor(h/2)
    plate(p,x,top,width,h,i?tar:mint)
    icon.forEach((row,j)=>{
      for(let k=0;k<11;k++) if(row&(1024>>k)) p.pixel(x+9+k,cy-5+j,col)
    })
    text(label,x+28,cy-3,col)
    for(let j=-3;j<=3;j++) box(x+width-10-Math.abs(j),cy+j,2,1,col)
    ui.add(id,[x,top,width,h],label)
  })
  ui.announcement='One Corner. Today’s corner #'+state.number+'. Choose a mode or How to Play.'
}

export function preview(p,ui,{daily,number,used,reference,temporary}) {
  const tall=p.width===180
  const {name,degrees,direction}=reference.track
  const right=direction<0
  const turn=degrees+'° '+(right?'RIGHT':'LEFT')
  const mode=daily?'DAILY #'+number:'PRACTICE'
  const tries=daily?'TRY '+(used+1)+' OF 3':'UNLIMITED'
  const x=tall?(right?100:8):12,y=tall?100:(right?70:8)
  const panelWidth=daily?161:180
  plate(p,x-6,y-6,tall?84:panelWidth+12,tall?(daily?171:177):88,ink)
  p.text(mode,x,y+3,gold)
  if(tall) {
    name.split(' ').forEach((word,i)=>p.text(word,x,y+19+i*17,white,2,true))
  } else p.text(name,x,y+18,white,2,true)
  p.text(turn,tall?x:x+panelWidth-6*turn.length,y+(tall?58:3))
  p.text(tries,x,y+(tall?73:40),mint)
  if(daily) {
    ui.button('start',tall?[x,y+101,71,21]:[x,y+55,100,21],'START RUN',true)
    ui.button('back',tall?[x,y+128,71,21]:[x+105,y+55,56,21],'BACK')
  } else {
    ui.button('start',tall?[x,y+91,71,21]:[x,y+55,68,21],'START RUN',true)
    ui.button('new',tall?[x,y+117,71,21]:[x+72,y+55,70,21],'NEW CORNER')
    ui.button('back',tall?[x,y+143,71,21]:[x+146,y+55,34,21],'BACK')
  }
  ui.announcement=mode+'. '+name+', '+turn+'. '+tries+'. Hold Space or touch the track to brake, release to turn, tap for gas.'
  if(daily && temporary) {
    p.text('NO SAVES',tall?x:x+113,y+(tall?86:40),red)
    ui.announcement+=' Storage unavailable. Progress lasts until reload.'
  }
}

function dailyStatus(p,ui,screen,state,stamp) {
  const {number,best,until,ready,temporary}=state
  const tall=p.width===180
  const x=tall?15:12,y=tall?129:9
  vista(p)
  p.text('DAILY #'+number,x,y,gold)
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
    const speed=String(Math.round(best.speed))
    p.text(speed,x,y+36,gold,3,true)
    p.text('KM/H',x+speed.length*18+5,y+50)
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
  if(temporary) p.text('NOT SAVED ON RELOAD',x,y+104,red)
  const top=y+(tall?120:115),w=tall?150:132
  ui.button(ready?'daily':'practice',[x,top,w,22],ready?'DAILY CORNER':'PRACTICE',true)
  if(ready) ui.button('practice',[x,top+26,w-49,21],'PRACTICE')
  ui.button('menu',ready?[x+w-45,top+26,45,21]:[x,top+26,w,21],'MENU')
  ui.announcement+=' '+(ready?'New daily corner ready.':'Next corner at local midnight.')+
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
  const tall=p.width===180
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

  const pad=[tall?7:52,h-(tall?49:35),tall?166:216,tall?42:30]
  const [x,y,pw,ph]=pad,mid=x+pw/2
  const pressed=phase===1 && !regrip
  let label='WAIT FOR THE CUE'
  if(early) label='TOO EARLY'
  else if(phase===3) label='FULL THROTTLE'
  else if(pressed) label='BRAKING'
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

export function lessonDone(p,ui,{run,temporary}) {
  const tall=p.width===180
  const {text}=p
  const x=tall?10:12,y=tall?202:8
  const speed=Math.round(run.car.result.speed)+' KM/H'
  plate(p,x-6,y-6,172,118,ink)
  for(let i=0;i<5;i++) for(let j=0;j<3;j++) if((i+j)%2===0)
    p.box(x+i*3,y+1+j*3,3,3,white)
  text('LESSON COMPLETE',x+21,y+2,mint)
  text(speed,x,y+16,gold,2,true)
  text('EXIT',x+106,y+23)
  text('BRAKING GAVE YOU GRIP.',x,y+39)
  text('YOU HELD THE LINE AND',x,y+51)
  text('POWERED OUT CLEANLY.',x,y+63)
  if(temporary) text('NOT SAVED ON RELOAD',x,y+76,red)
  ui.button('free',[x,y+87,160,22],'FREE PRACTICE',true)
  ui.announcement='Lesson complete. '+speed+' exit. Braking gave you grip. You held the line and powered out cleanly.'+
    (temporary?' Storage unavailable. Progress lasts until reload.':'')
}

function guide(p,ui) {
  const tall=p.width===180
  const steps=[['1 BRAKE','HOLD SPACE','OR THE TRACK'],['2 TURN IN','RELEASE TO','START TURNING'],['3 THROTTLE','TAP ONCE','ON EXIT']]
  if(!tall) p.text('ACT AT EACH NOW!',163,16,gold)
  else p.text('ACT AT EACH NOW!',12,30,gold)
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
  const y=tall?173:104
  p.box(10,y,p.width-20,1,tar)
  p.text('GAP TO PERFECT LINE',12,y+8,mint)
  const medals=['GOLD  +0.15 S','SILVER +0.35 S','BRONZE +0.90 S']
  medals.forEach((label,i)=>p.text(label,tall?12:12+i*102,y+21+(tall?i*12:0),[gold,white,red][i]))
  if(tall) {
    p.text('NO MEDAL IF SLOWER /',12,y+61)
    p.text('OFF ROAD / UNDER 0.5 S',12,y+73)
    p.text('ON THE GAS',12,y+85)
  } else {
    p.text('NO MEDAL IF SLOWER / OFF ROAD /',12,y+35)
    p.text('UNDER 0.5 S ON THE GAS',12,y+46)
  }
  ui.announcement=steps.flat().join(' ')+'. Time gap to perfect. '+medals.join(', ')+'. No medal if slower, off road, or under half a second on gas.'
}

export function menus(p,ui,screen,state,stamp) {
  if(screen==='title') return title(p,ui,state)
  if(screen==='complete' || screen==='loading') return dailyStatus(p,ui,screen,state,stamp)
  const tall=p.width===180
  const {text,width:w}=p
  p.data.fill(ink)
  text(entries.find(([id])=>id===screen)[1],10,11,white,2,true)
  if(screen==='guide') {
    guide(p,ui)
    ui.button('lesson',tall?[10,282,100,26]:[155,151,100,23],'REPLAY LESSON',true)
    ui.button('back',tall?[114,282,56,26]:[259,151,49,23],'BACK')
    return
  }
  else {
    const y=tall?49:38
    const x=tall?10:36
    text('THIS SESSION',x,y,gold)
    if(screen==='stats') {
      const s=state.stats
      const speed=s.best?Math.round(s.best)+' KM/H':'--'
      text('BEST EXIT',x,y+17)
      text(speed,x,y+30,mint,2,true)
      text(s.finishes+' FINISHES / '+s.runs+' RUNS',x,y+55)
      const medals=['GOLD','SILVER','BRONZE']
      medals.forEach((medal,i)=>{
        const left=tall?x+11:x+157,top=y+(tall?94:4)+i*(tall?36:31)
        stamp(p,left,top,medal,400)
        text(medal,left+19,top-3)
        text(s[medal],left+67,top-3,gold)
      })
      ui.announcement='This session. '+s.finishes+' finishes in '+s.runs+' runs. Best exit '+speed+'. '+medals.map(m=>s[m]+' '+m).join(', ')
    } else {
      const labels=['SOUND','REDUCED MOTION']
      const values=[state.sound,state.reduced]
      for(let i=0;i<2;i++) {
        const top=y+16+i*(tall?72:42)
        const width=w-2*x
        const on=values[i]
        plate(p,x,top,width,24,tar)
        text(labels[i],x+8,top+9)
        plate(p,x+width-44,top+4,39,16,on?mint:ink)
        center(p,on?'ON':'OFF',x+width-24,top+9,on?ink:white)
        ui.add(i?'motion':'sound',[x,top,width,24],labels[i],false,on)
        text(i?'LESS SHAKE AND FLASH':'ENGINE AND TYRES',x+7,top+29)
      }
      ui.announcement='Session settings. Sound '+(state.sound?'on':'off')+'. Reduced motion '+(state.reduced?'on':'off')
    }
  }
  ui.button('back',tall?[10,282,160,26]:[228,145,80,23],'BACK',true)
}

const cards={
  title:['ONE CORNER','DAILY HAS THREE TRIES.','PRACTICE IS UNLIMITED.','PICK HOW TO PLAY FOR','THE THREE CONTROLS.'],
  loading:['PREVIEW','CHECKING YOUR CORNER','AND FINDING A CLEAN','LINE TO THE FINISH.'],
  preview:['THE LINE','FOLLOW THE GREEN LINE.','HOLD SPACE OR TOUCH,','RELEASE, THEN TAP.','WATCH FOR NOW!'],
  complete:['DAILY','BEST MEDAL WINS, THEN','SHORTEST TIME. RETURN','AT LOCAL MIDNIGHT FOR','THREE FRESH TRIES.'],
  guide:['TIMING','ACT ON EACH NOW CUE.','THE CAR STEERS FOR YOU.','BRAKE TOO LATE AND YOU','WILL RUN WIDE.'],
  lesson:['LESSON','THE CAR WAITS AT NOW.','USE SPACE OR THE PAD','AT THE BOTTOM. TAKE','YOUR TIME.'],
  lessonDone:['PRACTICE','NOW TRY AT FULL SPEED.','RETRY THE SAME BEND OR','GO BACK TO THE MAP FOR','A NEW CORNER.'],
  stats:['STATS','RUNS INCLUDE MISSES.','BEST EXIT COUNTS ONLY','FINISHES. BOTH MODES','COUNT THIS SESSION.'],
  settings:['SETTINGS','MUTE ALL RACE SOUNDS','OR CUT SHAKE, STREAKS','AND THE MEDAL FLASH.','RELOAD TO RESET.'],
  countdown:['GET READY','WAIT FOR GO. THEN HOLD','AT THE FIRST NOW CUE.','RESUMING NEVER COSTS','AN EXTRA TRY.'],
  race:['DRIVING','HOLD TO BRAKE. RELEASE','TO TURN. TAP FOR GAS.','WATCH THE TIMER. ESC','OR PAUSE STOPS PLAY.'],
  paused:['PAUSED','RESUME COUNTS DOWN.','RESTART BEGINS A NEW','RUN. DAILY TRIES ARE','SPENT AT GO.'],
  result:['RESULT','AMBER IS YOUR LINE.','GREEN IS THE TARGET.','A SMALLER GAP IS BEST.','SHARE COPIES YOUR RUN.'],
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
    center(p,run?'RESUMING':daily?'TRY '+(used+1)+' OF 3':'PRACTICE',x,y-28,white)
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
    const note=run?.car.inputs.length===1?'RE-HOLD BRAKE AT GO':daily?tries:run?.cues?'GUIDED LESSON':'UNLIMITED PRACTICE'
    text(note,x+12,y+31,gold)
    ui.button('resume',[x+12,y+47,136,21],'RESUME',true)
    const cost=daily?(used>=3?'NO TRIES LEFT':'1 TRY AT GO'):''
    ui.button('restart',[x+12,y+73,136,22],'RESTART',false,cost,daily && used>=3)
    ui.button('menu',[x+12,y+99,136,21],'MENU')
    ui.announcement='Paused. '+note+(daily?'. Restart. '+cost:'')
  } else {
    if(screen==='help') {
      const [name,...lines]=cards[state.under]
      if(daily && state.under==='result' && used===3) {
        lines[2]='ESC FOR DAILY BEST.'
        lines[3]='MENU GOES HOME.'
      }
      if(!daily && state.under==='result') {
        lines[2]='ESC OR SWIPE RIGHT FOR'
        lines[3]='THE PRACTICE MAP.'
      }
      if(!daily && state.under==='preview') {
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
