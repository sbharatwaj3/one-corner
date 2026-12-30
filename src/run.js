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
    const target = Math.floor((now - this.origin) * HZ / 1000 + 1e-8)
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
