import '@fontsource-variable/baloo-2'
import './style.css'
import atlas from './pip-atlas.webp'
import { EXCUSES, FORTUNES, GREETINGS, guiseFor, REACTIONS } from '../shared/lines.js'
import { BAZOOKA, PROPS, ROCKET, RUNAWAYS } from './props.js'
import { bag } from './bag.js'
import { createBrain } from './brain.js'
import { createPuppet } from './puppet.js'
import { createSound } from './sound.js'

const $ = (selector, root = document) => root.querySelector(selector)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

const store = {
  get: (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback } },
  set: (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch {} },
}

const scene = $('.scene')
const button = $('#pip')
const bubble = $('#bubble')
const bubbleText = $('p', bubble)
const form = $('#talk')
const field = $('input', form)
const mic = $('#mic')

const frugal = calm || navigator.connection?.saveData
if (frugal) $('#bg').pause()

const sound = createSound(undefined, () => greet())
const title = $('h1')
title.setAttribute('aria-label', title.textContent)
title.innerHTML = title.textContent.split(' ').map(word =>
  `<span class="word" aria-hidden="true">${[...word].map(letter => `<b>${letter}</b>`).join('')}</span>`).join(' ')
const letters = [...title.querySelectorAll('b')]
let fallen = false
const layout = { w: 0, h: 0, scale: 1, ground: 0, home: 0, horizon: 0 }
const floor = z => layout.horizon + (layout.ground - layout.horizon) * z

const ledge = () => {
  if (fallen || !title.offsetParent) return null
  const stage = scene.getBoundingClientRect()
  const boxes = letters.map(letter => letter.getBoundingClientRect())
  const box = title.getBoundingClientRect()
  const top = box.top - stage.top + parseFloat(getComputedStyle(title).fontSize) * 0.13
  const z = Math.min(0.5, Math.max(0.2, (top - 44) / (1200 * layout.scale)))
  const half = 250 * z * layout.scale
  const right = Math.max(...boxes.map(box => box.right)) - stage.left
  const world = px => (px - layout.home) / layout.scale
  return {
    z,
    wall: world(Math.min(right + half * 0.75, layout.w - half)),
    stand: world(Math.max(...boxes.filter(({ top }) => Math.abs(top - boxes[0].top) < 9).map(({ right }) => right)) - stage.left - half * 0.9),
    y: (floor(z) - top) / layout.scale,
    hit: { x: world(right + half * 0.6), y: (floor(z) - (box.top + box.height / 2 - stage.top)) / layout.scale - 430 * z },
  }
}

const nudge = (angle, ms) => calm || title.animate(
  [{ transform: 'none' }, { transform: `rotate(${angle}deg) translateY(3px)` }, { transform: `rotate(${-angle / 2}deg)` }, { transform: 'none' }],
  { duration: ms, easing: 'ease-out' },
)

const scatter = (stay, force = 1) => {
  const stage = scene.getBoundingClientRect()
  const ground = stage.top + floor(0.62)
  letters.forEach((letter, i) => {
    letter.getAnimations().forEach(motion => motion.cancel())
    if (calm) return stay && letter.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' })
    const box = letter.getBoundingClientRect()
    const dx = (Math.random() - 0.62) * 260 * force
    const up = -(60 + Math.random() * 130) * force
    const spin = (Math.random() - 0.5) * 300 * force
    if (!stay) return letter.animate([
      { transform: 'none', easing: 'cubic-bezier(.1,.8,.4,1)' },
      { transform: `translate(${dx}px, ${up}px) rotate(${spin}deg)`, offset: 0.3, easing: 'ease-in' },
      { transform: `translate(${dx * 1.1}px, 24px) rotate(${spin * 1.3}deg)`, offset: 0.62, easing: 'cubic-bezier(.3,1.5,.5,1)' },
      { transform: 'none' },
    ], { duration: 1500 + i * 45 })
    const drop = ground - box.bottom + box.height * 0.18 + Math.random() * 26
    const rest = stage.left + 20 + ((stage.width > 860 ? Math.min(stage.width * 0.4, 640) : stage.width * 0.92) - 40) * (i + Math.random() * 0.6) / letters.length - box.left
    letter.animate([
      { transform: 'none', easing: 'cubic-bezier(.1,.8,.4,1)' },
      { transform: `translate(${dx}px, ${up}px) rotate(${spin * 0.5}deg)`, offset: 0.24, easing: 'cubic-bezier(.6,0,.9,.6)' },
      { transform: `translate(${rest}px, ${drop}px) rotate(${spin}deg)`, offset: 0.62, easing: 'ease-out' },
      { transform: `translate(${rest * 1.06}px, ${drop - 46}px) rotate(${spin * 1.1}deg)`, offset: 0.76, easing: 'ease-in' },
      { transform: `translate(${rest * 1.1}px, ${drop}px) rotate(${spin * 1.2}deg)` },
    ], { duration: 1500 + Math.random() * 500, fill: 'forwards' })
  })
}
const rebuild = () => {
  if (!fallen) return
  fallen = false
  letters.forEach((letter, i) => {
    const from = getComputedStyle(letter)
    const start = { transform: from.transform, opacity: from.opacity }
    letter.getAnimations().forEach(motion => motion.cancel())
    letter.animate([start, { transform: 'none', opacity: 1 }], { duration: calm ? 1 : 750, delay: calm ? 0 : i * 55, easing: 'cubic-bezier(.3,1.45,.5,1)', fill: 'backwards' })
  })
}

