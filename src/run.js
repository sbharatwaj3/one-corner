import { HZ, createCar, act, step, onMap } from './simulation.js'
import { cuesFor } from './reference.js'

// Both animation frames and input events advance the same wall clock.
// Never round a frame duration, or long runs will drift between displays.
export class Run {
  // Presses before the ready tick are strays, such as a second click on Start.
  constructor(now,track,ready=0,reference) {
    this.origin = now
    this.ready = ready
    this.reference = reference
    this.early = -Infinity
    this.car = createCar(track)
    this.trace = []
    this.skids = []
  }

  get readyAt() {
    return this.car.leg ? cuesFor(this.car, this.reference)[0] - HZ : this.ready
  }

  advance(now) {
    this.advanceTo(Math.floor((now - this.origin) * HZ / 1000 + 1e-8))
  }

  advanceTo(target) {
    while (!this.car.result && this.car.tick < target) {
      const car = this.car
      // Once nothing can save the run, show the start of the miss and end it.
      if (this.lost && (car.offTime > 0.4 || car.tick - car.inputs.at(-1) > 2.5*HZ)) target = Infinity
      if (car.tick % 4 === 0) {
        const {x, y, heading} = onMap(car)
        this.trace.push([x, y])
        if (car.slip > 0.14 && !car.dirt) {
          this.skids.push({x, y, heading, slip:car.slip, tick:car.tick})
        }
      }
      step(this.car)
    }
    if (this.car.result && !this.finished) {
      const {x, y} = onMap(this.car)
      this.trace.push([x, y])
      this.finished = true
    }
  }

  input(now, action) {
    this.advance(now)
    const {car} = this
    if (action === 'down' && !car.inputs.length && car.tick < this.readyAt) {
      this.early = car.tick
      return false
    }
    const cue = this.reference && cuesFor(car, this.reference)[car.inputs.length]
    if (!act(car, action)) return false
    if (cue !== undefined) this.call = {tick:car.tick, off:(car.tick - cue) / HZ}
    if (car.inputs.length > 1) this.lost = hopeless(car)
    return true
  }
}

// Would any throttle point from here still make it out of this corner?
function hopeless(from) {
  const waits = from.inputs.length === 3 ? [] : Array.from({length:21},(_,i)=>from.tick+30*i)
  return ![Infinity,...waits].some(gas=>{
    const car = {...from, inputs:from.inputs.slice(), marks:from.marks.slice()}
    while (!car.result && car.leg === from.leg) {
      if (car.tick === gas) act(car, 'down')
      step(car)
    }
    return !car.result || car.result.reason === 'finish'
  })
}

// Each accepted action starts a fresh segment of wall time. The last
// fifth of a second before each cue plays at 1/6 speed, then time stops.
// Even a single long frame can never take us past the reference tick.
export class Lesson extends Run {
  constructor(now,reference) {
    super(now,reference.track)
    this.cues=reference.inputs
    this.from=0
  }

  get waiting() {
    return this.car.tick===this.cues[this.car.inputs.length]
  }

  advance(now) {
    const cue=this.cues[this.car.inputs.length] ?? Infinity
    const elapsed=(now-this.origin)*HZ/1000
    const full=Math.max(0,cue-this.from-HZ/5)
    const ticks=elapsed<=full?elapsed:full+(elapsed-full)/6
    this.advanceTo(Math.min(cue,this.from+Math.floor(ticks+1e-8)))
  }

  resume(now) {
    this.from=this.car.tick
    this.origin=now
  }

  input(now,action) {
    this.advance(now)
    if(!this.waiting || !act(this.car,action)) return false
    this.resume(now)
    return true
  }
}
