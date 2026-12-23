import { bag } from './bag.js'

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const between = (lo, hi) => lo + Math.random() * (hi - lo)
const pick = list => list[Math.floor(Math.random() * list.length)]

const spring = (k, d, v = 0) => ({
  v, s: 0, t: v,
  step(dt) {
    this.s += ((this.t - this.v) * k - this.s * d) * dt
    this.v += this.s * dt
  },
})

const GRAVITY = 5200
const STEP = 1 / 120
const GRIP = 864
const LONELY_AFTER = 240
const FIRST_RIDE = 18
const RIDE_EVERY = 60
const RIDES = ['bike', 'car', 'plane']
const smooth = t => t * t * (3 - 2 * t)

const EVERYDAY = ['look', 'walk', 'hops', 'curious', 'climb', 'dance', 'walk', 'wave', 'look', 'shake', 'stretch', 'bounce', 'walk']
const MOODS = {
  grape: { tint: [0.5, 0.28, 0.8, 0], idle: EVERYDAY },
  ocean: { tint: [0.1, 0.42, 0.88, 1], idle: EVERYDAY },
  red: { tint: [0.88, 0.07, 0.1, 1], rage: 1, idle: ['stomp', 'huff', 'walk', 'look', 'stomp', 'hops', 'huff', 'climb', 'shake', 'walk'], swap: { poke: 'stomp', purr: 'huff', happy: 'huff', wave: 'huff' } },
  vampire: { tint: [0.5, 0.28, 0.8, 0], rides: ['bats'], every: 32, idle: ['cackle', 'walk', 'lurk', 'look', 'cackle', 'hops', 'curious', 'dance', 'wave', 'lurk', 'climb'] },
  xmas: { tint: [0.5, 0.28, 0.8, 0], rides: ['sleigh', 'snowbike', 'snowcar', 'snowplane'], every: 24, idle: ['jolly', 'dance', 'walk', 'wave', 'jolly', 'hops', 'cuddle', 'look', 'shake', 'climb'] },
  pink: { tint: [1, 0.47, 0.72, 1], idle: ['cuddle', 'giggle', 'walk', 'shy', 'dance', 'wave', 'cuddle', 'hops', 'climb', 'look', 'walk'], swap: { poke: 'cuddle' } },
}

