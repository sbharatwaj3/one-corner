import { generation } from './daily.js'

// Store each local day separately. A null slot is a start with no result,
// including a closed tab, a restart or a race abandoned from Pause.
export function dailyBook(storage) {
  const memory=new Map()
  let temporary=false
  try {
    if(storage===undefined) storage=globalThis.localStorage
    if(storage) {
      storage.setItem('one-corner.probe','1')
      storage.removeItem('one-corner.probe')
    }
  } catch { temporary=true }

  function read(number) {
    const key='one-corner.daily.'+number
    if(storage && (!temporary || !memory.has(key))) {
      try {
        const value=JSON.parse(storage.getItem(key))
        const slots=value?.slots || []
        if(!Array.isArray(slots) || slots.length>3 ||
          slots.some(r=>r!==null && (!Number.isFinite(r.time) || !Number.isFinite(r.speed))))
          throw Error('Invalid daily record')
        memory.set(key,slots)
      } catch { temporary=true }
    }
    return memory.get(key) || []
  }
  function write(number,slots) {
    const key='one-corner.daily.'+number
    memory.set(key,slots)
    if(storage && !temporary) {
      try { storage.setItem(key,JSON.stringify({generation,slots})) }
      catch { temporary=true }
    }
  }
  const lessonKey='one-corner.lesson'
  function lessonComplete() {
    if(storage && !memory.has(lessonKey)) {
      try { return storage.getItem(lessonKey)==='done' }
      catch { temporary=true }
    }
    return memory.has(lessonKey)
  }
  function completeLesson() {
    memory.set(lessonKey,true)
    if(storage && !temporary) {
      try { storage.setItem(lessonKey,'done') }
      catch { temporary=true }
    }
  }
  return {read,write,lessonComplete,completeLesson,get temporary(){return temporary || !storage}}
}

export function bestFinish(slots) {
  const rank={GOLD:3,SILVER:2,BRONZE:1}
  return slots.filter(r=>r?.reason==='finish').sort((a,b)=>
    (rank[b.medal]||0)-(rank[a.medal]||0) || a.time-b.time || b.speed-a.speed)[0]
}
