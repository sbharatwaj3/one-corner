import { HZ, createCar, act, step } from './simulation.js'

// Both animation frames and input events advance the same wall clock.
// Never round a frame duration, or long runs will drift between displays.
export class Run {
  constructor(now) {
    this.origin = now
    this.car = createCar()
    this.trace = []
  }

  advance(now) {
    const target = Math.floor((now - this.origin) * HZ / 1000 + 1e-8)
    while (!this.car.result && this.car.tick < target) {
      if (this.car.tick % 4 === 0) this.trace.push([this.car.x, this.car.y])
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
