import { ApiError, fail, keyRing, parseKeys, post, sameSite, send } from '../lib/keys.js'
import { CANNED } from '../../shared/lines.js'

const GEMINI_MODELS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview']

const TONES = {
  grape: {
    speechify: ['geffen_32', '-8%', '+18%'],
    gemini: [process.env.GEMINI_VOICE || 'Leda', 'sweet, bubbly and playful'],
    groq: ['autumn', 'cheerful'],
  },
  ocean: {
    speechify: ['', '-8%', '+8%', 'it-IT'],
    gemini: ['Aoede', 'warm, dreamy and melodic, in English with a strong Italian accent'],
    groq: ['diana', 'calm'],
  },
  pink: {
    speechify: ['geffen_32', '-14%', '+26%'],
    gemini: ['Achernar', 'adorable, tender and excited'],
    groq: ['hannah', 'excited'],
  },
  red: {
    speechify: ['geffen_32', '+2%', '+22%'],
    gemini: [process.env.GEMINI_ANGRY_VOICE || 'Leda', 'pouty, huffy and adorably furious'],
    groq: ['hannah', 'angry'],
  },
  vampire: {
    speechify: ['geffen_32', '-12%', '+16%'],
    gemini: ['Leda', 'whispery, theatrical and adorably spooky, like a tiny vampire who cannot stop giggling'],
    groq: ['diana', 'dramatic'],
  },
  xmas: {
    speechify: ['geffen_32', '-6%', '+22%'],
    gemini: ['Leda', 'jolly, warm and excited, like Christmas morning'],
    groq: ['hannah', 'cheerful'],
  },
}

const SOUNDS = { giggle: 'giggle', cackle: 'giggle', cuddle: 'giggle', cry: 'sob', sad: 'sigh', sleepy: 'yawn', surprised: 'gasp', angry: 'grr' }
const LANGUAGES = [[/[\u0D00-\u0D7F]/, 'ml-IN'], [/[\u0900-\u097F]/, 'hi-IN'], [/[\u0B80-\u0BFF]/, 'ta-IN'], [/[\u0C00-\u0C7F]/, 'te-IN'], [/[\u0C80-\u0CFF]/, 'kn-IN']]

export const asWav = pcm => {
  if (pcm.toString('latin1', 0, 4) === 'RIFF') return pcm
  const head = Buffer.alloc(44)
  head.write('RIFF', 0)
  head.writeUInt32LE(36 + pcm.length, 4)
  head.write('WAVEfmt ', 8)
  head.writeUInt32LE(16, 16)
  head.writeUInt16LE(1, 20)
  head.writeUInt16LE(1, 22)
  head.writeUInt32LE(24_000, 24)
  head.writeUInt32LE(48_000, 28)
  head.writeUInt16LE(2, 32)
  head.writeUInt16LE(16, 34)
  head.write('data', 36)
  head.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([head, pcm])
}

const pcmOf = wav => {
  const at = wav.indexOf('data')
  return at < 0 ? wav : wav.subarray(at + 8)
}

export const pieces = (text, limit) =>
  text.match(/[^.!?…]+[.!?…]*\s*/g).flatMap(part => part.match(new RegExp(`.{1,${limit}}(?=\\s|$)|.{1,${limit}}`, 'gs')))
    .reduce((list, part) => {
      if (list.length && (list.at(-1) + part).length <= limit) list[list.length - 1] += part
      else list.push(part)
      return list
    }, []).map(part => part.trim()).filter(Boolean)

const natives = new Map()
const nativeVoice = async (key, locale) => {
  if (natives.has(locale)) return natives.get(locale)
  const query = new URLSearchParams({ locale: locale.slice(0, 2), gender: 'female', model: 'simba-3.5', limit: 200 })
  const res = await fetch(`https://api.speechify.ai/v1/voices?${query}`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(5000) })
  if (!res.ok) throw new ApiError(res.status)
  const body = await res.json()
  const [best] = (Array.isArray(body) ? body : Object.values(body).find(Array.isArray) ?? [])
    .filter(({ gender, locale: from }) => gender === 'female' && from?.toLowerCase().startsWith(locale.slice(0, 2)))
    .sort((a, b) => (a.staff_pick_rank ?? 999) - (b.staff_pick_rank ?? 999))
  if (best) natives.set(locale, best.id)
  return best?.id
}

