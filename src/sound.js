import { CANNED } from '../shared/lines.js'

const VOWELS = {
  a: [1150, 1900], i: [480, 3500], u: [520, 1350], o: [700, 1250], e: [720, 2900],
}

const RIDES = {
  bike: { notes: [62, 93], chop: 23, cutoff: 900, hiss: 0.02 },
  car: { notes: [78, 117, 157], chop: 46, cutoff: 620, hiss: 0.015 },
  plane: { notes: [104, 157], chop: 34, cutoff: 1300, hiss: 0.05 },
}

const LINES = {
  hello: [[620, 980, 'u', 'i', 0.17], [760, 1120, 'i', 'a', 0.24]],
  yay: [[560, 1180, 'i', 'e', 0.36]],
  ask: [[520, 860, 'u', 'o', 0.32]],
  oh: [[900, 640, 'o', 'u', 0.2]],
  squeak: [[820, 1320, 'u', 'i', 0.13]],
  giggle: [[1040, 940, 'i', 'e', 0.07], [980, 880, 'i', 'e', 0.07], [930, 830, 'i', 'e', 0.07], [880, 760, 'i', 'e', 0.11]],
  yawn: [[480, 700, 'u', 'a', 0.5], [700, 360, 'a', 'u', 0.62]],
  brr: [[660, 720, 'u', 'u', 0.42, 30]],
  hmm: [[430, 520, 'u', 'u', 0.34]],
  sob: [[640, 500, 'a', 'u', 0.2, 11], [560, 400, 'a', 'u', 0.3, 11]],
  grr: [[250, 215, 'o', 'a', 0.55, 34]],
  hmph: [[470, 300, 'u', 'o', 0.2]],
  hup: [[520, 740, 'u', 'a', 0.13]],
  oof: [[560, 260, 'o', 'u', 0.24]],
  fall: [[1150, 480, 'i', 'a', 0.62, 9]],
  whee: [[640, 1250, 'u', 'i', 0.42]],
  mew: [[700, 960, 'i', 'a', 0.16], [960, 620, 'a', 'u', 0.22]],
}

const TUNE = [0, 4, 7, 9, 7, 4, 2, 7, 9, 12, 9, 7]

const CAST = {
  grape: ['ana', 'emma', 'ava', 'aria', 'jenny', 'samantha'],
  ocean: ['ava', 'sonia', 'jenny', 'libby', 'emma', 'samantha'],
  pink: ['ana', 'maisie', 'emma', 'jenny', 'samantha'],
  red: ['aria', 'michelle', 'jenny', 'ava', 'samantha'],
}

const NATURAL = /natural|neural|premium|enhanced|siri/i
const MALE = /\b(male|david|mark|guy|ravi|prabhat|madhur|midhun|daniel|george|james|ryan|brian|andrew|christopher|eric|roger|steffan|alex|fred|rishi|liam)\b/i
const SCRIPTS = [[/[\u0D00-\u0D7F]/, 'ml'], [/[\u0900-\u097F]/, 'hi'], [/[\u0B80-\u0BFF]/, 'ta'], [/[\u0C00-\u0C7F]/, 'te'], [/[\u0C80-\u0CFF]/, 'kn'], [/[\u3040-\u30FF]/, 'ja'], [/[\u0600-\u06FF]/, 'ar']]

const MOODS = {
  red: { key: 1, rate: 1.24, pitch: 1.5, pace: 1.16 },
  ocean: { key: 0.9, rate: 1.12, pitch: 1.2, pace: 0.92 },
  pink: { key: 1.2, rate: 1.28, pitch: 1.75, pace: 1 },
}
const EVEN = { key: 1, rate: 1.22, pitch: 1.45, pace: 1.04 }

