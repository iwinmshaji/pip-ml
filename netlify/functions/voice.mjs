import { ApiError, fail, keyRing, parseKeys, post, sameSite } from '../lib/keys.js'
import { CANNED } from '../../shared/lines.js'

const MODELS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview']

const TONES = {
  grape: { voice: process.env.GEMINI_VOICE || 'Leda', style: 'sweet, bubbly and playful' },
  ocean: { voice: 'Aoede', style: 'calm, dreamy and gentle' },
  pink: { voice: 'Achernar', style: 'adorable, tender and excited' },
  red: { voice: process.env.GEMINI_ANGRY_VOICE || 'Kore', style: 'furious, snappy and dramatic' },
}

const SOUNDS = { giggle: 'giggle', cuddle: 'giggle', cry: 'sob', sad: 'sigh', sleepy: 'yawn', surprised: 'gasp', angry: 'grr' }

const keys = parseKeys(process.env.AI_KEYS).filter(({ kind }) => kind === 'gemini')
const rotate = keyRing(keys.flatMap(entry => MODELS.map(model => ({ ...entry, model, id: `${entry.key} ${model}` }))), { budget: 40_000 })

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

const speak = (text, mood, act) => async ({ key, model }) => {
  const { voice, style } = Object.hasOwn(TONES, mood) ? TONES[mood] : TONES.grape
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
  return { model, wav: asWav(Buffer.from(audio.data, 'base64')) }
}

export default async req => {
  if (!sameSite(req)) return fail(403, 'forbidden')
  if (!keys.length) return fail(503, 'setup')
  const shared = req.method === 'GET'
  const { text, mood, act } = shared ? Object.fromEntries(new URL(req.url).searchParams) : await req.json().catch(() => null) ?? {}
  if (typeof text !== 'string' || !text.trim() || text.length > 700 || (shared && !CANNED.has(text))) return fail(400, 'bad_request')
  try {
    const { model, wav } = await rotate(speak(text, mood, act))
    return new Response(wav, {
      headers: {
        'content-type': 'audio/wav',
        'x-voice-model': model,
        ...shared
          ? { 'cache-control': 'public, max-age=604800', 'netlify-cdn-cache-control': 'public, durable, max-age=31536000', 'netlify-vary': 'query' }
          : { 'cache-control': 'no-store' },
      },
    })
  } catch {
    return fail(503, 'resting')
  }
}

export const config = {
  path: '/api/voice',
  method: ['GET', 'POST'],
  rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
