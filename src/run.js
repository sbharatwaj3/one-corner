import { HZ, createCar, act, step } from './simulation.js'

// Both animation frames and input events advance the same wall clock.
// Never round a frame duration, or long runs will drift between displays.
export class Run {
  constructor(now,track) {
    this.origin = now
    this.car = createCar(track)
    this.trace = []
    this.skids = []
  }

  advance(now) {
    this.advanceTo(Math.floor((now - this.origin) * HZ / 1000 + 1e-8))
  }

  advanceTo(target) {
    while (!this.car.result && this.car.tick < target) {
      const car = this.car
      if (car.tick % 4 === 0) {
        this.trace.push([car.x, car.y])
        if (car.slip > 0.14 && !car.dirt) {
          this.skids.push({x:car.x, y:car.y, heading:car.heading, slip:car.slip, tick:car.tick})
        }
      }
      step(this.car)
    }
    if (this.car.result && !this.finished) {
      this.trace.push([this.car.x, this.car.y])
      this.finished = true
    }
  }

  input(now, action) {
    this.advance(now)
    return act(this.car, action)
  }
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