let guise = null
const mood = () => guise ?? document.documentElement.dataset.hair
const angry = () => mood() === 'red'
const sweet = () => mood() === 'pink'
const line = (normal, red, pink) => angry() ? red : sweet() ? pink : normal

let pose = { x: 0, y: 0, z: 1 }
const spot = (ix, iy) => {
  const size = layout.scale * pose.z
  return [layout.home + pose.x * layout.scale + (ix - 668) * size, floor(pose.z) - pose.y * layout.scale + (iy - 1194) * size, size]
}

const explode = (x, y, power) => {
  sound.boom(power)
  if (calm) return
  spark('flash', x, y, 0.45 * power, { dy: 0, ms: 420, grow: 2.6 })
  for (let i = 0; i < 16; i++) {
    const angle = Math.random() * Math.PI * 2
    const reach = (70 + Math.random() * 190) * power
    spark(['fire', 'puff', 'smoke', 'star'][i % 4], x, y, (0.35 + Math.random() * 0.5) * power, { dx: Math.cos(angle) * reach, dy: Math.sin(angle) * reach - 40, ms: 700 + Math.random() * 900, grow: 1.7 })
  }
  scene.animate([0, 9, -8, 6, -4, 2, 0].map((shift, i) => ({ transform: `translate(${shift * power}px, ${(i % 2 ? -5 : 5) * power * (shift ? 1 : 0)}px)` })), { duration: 460 })
}
const bullseye = () => {
  const stage = scene.getBoundingClientRect()
  const box = title.getBoundingClientRect()
  return [box.left + box.width * 0.5 - stage.left, box.top + box.height * 0.5 - stage.top]
}
const barrel = () => {
  const [x, y, size] = spot(640, 830)
  const [tx, ty] = bullseye()
  return { x, y, size, angle: Math.atan2(y - ty, x - tx) }
}
const fire = () => {
  const { x, y, size, angle } = barrel()
  const [tx, ty] = bullseye()
  const [mx, my] = [x - Math.cos(angle) * 480 * size, y - Math.sin(angle) * 480 * size]
  const land = () => {
    rocket.remove()
    explode(tx, ty, 1.5)
    fallen = true
    scatter(true, 1.25)
  }
  const rocket = document.createElement('div')
  rocket.className = 'rocket'
  rocket.innerHTML = ROCKET
  scene.append(rocket)
  if (calm) return land()
  for (let i = 0; i < 5; i++) spark('smoke', x + Math.cos(angle) * 400 * size, y + Math.sin(angle) * 400 * size, 0.5, { dx: 60 + Math.random() * 90, dy: (Math.random() - 0.5) * 80, ms: 900, grow: 2 })
  rocket.animate([
    { transform: `translate(${mx}px, ${my}px) rotate(${angle}rad)` },
    { transform: `translate(${tx}px, ${ty}px) rotate(${angle}rad)` },
  ], { duration: 520, easing: 'cubic-bezier(.5,0,.9,.8)', fill: 'forwards' }).finished.then(land)
}

