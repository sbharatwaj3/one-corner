import { Run, Lesson } from './run.js'
import { compare, signed, legCount, spotOn } from './reference.js'
import { impact, revealDuration } from './ui.js'
import { dailyCorner, practiceCorner, campaignCorner, cornerNumber } from './daily.js'
import { dailyBook, bestFinish, stars, rules } from './records.js'
import { rounds, needed, solo } from './campaign.js'
import { HZ, replay } from './simulation.js'

export {cornerNumber}
const session=()=>({runs:0, finishes:0, best:0, PERFECT:0, GOLD:0, SILVER:0, BRONZE:0})

export const retryDelay=800

export function resultLine(state) {
  if(state.screen==='complete') {
    const {number,best}=state
    return 'One Corner / Daily #'+number+' / Best of 3 / '+(best.medal || 'No medal')+
      ' / '+best.time.toFixed(2)+' s / '+best.speed.toFixed(2)+' km/h'
  }
  const r=state.run.car.result
  const {gap,medal}=compare(r,state.reference)
  const mode=state.daily?'Daily #'+state.number+' (try '+state.attempt+'/3)':
    state.round?'Campaign round '+state.round:'Practice'
  const result=r.reason==='finish' ? (medal || 'No medal')+' / '+signed(gap)+' s to perfect / '+r.speed.toFixed(2)+' km/h' :
    'DNF / '+({wide:'ran wide',inside:'cut inside',stopped:'stopped',timeout:'time up'})[r.reason]
  return 'One Corner / '+mode+' / '+state.reference.track.name+' / '+r.time.toFixed(2)+' s / '+result
}

// Drive a saved run again, one point every 4 ticks, to race against it.
function ghostOf(best,track) {
  const {inputs}=best || {}
  if(!Array.isArray(inputs) || inputs.length!==3*legCount(track) || !inputs.every(Number.isSafeInteger)) return null
  const trace=[]
  replay(inputs,trace,track)
  return trace
}