export const createSound = (Context = window.AudioContext, onWake = () => {}) => {
  let ctx, master, voice, meter, samples, noise
  let muted = false
  let mood = 'grape', tone = EVEN
  let waking = null, awake = false
  let source = null, finish = null, faking = false, turn = 0

  const unlock = () => {
    if (!ctx) {
      ctx = new Context()
      master = ctx.createGain()
      master.gain.value = muted ? 0 : 1
      const limiter = ctx.createDynamicsCompressor()
      master.connect(limiter).connect(ctx.destination)
      voice = ctx.createGain()
      meter = ctx.createAnalyser()
      meter.fftSize = 512
      samples = new Float32Array(meter.fftSize)
      voice.connect(meter).connect(master)
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (ready()) return woke()
    waking = ctx.resume().then(woke, () => {})
  }
  const woke = () => {
    if (awake || !ready()) return
    awake = true
    onWake()
  }
  const ready = () => ctx?.state === 'running'

  const env = (at, length, peak, attack = 0.02) => {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(peak, at + attack)
    gain.gain.setValueAtTime(peak, at + Math.max(attack, length * 0.55))
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    return gain
  }

  const hiss = (at, length, peak, type, frequency, out = master) => {
    const src = ctx.createBufferSource()
    src.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    src.connect(filter).connect(env(at, length, peak, 0.008)).connect(out)
    src.start(at, Math.random() * 0.4, length + 0.05)
    return filter
  }

  const syllable = (at, [from, to, open, close, length, flutter = 7], volume, key, into = voice) => {
    const out = env(at, length, volume, 0.022)
    out.connect(into)
    const reed = ctx.createOscillator()
    const body = ctx.createOscillator()
    reed.type = 'sawtooth'
    body.type = 'sine'
    const wobble = ctx.createOscillator()
    const depth = ctx.createGain()
    wobble.frequency.value = flutter
    depth.gain.value = flutter > 20 ? 90 : 14
    wobble.connect(depth)
    for (const osc of [reed, body]) {
      depth.connect(osc.frequency)
      osc.frequency.setValueAtTime(from * key, at)
      osc.frequency.exponentialRampToValueAtTime(to * key, at + length * 0.6)
      osc.frequency.exponentialRampToValueAtTime(to * key * 0.94, at + length)
    }
    const warm = ctx.createGain()
    warm.gain.value = 0.55
    body.connect(warm).connect(out)
    VOWELS[open].forEach((f, i) => {
      const formant = ctx.createBiquadFilter()
      formant.type = 'bandpass'
      formant.Q.value = i ? 7 : 4
      formant.frequency.setValueAtTime(f, at)
      formant.frequency.linearRampToValueAtTime(VOWELS[close][i], at + length * 0.7)
      const gain = ctx.createGain()
      gain.gain.value = i ? 0.45 : 0.9
      reed.connect(formant).connect(gain).connect(out)
    })
    for (const osc of [reed, body, wobble]) {
      osc.start(at)
      osc.stop(at + length + 0.03)
    }
  }

  const say = (line, volume = 0.16) => {
    if (!ready() || source || faking || chatter) return
    if (line === 'snore') {
      hiss(ctx.currentTime, 0.9, 0.05, 'lowpass', 520, voice)
      hiss(ctx.currentTime + 1.1, 0.7, 0.03, 'bandpass', 1500, voice)
      return
    }
    const key = (0.94 + Math.random() * 0.14) * tone.key
    let at = ctx.currentTime + 0.01
    for (const part of LINES[line]) {
      syllable(at, part, volume, key)
      at += part[4] * 0.92
    }
  }

  const blip = (from, to, length, peak, type = 'sine') => {
    if (!ready()) return
    const at = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(from, at)
    osc.frequency.exponentialRampToValueAtTime(to, at + length)
    osc.connect(env(at, length, peak, 0.008)).connect(master)
    osc.start(at)
    osc.stop(at + length + 0.02)
  }

  const quiet = () => {
    turn++
    window.speechSynthesis?.cancel()
    source?.stop()
    source = null
    faking = false
    chatter?.disconnect()
    chatter = null
    finish?.()
    finish = null
  }

  const pretend = seconds => new Promise(done => {
    faking = true
    const timer = setTimeout(() => { faking = false; done() }, seconds * 1000)
    finish = () => { clearTimeout(timer); done() }
  })

  const synth = window.speechSynthesis
  synth?.getVoices()
  const casting = () => synth.getVoices().length ? null : Promise.race([
    new Promise(done => synth.addEventListener('voiceschanged', done, { once: true })),
    new Promise(done => setTimeout(done, 1200)),
  ])
  const rank = ({ name }) => {
    const role = (CAST[mood] ?? CAST.grape).findIndex(who => new RegExp(`\\b${who}\\b`, 'i').test(name))
    return role < 0 ? 20 : role
  }

  let chatter = null
  const babble = text => new Promise(done => {
    chatter = ctx.createGain()
    chatter.connect(voice)
    const vowels = Object.keys(VOWELS)
    let at = ctx.currentTime + 0.03
    for (const word of text.split(/\s+/).slice(0, 26)) {
      const beats = Math.min(3, Math.ceil(word.length / 3))
      const ends = /[.!?…,]$/.test(word)
      for (let i = 0; i < beats; i++) {
        const code = word.codePointAt(i * 2 % word.length)
        const from = 560 + (code % 9) * 38
        const rise = ends && i === beats - 1 ? (word.endsWith('?') ? 1.4 : 0.76) : 0.92 + (code % 5) * 0.06
        syllable(at, [from, from * rise, vowels[code % 5], vowels[(code >> 2) % 5], 0.115], 0.13, tone.key, chatter)
        at += 0.1
      }
      at += ends ? 0.2 : 0.045
    }
    const timer = setTimeout(done, (at - ctx.currentTime) * 1000)
    finish = () => { clearTimeout(timer); done() }
  })

  const device = text => new Promise(done => {
    if (!synth) return done(false)
    const lang = SCRIPTS.find(([re]) => re.test(text))?.[1] ?? 'en'
    const voices = synth.getVoices().filter(({ lang: code, name }) => code.toLowerCase().startsWith(lang) && NATURAL.test(name) && !MALE.test(name))
    if (!voices.length) return done(false)
    const line = new SpeechSynthesisUtterance(text)
    line.voice = voices.toSorted((a, b) => rank(a) - rank(b))[0]
    line.lang = line.voice.lang
    line.pitch = tone.pitch
    line.rate = tone.pace
    let started = false
    const end = ok => { faking = false; clearTimeout(guard); done(ok) }
    const guard = setTimeout(() => { if (!started) { synth.cancel(); end(false) } }, 2500)
    line.onstart = () => { started = true; faking = true }
    line.onend = () => end(true)
    line.onerror = () => end(started)
    finish = () => end(true)
    synth.speak(line)
  })

  const live = async (body, onStart, mine) => {
    const reader = body.getReader()
    const stage = chatter = ctx.createGain()
    stage.connect(voice)
    let bytes = new Uint8Array(0), at = 0, open = true
    while (open) {
      const { value, done } = await reader.read().catch(error => {
        if (at) return { done: true }
        throw error
      })
      if (mine !== turn) return reader.cancel()
      open = !done
      if (value) {
        const joined = new Uint8Array(bytes.length + value.length)
        joined.set(bytes)
        joined.set(value, bytes.length)
        bytes = joined
      }
      if (bytes.length < 2 || (open && bytes.length < (at ? 9600 : 7200))) continue
      const count = bytes.length >> 1
      const view = new DataView(bytes.buffer, bytes.byteOffset)
      const clip = ctx.createBuffer(1, count, 24_000)
      const wave = clip.getChannelData(0)
      for (let i = 0; i < count; i++) wave[i] = view.getInt16(i * 2, true) / 32768
      bytes = bytes.slice(count * 2)
      const part = ctx.createBufferSource()
      part.buffer = clip
      part.playbackRate.value = tone.rate
      part.connect(stage)
      if (!at) onStart()
      at = Math.max(at, ctx.currentTime + 0.03)
      part.start(at)
      at += clip.duration / tone.rate
    }
    if (!at) throw new Error('empty voice')
    await new Promise(done => {
      const timer = setTimeout(done, (at - ctx.currentTime) * 1000)
      finish = () => { clearTimeout(timer); done() }
    })
    if (mine === turn) chatter = null
  }

  const recorded = new Map()
  const fetchVoice = async (text, act, onStart, mine) => {
    const id = `${mood} ${act} ${text}`
    if (recorded.has(id)) return recorded.get(id)
    const words = { text, mood, act }
    const signal = AbortSignal.timeout(45_000)
    const res = await (CANNED.has(text)
      ? fetch(`/api/voice?${new URLSearchParams({ ...words, v: 4 })}`, { signal })
      : fetch('/api/voice', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(words), signal }))
    if (!res.ok) throw new Error(`voice ${res.status}`)
    if (res.headers.get('content-type')?.includes('l16')) return live(res.body, onStart, mine)
    const buffer = await ctx.decodeAudioData(await res.arrayBuffer())
    if (CANNED.has(text)) recorded.set(id, buffer)
    return buffer
  }

  const speak = async (text, act = 'happy', onStart = () => {}) => {
    quiet()
    const mine = turn
    const reading = Math.min(12, 1.2 + text.length * 0.055)
    if (!muted && !ready()) await Promise.race([waking, new Promise(done => setTimeout(done, 500))])
    if (mine !== turn) return
    if (muted || !ready()) {
      onStart()
      return pretend(reading)
    }
    try {
      const buffer = await fetchVoice(text, act, onStart, mine)
      if (mine !== turn || !buffer) return
      onStart()
      await new Promise(done => {
        finish = done
        source = ctx.createBufferSource()
        source.buffer = buffer
        source.playbackRate.value = tone.rate
        source.connect(voice)
        source.onended = () => { if (mine === turn) source = null; done() }
        source.start()
      })
    } catch (error) {
      console.warn('No cloud voice right now:', error.message)
      await casting()
      if (mine !== turn) return
      onStart()
      if (!await device(text) && mine === turn) await babble(text).finally(() => { if (mine === turn) chatter = null })
    }
  }

  const level = () => {
    if (faking) {
      const t = performance.now() / 1000
      return Math.abs(Math.sin(t * 11)) * (0.45 + 0.4 * Math.abs(Math.sin(t * 3.7)))
    }
    if (!meter) return 0
    meter.getFloatTimeDomainData(samples)
    return Math.min(1, Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length) * 7)
  }

  let motor = null
  const engine = kind => {
    if (motor) {
      const { out, parts } = motor
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.04)
      parts.forEach(part => part.stop(ctx.currentTime + 0.3))
      motor = null
    }
    if (!kind || !ready()) return
    const { notes, chop, cutoff, hiss: breath } = RIDES[kind]
    const at = ctx.currentTime
    const out = ctx.createGain()
    const pulse = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    out.gain.setValueAtTime(0.0001, at)
    out.gain.exponentialRampToValueAtTime(0.2, at + 1.6)
    pulse.gain.value = 0.6
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(cutoff * 0.6, at)
    filter.frequency.linearRampToValueAtTime(cutoff * 1.7, at + 4)
    filter.connect(pulse).connect(out).connect(master)
    const oscillator = (type, from, to) => {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(from, at)
      osc.frequency.linearRampToValueAtTime(to, at + 4)
      osc.start(at)
      return osc
    }
    const parts = notes.map(note => oscillator('sawtooth', note, note * 1.7))
    parts.forEach(part => part.connect(filter))
    const chopper = oscillator('square', chop, chop * 1.7)
    const depth = ctx.createGain()
    depth.gain.value = 0.38
    chopper.connect(depth).connect(pulse.gain)
    const wind = ctx.createBufferSource()
    wind.buffer = noise
    wind.loop = true
    const air = ctx.createGain()
    air.gain.value = breath * 4
    wind.connect(air).connect(filter)
    wind.start(at)
    motor = { out, parts: [...parts, chopper, wind] }
    if (kind === 'car') for (const delay of [500, 760]) setTimeout(() => motor && [415, 523].forEach(note => blip(note, note, 0.18, 0.07, 'square')), delay)
  }

  return {
    ready,
    engine,
    whoosh: () => { if (!ready()) return; hiss(ctx.currentTime, 0.6, 0.22, 'bandpass', 1400); blip(900, 240, 0.5, 0.08, 'sawtooth') },
    boom(size = 1) {
      if (!ready()) return
      const at = ctx.currentTime
      hiss(at, 1.1 * size, 0.55 * size, 'lowpass', 700)
      hiss(at, 0.16, 0.3 * size, 'highpass', 1800)
      blip(150, 32, 0.6 * size, 0.55 * size)
      for (let i = 0; i < 6; i++) hiss(at + 0.25 + Math.random() * 0.8, 0.07, 0.07, 'bandpass', 900 + Math.random() * 2200)
    },
    unlock, speak, quiet, level, say,
    hop: () => { blip(300, 760, 0.15, 0.1); if (Math.random() < 0.4) say('squeak', 0.1) },
    land: hit => { if (!ready()) return; blip(170, 70, 0.11, 0.13 * hit); hiss(ctx.currentTime, 0.09, 0.05 * hit, 'lowpass', 900) },
    step: odd => { if (!ready()) return; hiss(ctx.currentTime, 0.05, 0.045, 'bandpass', odd ? 1300 : 1050) },
    note: i => blip(523 * 2 ** (TUNE[i % TUNE.length] / 12), 525 * 2 ** (TUNE[i % TUNE.length] / 12), 0.2, 0.06, 'triangle'),
    feel(next) { mood = next; tone = MOODS[next] ?? EVEN },
    mute(value) {
      muted = value
      if (value) window.speechSynthesis?.cancel()
      master?.gain.setTargetAtTime(value ? 0 : 1, ctx.currentTime, 0.03)
    },
  }
}