const events = {
  threat: () => show('Climb it? Oh, I have a BETTER idea.', 1700),
  fire,
  gloat: () => show('HA! Climb THAT! It stays down until you change my hair!', 4200),
  leave: () => show({ vampire: 'My bats are calling me…', xmas: 'Wait here! My reindeer are ready!' }[guise] ?? line('Wait here. I found something!', 'Move it. I\'m going for a drive.', 'Wait here! I have a surprise!'), 1500),
  ride: kind => show({
    bike: line('Vroom vroom! Look, no brakes!', 'OUT OF MY WAY!', 'Look, look, I have a bike!'),
    car: line('Beep beep! I passed my test! Probably!', 'BEEP! MOVE IT, TITLE!', 'Teehee, I\'m driving!'),
    plane: line('This is your captain speaking. Wheee!', 'Prepare for impact, title!', 'Yaaay! I\'m flying!'),
    sleigh: 'Ho ho ho! Santa Pip is coming to town!',
    snowbike: 'Vroom, reindeer, vroom! Presents for everyone!',
    snowcar: 'Beep beep! Merry Christmas! Mind the reindeer!',
    snowplane: 'Flight Santa One is delivering presents. Wheee!',
    bats: 'Mwa ha ha! Fly, my little bats, fly!',
  }[kind], 2600),
  wreck: () => {
    const [x, y, size] = spot(420, 760)
    explode(x, y, 1)
    if (guise) burst(x, y, guise === 'xmas' ? ['gift', 'flake', 'gift', 'star'] : ['bat', 'petal', 'bat'], 18)
    if (guise === 'xmas') runaway(x, y, size)
    if (!fallen) scatter(false)
    if (!guise) for (let i = 0; i < 3; i++) spark('tyre', x, y, 0.5, { dx: 90 + i * 110, dy: 170 - i * 60, ms: 1200, turn: 720, ease: 'cubic-bezier(.3,-.6,.7,1)' })
  },
  trail: i => {
    const [x, y] = spot(1150, 900)
    if (guise === 'xmas') {
      spark(i % 2 ? 'star' : 'flake', x, y, 0.35, { dx: 60, dy: 70 + Math.random() * 60, ms: 1300, grow: 0.5 })
      if (i % 5 === 2) {
        spark('gift', x, y, 0.55, { dx: 20, dy: 330, ms: 1700, turn: 25, ease: 'cubic-bezier(.4,0,.9,.7)' })
        sound.bells()
      }
    } else if (guise === 'vampire') {
      spark(i % 3 ? 'petal' : 'bat', x, y, 0.4, { dx: 90, dy: (Math.random() - 0.5) * 160, ms: 1200 })
      if (i % 4 === 0) sound.flap()
    }
  },
  boo: () => { if (!busy) show('BOO! Hehe, got you!', 2200); burst(...spot(660, 600), ['bat', 'petal'], 8) },
  jolly: () => { if (!busy) show('Ho ho ho!', 2000); burst(...spot(660, 300), ['flake', 'star'], 10) },
  tear: () => { tear(500, 700, -1); tear(820, 655, 1) },
  puff: () => { puff(-1); puff(1) },
  zzz: () => spark('zzz', ...spot(900, 330), { dx: 70, dy: -150, ms: 2600, text: 'z' }),
  heart: () => heart(...spot(660, 300), 6),
  grip: () => nudge(0.7, 200),
  top: () => { nudge(1.4, 420); show(line('I made it! Look how high I am!', 'HA! I own this title now!', 'Look at me! I climbed so high!'), 2600) },
  wobble: () => { nudge(-1.6, 700); show(line('Wait… wait… whoa!', 'Who made this so SLIPPERY?!', 'Eek! Catch me, catch me!'), 1600) },
  crash: () => {
    for (let i = 0; i < 5; i++) spark('star', ...spot(668 + i * 90 - 180, 900), { dx: (i - 2) * 46, dy: -90 - Math.random() * 60, ms: 900 })
    show(line('Ouch… I meant to do that.', 'WHAT are you laughing at?!', 'Owie… can I have a bandage?'), 3200)
  },
  lonely: () => show(line('Hello…? Are you still there?', 'Oh, so now you\'re ignoring me? FINE.', 'Hey…? Where did you go?'), 4200),
  crying: () => show(line('You forgot about me…', 'I\'m not crying! YOU\'RE crying!', 'You left me all alone… waaah!'), 8500),
  tired: () => show('So… sleepy…', 2200),
  awake: () => show(line('Mmh… good morning.', 'Ugh. What time is it?', 'I dreamed that papa Iwin hugged me.'), 3500),
  back: () => show(line('You came back!', 'Oh, NOW you show up?!', 'Yay! You came back!'), 3500),
}
const brain = createBrain({ calm, sound, ledge, emit: (name, detail) => events[name]?.(detail) })
let wasSilent = false
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { wasSilent = !sound.ready() }, { capture: true })
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, sound.unlock, { capture: true })

