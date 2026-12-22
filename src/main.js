import '@fontsource-variable/baloo-2'
import './style.css'
import atlas from './pip-atlas.webp'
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

$('#year').textContent = new Date().getFullYear()
if (calm || navigator.connection?.saveData) $('#bg').pause()

const sound = createSound()
const title = $('h1')
const layout = { w: 0, h: 0, scale: 1, ground: 0, home: 0, horizon: 0 }
const floor = z => layout.horizon + (layout.ground - layout.horizon) * z

const ledge = () => {
  if (!title.offsetParent) return null
  const line = document.createRange()
  line.selectNodeContents(title)
  const stage = scene.getBoundingClientRect()
  const boxes = [...line.getClientRects()]
  const top = title.getBoundingClientRect().top - stage.top + parseFloat(getComputedStyle(title).fontSize) * 0.13
  const z = Math.min(0.5, Math.max(0.2, (top - 44) / (1200 * layout.scale)))
  const half = 250 * z * layout.scale
  const right = Math.max(...boxes.map(box => box.right)) - stage.left
  const world = px => (px - layout.home) / layout.scale
  return {
    z,
    wall: world(Math.min(right + half * 0.75, layout.w - half)),
    stand: world(boxes[0].right - stage.left - half * 0.9),
    y: (floor(z) - top) / layout.scale,
  }
}

const nudge = (angle, ms) => calm || title.animate(
  [{ transform: 'none' }, { transform: `rotate(${angle}deg) translateY(3px)` }, { transform: `rotate(${-angle / 2}deg)` }, { transform: 'none' }],
  { duration: ms, easing: 'ease-out' },
)

const mood = () => document.documentElement.dataset.hair
const angry = () => mood() === 'red'
const sweet = () => mood() === 'pink'
const line = (normal, red, pink) => angry() ? red : sweet() ? pink : normal

let pose = null
const spot = (ix, iy) => {
  const size = layout.scale * pose.z
  return [layout.home + pose.x * layout.scale + (ix - 668) * size, floor(pose.z) - pose.y * layout.scale + (iy - 1194) * size, size]
}

const events = {
  tear: () => { tear(500, 700, -1); tear(820, 655, 1) },
  puff: () => { puff(-1); puff(1) },
  zzz: () => spark('zzz', ...spot(900, 330), { dx: 70, dy: -150, ms: 2600, text: 'z' }),
  heart: () => heart(...spot(660, 300), 6),
  grip: () => nudge(0.7, 200),
  top: () => { nudge(1.4, 420); show(line('I made it! Look how high I am!', 'HA! I own this title now!', 'Papa, look! I climbed so high!'), 2600) },
  wobble: () => { nudge(-1.6, 700); show(line('Wait… wait… whoa!', 'Who made this so SLIPPERY?!', 'Papa! Papa, catch me!'), 1600) },
  crash: () => {
    for (let i = 0; i < 5; i++) spark('star', ...spot(668 + i * 90 - 180, 900), { dx: (i - 2) * 46, dy: -90 - Math.random() * 60, ms: 900 })
    show(line('Ouch… I meant to do that.', 'WHAT are you laughing at?!', 'Owie… papa, kiss it better?'), 3200)
  },
  lonely: () => show(line('Hello…? Are you still there?', 'Oh, so now you\'re ignoring me? FINE.', 'Papa…? Where did you go?'), 4200),
  crying: () => show(line('You forgot about me…', 'I\'m not crying! YOU\'RE crying!', 'Papa left me… waaah!'), 8500),
  tired: () => show('So… sleepy…', 2200),
  awake: () => show(line('Mmh… good morning.', 'Ugh. What time is it?', 'I had a dream about you, papa.'), 3500),
  back: () => show(line('You came back!', 'Oh, NOW you show up?!', 'Papa! You came back!'), 3500),
}
const brain = createBrain({ calm, sound, ledge, emit: name => events[name]?.() })
addEventListener('pointerdown', sound.unlock, { capture: true })
addEventListener('keydown', sound.unlock, { capture: true })

const mute = $('#mute')
const setMuted = value => {
  sound.mute(value)
  mute.setAttribute('aria-pressed', String(value))
  $('span', mute).textContent = value ? 'Sound off' : 'Sound on'
  store.set('pip:muted', value)
}
setMuted(store.get('pip:muted', false))
mute.addEventListener('click', () => {
  const value = mute.getAttribute('aria-pressed') !== 'true'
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

let hideAt = 0
const show = (text, hold = 0) => {
  bubbleText.textContent = text
  bubble.classList.add('on')
  hideAt = hold ? performance.now() + hold : Infinity
}

const seat = ({ x, y, z }) => {
  const size = 1200 * layout.scale * z
  const px = layout.home + x * layout.scale
  const py = floor(z) - y * layout.scale
  button.style.transform = `translate(${px - button.offsetWidth / 2}px, ${py - button.offsetHeight}px) scale(${z})`
  if (!bubble.classList.contains('on')) return
  const [bw, bh] = [bubble.offsetWidth, bubble.offsetHeight]
  const lift = Math.max(0, y * layout.scale - 60)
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

const run = puppet => {
  let last = performance.now()
  let visible = true
  let frame = 0
  let size = puppet.resize()
  place(size)
  new ResizeObserver(() => place(size = puppet.resize())).observe(scene)
  const tick = now => {
    pose = brain.update((now - last) / 1000, sound.level())
    last = now
    pose.uniforms.root = [layout.home + pose.x * layout.scale, pose.y / pose.z, layout.scale * pose.z]
    pose.uniforms.ground = floor(pose.z)
    puppet.draw(pose, size)
    seat(pose)
    frame = visible ? requestAnimationFrame(tick) : 0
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
  brain.play('wave')
  show(line('Hi! I\'m Pip. Say something to me!', 'Oh great. It\'s YOU.', 'Papa! You\'re here!'), 6000)
}).catch(error => {
  console.error(error)
  scene.classList.add('flat')
  place([scene.clientWidth, scene.clientHeight])
  show('Hi! I\'m Pip. Say something to me!')
  seat(pose = { x: 0, y: 0, z: 1 })
})

addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
  if (pointerType === 'touch') return
  const box = button.getBoundingClientRect()
  brain.watch((clientX - box.left - box.width / 2) / (innerWidth * 0.32), (clientY - box.top - box.height * 0.4) / (innerHeight * 0.4))
}, { passive: true })
for (const type of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(type, brain.seen, { passive: true })

let leftAt = 0
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leftAt = performance.now()
  else if (leftAt && performance.now() - leftAt > 180_000 && !busy) brain.play('lonely')
})