const ENGINES = {
  async speechify({ key }, text, [voice, rate, pitch, accent], act, live) {
    const safe = text.replace(/[&<>]/g, mark => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[mark])
    const language = LANGUAGES.find(([letters]) => letters.test(text))?.[1] ?? accent
    const request = {
      input: `<speak><prosody rate="${rate}" pitch="${pitch}">${safe}</prosody></speak>`,
      voice_id: voice || await nativeVoice(key, accent).catch(() => null) || 'geffen_32',
      model: 'simba-3.5',
      ...language && { language },
    }
    const headers = { authorization: `Bearer ${key}` }
    if (live) return (await send('https://api.speechify.ai/v1/audio/stream', { ...headers, accept: 'audio/pcm' }, request, 25_000)).body
    const { audio_data: audio } = await post('https://api.speechify.ai/v1/audio/speech', headers, { ...request, audio_format: 'wav' }, 20_000)
    if (!audio) throw new ApiError(502)
    return Buffer.from(audio, 'base64')
  },

  async gemini({ key, model }, text, [voice, style], act) {
    const sound = Object.hasOwn(SOUNDS, act) ? `<${SOUNDS[act]}> ` : ''
    const content = model.includes('3.1')
      ? { type: 'text', text: `Say this in a ${style} way: ${text}` }
      : { type: 'text', text: sound + text, annotations: [{ type: 'speech_metadata', style }] }
    const data = await post('https://generativelanguage.googleapis.com/v1beta/interactions', { 'x-goog-api-key': key }, {
      model,
      input: [{ type: 'user_input', content: [content] }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice }] },
    }, 20_000)
    const audio = data.steps?.flatMap(({ content }) => content ?? []).findLast(({ type, data }) => type === 'audio' && data)
    if (!audio) throw new ApiError(502)
    return asWav(Buffer.from(audio.data, 'base64'))
  },

  async groq({ key }, text, [voice, direction]) {
    if (/\p{L}/u.test(text.replace(/\p{Script=Latin}/gu, ''))) throw new ApiError(415, 1, 'English only')
    const parts = await Promise.all(pieces(text, 170).map(async part => {
      const res = await send('https://api.groq.com/openai/v1/audio/speech', { authorization: `Bearer ${key}` }, {
        model: 'canopylabs/orpheus-v1-english', input: `[${direction}] ${part}`, voice, response_format: 'wav',
      }, 20_000)
      return pcmOf(Buffer.from(await res.arrayBuffer()))
    }))
    return asWav(Buffer.concat(parts))
  },
}

const RANK = Object.keys(ENGINES)
const voices = parseKeys(process.env.AI_KEYS)
  .filter(({ kind }) => RANK.includes(kind))
  .sort((a, b) => RANK.indexOf(a.kind) - RANK.indexOf(b.kind))
  .flatMap(entry => entry.kind === 'gemini' ? GEMINI_MODELS.map(model => ({ ...entry, model, id: `${entry.key} ${model}` })) : [{ ...entry, id: `${entry.key} voice`, model: entry.kind }])
const rotate = keyRing(voices, { budget: 40_000, sticky: false })

export default async req => {
  if (!sameSite(req)) return fail(403, 'forbidden')
  if (!voices.length) return fail(503, 'setup')
  const shared = req.method === 'GET'
  const { text, mood, act } = shared ? Object.fromEntries(new URL(req.url).searchParams) : await req.json().catch(() => null) ?? {}
  if (typeof text !== 'string' || !text.trim() || text.length > 700 || (shared && !CANNED.has(text))) return fail(400, 'bad_request')
  try {
    const tone = Object.hasOwn(TONES, mood) ? TONES[mood] : TONES.grape
    const { entry: { kind, model }, audio } = await rotate(async entry => ({ entry, audio: await ENGINES[entry.kind](entry, text, tone[entry.kind], act, !shared) }))
    const keep = kind === voices[0].kind ? 604_800 : 600
    return new Response(audio, {
      headers: {
        'content-type': Buffer.isBuffer(audio) ? 'audio/wav' : 'audio/l16',
        'x-voice-model': model,
        ...shared
          ? { 'cache-control': `public, max-age=${keep}`, 'netlify-cdn-cache-control': `public, durable, max-age=${keep}`, 'netlify-vary': 'query' }
          : { 'cache-control': 'no-store' },
      },
    })
  } catch ({ tried }) {
    return fail(503, 'resting', tried)
  }
}

export const config = {
  path: '/api/voice',
  method: ['GET', 'POST'],
  rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