const mute = $('#mute')
const setMuted = value => {
  sound.mute(value)
  mute.setAttribute('aria-pressed', String(value))
  $('span', mute).textContent = value ? 'Sound off' : 'Sound on'
}
mute.addEventListener('click', () => {
  const value = mute.getAttribute('aria-pressed') !== 'true'
  if (value && wasSilent) return
  if (value) sound.quiet()
  setMuted(value)
  if (!value) sound.say('hello')
})

const place = ([w, h]) => {
  const wide = w > 860
  layout.w = w
  layout.h = h
  layout.ground = h - form.parentElement.offsetHeight - (wide ? 30 : 20)
  const tall = Math.min(layout.ground - (wide ? 150 : 185), w * (wide ? 0.5 : 0.92), 680)
  layout.scale = tall / 1200
  layout.home = w * (wide ? 0.58 : 0.5)
  layout.horizon = Math.min(layout.ground, h * 0.7)
  const half = 430 * layout.scale
  const left = wide ? Math.max(w * 0.4, half) : half
  const right = w - half - 8
  brain.bounds.min = Math.min(0, (left - layout.home) / layout.scale)
  brain.bounds.max = Math.max(0, (right - layout.home) / layout.scale)
  brain.bounds.wallMin = (half * 0.6 - layout.home) / layout.scale
  brain.bounds.wallMax = (w - half * 0.6 - layout.home) / layout.scale
  button.style.width = `${tall * 0.62}px`
  button.style.height = `${tall * 0.92}px`
}

const sparks = $('#sparks')
const spark = (kind, x, y, size, { dx = 0, dy = -120, ms = 1100, delay = 0, text = '', grow = 1, turn = 0, ease = 'ease-out' } = {}) => {
  if (calm) return
  const el = document.createElement('i')
  el.className = kind
  el.textContent = text
  sparks.append(el)
  const k = Math.max(0.35, size / 0.45)
  el.animate([
    { transform: `translate(${x}px, ${y}px) scale(${k * 0.3}) rotate(${turn}deg)`, opacity: 0 },
    { transform: `translate(${x + dx * 0.35 * k}px, ${y + dy * 0.35 * k}px) scale(${k}) rotate(${turn}deg)`, opacity: 1, offset: 0.25 },
    { transform: `translate(${x + dx * k}px, ${y + dy * k}px) scale(${k * grow}) rotate(${turn}deg)`, opacity: 0 },
  ], { duration: ms, delay, easing: ease, fill: 'both' }).finished.then(() => el.remove())
}
const heart = (x, y, size, count = 5) => {
  for (let i = 0; i < count; i++) spark('heart', x, y, Math.max(size, 0.4), { dx: (Math.random() - 0.5) * 150, dy: -130 - Math.random() * 90, ms: 1100 + Math.random() * 600, delay: i * 45, grow: 0.7, turn: 45 })
}
const tear = (ix, iy, way) => spark('tear', ...spot(ix + (Math.random() - 0.5) * 60, iy), { dx: way * (14 + Math.random() * 46), dy: 150 + Math.random() * 60, ms: 900, turn: 45, ease: 'ease-in' })
const puff = way => spark('puff', ...spot(660 + way * 250, 300), { dx: way * 85, dy: -60, ms: 850, grow: 1.9 })

const burst = (x, y, kinds, count) => {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5
    const reach = 130 + Math.random() * 230
    spark(kinds[i % kinds.length], x, y, 0.4 + Math.random() * 0.35, { dx: Math.cos(angle) * reach, dy: Math.sin(angle) * reach - 50, ms: 1300 + Math.random() * 1100 })
  }
}
const runaway = (x, y, size) => {
  if (calm) return
  const deer = document.createElement('div')
  deer.className = 'runaways'
  deer.innerHTML = RUNAWAYS
  scene.append(deer)
  const at = (px, py, turn) => ({ transform: `translate(${px}px, ${py}px) scale(${size}) rotate(${turn}deg)` })
  deer.animate([at(x - 1100 * size, y - 300 * size, 0), at(-1500 * size, -900 * size, 16)], { duration: 2600, easing: 'ease-in' }).finished.then(() => deer.remove())
}

let hideAt = 0
const show = (text, hold = 0) => {
  bubbleText.textContent = text
  bubble.classList.add('on')
  hideAt = hold ? performance.now() + hold : Infinity
}

