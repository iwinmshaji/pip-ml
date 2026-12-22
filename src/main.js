import '@fontsource-variable/baloo-2'
import './style.css'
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
const brain = createBrain({ calm, sound })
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

const layout = { w: 0, h: 0, scale: 1, ground: 0, home: 0 }
const place = ([w, h]) => {
  const wide = w > 860
  layout.w = w
  layout.h = h
  layout.ground = h - form.parentElement.offsetHeight - (wide ? 30 : 20)
  const tall = Math.min(layout.ground - (wide ? 150 : 185), w * (wide ? 0.5 : 0.92), 680)
  layout.scale = tall / 1200
  layout.home = w * (wide ? 0.58 : 0.5)
  const half = 430 * layout.scale
  const left = wide ? Math.max(w * 0.4, half) : half
  const right = w - half - 8
  brain.bounds.min = Math.min(0, (left - layout.home) / layout.scale)
  brain.bounds.max = Math.max(0, (right - layout.home) / layout.scale)
  button.style.width = `${tall * 0.62}px`
  button.style.height = `${tall * 0.92}px`
}

const hearts = $('#hearts')
const heart = (x, y, count = 5) => {
  if (calm) return
  for (let i = 0; i < count; i++) {
    const el = document.createElement('i')
    hearts.append(el)
    const drift = (Math.random() - 0.5) * 150
    el.animate([
      { transform: `translate(${x}px, ${y}px) scale(.2) rotate(45deg)`, opacity: 0 },
      { transform: `translate(${x + drift * 0.5}px, ${y - 60}px) scale(1) rotate(45deg)`, opacity: 1, offset: 0.25 },
      { transform: `translate(${x + drift}px, ${y - 150 - Math.random() * 90}px) scale(.7) rotate(45deg)`, opacity: 0 },
    ], { duration: 1100 + Math.random() * 600, delay: i * 45, easing: 'ease-out', fill: 'both' }).finished.then(() => el.remove())
  }
}

let hideAt = 0
const show = (text, hold = 0) => {
  bubbleText.textContent = text
  bubble.classList.add('on')
  hideAt = hold ? performance.now() + hold : Infinity
}

const seat = ({ x, y }) => {
  const px = layout.home + x * layout.scale
  const py = layout.ground - y * layout.scale
  button.style.transform = `translate(${px - button.offsetWidth / 2}px, ${py - button.offsetHeight}px)`
  if (!bubble.classList.contains('on')) return
  const half = bubble.offsetWidth / 2
  const bx = Math.min(layout.w - half - 12, Math.max(half + 12, px))
  const top = layout.ground - 1200 * layout.scale - bubble.offsetHeight - 6
  bubble.style.transform = `translate(${bx - half}px, ${Math.max(70, top)}px)`
  bubble.style.setProperty('--tail', `${Math.min(half * 2 - 34, Math.max(34, px - bx + half))}px`)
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
    const pose = brain.update((now - last) / 1000, sound.level())
    last = now
    pose.uniforms.root = [layout.home + pose.x * layout.scale, pose.y, layout.scale]
    pose.uniforms.ground = layout.ground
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

createPuppet($('#stage'), '/media/pip-atlas.webp').then(puppet => {
  run(puppet)
  scene.classList.add('awake')
  brain.play('wave')
  show('Hi! I\'m Pip. Say something to me!', 6000)
}).catch(error => {
  console.error(error)
  scene.classList.add('flat')
  place([scene.clientWidth, scene.clientHeight])
  show('Hi! I\'m Pip. Say something to me!')
  seat({ x: 0, y: 0 })
})

addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
  if (pointerType === 'touch') return
  const box = button.getBoundingClientRect()
  brain.watch((clientX - box.left - box.width / 2) / (innerWidth * 0.32), (clientY - box.top - box.height * 0.4) / (innerHeight * 0.4))
}, { passive: true })

let pets = store.get('pip:pets', 0)
const count = $('#pets')
const tally = () => { count.textContent = pets === 1 ? 'Petted once' : pets ? `Petted ${pets} times` : 'Not petted yet' }
tally()

let busy = false
const pet = (x, y) => {
  pets++
  store.set('pip:pets', pets)
  tally()
  heart(x, y)
  if (busy) return
  brain.play('poke')
  sound.say(pets % 5 ? (pets % 2 ? 'squeak' : 'mew') : 'giggle')
}
button.addEventListener('click', ({ detail, clientX, clientY }) => {
  const stage = scene.getBoundingClientRect()
  const box = button.getBoundingClientRect()
  pet((detail ? clientX : box.left + box.width / 2) - stage.left, (detail ? clientY : box.top + box.height / 3) - stage.top)
})

let rubbed = 0
button.addEventListener('pointermove', ({ movementX, movementY, clientX, clientY }) => {
  rubbed += Math.hypot(movementX, movementY)
  if (rubbed < 520 || busy) return
  rubbed = 0
  const stage = scene.getBoundingClientRect()
  heart(clientX - stage.left, clientY - stage.top, 3)
  brain.play('purr')
  sound.say('brr', 0.1)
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
      body: JSON.stringify({ messages: memory.slice(-12) }),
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
  else if (act === 'dance') {
    turn++
    busy = false
    sound.quiet()
    brain.talk(false)
    brain.play('dance')
    show('Watch this!', 3200)
  }
})

const HUES = { grape: 0, berry: 0.95, ocean: -0.8, mint: -1.75 }
const wear = color => {
  document.documentElement.dataset.hair = color
  brain.dye(HUES[color])
  $(`[name=hair][value=${color}]`).checked = true
  store.set('pip:hair', color)
}
const saved = store.get('pip:hair', 'grape')
wear(saved in HUES ? saved : 'grape')
$('.hair').addEventListener('change', ({ target }) => {
  wear(target.value)
  if (busy) return
  brain.play('shake')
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
