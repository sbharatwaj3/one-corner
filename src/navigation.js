import { Run } from './run.js'
import { compare } from './reference.js'
import { impact, revealDuration } from './ui.js'

// Count civil dates, including days that are not 24 hours long.
export function cornerNumber(date) {
  return 1 + (Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()) - Date.UTC(2026,0,1))/86400000
}

export function resultLine(state) {
  const r=state.run.car.result
  const {medal}=compare(r,state.reference)
  const mode=state.daily?'Daily #'+state.number+' (try '+state.used+'/3)':'Practice'
  const result=r.reason==='finish' ? (medal || 'No medal')+' / '+Math.round(r.speed)+' km/h' :
    'DNF / '+({wide:'ran wide',inside:'cut inside',stopped:'stopped',timeout:'time up'})[r.reason]
  return 'One Corner / '+mode+' / Pine Pass / '+r.time.toFixed(2)+' s / '+result
}

export function navigation(reference,audio,notify,today=()=>new Date()) {
  const state={
    screen:'title', reference, run:null, number:cornerNumber(today()), used:0,
    daily:false, stats:{runs:0, finishes:0, best:0, GOLD:0, SILVER:0, BRONZE:0},
    sound:true, reduced:false, reveal:revealDuration
  }
  let goAt, stoppedAt, crossedAt, held, returnFocus, countdownFocus, blurred, remaining
  function show(screen,focus) {
    held=null
    state.screen=screen
    notify(focus)
  }
  function refreshDate() {
    const number=cornerNumber(today())
    if(number!==state.number) {
      state.number=number
      state.used=0
    }
  }
  function menu(focus) {
    audio.pause()
    state.run=null
    refreshDate()
    show('title',focus)
  }
  function preview(daily) {
    refreshDate()
    state.daily=daily
    state.run=null
    show('preview')
  }
  function countdown(now,resume=false,focus) {
    if(!resume) {
      if(state.daily && state.used>=3) return
      state.run=null
    }
    if(state.sound) audio.start()
    goAt=now+3000
    countdownFocus=focus
    state.count=3
    show('countdown')
  }
  function finish(now,quiet=false) {
    state.copied=false
    const result=state.run.car.result
    const {medal}=compare(result,reference)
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
    if(!quiet && state.sound && state.reveal<impact && compare(state.run.car.result,reference).medal) audio.stamp()
    state.reveal=revealDuration
    notify('retry')
  }
  function pause(now) {
    audio.pause()
    if(state.screen==='result' && state.reveal<revealDuration) settle(true)
    if(!['countdown','race'].includes(state.screen)) return
    if(state.screen==='race') {
      stoppedAt=now
      state.run.advance(now)
      if(state.run.car.result) return finish(now,true)
    }
    show('paused')
  }
  function help(now,focus) {
    if(state.screen==='help') {
      const screen=state.under
      if(screen==='race' || screen==='countdown') {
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
    if(screen==='race' || screen==='countdown' || screen==='result') pause(now)
    state.under=state.screen==='paused'?screen:state.screen
    returnFocus=focus
    show('help')
  }
  function back(now) {
    switch(state.screen) {
      case 'race':
      case 'countdown': pause(now); break
      case 'paused': countdown(now,!!state.run); break
      case 'help': help(now); break
      case 'share': show('result','share'); break
      case 'preview':
      case 'result': menu(state.daily?'daily':'practice'); break
      case 'guide':
      case 'stats':
      case 'settings': menu(state.screen)
    }
  }
  function activate(id,now,focus) {
    switch(id) {
      case 'help': help(now,focus); break
      case 'back': back(now); break
      case 'daily':
      case 'practice': preview(id==='daily'); break
      case 'guide':
      case 'stats':
      case 'settings': show(id); break
      case 'sound':
        state.sound=!state.sound
        if(!state.sound) audio.pause()
        notify()
        break
      case 'motion': state.reduced=!state.reduced; notify(); break
      case 'start':
      case 'restart':
      case 'retry': countdown(now); break
      case 'pause': pause(now); break
      case 'resume': countdown(now,!!state.run); break
      case 'menu': menu(); break
      case 'skip': settle(); break
      case 'share': show('share'); break
    }
  }
  function input(source,down,now) {
    if(state.screen!=='race') return
    if(down) {
      if(held!==null) return
      held=source
      state.regrip=false
    } else {
      if(held!==source) return
      held=null
    }
    state.run.input(now,down?'down':'up')
    if(state.run.car.result) finish(now)
    else notify()
  }
  function tick(now) {
    if(state.screen==='result' && state.copied && now>=state.copiedUntil) {
      state.copied=false
      notify()
    }
    if(state.screen==='title') {
      const old=state.number
      refreshDate()
      if(old!==state.number) notify()
    }
    if(state.screen==='countdown') {
      const count=Math.ceil((goAt-now)/1000)
      if(count>0) {
        if(count!==state.count) { state.count=count; notify() }
        return
      }
      if(state.run) state.run.origin+=goAt-stoppedAt
      else {
        if(state.daily) state.used++
        state.run=new Run(goAt)
      }
      state.regrip=state.run.car.inputs.length===1
      show('race',countdownFocus)
    }
    if(state.screen==='race') {
      state.run.advance(now)
      if(state.run.car.result) finish(now)
      else {
        if(state.sound) audio.update(state.run.car)
        notify()
      }
    } else if(state.screen==='result' && state.reveal<revealDuration) {
      const elapsed=now-crossedAt
      if(elapsed>=revealDuration) return settle()
      if(state.sound && state.reveal<impact && elapsed>=impact && compare(state.run.car.result,reference).medal)
        audio.stamp()
      state.reveal=Math.max(0,elapsed)
      notify()
    }
  }
  function blur(now) {
    blurred=true
    pause(now)
  }
  return {state,activate,input,tick,blur}
}