const gear = $('#gear')
gear.innerHTML = PROPS
const gun = $('#gun')
gun.innerHTML = BAZOOKA
const equip = ({ x, y, z, roll, gear: kind, kick }) => {
  if (gear.dataset.kind !== (kind ?? '')) {
    gear.dataset.kind = kind ?? ''
    for (const art of gear.children) art.classList.toggle('now', art.classList[0] === kind)
  }
  gun.classList.toggle('out', kind === 'bazooka')
  if (kind === 'bazooka') {
    const { x: bx, y: by, size, angle } = barrel()
    gun.style.transform = `translate(${bx}px, ${by}px) scale(${size}) rotate(${angle}rad) translateX(${kick * 130}px)`
  } else if (kind) {
    const size = layout.scale * z
    gear.style.transform = `translate(${layout.home + x * layout.scale - 8 * size}px, ${floor(z) - y * layout.scale - 434 * size}px) rotate(${roll}rad) scale(${size}) translate(-660px, -760px)`
  }
}

const seat = ({ x, y, z }) => {
  const size = 1200 * layout.scale * z
  const px = layout.home + x * layout.scale
  const py = floor(z) - y * layout.scale
  button.style.transform = `translate(${px - button.offsetWidth / 2}px, ${py - button.offsetHeight}px) scale(${z})`
  if (!bubble.classList.contains('on')) return
  const [bw, bh] = [bubble.offsetWidth, bubble.offsetHeight]
  const lift = Math.max(0, y * layout.scale - (z < 0.9 ? 0 : 60))
  const top = floor(z) - lift - size - bh - 6
  const beside = top < 64 && layout.w > 560
  const right = px + size * 0.4 + bw + 24 < layout.w
  const bx = beside ? (right ? px + size * 0.4 + 12 : px - size * 0.4 - bw - 12) : Math.min(layout.w - bw - 12, Math.max(12, px - bw / 2))
  const under = !beside && top < 64 && z < 0.6
  const by = beside ? Math.max(72, floor(z) - lift - size * 0.8) : under ? floor(z) - lift + 24 : Math.max(70, top)
  bubble.classList.toggle('beside', beside || under)
  bubble.style.transform = `translate(${bx}px, ${by}px)`
  bubble.style.setProperty('--tail', `${Math.min(bw - 34, Math.max(34, px - bx))}px`)
  if (performance.now() > hideAt) bubble.classList.remove('on')
}

const GUISE_LASTS = 110
let doll = null, clock = 0, guiseEnds = 0, planned = 'xmas', due = 240, changing = null
const backdrops = {}
const pause = ms => new Promise(done => setTimeout(done, ms))

const backdrop = name => {
  if (backdrops[name]) return backdrops[name]
  const video = backdrops[name] = document.createElement('video')
  Object.assign(video, { className: 'backdrop', muted: true, loop: true, playsInline: true, preload: frugal ? 'none' : 'auto', poster: `/media/${name}.jpg`, src: `/media/${name}.mp4` })
  video.setAttribute('aria-hidden', 'true')
  $('#bg').after(video)
  return video
}
const prepare = name => {
  const video = backdrop(name)
  const ready = frugal || video.readyState > 2 ? null : Promise.race([new Promise(done => video.addEventListener('canplay', done, { once: true })), pause(3000)])
  return Promise.all([doll.load(name), ready])
}

const unveil = (from, to) => {
  const [x, y] = spot(660, 700)
  const [seed, full] = [`circle(0px at ${x}px ${y}px)`, `circle(${Math.hypot(layout.w, layout.h) * 1.1}px at ${x}px ${y}px)`]
  const [old, next] = [from && backdrops[from], to && backdrop(to)]
  if (old) old.style.zIndex = -2
  const [mover, frames] = next ? [next, [seed, full]] : [old, [full, seed]]
  if (next) Object.assign(next.style, { zIndex: -1, visibility: 'visible' })
  if (!frugal) (next ?? $('#bg')).play().catch(() => {})
  mover.animate({ clipPath: frames }, { duration: calm ? 1 : 950, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' }).finished.then(motion => {
    if (guise !== to) return
    if (old) {
      old.style.visibility = 'hidden'
      old.pause()
    }
    if (to) $('#bg').pause()
    motion.cancel()
  }, () => {})
}