export const createBrain = ({ calm = false, sound, emit = () => {}, ledge = () => null }) => {
  const s = {
    gazeX: spring(420, 34), gazeY: spring(420, 34),
    turnX: spring(90, 15), turnY: spring(90, 15),
    tilt: spring(110, 12), headX: spring(130, 14), headY: spring(130, 14),
    lean: spring(120, 13), hip: spring(150, 13), roll: spring(170, 17),
    tall: spring(320, 15, 1),
    hairX: spring(60, 6.5), hairY: spring(75, 7.5),
    leafX: spring(95, 6.5), leafY: spring(110, 8),
    bow: spring(80, 6), cape: spring(70, 9),
    armLX: spring(190, 17), armLY: spring(190, 17), armLA: spring(190, 17),
    armRX: spring(190, 17), armRY: spring(190, 17), armRA: spring(190, 17),
    footL: spring(500, 34), footR: spring(500, 34),
    mouth: spring(900, 48, 0.55),
  }
  const all = Object.values(s)
  const bounds = { min: -200, max: 200, wallMin: -600, wallMax: 600 }

  let time = 0
  let x = 0, y = 0, z = 1, vx = 0, vy = 0
  let zGoal = 1, rise = 0, peak = 0
  let air = false, climbing = false, roaming = false
  let held = null, spinning = 0
  let speed = 0, goal = 0, stride = 0
  let blink = 0, shut = 0, grin = 0, nextBlink = 1.5
  let look = null, lookUntil = 0
  let lastSeen = 0
  let act = null, name = '', wait = 0, gap = 0.6
  let speaking = false, beat = 0
  let riding = null, gear = null, kick = 0
  let nextRide = FIRST_RIDE, opened = false
  const garage = new Map()
  let mood = MOODS.grape
  let tint = [...mood.tint], rage = 0, frown = 0, wail = 0

  const aim = (gx, gy) => {
    s.gazeX.t = gx * 13
    s.gazeY.t = gy * 9
    s.turnX.t = gx * 20
    s.turnY.t = gy * 13
  }
  const arms = (l, r) => {
    ;[s.armLX.t, s.armLY.t, s.armLA.t] = l
    ;[s.armRX.t, s.armRY.t, s.armRA.t] = r
  }
  const REST = [0, 0, 0]
  const rest = () => {
    arms(REST, REST)
    s.tilt.t = s.headX.t = s.headY.t = s.lean.t = s.hip.t = s.leafY.t = s.footL.t = s.footR.t = s.cape.t = 0
    s.tall.t = 1
    s.mouth.t = mood.rage ? 0.35 : 0.55
    shut = grin = wail = 0
    speed = spinning = 0
    s.roll.v -= Math.round(s.roll.v / (Math.PI * 2)) * Math.PI * 2
    s.roll.t = 0
    zGoal = 1
    roaming = false
    if (riding) sound.engine(null)
    const aloft = climbing || riding
    climbing = false
    riding = gear = null
    if (aloft && y > 0) fall(0, 0)
  }
  const fall = (up, push) => {
    air = true
    peak = y
    vy = up
    vx = push
  }
  const jump = (power, push = 0) => {
    if (air || held) return
    fall(power, push)
    s.tall.v = 0.86
    s.tall.s = 5
  }
  const spot = () => {
    const mid = (bounds.min + bounds.max) / 2
    return x > mid ? between(bounds.min, mid) : between(mid, bounds.max)
  }
  const airborne = function* () { while (air) yield 0 }
  const travel = function* (to, pace) {
    goal = to
    const way = Math.sign(goal - x)
    if (!way) return
    speed = way * pace
    while (Math.sign(goal - x) === way) yield 0
    speed = 0
    x = goal
  }
  const weep = function* (seconds) {
    wail = 1
    shut = 1
    s.headY.t = 14
    s.leafY.t = -0.35
    arms([34, -96, 0.1], [-34, -90, -0.1])
    for (let i = 0; i < seconds / 0.2; i++) {
      emit('tear')
      if (i % 4 === 0) sound.say('sob')
      s.mouth.t = i % 4 < 2 ? 1 : 0.35
      s.tall.v = i % 2 ? 0.985 : 1.01
      yield 0.2
    }
    wail = 0
  }
  const crash = function* (spin) {
    arms([-60, -150, -0.4], [60, -150, 0.4])
    s.mouth.t = 1.2
    s.leafY.t = 0.45
    aim(0, 0.9)
    spinning = spin
    while (air) yield 0
    spinning = 0
    s.roll.v -= Math.round(s.roll.v / (Math.PI * 2)) * Math.PI * 2
    s.roll.t = Math.sign(spin) * 1.45
    s.roll.s *= 0.3
    s.leafY.t = 0
    arms([-30, 20, 0], [30, 20, 0])
    shut = 1
    s.mouth.t = 0.4
    emit('crash')
    sound.say('oof')
    yield 1.5
    s.roll.t = 0
    zGoal = 1
    roaming = false
    s.tall.v = 1.08
    yield 0.45
    yield* acts.shake()
  }

  const acts = {
    *look() {
      for (let i = 0; i < 2 + Math.random() * 2; i++) {
        const gx = between(-1, 1)
        aim(gx, between(-0.7, 0.5))
        s.tilt.t = gx * 0.05
        yield between(0.5, 1.2)
      }
    },
    *walk() {
      const to = spot()
      const way = Math.sign(to - x)
      aim(way * 0.9, 0.1)
      s.lean.t = way * 0.035
      yield 0.2
      yield* travel(to, mood.rage ? 380 : 250)
      s.lean.t = 0
      s.lean.s = way * 0.5
      yield 0.3
    },
    *hops() {
      const count = 2 + Math.floor(Math.random() * 3)
      const push = (spot() - x) / count / 0.48
      aim(Math.sign(push) * 0.8, -0.1)
      for (let i = 0; i < count; i++) {
        s.tall.t = 0.86
        yield 0.12
        s.tall.t = 1
        jump(1250, push)
        sound.hop()
        yield* airborne()
        yield 0.07
      }
    },
    *climb() {
      const top = ledge()
      if (!top) return yield* acts.bounce()
      roaming = true
      zGoal = top.z
      aim(Math.sign(top.wall - x), -0.4)
      yield* travel(top.wall, Math.max(260, Math.abs(top.wall - x) / 2.2))
      while (Math.abs(z - top.z) > 0.015) yield 0
      aim(-0.4, -1)
      s.tilt.t = -0.1
      sound.say('ask')
      yield 0.7
      climbing = true
      rise = 0
      for (let i = 0; rise < top.y; i++) {
        const left = i % 2
        rise = Math.min(top.y, rise + top.y / 7)
        arms(left ? [-26, -190, -0.2] : [0, -50, 0], left ? [0, -50, 0] : [26, -190, 0.2])
        s.lean.t = left ? -0.09 : 0.09
        s.tilt.t = left ? 0.1 : -0.1
        s.footL.t = left ? 0 : 42
        s.footR.t = left ? 42 : 0
        s.tall.v = 1.09
        emit('grip')
        sound.step(left)
        if (i % 3 === 1) sound.say('hup')
        while (rise - y > 2) yield 0
        yield 0.1
      }
      s.footL.t = s.footR.t = s.tilt.t = s.lean.t = 0
      arms(REST, REST)
      yield* travel(top.stand, 300)
      emit('top')
      shut = grin = 1
      arms([-40, -190, -0.3], [40, -190, 0.3])
      sound.say('yay')
      for (let i = 0; i < 4; i++) {
        s.tall.v = i % 2 ? 1.05 : 0.93
        yield 0.2
      }
      shut = grin = 0
      arms(REST, REST)
      aim(0.6, 0.3)
      yield between(0.8, 2)
      emit('wobble')
      aim(0, 1)
      sound.say('oh')
      for (let i = 0; i < 8; i++) {
        s.lean.t = (i % 2 ? 1 : -1) * (0.06 + i * 0.022)
        arms([-50, i % 2 ? -150 : -40, 0], [50, i % 2 ? -40 : -150, 0])
        yield 0.15
      }
      s.lean.t = 0
      climbing = false
      fall(420, 330)
      sound.say('fall')
      yield* crash(7.5)
    },
    *bazooka() {
      s.lean.t = 0.03
      aim(-0.8, -0.1)
      sound.say('grr')
      gear = 'bazooka'
      arms([10, -8, 0.1], [-40, -4, -0.1])
      yield 0.9
      emit('threat')
      yield 1.5
      emit('fire')
      sound.whoosh()
      kick = 1
      s.lean.t = 0
      s.lean.s = 2.4
      s.tall.v = 0.86
      s.hairX.s += 900
      s.leafX.s += 6
      yield 1.9
      gear = null
      s.tilt.t = 0.08
      arms([-30, -150, -0.2], [30, -150, 0.2])
      emit('gloat')
      jump(900)
      yield* airborne()
      yield* acts.stomp()
    },
    *ride() {
      nextRide = time + (mood.every ?? RIDE_EVERY)
      const mark = ledge()
      if (!mark) return yield* acts.bounce()
      const rides = mood.rides ?? RIDES
      const trip = garage.get(rides) ?? 0
      garage.set(rides, trip + 1)
      const kind = rides[trip % rides.length]
      const flying = kind !== 'bike' && kind !== 'car'
      emit('leave')
      roaming = true
      aim(1, 0)
      yield 0.8
      const edge = bounds.wallMax + 900
      yield* travel(edge, 1100)
      z = zGoal = mark.z
      yield 0.7
      gear = kind
      s.lean.t = s.tilt.t = 0
      s.mouth.t = 1.05
      aim(-1, 0.1)
      arms([-46, -26, 0], [-92, -30, 0])
      s.cape.t = 0.9
      sound.engine(kind)
      emit('ride', kind)
      const { y: hy } = mark.hit
      const hx = mark.hit.x + (mood.rides && kind !== 'bats' ? 620 * mark.z : 0)
      const span = edge - hx
      const base = 92 * mark.z
      const cruise = hy + 160
      const loop = 330 * mark.z * 2
      const dash = t => {
        if (t < 0.7) return [edge - span * 0.68 * (t / 0.7), base * (kind === 'car' ? 1 : 0.2) + Math.abs(Math.sin(t * 46)) * 10, Math.sin(t * 60) * 0.02]
        const u = (t - 0.7) / 0.3
        return [hx + span * 0.32 * (1 - u), base + (hy - base) * Math.sin(u * Math.PI / 2), 0.62 * (1 - u * 0.8)]
      }
      const flight = t => {
        if (t < 0.45) return [edge - span * 0.55 * (t / 0.45), cruise + Math.sin(t * 20) * 50, Math.sin(t * 20 + 1.6) * 0.1]
        const mid = edge - span * 0.55
        const start = cruise + Math.sin(9) * 50
        if (t < 0.72) {
          const a = smooth((t - 0.45) / 0.27) * Math.PI * 2
          return [mid - Math.sin(a) * loop * 0.5, start + (1 - Math.cos(a)) * loop * 0.5, a]
        }
        const u = (t - 0.72) / 0.28
        return [mid + (hx - mid) * u, start + (hy - start) * u * u, -0.42 * u]
      }
      riding = { t: 0, length: mood.rides ? 6 : flying ? 5.2 : 3.4, path: flying ? flight : dash }
      for (let i = 0; riding.t < 1;) {
        if (riding.t * 40 > i) emit('trail', i++)
        yield 0
      }
      riding = gear = null
      s.roll.t = s.roll.v
      sound.engine(null)
      emit('wreck', kind)
      fall(900, 520)
      sound.say('fall')
      yield* crash(9)
    },
    *morph() {
      aim(0, 0)
      s.tall.t = 0.84
      shut = 1
      yield 0.25
      s.tall.t = 1.06
      s.cape.t = 1
      arms([-40, -120, -0.3], [40, -120, 0.3])
      const [fromX, fromY] = [x, y]
      riding = { t: 0, length: 1.9, twirl: 5, path: t => [fromX, fromY * (1 - t) + Math.sin(t * Math.PI) * 230, 0] }
      while (riding.t < 1) yield 0
      riding = null
      y = 0
      shut = 0
      s.tall.v = 0.8
      s.leafY.s += 5
      s.hairY.s -= 300
      sound.land(1.2)
      yield 0.5
    },
    *cackle() {
      aim(0, -0.3)
      s.cape.t = 0.75
      s.headY.t = -8
      s.leafY.t = 0.2
      arms([-52, -96, -0.3], [52, -96, 0.3])
      sound.say('cackle')
      shut = grin = 1
      for (let i = 0; i < 9; i++) {
        s.tilt.t = i % 2 ? 0.04 : -0.06
        s.tall.v = i % 2 ? 1.05 : 0.96
        s.mouth.t = i % 2 ? 0.6 : 1.15
        yield 0.11
      }
      shut = 0
      yield 0.5
    },
    *lurk() {
      arms([74, -84, 0.2], [-74, -78, -0.2])
      s.headY.t = 16
      s.tall.t = 0.93
      sound.say('ghost')
      for (const way of [-1, 1, -1]) {
        aim(way, 0)
        s.lean.t = way * 0.05
        yield 0.75
      }
      s.tall.v = 1.12
      s.cape.t = 1
      s.mouth.t = 1.2
      aim(0, -0.2)
      arms([-56, -150, -0.4], [56, -150, 0.4])
      sound.say('cackle')
      emit('boo')
      yield 1.1
    },
    *jolly() {
      aim(0, 0)
      arms([10, 30, 0.1], [-10, 30, -0.1])
      sound.say('hoho')
      sound.bells()
      emit('jolly')
      for (let i = 0; i < 6; i++) {
        s.tall.v = i % 2 ? 1.06 : 0.92
        s.hip.t = i % 2 ? 14 : -14
        s.mouth.t = i % 2 ? 0.4 : 1.1
        yield 0.19
      }
      jump(980)
      yield* airborne()
    },
    *tumble() { yield* crash(pick([-1, 1]) * 5) },
    *wave() {
      aim(0, 0)
      s.tilt.t = 0.09
      sound.say('hello')
      for (let i = 0; i < 7; i++) {
        arms([0, 6, 0], [i % 2 ? 118 : 34, i % 2 ? -150 : -196, i % 2 ? 0.35 : -0.2])
        yield 0.18
      }
    },
    *dance() {
      aim(0, 0)
      grin = 1
      for (let i = 0; i < 12; i++) {
        const way = i % 2 ? 1 : -1
        s.lean.t = way * 0.085
        s.tilt.t = way * -0.12
        s.hip.t = way * 30
        s.tall.v = 0.92
        s.tall.s = 1.4
        arms([-26, way < 0 ? -130 : -14, -0.2], [26, way > 0 ? -130 : -14, 0.2])
        shut = i % 4 < 2 ? 1 : 0
        sound.note(i)
        yield 0.25
      }
      jump(1300)
      sound.say('yay')
      yield* airborne()
    },
    *shake() {
      shut = 1
      grin = 1
      for (let i = 0; i < 6; i++) {
        s.tilt.t = i % 2 ? 0.13 : -0.13
        s.headX.t = i % 2 ? 16 : -16
        s.hairX.s += i % 2 ? -420 : 420
        if (i === 1) sound.say('brr')
        yield 0.085
      }
      s.tilt.t = s.headX.t = shut = 0
      yield 0.4
    },
    *stretch() {
      shut = 1
      s.tall.t = 1.1
      s.headY.t = -8
      arms([-46, -150, -0.3], [46, -150, 0.3])
      s.mouth.t = 1.15
      s.leafY.t = 0.24
      sound.say('yawn')
      yield 1.1
      s.tall.t = 0.94
      arms([0, 14, 0], [0, 14, 0])
      s.mouth.t = 0.25
      yield 0.35
    },
    *curious() {
      const way = pick([-1, 1])
      s.tilt.t = way * 0.17
      s.headX.t = way * 10
      s.leafY.t = 0.12
      aim(way * 0.4, -0.3)
      sound.say('ask')
      yield 1.3
    },
    *bounce() {
      for (let i = 0; i < 3; i++) {
        jump(920)
        sound.hop()
        yield* airborne()
        yield 0.04
      }
    },
    *stomp() {
      aim(0, 0.15)
      arms([-14, 34, 0.2], [14, 34, -0.2])
      sound.say('grr')
      for (let i = 0; i < 7; i++) {
        const foot = i % 2 ? s.footL : s.footR
        foot.t = 44
        s.lean.t = i % 2 ? 0.06 : -0.06
        yield 0.11
        foot.t = 0
        s.tall.v = 0.93
        s.hairY.s -= 150
        sound.land(0.7)
        if (i % 2) emit('puff')
        yield 0.09
      }
      yield 0.3
    },
    *huff() {
      const way = pick([-1, 1])
      aim(way, -0.5)
      s.tilt.t = way * 0.1
      s.headY.t = -6
      arms([92, 14, 0.2], [-92, 30, -0.2])
      sound.say('hmph')
      emit('puff')
      yield 1.1
      emit('puff')
      yield 0.8
    },
    *cuddle() {
      shut = grin = 1
      arms([18, -118, 0.1], [-14, -112, -0.1])
      sound.say('mew')
      emit('heart')
      for (let i = 0; i < 6; i++) {
        s.tilt.t = i % 2 ? 0.12 : -0.12
        s.hip.t = i % 2 ? 16 : -16
        yield 0.24
      }
    },
    *lonely() {
      emit('lonely')
      wail = 1
      s.mouth.t = 0.2
      s.headY.t = 10
      s.leafY.t = -0.3
      for (const way of [-1, 1, 0]) {
        aim(way, way ? 0.1 : 0.9)
        yield 1.5
      }
      emit('crying')
      yield* weep(9)
      emit('tired')
      rest()
      yield* acts.stretch()
      s.tilt.t = 0.13
      s.headY.t = 18
      s.tall.t = 0.93
      s.leafY.t = -0.25
      s.mouth.t = 0.1
      shut = 1
      grin = 0
      arms([10, 22, 0], [-10, 22, 0])
      for (let i = 0; i < 9; i++) {
        if (i % 2 === 0) sound.say('snore')
        emit('zzz')
        yield 1.7
      }
      rest()
      emit('awake')
      yield* acts.stretch()
      lastSeen = time
      yield* acts.look()
    },
    *missed() {
      emit('crying')
      yield* weep(4)
      rest()
      yield* acts.reunite()
    },
    *reunite() {
      s.tall.v = 1.13
      s.leafY.t = 0.4
      emit('back')
      sound.say('oh')
      jump(700)
      yield 0.5
      shut = grin = 1
      sound.say('yay')
      emit('heart')
      for (let i = 0; i < 3; i++) {
        arms([-26, -140, -0.2], [26, -140, 0.2])
        jump(900)
        yield* airborne()
        yield 0.05
      }
    },
    *happy() {
      shut = grin = 1
      jump(1020)
      arms([-20, -110, -0.2], [20, -110, 0.2])
      yield* airborne()
      arms(REST, REST)
      yield 0.35
    },
    *hop() { yield* acts.bounce() },
    *angry() { yield* acts.stomp() },
    *cry() { yield* weep(2.6) },
    *shy() {
      aim(-0.7, 0.8)
      s.tilt.t = -0.13
      s.headY.t = 8
      arms([66, -96, 0.2], [-66, -86, -0.2])
      yield 0.5
      s.hip.t = 16
      yield 0.4
      s.hip.t = -16
      yield 1
    },
    *sad() {
      aim(0, 0.9)
      wail = 1
      s.headY.t = 16
      s.tall.t = 0.94
      s.leafY.t = -0.32
      s.mouth.t = 0.05
      s.tilt.t = 0.05
      yield 2.2
    },
    *surprised() {
      s.leafY.t = 0.4
      s.tall.v = 1.12
      aim(0, -0.2)
      jump(700)
      arms([-34, -60, 0], [34, -60, 0])
      yield 0.9
    },
    *giggle() {
      shut = grin = 1
      arms([72, -100, 0.2], [-72, -92, -0.2])
      for (let i = 0; i < 8; i++) {
        s.tall.v = i % 2 ? 1.03 : 0.965
        yield 0.1
      }
      yield 0.2
    },
    *sleepy() { yield* acts.stretch() },
    *think() {
      for (;;) {
        aim(-0.7, -0.95)
        s.tilt.t = -0.11
        arms(REST, [-96, -92, -0.2])
        yield 1.1
        aim(0.7, -0.95)
        s.tilt.t = 0.1
        yield 1.1
      }
    },
    *listen() {
      s.tilt.t = 0.13
      s.leafY.t = 0.18
      aim(0, 0.15)
      arms(REST, [50, -170, 0.2])
      s.mouth.t = 0.2
      for (;;) yield 1
    },
    *poke() {
      shut = grin = 1
      s.tall.v = 0.76
      s.tall.s = 3
      s.leafX.s += between(-7, 7)
      yield 0.12
      jump(960)
      arms([-24, -80, -0.2], [24, -80, 0.2])
      yield* airborne()
      arms(REST, REST)
      yield 0.4
    },
    *purr() {
      shut = grin = 1
      for (let i = 0; i < 6; i++) {
        s.tilt.t = i % 2 ? 0.08 : -0.08
        yield 0.22
      }
    },
    *dangle() {
      s.mouth.t = 1
      s.leafY.t = -0.1
      for (let i = 0; held; i++) {
        const l = i % 2
        arms([-44, l ? -120 : -30, l ? -0.3 : 0.2], [44, l ? -30 : -120, l ? -0.2 : 0.3])
        s.footL.t = l ? 46 : -14
        s.footR.t = l ? -14 : 46
        aim(l ? 0.5 : -0.5, 0.8)
        yield 0.16
      }
    },
  }

  const bags = new Map(Object.values(MOODS).map(({ idle }) => [idle, bag(idle)]))
  const quiet = bag(['look', 'curious', 'look'])
  const still = new Set(['look', 'curious', 'listen', 'think', 'sad', 'shy', 'purr', 'cuddle', 'huff', 'dangle', 'bazooka', 'cackle', 'lurk'])

  const play = next => {
    if (held && next !== 'dangle') return
    next = mood.swap?.[next] ?? next
    if (!acts[next]) return
    rest()
    name = next
    act = calm && !still.has(next) ? acts.look() : acts[next]()
    wait = 0
  }

  const direct = dt => {
    if (act) {
      wait -= dt
      if (wait > 0) return
      const running = act
      const { value, done } = act.next()
      if (act !== running) return
      wait = value ?? 0
      if (done) {
        act = null
        name = ''
        rest()
        gap = speaking ? 0.4 : between(0.35, 1.4)
      }
      return
    }
    gap -= dt
    if (gap > 0 || held) return
    if (speaking) {
      const force = mood.rage ? 1.7 : 1
      aim(between(-0.35, 0.35), between(-0.3, 0.2))
      s.tilt.t = between(-0.08, 0.08) * force
      const l = Math.random() > 0.5
      arms(l ? [between(-20, 20), between(-70, -20) * force, 0.1] : REST, l ? REST : [between(-20, 20), between(-70, -20) * force, -0.1])
      gap = between(0.45, 0.9) / force
      return
    }
    if (!calm && !opened) {
      opened = true
      play('climb')
    } else if (!calm && time - lastSeen > LONELY_AFTER) play('lonely')
    else if (!calm && time > nextRide) play('ride')
    else play((calm ? quiet : bags.get(mood.idle))())
  }

  const touchdown = () => {
    const hit = clamp(-vy / 1000, 0.3, 1.6)
    y = vy = vx = 0
    air = false
    s.tall.t = 1
    s.tall.v = 1 - 0.13 * hit
    s.tall.s = -1.2 * hit
    s.hairY.t = 0
    s.hairY.s -= 260 * hit
    s.leafY.s += 3.2 * hit
    s.bow.s += 1.4 * hit
    sound.land(hit)
  }

  const physics = dt => {
    z += (zGoal - z) * Math.min(1, dt * 3)
    if (held) {
      const ease = Math.min(1, dt * 22)
      const nx = x + (held.x - x) * ease
      const ny = y + (Math.max(0, held.y - GRIP * z) - y) * ease
      vx += ((nx - x) / dt - vx) * Math.min(1, dt * 14)
      vy += ((ny - y) / dt - vy) * Math.min(1, dt * 14)
      x = nx
      y = ny
      s.roll.t = clamp(vx * 0.00042, -0.9, 0.9)
      s.hairY.t = clamp(vy * 0.03, -40, 40)
    } else if (riding) {
      riding.t = Math.min(1, riding.t + dt / riding.length)
      const before = x
      ;[x, y, s.roll.v] = riding.path(riding.t)
      s.roll.t = s.roll.v
      vx = (x - before) / dt
    } else if (climbing) {
      y += (rise - y) * Math.min(1, dt * 13)
      if (speed) x += speed * dt
    } else if (air) {
      vy -= GRAVITY * dt
      y += vy * dt
      x += vx * dt
      peak = Math.max(peak, y)
      if (x < bounds.wallMin || x > bounds.wallMax) {
        x = clamp(x, bounds.wallMin, bounds.wallMax)
        vx *= -0.45
      }
      s.roll.t += spinning * dt
      s.hairY.t = clamp(vy * 0.05, -46, 46)
      s.leafY.v += clamp(-vy * 0.00002, -0.01, 0.01)
      s.tall.t = 1 + clamp(Math.abs(vy) * 0.00007, 0, 0.07)
      if (y <= 0) touchdown()
    } else {
      const out = roaming ? 0 : x < bounds.min - 4 ? 1 : x > bounds.max + 4 ? -1 : 0
      const pace = speed || (Math.abs(s.roll.v) < 0.3 ? out * 520 : 0)
      if (pace) {
        x += pace * dt
        const before = Math.floor(stride)
        stride += dt * 5.4 * Math.max(1, Math.abs(pace) / 300)
        if (Math.floor(stride) !== before) sound.step(before % 2)
        s.hip.v += (Math.sin(stride * Math.PI) * 13 - s.hip.v) * dt * 10
      }
      moving = pace !== 0
    }
    kick *= 1 - Math.min(1, dt * 5)
    if (held || air || climbing || riding) moving = climbing && speed !== 0
    const drift = held || air || riding ? vx : speed
    s.hairX.t = clamp(-drift * 0.12, -52, 52) - s.tilt.v * 130 - s.lean.v * 160
    s.leafX.t = clamp(-drift * 0.0005, -0.2, 0.2) - s.tilt.v * 0.6
    s.bow.t = clamp(-drift * 0.0007, -0.3, 0.3)
    for (const part of all) part.step(dt)
  }
  let moving = false

  const lids = dt => {
    nextBlink -= dt
    if (nextBlink < 0) nextBlink = Math.random() < 0.22 ? 0.26 : between(1.6, 4.4)
    const winking = nextBlink > 0 && nextBlink < 0.13 ? 1 : 0
    const target = Math.max(shut, winking)
    blink += (target - blink) * Math.min(1, dt * (target ? 34 : 20))
  }

  const FIXED = new Set(['think', 'lonely', 'missed', 'shy', 'sad', 'cry', 'climb', 'tumble', 'huff', 'dangle', 'bazooka', 'ride', 'morph', 'lurk'])
  let grinNow = 0
  const update = (elapsed, level) => {
    const dt = Math.min(elapsed, 0.05)
    time += dt
    direct(dt)
    if (look && time < lookUntil && !FIXED.has(name) && !speed && !air) aim(look[0], look[1])
    beat += dt
    if (speaking) s.headY.v += Math.sin(beat * 9) * level * 34 * dt
    for (let left = dt; left > 1e-6; left -= STEP) physics(Math.min(left, STEP))
    lids(dt)
    if (shut) grinNow = mood.rage ? 0 : grin
    const ease = Math.min(1, dt * 5)
    tint = tint.map((value, i) => value + (mood.tint[i] - value) * ease)
    rage += ((mood.rage ?? 0) - rage) * ease
    frown += ((mood.rage || wail ? 1 : 0) - frown) * Math.min(1, dt * 16)

    const lips = !wail && !held && (level > 0.03 || speaking) ? 0.12 + level * 1.05 : s.mouth.v
    const asleep = name === 'lonely' && shut && !wail
    const breathe = Math.sin(time * (asleep ? 1.5 : mood.rage ? 4.2 : 2.5)) * (asleep ? 1.6 : 1)
    const pump = Math.max(0, Math.sin(stride * Math.PI)), drop = Math.max(0, -Math.sin(stride * Math.PI))
    const tall = clamp(s.tall.v, 0.66, 1.24) + breathe * 0.007
    const tremble = mood.rage ? Math.sin(time * 61) * 1.6 : 0
    return {
      x, y, z, gear, kick,
      roll: s.roll.v,
      uniforms: {
        time, tint, rage, frown,
        wind: calm ? 0.4 : 1,
        flare: s.cape.v,
        twirl: riding?.twirl ? Math.cos(smooth(riding.t) * Math.PI * 2 * riding.twirl) : 1,
        turn: [s.turnX.v, s.turnY.v],
        squash: [1 / Math.sqrt(tall), tall],
        head: [s.headX.v + tremble, s.headY.v + breathe * 2.2],
        hair: [s.hairX.v, s.hairY.v],
        leaf: [s.leafX.v, clamp(s.leafY.v, -0.5, 0.6)],
        foot: air ? [-10, -10] : [s.footL.v + (moving ? pump * 30 : 0), s.footR.v + (moving ? drop * 30 : 0)].map(v => Math.min(v, 44)),
        tilt: s.tilt.v,
        lean: s.lean.v + (moving ? Math.sin(stride * Math.PI) * 0.045 : 0),
        roll: [s.roll.v, held ? 330 : 760, held || riding ? 0 : 1],
        hip: s.hip.v,
        breath: breathe * 0.014,
        bow: s.bow.v,
        gaze: [s.gazeX.v, s.gazeY.v],
        blink: clamp(blink, 0, 1),
        grin: grinNow,
        open: clamp(lips, 0, 1.2),
        height: y,
      },
      arms: {
        armL: { x: s.armLX.v, y: s.armLY.v + breathe * 3 - (moving ? pump * 16 : 0), a: s.armLA.v },
        armR: { x: s.armRX.v, y: s.armRY.v + breathe * 3 - (moving ? drop * 16 : 0), a: s.armRA.v },
      },
    }
  }

  const seen = () => {
    lastSeen = time
    if (name === 'lonely') play('reunite')
  }

  return {
    update, play, bounds, seen,
    acts: Object.keys(acts),
    moods: Object.keys(MOODS),
    get name() { return name },
    stop() { act = null; name = ''; rest(); gap = 0.3 },
    talk(on) { speaking = on; if (!on && !act) rest(); gap = 0.3 },
    watch(gx, gy) {
      look = [clamp(gx, -1, 1), clamp(gy, -1, 1)]
      lookUntil = time + 2.5
      seen()
    },
    feel(next) {
      if (MOODS[next].rides) nextRide = time + 9
      else if (mood.rides) nextRide = time + 40
      mood = MOODS[next]
      if (!act) rest()
    },
    grab(gx, gy) {
      lastSeen = time
      held = { x: gx, y: gy }
      air = climbing = false
      vx = vy = 0
      play('dangle')
      air = false
    },
    drag(gx, gy) { if (held) held = { x: gx, y: gy } },
    drop() {
      if (!held) return
      held = null
      const high = y > 180 || Math.hypot(vx, vy) > 2600
      const [push, up] = [clamp(vx * 0.7, -2600, 2600), clamp(vy * 0.7, -2400, 2200)]
      act = null
      name = ''
      rest()
      if (y > 0) fall(up, push)
      if (high && !calm) {
        sound.say('fall')
        name = 'tumble'
        act = crash((Math.sign(push) || 1) * 6)
        wait = 0
      } else gap = 0.6
    },
  }
}
