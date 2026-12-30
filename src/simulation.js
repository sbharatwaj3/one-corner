export const HZ = 120
export const DT = 1 / HZ
export const course = Object.freeze({
  start: 32, bend: 181, radius: 64, halfWidth: 18, finish: 98
})
const { bend, radius, halfWidth, start, finish } = course
export const tyreLimit = halfWidth - 4
// Leave enough runoff outside the bend for understeer to play out.
const outerLimit = 2.5 * halfWidth
const arc = Math.PI * radius / 2
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

// World axes point right and up. Distance along the arc starts at turn-in.
export function road(x, y) {
  if (x <= bend) return { s: x - bend, offset: -y }
  if (y >= radius) return { s: arc + y - radius, offset: x - bend - radius }
  return {
    s: radius * Math.atan2(x - bend, radius - y),
    offset: Math.hypot(x - bend, radius - y) - radius
  }
}

export function createCar() {
  return {
    tick: 0, x: start, y: -5, heading: 0, speed: 32, load: 0,
    inputs: [], offTime: 0, peakWide: 0, peakInside: 0, result: null,
    slip: 0, curb: false, dirt: false
  }
}

export function act(car, action) {
  if (car.result || action !== ['down', 'up', 'down'][car.inputs.length]) return false
  if (action === 'up') car.turnX = car.x
  car.inputs.push(car.tick)
  return true
}

function steering(car, s) {
  // Pursue the inside of the bend, then open the line towards the exit.
  const ahead = 39
  const target = clamp(s + ahead, 26, arc)
  const angle = target / radius
  // A later turn-in leaves less room to cut toward the kerb.
  const entry = clamp((car.turnX - (bend - 39)) * 0.65, -9, 11)
  const aimRadius = radius + 3 - (13 - entry) * Math.sin(2 * angle)
  const dx = bend + aimRadius * Math.sin(angle) - car.x
  const dy = radius - aimRadius * Math.cos(angle) + Math.max(0, s + ahead - arc) - car.y
  const angleError = Math.atan2(dy, dx) - car.heading
  return 2 * Math.sin(angleError) / Math.max(10, Math.hypot(dx, dy))
}

function end(car, reason, time = car.tick * DT) {
  car.result = {
    reason, time, speed: car.speed * 3.6, inputs: car.inputs.slice(),
    offTime: car.offTime, peakWide: car.peakWide, peakInside: car.peakInside
  }
}

export function step(car) {
  if (car.result) return
  const phase = car.inputs.length
  const braking = phase === 1
  const gas = phase === 3
  const { s, offset } = road(car.x, car.y)
  // Once an outside tyre leaves the asphalt both drag and lateral grip change.
  const dirt = Math.abs(offset) > tyreLimit
  car.dirt = dirt
  // The outside barrier has a strip of grass before it. On the inside
  // the raised kerb starts right at the paint. Allow for tyre width.
  car.curb = (s > -12 && s < 111 && offset <= -13.5 && offset >= -19) ||
    (offset >= 21.5 && offset <= 26)
  if (dirt) car.offTime += DT
  const accel = braking ? -7.5 : gas ? 6.5 : phase === 2 ? -0.52 : 0
  car.load += ((-accel / 7.5) - car.load) * DT * 5
  car.speed = clamp(car.speed + DT * (accel - (dirt ? 0.48 * car.speed : 0)), 0, 36)
  if (phase >= 2) {
    const speedLoss = 1 / (1 + Math.max(0,car.speed-27)*0.045)
    const grip = 5.8 * (1 + 0.24 * car.load) * speedLoss * (dirt ? 0.65 : 1)
    const maxTurn = grip / Math.max(5, car.speed)
    const requested = steering(car, s) * car.speed
    // Estimate tyre scrub from sustained excess steering demand. On
    // exit the pursuit target is straight ahead along the road and
    // demands an increasingly sharp correction back to the centre.
    const excess = Math.abs(requested) / maxTurn - 2.25 - Math.max(0, s - arc) * 0.22
    const scrub = clamp(excess / 1.8, 0, 1) * Math.min(1, car.speed / 24)
    car.slip += (scrub - car.slip) * DT * 10
    const yaw = clamp(requested, -maxTurn, maxTurn)
    car.heading += yaw * DT
  }
  const prevY = car.y
  car.x += Math.cos(car.heading) * car.speed * DT
  car.y += Math.sin(car.heading) * car.speed * DT
  car.tick++
  car.peakWide = Math.max(car.peakWide, offset)
  car.peakInside = Math.max(car.peakInside, -offset)
  if (car.y >= finish && car.x > bend) {
    const time = (car.tick - (car.y - finish) / (car.y - prevY)) * DT
    end(car, Math.abs(offset) <= halfWidth ? 'finish' : 'wide', time)
  } else if (offset > outerLimit) end(car, 'wide')
  else if (offset < -halfWidth - 12) end(car, 'inside')
  else if (car.speed < 1) end(car, 'stopped')
  else if (car.tick >= 15 * HZ) end(car, 'timeout')
}

export function replay(ticks, trace) {
  const car = createCar()
  while (!car.result) {
    while (ticks[car.inputs.length] === car.tick && car.inputs.length < 3)
      act(car, car.inputs.length === 1 ? 'up' : 'down')
    if (trace && car.tick % 4 === 0) trace.push([car.x, car.y])
    step(car)
  }
  if (trace) trace.push([car.x, car.y])
  return car.result
}