const lightning = () => {
  if (calm) return
  const bolt = document.createElement('div')
  bolt.className = 'bolt'
  scene.append(bolt)
  bolt.animate({ opacity: [0, 0.75, 0.1, 0.5, 0], offset: [0, 0.08, 0.3, 0.42, 1] }, { duration: 1000 }).finished.then(() => bolt.remove())
}

const transform = next => {
  const from = guise
  guise = next
  document.documentElement.dataset.guise = next ?? ''
  doll.wear(next)
  brain.feel(mood())
  sound.feel(mood())
  sound.ambience(next)
  unveil(from, next)
  guiseEnds = clock + GUISE_LASTS
  if (next) due = Math.max(due, guiseEnds + 10)
  const [x, y] = spot(660, 700)
  if (fallen) rebuild()
  else scatter(false, 0.7)
  if (next === 'vampire') {
    lightning()
    spark('shade', x, y, 0.5, { dy: 0, ms: 900, grow: 2.4 })
    burst(x, y, ['bat', 'bat', 'petal'], 26)
    sound.say('cackle')
  } else {
    spark('glow', x, y, 0.5, { dy: 0, ms: 900, grow: 2.6 })
    burst(x, y, next ? ['flake', 'star', 'gift', 'flake'] : ['star', 'heart', 'puff'], next ? 28 : 12)
    if (next) sound.say('hoho')
  }
}

const become = async next => {
  await changing
  if (!doll || guise === next) return
  changing = (async () => {
    try {
      if (next) await prepare(next)
      brain.play('morph')
      sound.morph(next)
      if (!busy) show({ vampire: 'Uh oh… I feel… strange…', xmas: 'Ooh! Do you hear bells?' }[next] ?? 'Whoa, I\'m me again!', 2600)
      await pause(1150)
      transform(next)
      await pause(1250)
    } catch (error) {
      console.warn('Costume missing:', error.message)
    }
  })()
  await changing
  changing = null
}
const announce = name => { if (guise === name && !busy && !press) perform(...REACTIONS[name]) }

const calendar = seconds => {
  clock += seconds
  if (guise && Math.random() < seconds * (guise === 'xmas' ? 2.2 : 0.7)) {
    if (guise === 'xmas') spark('flake', Math.random() * layout.w, -20, 0.3 + Math.random() * 0.25, { dx: (Math.random() - 0.5) * 200, dy: layout.h * 1.1, ms: 6000 + Math.random() * 3000, ease: 'linear' })
    else spark('bat', layout.w * Math.random(), layout.h * (0.1 + Math.random() * 0.4), 0.3 + Math.random() * 0.3, { dx: (Math.random() - 0.5) * layout.w, dy: -120 + Math.random() * 160, ms: 4200, ease: 'ease-in-out' })
  }
  if (busy || press || changing || brain.name) return
  if (guise) return clock > guiseEnds && become(null)
  if (clock > due - 40 && !backdrops[planned]) prepare(planned).catch(() => {})
  if (clock < due) return
  const next = planned
  planned = next === 'xmas' ? 'vampire' : 'xmas'
  become(next).then(() => announce(next))
  due = clock + (next === 'xmas' ? 120 : 350)
}

const run = puppet => {
  doll = puppet
  let last = performance.now()
  let visible = true
  let frame = 0
  let size = puppet.resize()
  place(size)
  new ResizeObserver(() => place(size = puppet.resize())).observe(scene)
  const tick = now => {
    frame = visible ? requestAnimationFrame(tick) : 0
    pose = brain.update((now - last) / 1000, sound.level())
    calendar(Math.min((now - last) / 1000, 1))
    last = now
    pose.uniforms.root = [layout.home + pose.x * layout.scale, pose.y / pose.z, layout.scale * pose.z]
    pose.uniforms.ground = floor(pose.z)
    puppet.draw(pose, size)
    equip(pose)
    seat(pose)
  }
  frame = requestAnimationFrame(tick)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible && !frame) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }).observe(scene)
}

createPuppet($('#stage'), atlas).then(puppet => {
  run(puppet)
  scene.classList.add('awake')
  brain.play(location.hash === '#ride' ? 'ride' : 'wave')
  show(line('Hi! I\'m Pip. Tap anywhere to hear me!', 'Oh great. It\'s YOU. Tap if you dare to hear me.', 'Yay! You\'re here! Tap anywhere to hear me!'), 6000)
  sound.unlock()
  const wish = location.hash.slice(1)
  if (wish in GREETINGS && guiseFor(wish)) become(wish).then(() => announce(wish))
}).catch(error => {
  console.error(error)
  scene.classList.add('flat')
  place([scene.clientWidth, scene.clientHeight])
  show('Hi! I\'m Pip. Say something to me!')
  seat(pose = { x: 0, y: 0, z: 1 })
})