export function navigation(reference,audio,notify,today=()=>new Date(),book=dailyBook(),prepare=dailyCorner,preparePractice=practiceCorner) {
  const state={
    screen:'title', reference, run:null, number:cornerNumber(today()), used:0,
    daily:false, round:0, stats:session(), ...book.settings(),
    reveal:revealDuration, learned:book.lessonComplete()
  }
  let goAt, stoppedAt, crossedAt, held, returnFocus, countdownFocus, blurred, remaining, afterLesson
  function storageStatus() {
    state.temporary=book.temporary
    state.damaged=book.damaged
  }
  function updateRecord(slots=book.read(state.number)) {
    state.used=slots.length
    state.best=bestFinish(slots)
    storageStatus()
  }
  updateRecord()
  state.streak=book.history(state.number).streak
  function loadCampaign() {
    state.results=book.campaign()
    state.stars=Object.values(state.results).reduce((sum,r)=>sum+stars(r),0)
    state.damaged=book.damaged
  }
  function campaign(focus) {
    audio.pause()
    refreshDate()
    loadCampaign()
    state.run=null
    state.daily=false
    // Offer the first open round without a full set of stars.
    const open=rounds.map((_,i)=>i+1).filter(n=>needed(n)<=state.stars)
    const next=open.find(n=>!state.results[n]) || open.find(n=>stars(state.results[n])<3) || 1
    const target=focus || 'round'+next
    state.page=Number(target.slice(5))>solo?1:0
    show('campaign',target)
  }
  function round(number) {
    state.lacking=0
    loadCampaign()
    if(!rounds[number-1] || needed(number)>state.stars) return
    state.daily=false
    state.round=number
    state.reference=campaignCorner(number)
    const best=state.results[number]
    state.rival=best?.rules===rules?best:undefined
    state.run=null
    show('preview','start')
  }
  function loadStats() {
    state.records=book.history(state.number)
    state.selected=state.number
    storageStatus()
  }
  function clock() {
    const date=today()
    const next=new Date(date.getFullYear(),date.getMonth(),date.getDate()+1)
    state.ready=cornerNumber(date)>state.number
    const seconds=Math.max(0,Math.ceil((next-date)/1000))
    state.until=state.ready?'READY':[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
      .map(n=>String(n).padStart(2,'0')).join(':')
  }
  function completed() {
    state.run=null
    state.copied=false
    clock()
    show('complete')
  }
  function show(screen,focus) {
    held=null
    state.early=false
    if(screen!=='title') state.rescued=false
    state.screen=screen
    notify(focus)
  }
  function refreshDate() {
    const number=cornerNumber(today())
    if(number!==state.number) {
      state.number=number
      updateRecord()
    }
  }
  function menu(focus) {
    audio.pause()
    state.run=null
    refreshDate()
    updateRecord()
    state.streak=book.history(state.number).streak
    show('title',focus)
  }
  let lastPractice=reference.track
  function lesson(now,after='practice') {
    refreshDate()
    afterLesson=after
    state.after=after
    state.daily=false
    state.round=0
    state.regrip=false
    state.ghost=null
    state.reference=reference
    state.run=new Lesson(now,reference)
    if(state.sound) audio.start()
    show('lesson')
  }
  function practice() {
    audio.pause()
    refreshDate()
    state.daily=false
    state.round=0
    state.rival=null
    state.run=null
    loadLine(preparePractice(lastPractice))
  }
  function dailyPreview() {
    audio.pause()
    refreshDate()
    state.daily=true
    state.round=0
    state.run=null
    updateRecord()
    if(state.used>=3) return completed()
    loadLine(prepare(state.number))
  }
  let pending
  function loadLine(line) {
    pending=line
    state.lacking=0
    function accept(ref) {
      state.reference=ref
      if(!state.daily) lastPractice=ref.track
    }
    if(!line.then) {
      accept(line)
      return show('preview','start')
    }
    show('loading')
    line.then(ref=>{
      if(pending!==line) return
      if(state.screen==='loading') {
        accept(ref)
        show('preview','start')
      } else if(state.screen==='help' && state.under==='loading') {
        accept(ref)
        state.under='preview'
        returnFocus='start'
        notify()
      }
    })
  }
  // The first start counts 3-2-1. A retry goes almost at once.
  function countdown(now,resume=false,focus,quick=false) {
    if(!resume) {
      if(state.daily && state.used>=3) return
      state.run=null
      // After two tries without a medal, the next timing aid comes back.
      state.assist=state.lacking>=2
    }
    if(state.sound) {
      audio.start()
      audio.beep()
    }
    state.count=quick?1:3
    goAt=now+(quick?retryDelay:3000)
    countdownFocus=focus
    show('countdown')
  }
  function finish(now,quiet=false) {
    state.copied=false
    state.opened=0
    state.milestone=''
    const result=state.run.car.result
    if(state.run instanceof Lesson) {
      book.completeLesson()
      state.learned=true
      state.temporary=book.temporary
      if(!quiet && state.sound) audio.finish(true)
      return show('lessonDone')
    }
    const {medal}=compare(result,state.reference)
    state.lacking=medal?0:(state.lacking || 0)+1
    const scored={...result,medal}
    // Keep the mark this run had to beat, then see whether it did.
    state.mark=state.daily?state.best:state.rival
    state.record=result.reason==='finish' && bestFinish([state.mark,scored])===scored
    if(!state.daily) {
      if(state.record) state.rival=scored
      if(state.round && state.record) {
        book.finishRound(state.round,scored)
        storageStatus()
      }
      if(state.round) {
        const before=state.stars
        loadCampaign()
        const open=rounds.findIndex((_,i)=>needed(i+1)>before && needed(i+1)<=state.stars)
        state.opened=open+1
        if(before<3*rounds.length && state.stars===3*rounds.length) state.milestone='ALL '+state.stars+' STARS WON!'
        else if(state.round===rounds.length && result.reason==='finish') state.milestone='FINAL COMPLETE!'
      }
    }
    if(state.daily) {
      const slots=book.read(state.number)
      slots[state.attempt-1]={...scored,attempt:state.attempt}
      book.write(state.number,slots)
      updateRecord(slots)
      clock()
    }
    const stats=state.stats
    stats.runs++
    if(result.reason==='finish') {
      stats.finishes++
      stats.best=Math.max(stats.best,result.speed)
    }
    if(medal) stats[medal]++
    crossedAt=now
    state.reveal=quiet || state.reduced?revealDuration:0
    if(!quiet && state.sound) audio.finish(result.reason==='finish')
    show('result')
  }
  function settle(quiet=false) {
    if(!quiet && state.sound && state.reveal<impact && compare(state.run.car.result,state.reference).medal) audio.stamp()
    state.reveal=revealDuration
    notify('retry')
  }
  function pause(now) {
    audio.pause()
    if(state.screen==='result' && state.reveal<revealDuration) settle(true)
    if(!['countdown','race','lesson'].includes(state.screen)) return
    if(state.screen!=='countdown') {
      stoppedAt=now
      if(!(state.run instanceof Lesson && state.regrip)) state.run.advance(now)
      if(state.run.car.result) return finish(now,true)
    }
    show('paused')
  }
  function help(now,focus) {
    if(state.screen==='help') {
      const screen=state.under
      if(screen==='race' || screen==='lesson' || screen==='countdown') {
        if(blurred) show('paused')
        else if(screen==='countdown') {
          if(state.sound) audio.start()
          goAt=now+remaining
          show('countdown',returnFocus)
        } else countdown(now,true,returnFocus)
      } else show(screen,returnFocus)
      return
    }
    blurred=false
    const screen=state.screen
    if(screen==='countdown') remaining=Math.max(0,goAt-now)
    if(['race','lesson','countdown','result'].includes(screen)) pause(now)
    state.under=state.screen==='paused'?screen:state.screen
    returnFocus=focus
    show('help')
  }
  // Step out of a run: back to its map, or home from a daily or a lesson.
  function leave() {
    const guided=state.run instanceof Lesson
    if(guided) return menu(afterLesson)
    if(state.daily) return menu('daily')
    audio.pause()
    state.run=null
    show('preview','start')
  }
  function learned() {
    if(afterLesson==='campaign') campaign()
    else if(afterLesson==='daily') dailyPreview()
    else practice()
  }
  function back(now) {
    switch(state.screen) {
      case 'lesson':
      case 'race':
      case 'countdown': pause(now); break
      case 'paused': leave(); break
      case 'help': help(now); break
      case 'share': show(state.shareFrom,'share'); break
      case 'result':
        if(!state.daily) return leave()
        if(state.used>=3) return completed()
        menu('daily'); break
      case 'lessonDone': learned(); break
      case 'reset': show('settings','reset'); break
      case 'preview':
        if(state.round) return campaign('round'+state.round)
      // falls through
      case 'complete':
      case 'loading': menu(state.daily?'daily':'practice'); break
      case 'campaign':
      case 'guide':
      case 'stats':
      case 'settings': menu(state.screen)
    }
  }
  function activate(id,now=0,focus) {
    if(/^round\d+$/.test(id)) return round(Number(id.slice(5)))
    switch(id) {
      case 'help': help(now,focus); break
      case 'back': back(now); break
      case 'daily': dailyPreview(); break
      case 'practice': return state.learned?practice():lesson(now)
      case 'campaign': return state.learned?campaign():lesson(now,'campaign')
      case 'page':
        state.page=1-state.page
        notify('page')
        break
      case 'rounds': campaign('round'+state.round); break
      case 'next': round(state.round+1); break
      case 'lesson': lesson(now); break
      case 'learnDaily': lesson(now,'daily'); break
      case 'skipLesson': state.learned=true // Do not offer it again until the next visit.
      // falls through
      case 'free': learned(); break
      case 'new': practice(); break
      case 'stats':
        refreshDate()
        loadStats()
        show(id)
        break
      case 'guide':
      case 'settings':
        state.resetNotice=''
        show(id)
        break
      case 'previousDay':
      case 'nextDay': {
        const day=state.selected+(id==='previousDay'?-1:1)
        if(day>state.number || day<state.number-20) return
        state.selected=day
        notify(day===state.number?'previousDay':day===state.number-20?'nextDay':id)
        break
      }
      case 'sound':
      case 'motion':
      case 'taps':
        if(id==='sound') state.sound=!state.sound
        else if(id==='taps') state.taps=!state.taps
        else state.reduced=!state.reduced
        if(!state.sound) audio.pause()
        state.resetNotice=''
        book.saveSettings(state)
        storageStatus()
        notify()
        break
      case 'reset': show('reset','cancel'); break
      case 'cancel': back(now); break
      case 'confirmReset':
        if(state.screen!=='reset') return
        audio.pause()
        state.resetNotice=book.reset()?'DATA RESET':'SESSION RESET ONLY'
        Object.assign(state,book.settings(),{
          number:cornerNumber(today()),learned:false,stats:session(),records:undefined,
          attempt:0,daily:false,round:0,rival:null,results:{},stars:0,reference,run:null
        })
        lastPractice=reference.track
        updateRecord()
        show('settings','back')
        break
      case 'restart': return state.run instanceof Lesson?lesson(now,afterLesson):countdown(now,false,undefined,true)
      case 'start': countdown(now); break
      case 'retry': countdown(now,false,undefined,true); break
      case 'pause': pause(now); break
      case 'resume': countdown(now,!!state.run); break
      case 'menu': menu(); break
      case 'skip': settle(); break
      case 'share':
        state.shareFrom=state.screen
        show('share')
        break
    }
  }
  // With tap controls a second press lifts off the brake, so nothing is held.
  function coachInput(source,down,now) {
    const run=state.run
    if(run.car.inputs.length===3) return
    if(state.taps) {
      if(!down) return
      state.regrip=false
      if(!run.waiting) { state.early=true; return notify() }
      down=run.car.inputs.length!==1
      held=down?null:source
    }
    if(state.regrip) {
      if(!down) return
      held=source
      state.regrip=false
      run.resume(now)
    } else {
      if(down ? held!==null : held!==source) return
      held=down?source:null
      if(state.early) {
        state.early=false
        return notify()
      }
      const accepted=run.input(now,down?'down':'up')
      state.early=down && !accepted
      // An early lift cannot send the car off the road. Freeze until
      // the player has picked up the brake with a new press.
      state.regrip=!down && !accepted
    }
    if(state.regrip || run.waiting) audio.pause()
    else if(state.sound) audio.start()
    notify()
  }
  function input(source,down,now) {
    if(state.screen==='lesson') return coachInput(source,down,now)
    if(state.screen!=='race') return
    let lift=false
    if(state.taps) {
      if(!down) return
      state.regrip=false
      lift=state.run.car.inputs.length===1
    } else if(down) {
      if(held!==null) return
      held=source
      state.regrip=false
    } else {
      if(held!==source) return
      held=null
    }
    const accepted=state.run.input(now,down && !lift?'down':'up')
    if(accepted && state.sound && state.run.call) audio.call?.(Math.abs(state.run.call.off)<=spotOn)
    state.early=down && !accepted && !state.run.car.inputs.length
    if(state.run.car.result) finish(now)
    else notify()
  }
  function tick(now) {
    if(state.screen==='complete' || (state.screen==='result' && state.daily && state.used===3)) {
      const old=state.until
      clock()
      if(old!==state.until) notify()
    }
    if((state.screen==='result' || state.screen==='complete') && state.copied && now>=state.copiedUntil) {
      state.copied=false
      notify()
    }
    const statsOpen=state.screen==='stats' || (state.screen==='help' && state.under==='stats')
    if(state.screen==='title' || statsOpen) {
      const old=state.number
      refreshDate()
      if(old!==state.number) {
        if(statsOpen) loadStats()
        notify()
      }
    }
    if(state.screen==='countdown') {
      const count=Math.ceil((goAt-now)/1000)
      if(count>0) {
        if(count!==state.count) {
          state.count=count
          if(state.sound) audio.beep()
          notify()
        }
        return
      }
      if(state.sound) audio.beep(true)
      if(state.run) state.run.origin+=goAt-stoppedAt
      else {
        if(state.daily) {
          const slots=book.read(state.number)
          if(slots.length>=3) {
            audio.pause()
            updateRecord(slots)
            return completed()
          }
          state.attempt=slots.push(null)
          book.write(state.number,slots)
          updateRecord(slots)
        }
        const {track,inputs}=state.reference
        state.run=new Run(goAt,track,inputs[0]-HZ,state.reference)
        state.ghost=ghostOf(state.daily?state.best:state.rival,track)
      }
      state.regrip=!state.taps && state.run.car.inputs.length===1
      show(state.run instanceof Lesson?'lesson':'race',countdownFocus)
    }
    if(state.screen==='lesson') {
      const run=state.run
      if(state.regrip || run.waiting) return
      run.advance(now)
      if(run.car.result) return finish(now)
      if(run.waiting) audio.pause()
      else if(state.sound) audio.update(run.car)
      notify()
    } else if(state.screen==='race') {
      state.run.advance(now)
      if(state.run.car.result) finish(now)
      else {
        if(state.sound) audio.update(state.run.car)
        notify()
      }
    } else if(state.screen==='result' && state.reveal<revealDuration) {
      const elapsed=now-crossedAt
      if(elapsed>=revealDuration) return settle()
      if(state.sound && state.reveal<impact && elapsed>=impact && compare(state.run.car.result,state.reference).medal)
        audio.stamp()
      state.reveal=Math.max(0,elapsed)
      notify()
    }
  }
  function blur(now) {
    blurred=true
    pause(now)
  }
  // Something unexpected failed. Never leave the player on a dead screen.
  function rescue() {
    menu()
    state.rescued=true
    notify()
  }
  return {state,activate,input,tick,blur,rescue}
}
