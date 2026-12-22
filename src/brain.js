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

export const createBrain = ({ calm = false, sound, onLand = () => {} }) => {
  const s = {
    gazeX: spring(420, 34), gazeY: spring(420, 34),
    turnX: spring(90, 15), turnY: spring(90, 15),
    tilt: spring(110, 12), headX: spring(130, 14), headY: spring(130, 14),
    lean: spring(120, 13), hip: spring(150, 13),
    tall: spring(320, 15, 1),
    hairX: spring(60, 6.5), hairY: spring(75, 7.5),
    leafX: spring(95, 6.5), leafY: spring(110, 8),
    bow: spring(80, 6),
    armLX: spring(190, 17), armLY: spring(190, 17), armLA: spring(190, 17),
    armRX: spring(190, 17), armRY: spring(190, 17), armRA: spring(190, 17),
    mouth: spring(900, 48, 0.55),
  }
  const all = Object.values(s)
  const bounds = { min: -200, max: 200 }

  let time = 0
  let x = 0, y = 0, vx = 0, vy = 0
  let air = false
  let speed = 0, goal = 0, stride = 0
  let blink = 0, shut = 0, grin = 0, nextBlink = 1.5
  let look = null, lookUntil = 0
  let lastSeen = 0
  let act = null, name = '', wait = 0, gap = 0.6
  let speaking = false, beat = 0
  let hue = 0, hueGoal = 0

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
    s.tilt.t = s.headX.t = s.headY.t = s.lean.t = s.hip.t = s.leafY.t = 0
    s.tall.t = 1
    s.mouth.t = 0.55
    shut = grin = 0
    speed = 0
  }
  const jump = (power, push = 0) => {
    if (air) return
    air = true
    vy = power
    vx = push
    s.tall.v = 0.86
    s.tall.s = 5
  }
  const airborne = () => air
  const spot = () => between(bounds.min, bounds.max)
  const far = () => {
    const mid = (bounds.min + bounds.max) / 2
    return x > mid ? between(bounds.min, mid) : between(mid, bounds.max)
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
      goal = far()
      const way = Math.sign(goal - x)
      aim(way * 0.9, 0.1)
      s.lean.t = way * 0.035
      yield 0.2
      speed = way * 250
      while (Math.sign(goal - x) === way) yield 0
      speed = 0
      s.lean.t = 0
      s.lean.s = way * 0.5
      yield 0.3
    },
    *hops() {
      const count = 2 + Math.floor(Math.random() * 3)
      const target = far()
      const push = (target - x) / count / 0.48
      aim(Math.sign(push) * 0.8, -0.1)
      for (let i = 0; i < count; i++) {
        s.tall.t = 0.86
        yield 0.12
        s.tall.t = 1
        jump(1250, push)
        sound.hop()
        while (airborne()) yield 0
        yield 0.07
      }
    },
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
      while (airborne()) yield 0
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
        while (airborne()) yield 0
        yield 0.04
      }
    },
    *nap() {
      s.tilt.t = 0.11
      s.headY.t = 14
      s.tall.t = 0.95
      s.leafY.t = -0.2
      s.mouth.t = 0.1
      shut = 1
      grin = 0
      arms([10, 22, 0], [-10, 22, 0])
      for (let i = 0; i < 4; i++) {
        sound.say('snore')
        yield 2.2
      }
      shut = 0
      s.tall.v = 1.05
      sound.say('oh')
      yield 0.5
    },
    *happy() {
      shut = grin = 1
      jump(1020)
      arms([-20, -110, -0.2], [20, -110, 0.2])
      while (airborne()) yield 0
      arms(REST, REST)
      yield 0.35
    },
    *hop() { yield* acts.bounce() },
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
      while (airborne()) yield 0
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
  }

  const lively = bag(calm ? ['look', 'curious', 'look'] : ['look', 'walk', 'hops', 'curious', 'walk', 'dance', 'wave', 'look', 'shake', 'stretch', 'bounce', 'walk'])
  const still = new Set(['look', 'curious', 'listen', 'think', 'nap', 'sad', 'shy', 'purr'])

  const play = next => {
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
      const { value, done } = act.next()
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
    if (gap > 0) return
    if (speaking) {
      aim(between(-0.35, 0.35), between(-0.3, 0.2))
      s.tilt.t = between(-0.08, 0.08)
      const l = Math.random() > 0.5
      arms(l ? [between(-20, 20), between(-70, -20), 0.1] : REST, l ? REST : [between(-20, 20), between(-70, -20), -0.1])
      gap = between(0.45, 0.9)
      return
    }
    if (time - lastSeen > 75 && Math.random() < 0.3) play('nap')
    else play(lively())
  }

  const physics = dt => {
    if (air) {
      vy -= GRAVITY * dt
      y += vy * dt
      x += vx * dt
      s.hairY.t = clamp(vy * 0.05, -46, 46)
      s.leafY.v += clamp(-vy * 0.00002, -0.01, 0.01)
      s.tall.t = 1 + clamp(Math.abs(vy) * 0.00007, 0, 0.07)
      if (y <= 0) {
        const hit = clamp(-vy / 1000, 0.3, 1.3)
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
        onLand(hit)
      }
    } else if (speed) {
      x += speed * dt
      const before = Math.floor(stride)
      stride += dt * 5.4
      if (Math.floor(stride) !== before) sound.step(before % 2)
      s.hip.v += (Math.sin(stride * Math.PI) * 13 - s.hip.v) * dt * 10
    }
    if (x < bounds.min || x > bounds.max) {
      x += (clamp(x, bounds.min, bounds.max) - x) * Math.min(1, dt * 6)
      if (speed && Math.sign(speed) === Math.sign(x - bounds.min)) goal = x
    }
    const drift = air ? vx : speed
    s.hairX.t = clamp(-drift * 0.12, -52, 52) - s.tilt.v * 130 - s.lean.v * 160
    s.leafX.t = clamp(-drift * 0.0005, -0.2, 0.2) - s.tilt.v * 0.6
    s.bow.t = clamp(-drift * 0.0007, -0.3, 0.3)
    for (const part of all) part.step(dt)
  }

  const lids = dt => {
    nextBlink -= dt
    if (nextBlink < 0) nextBlink = Math.random() < 0.22 ? 0.26 : between(1.6, 4.4)
    const winking = nextBlink > 0 && nextBlink < 0.13 ? 1 : 0
    const target = Math.max(shut, winking)
    blink += (target - blink) * Math.min(1, dt * (target ? 34 : 20))
  }

  let grinNow = 0
  const update = (elapsed, level) => {
    const dt = Math.min(elapsed, 0.05)
    time += dt
    direct(dt)
    if (look && time < lookUntil && !['think', 'nap', 'shy', 'sad'].includes(name) && !speed && !air) aim(look[0], look[1])
    beat += dt
    if (speaking) s.headY.v += Math.sin(beat * 9) * level * 34 * dt
    for (let left = dt; left > 0; left -= STEP) physics(Math.min(left, STEP))
    lids(dt)
    if (shut) grinNow = grin
    hue += (hueGoal - hue) * Math.min(1, dt * 5)

    const lips = level > 0.03 || speaking ? 0.12 + level * 1.05 : s.mouth.v
    const airy = name === 'nap' ? 1.6 : 1
    const breathe = Math.sin(time * (name === 'nap' ? 1.5 : 2.5)) * airy
    const lift = Math.max(0, Math.sin(stride * Math.PI)), drop = Math.max(0, -Math.sin(stride * Math.PI))
    const tall = clamp(s.tall.v, 0.68, 1.24) + breathe * 0.007
    return {
      x, y,
      uniforms: {
        time, hue,
        wind: calm ? 0.4 : 1,
        turn: [s.turnX.v, s.turnY.v],
        squash: [1 / Math.sqrt(tall), tall],
        head: [s.headX.v, s.headY.v + breathe * 2.2],
        hair: [s.hairX.v, s.hairY.v],
        leaf: [s.leafX.v, clamp(s.leafY.v, -0.5, 0.6)],
        foot: air ? [-10, -10] : speed ? [lift * 30, drop * 30] : [0, 0],
        tilt: s.tilt.v,
        lean: s.lean.v + (speed ? Math.sin(stride * Math.PI) * 0.045 : 0),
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
        armL: { x: s.armLX.v, y: s.armLY.v + breathe * 3 - (speed ? lift * 16 : 0), a: s.armLA.v },
        armR: { x: s.armRX.v, y: s.armRY.v + breathe * 3 - (speed ? drop * 16 : 0), a: s.armRA.v },
      },
    }
  }

  return {
    update, play, bounds,
    acts: Object.keys(acts),
    get name() { return name },
    stop() { act = null; name = ''; rest(); gap = 0.3 },
    talk(on) { speaking = on; if (!on && !act) rest(); gap = 0.3 },
    watch(gx, gy) {
      look = [clamp(gx, -1, 1), clamp(gy, -1, 1)]
      lookUntil = time + 2.5
      lastSeen = time
      if (name === 'nap') play('surprised')
    },
    touch() { lastSeen = time },
    dye(value) { hueGoal = value },
  }
}