let cursor = [0, 0]
addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
  if (pointerType === 'touch' || Math.hypot(clientX - cursor[0], clientY - cursor[1]) < 4) return
  cursor = [clientX, clientY]
  const box = button.getBoundingClientRect()
  brain.watch((clientX - box.left - box.width / 2) / (innerWidth * 0.32), (clientY - box.top - box.height * 0.4) / (innerHeight * 0.4))
}, { passive: true })
for (const type of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(type, brain.seen, { passive: true })

let leftAt = 0
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leftAt = performance.now()
  else if (leftAt && performance.now() - leftAt > 240_000 && !busy) brain.play('missed')
})

let pets = store.get('pip:pets', 0)
const count = $('#pets')
const tally = () => { count.textContent = pets === 1 ? 'Petted once' : pets ? `Petted ${pets} times` : 'Not petted yet' }
tally()

let busy = false
const GRUMBLES = bag(['Hands OFF the fluff!', 'Did I say you could touch me?!', 'Do that again. I dare you.', 'I bite, you know.', 'Go pet a cactus!'])
const COOS = bag(['Hehe, that tickles!', 'More pets, more, more!', 'Your hands are so warm.', 'You\'re my favourite person!'])
const pet = (x, y) => {
  pets++
  store.set('pip:pets', pets)
  tally()
  if (!angry()) heart(x, y, 0.45)
  if (busy) return
  brain.play('poke')
  if (angry()) show(GRUMBLES(), 2400)
  else {
    if (sweet()) show(COOS(), 2400)
    sound.say(pets % 5 ? (pets % 2 ? 'squeak' : 'mew') : 'giggle')
  }
}

const inScene = ({ clientX, clientY }) => {
  const stage = scene.getBoundingClientRect()
  return [clientX - stage.left, clientY - stage.top]
}
const toWorld = event => {
  const [px, py] = inScene(event)
  return [(px - layout.home) / layout.scale, (layout.ground - py) / layout.scale]
}
let press = null, dragged = false
button.addEventListener('pointerdown', event => {
  if (event.button) return
  press = event
  dragged = false
})
button.addEventListener('pointermove', event => {
  if (!press || event.pointerId !== press.pointerId) return
  if (dragged) return brain.drag(...toWorld(event))
  if (Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) < 9) return
  dragged = true
  button.setPointerCapture(event.pointerId)
  button.classList.add('lifted')
  brain.grab(...toWorld(event))
  sound.say(sweet() ? 'whee' : angry() ? 'grr' : 'oh')
  if (!busy) show(line('Waaah! I\'m flying!', 'PUT. ME. DOWN!', 'Wheee! Higher, higher!'), 2600)
})
const release = () => {
  if (press && dragged) {
    button.classList.remove('lifted')
    brain.drop()
  }
  press = null
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, release)
addEventListener('blur', release)

button.addEventListener('click', event => {
  if (dragged && event.detail) return
  dragged = false
  pet(...(event.detail ? inScene(event) : spot(660, 500)))
})

let rubbed = 0
button.addEventListener('pointermove', event => {
  if (event.buttons) return
  rubbed += Math.hypot(event.movementX, event.movementY)
  if (rubbed < 520 || busy) return
  rubbed = 0
  if (!angry()) heart(...inScene(event), 0.45, 3)
  brain.play('purr')
  if (!angry()) sound.say('brr', 0.1)
})
button.addEventListener('pointerleave', () => { rubbed = 0 })

const memory = []
let turn = 0

const perform = async (text, act = 'curious') => {
  const mine = ++turn
  busy = true
  let shown = false
  const reveal = () => {
    if (shown || mine !== turn) return
    shown = true
    show(text)
  }
  if (!bubble.classList.contains('on')) show('…')
  const patience = setTimeout(reveal, 4000)
  await sound.speak(text, act, () => {
    if (mine !== turn) return
    clearTimeout(patience)
    reveal()
    brain.stop()
    brain.play(act)
    brain.talk(true)
  })
  if (mine !== turn) return
  brain.talk(false)
  busy = false
  hideAt = performance.now() + 3500
}

const interrupt = () => {
  turn++
  busy = false
  sound.quiet()
  brain.talk(false)
}

