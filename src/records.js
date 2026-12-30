import {generation} from './daily.js'

const dailyPrefix='one-corner.daily.'
const lessonKey='one-corner.lesson'
const settingsKey='one-corner.settings'
const indexKey='one-corner.days'
const rank={GOLD:3,SILVER:2,BRONZE:1}

export function bestFinish(slots) {
  return slots.filter(r=>r?.reason==='finish').sort((a,b)=>
    (rank[b.medal]||0)-(rank[a.medal]||0) || a.time-b.time || b.speed-a.speed)[0]
}

function validResult(r) {
  return ['finish','wide','inside','stopped','timeout'].includes(r?.reason) &&
    Number.isFinite(r.time) && r.time>0 && r.time<=15 &&
    Number.isFinite(r.speed) && r.speed>=0 && r.speed<=130 &&
    (r.medal==null || (r.reason==='finish' && typeof r.medal==='string' && Object.hasOwn(rank,r.medal)))
}

function systemMotion() {
  const browser=globalThis.window ?? globalThis
  return browser.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false
}

export function dailyBook(storage) {
  const memory=new Map()
  let temporary=false, damaged=false
  function probe() {
    try {
      if(storage===undefined) storage=globalThis.localStorage
      storage.setItem('one-corner.probe','1')
      const ok=storage.getItem('one-corner.probe')==='1'
      storage.removeItem('one-corner.probe')
      temporary=!ok
    } catch { temporary=true }
  }
  probe()

  // Keep readable saves when writes fail, and prefer newer session changes.
  function get(key) {
    if(!temporary || !memory.has(key)) {
      try { memory.set(key,storage.getItem(key)) }
      catch { temporary=true }
    }
    return memory.get(key)
  }
  function put(key,value) {
    memory.set(key,value)
    if(!temporary) {
      try { storage.setItem(key,value) }
      catch { temporary=true }
    }
  }
  function json(key) {
    const raw=get(key)
    if(raw==null) return
    try { return JSON.parse(raw) }
    catch { damaged=true }
  }
  function read(number) {
    const record=json(dailyPrefix+number)
    if(record===undefined) return []
    if(!Array.isArray(record?.slots) || record.slots.length>3) {
      damaged=true
      return []
    }
    // A null slot is a spent start. Salvage other attempts independently.
    return record.slots.map(r=>{
      if(r===null || validResult(r)) return r
      damaged=true
      return null
    })
  }
  function index() {
    const saved=json(indexKey)
    return Array.isArray(saved)?saved.filter(Number.isSafeInteger):[]
  }
  function write(number,slots) {
    put(dailyPrefix+number,JSON.stringify({generation,slots}))
    // Minimal key/value stores may have no Storage.key() iterator.
    if(!temporary && !storage.key) {
      const numbers=index()
      if(!numbers.includes(number)) put(indexKey,JSON.stringify([...numbers,number]))
    }
  }
  function numbers() {
    const days=new Set()
    function collect(key) {
      if(/^one-corner\.daily\.-?\d+$/.test(key)) {
        const day=Number(key.slice(dailyPrefix.length))
        if(Number.isSafeInteger(day)) days.add(day)
      }
    }
    for(const key of memory.keys()) collect(key)
    try {
      if(storage?.key) {
        for(let i=0;i<storage.length;i++) collect(storage.key(i))
      } else for(const day of index()) days.add(day)
    } catch { temporary=true }
    return days
  }
  function history(today) {
    const days=new Map()
    const totals={days,streak:0,finishes:0,best:0,GOLD:0,SILVER:0,BRONZE:0}
    for(const number of numbers()) {
      if(number>today) continue
      const slots=read(number)
      if(!slots.length) continue
      const best=bestFinish(slots)
      const speed=Math.max(0,...slots.filter(r=>r?.reason==='finish').map(r=>r.speed))
      days.set(number,{best,speed})
      if(!best) continue
      totals.finishes++
      totals.best=Math.max(totals.best,speed)
      if(best.medal) totals[best.medal]++
    }
    // Today is still open. Yesterday's streak lasts until local midnight.
    let day=days.get(today)?.best?today:today-1
    while(days.get(day--)?.best) totals.streak++
    return totals
  }
  function settings() {
    const value=json(settingsKey)
    if(value!==undefined && (typeof value?.sound!=='boolean' || typeof value?.reduced!=='boolean'))
      damaged=true
    return {
      sound:typeof value?.sound==='boolean'?value.sound:true,
      reduced:typeof value?.reduced==='boolean'?value.reduced:systemMotion()
    }
  }
  function saveSettings({sound,reduced}) {
    put(settingsKey,JSON.stringify({sound,reduced}))
  }
  function reset() {
    const keys=[...numbers()].map(day=>dailyPrefix+day)
    let cleared=true
    try {
      for(const key of [...keys,indexKey,lessonKey,settingsKey]) storage.removeItem(key)
    } catch { cleared=false }
    memory.clear()
    damaged=false
    if(cleared) probe()
    else {
      // Do not reload inaccessible / read-only records over a session reset.
      storage=null
      temporary=true
    }
    return cleared
  }
  return {read,write,history,settings,saveSettings,reset,
    lessonComplete:()=>get(lessonKey)==='done',completeLesson:()=>put(lessonKey,'done'),
    get temporary(){return temporary},get damaged(){return damaged}}
}
