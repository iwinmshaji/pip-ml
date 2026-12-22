import { ApiError, fail, keyRing, parseKeys, post, sameSite } from '../lib/keys.js'

const keys = parseKeys(process.env.AI_KEYS).filter(({ kind }) => kind === 'gemini')
const rotate = keyRing(keys, { budget: 25_000 })

const speak = text => async ({ key }) => {
  const data = await post('https://generativelanguage.googleapis.com/v1beta/interactions', { 'x-goog-api-key': key }, {
    model: process.env.GEMINI_VOICE_MODEL || 'gemini-3.8-flash-lite-tts',
    input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: 'sweet, bubbly and playful' }] }] }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice: process.env.GEMINI_VOICE || 'Leda' }] },
  }, 20_000)
  const audio = data.steps?.flatMap(({ content }) => content ?? []).findLast(({ type, data }) => type === 'audio' && data)
  if (!audio) throw new ApiError(502)
  return Buffer.from(audio.data, 'base64')
}

export default async req => {
  if (!sameSite(req)) return fail(403, 'forbidden')
  if (!keys.length) return fail(503, 'setup')
  const text = (await req.json().catch(() => null))?.text
  if (typeof text !== 'string' || !text.trim() || text.length > 700) return fail(400, 'bad_request')
  try {
    return new Response(await rotate(speak(text)), { headers: { 'content-type': 'audio/wav', 'cache-control': 'no-store' } })
  } catch {
    return fail(503, 'resting')
  }
}

export const config = {
  path: '/api/voice',
  method: 'POST',
  rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