const greet = () => {
  if (busy || press) return
  sound.say('hello')
  perform(GREETINGS[mood()], 'wave')
}

const ask = async text => {
  const mine = ++turn
  busy = true
  sound.quiet()
  brain.talk(false)
  const wish = guiseFor(text, guise)
  const shift = wish !== undefined && wish !== guise ? become(wish) : null
  if (!shift) {
    brain.play('think')
    sound.say('hmm')
    if (wish) guiseEnds = clock + GUISE_LASTS
  }
  show(shift ? 'Ooh…!' : 'Hmm…')
  memory.push({ role: 'user', content: text })
  let reply
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: memory.slice(-12), mood: wish === undefined ? mood() : wish ?? document.documentElement.dataset.hair }),
      signal: AbortSignal.timeout(58_000),
    })
    if (!res.ok) throw new Error(res.status === 429 ? 'limit' : (await res.json().catch(() => ({}))).error)
    reply = await res.json()
  } catch ({ message }) {
    await shift
    if (mine === turn) {
      memory.pop()
      if (shift && wish && message !== 'limit') return perform(...REACTIONS[wish])
      perform(EXCUSES[message] ?? EXCUSES[navigator.onLine ? 'resting' : 'offline'], 'sad')
    }
    return
  }
  await shift
  if (mine !== turn) return
  memory.push({ role: 'assistant', content: reply.say })
  perform(reply.say, reply.act)
}

form.addEventListener('submit', event => {
  event.preventDefault()
  const text = field.value.trim()
  if (!text) return field.focus()
  field.value = ''
  ask(text)
})
field.addEventListener('input', brain.seen)

const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition
if (Recognition) {
  mic.hidden = false
  let ears = null
  const label = on => {
    mic.setAttribute('aria-pressed', String(on))
    mic.setAttribute('aria-label', on ? 'Stop listening' : 'Talk to Pip')
    field.placeholder = on ? 'I\'m listening…' : field.dataset.hint
  }
  mic.addEventListener('click', () => {
    if (ears) return ears.stop()
    turn++
    busy = true
    sound.quiet()
    brain.talk(false)
    brain.play('listen')
    show('I\'m listening!')
    let heard = '', problem = ''
    ears = new Recognition()
    ears.lang = navigator.language
    ears.interimResults = true
    ears.onresult = ({ results }) => { field.value = heard = [...results].map(([best]) => best.transcript).join('') }
    ears.onerror = ({ error }) => { problem = error }
    ears.onend = () => {
      ears = null
      label(false)
      busy = false
      field.value = ''
      if (heard.trim()) return ask(heard.trim().slice(0, 500))
      brain.play('curious')
      show(problem === 'service-not-allowed' ? 'This browser won\'t let me listen. Open me in Chrome, or type to me!' : problem === 'not-allowed' ? 'I need permission to use your microphone. You can type to me too!' : 'I didn\'t catch that. Try again?', 5000)
    }
    label(true)
    ears.start()
  })
}

const fortune = bag(FORTUNES)

$('.asks').addEventListener('click', ({ target }) => {
  const { ask: question, act } = target.dataset
  if (question) ask(question)
  else if (act === 'fortune') {
    show('Let me see…')
    brain.play('think')
    perform(fortune(), 'curious')
  }
  else if (act) {
    interrupt()
    if (act === 'climb' && fallen) {
      brain.play('huff')
      return show(line('Climb what? The title is in pieces!', 'Climb WHAT? I blew it up, remember?', 'Aww, it\'s broken…'), 3200)
    }
    if (act === 'climb' && angry()) {
      brain.play('bazooka')
      return bubble.classList.remove('on')
    }
    brain.play(act)
    show(act === 'dance' ? line('Watch this!', 'One dance. ONE. Then leave me alone.', 'Watch me, watch me!') : line('I bet I can climb that!', 'Move. I\'m climbing it.', 'Watch me climb, okay?'), 2600)
  }
})

const wear = color => {
  document.documentElement.dataset.hair = color
  brain.feel(color)
  sound.feel(color)
  $(`[name=hair][value=${color}]`).checked = true
  store.set('pip:hair', color)
}
const saved = store.get('pip:hair', 'grape')
wear(brain.moods.includes(saved) ? saved : 'grape')
$('.hair').addEventListener('change', async ({ target }) => {
  await changing
  if (guise) transform(null)
  wear(target.value)
  rebuild()
  show('…')
  brain.play('shake')
  perform(...REACTIONS[target.value])
})