let pets = store.get('pip:pets', 0)
const count = $('#pets')
const tally = () => { count.textContent = pets === 1 ? 'Petted once' : pets ? `Petted ${pets} times` : 'Not petted yet' }
tally()

let busy = false
const GRUMBLES = bag(['Hands OFF the fluff!', 'Did I say you could touch me?!', 'Do that again. I dare you.', 'I bite, you know.', 'Go pet a cactus!'])
const COOS = bag(['Hehe, papa!', 'More pets, papa, more!', 'Papa has warm hands.', 'I love you, papa!'])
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
  if (!busy) show(line('Waaah! I\'m flying!', 'PUT. ME. DOWN!', 'Wheee! Higher, papa!'), 2600)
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

const EXCUSES = {
  setup: 'I can\'t think yet! Whoever built my home still has to give me an AI key.',
  resting: 'Phew, my thoughts got tangled in my hair. Ask me again in a minute?',
  limit: 'Whoa, so many questions! Let me catch my breath for a minute.',
  offline: 'I can\'t hear you, the internet went quiet. Is your connection okay?',
}
const memory = []
let turn = 0

const perform = async (text, act) => {
  const mine = ++turn
  busy = true
  show(text)
  await sound.speak(text, () => {
    if (mine !== turn) return
    brain.stop()
    if (act) brain.play(act)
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

const ask = async text => {
  const mine = ++turn
  busy = true
  sound.quiet()
  brain.talk(false)
  brain.play('think')
  sound.say('hmm')
  show('Hmm…')
  memory.push({ role: 'user', content: text })
  let reply
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: memory.slice(-12), mood: mood() }),
      signal: AbortSignal.timeout(58_000),
    })
    if (!res.ok) throw new Error(res.status === 429 ? 'limit' : (await res.json().catch(() => ({}))).error)
    reply = await res.json()
  } catch ({ message }) {
    if (mine === turn) {
      memory.pop()
      perform(EXCUSES[message] ?? EXCUSES[navigator.onLine ? 'resting' : 'offline'], 'sad')
    }
    return
  }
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
field.addEventListener('input', () => brain.touch())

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
      show(problem === 'not-allowed' ? 'I need permission to use your microphone. You can type to me too!' : 'I didn\'t catch that. Try again?', 5000)
    }
    label(true)
    ears.start()
  })
}

const fortune = bag([
  'Something small and golden is about to go your way.',
  'The bug is in the last place you will look. Look there first.',
  'A kind message you send today lands harder than you think.',
  'Finish the imperfect thing. I will pet it.',
  'You are one good night of sleep from a great idea.',
  'Someone is quietly proud of you right now.',
  'The next tab you open has the answer. Probably.',
  'Water. Stretch. Then conquer.',
  'Your future self is already saying thank you.',
  'Pineapples do not rush. They arrive sweet.',
  'A tiny risk this week pays off in a big way.',
  'Today is a good day to finish one thing.',
])

$('.asks').addEventListener('click', ({ target }) => {
  const { ask: question, act } = target.dataset
  if (question) ask(question)
  else if (act === 'fortune') perform(fortune(), 'curious')
  else if (act) {
    interrupt()
    brain.play(act)
    show(act === 'dance' ? line('Watch this!', 'One dance. ONE. Then leave me alone.', 'Papa, watch me!') : line('I bet I can climb that!', 'Move. I\'m climbing it.', 'Papa, watch me climb!'), 2600)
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
const REACTIONS = {
  red: ['Hey! Who said you could touch my hair?! Now I\'m FURIOUS!', 'angry'],
  pink: ['Papa, look! My hair is pink! Am I cute?', 'cuddle'],
}
$('.hair').addEventListener('change', ({ target }) => {
  wear(target.value)
  if (REACTIONS[target.value]) perform(...REACTIONS[target.value])
  else {
    interrupt()
    brain.play('shake')
    show('Ooh, new hair!', 2200)
  }
})

const note = $('form.note')
const status = $('[role=status]', note)
note.addEventListener('submit', async event => {
  event.preventDefault()
  const send = $('button', note)
  send.disabled = true
  status.textContent = 'Sending…'
  try {
    const res = await fetch('/', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(new FormData(note)).toString(),
    })
    if (!res.ok) throw new Error(res.status)
    note.reset()
    status.textContent = 'Pip got your note.'
    sound.say('yay')
  } catch {
    status.textContent = 'That didn\'t send. Check your connection and try again.'
  } finally {
    send.disabled = false
  }
})
