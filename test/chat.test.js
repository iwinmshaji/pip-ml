import test from 'node:test'
import assert from 'node:assert/strict'

console.warn = () => {}
process.env.AI_KEYS = 'sk-ant-a,AIzaB,gsk_c,sk_d'
const { default: chat, cleanMessages, parseReply } = await import('../netlify/functions/chat.mjs')
const { asWav, default: voice, pieces } = await import('../netlify/functions/voice.mjs')

const call = (handler, body, origin = 'https://pip.test') =>
  handler(new Request('https://pip.test/api', { method: 'POST', headers: { origin }, body: JSON.stringify(body) }))

test('reply tags become acts and markup is stripped', () => {
  assert.deepEqual(parseReply('[Dance] *Yay!* 🍍 [wave] ok'), { act: 'dance', say: 'Yay! ok' })
  assert.deepEqual(parseReply('plain'), { act: 'happy', say: 'plain' })
})

test('history is trimmed and bad input refused', () => {
  assert.equal(cleanMessages([{ role: 'system', content: 'x' }]), null)
  assert.equal(cleanMessages([{ role: 'user', content: 'x'.repeat(801) }]), null)
  assert.equal(cleanMessages([null]), null)
  assert.deepEqual(cleanMessages([{ role: 'assistant', content: 'a' }, { role: 'user', content: 'b', extra: 1 }]), [{ role: 'user', content: 'b' }])
})

test('chat falls over from a limited Claude key to Gemini', async t => {
  const urls = []
  t.mock.method(globalThis, 'fetch', async url => {
    urls.push(new URL(url).host)
    return url.includes('anthropic') ? new Response('', { status: 429 }) : Response.json({ choices: [{ message: { content: '[wave] Hello!' } }] })
  })
  const res = await call(chat, { messages: [{ role: 'user', content: 'hi' }] })
  assert.deepEqual(await res.json(), { act: 'wave', say: 'Hello!' })
  assert.deepEqual(urls, ['api.anthropic.com', 'generativelanguage.googleapis.com'])
})

test('replies stream as raw audio, other sites are refused', async t => {
  const asked = []
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    if (!body) return Response.json({ has_more: false, voices: [{ id: 'marco', gender: 'male', locale: 'it-IT' }, { id: 'lia', gender: 'female', locale: 'it-IT', staff_pick_rank: 4 }, { id: 'giulia', gender: 'female', locale: 'it-IT', staff_pick_rank: 1 }] })
    asked.push([url, JSON.parse(body)])
    return new Response('pcm')
  })
  const res = await call(voice, { text: 'Tom & <b>', mood: 'ocean' })
  assert.equal(await res.text(), 'pcm')
  assert.equal(res.headers.get('content-type'), 'audio/l16')
  assert.match(asked[0][0], /stream$/)
  assert.equal(asked[0][1].language, 'it-IT')
  assert.equal(asked[0][1].voice_id, 'giulia')
  assert.match(asked[0][1].input, /Tom &amp; &lt;b&gt;/)
  assert.equal((await call(voice, { text: 'hi' }, 'https://evil.test')).status, 403)
})

test('Speechify always speaks first, then Gemini, then Groq, whatever the key order', async t => {
  const asked = []
  let working = 'speechify'
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const host = new URL(url).host
    const { model } = JSON.parse(body)
    asked.push(model)
    if (!host.includes(working) && !model.includes(working)) return new Response('', { status: 429, headers: { 'retry-after': '0.001' } })
    return host.includes('groq') ? new Response(asWav(Buffer.alloc(80)))
      : Response.json({ audio_data: btoa('RIFF'), steps: [{ content: [{ type: 'audio', data: btoa('RIFF') }] }] })
  })
  const model = async mood => (await call(voice, { text: 'Hello there.', mood, act: 'angry' })).headers.get('x-voice-model')
  assert.equal(await model('red'), 'speechify')
  working = 'flash-lite'
  assert.equal(await model('red'), 'gemini-3.8-flash-lite-tts')
  await new Promise(done => setTimeout(done, 10))
  working = 'groq'
  assert.equal(await model('pink'), 'groq')
  await new Promise(done => setTimeout(done, 10))
  working = 'speechify'
  assert.equal(await model('red'), 'speechify')
  assert.deepEqual(asked.slice(0, 3), ['simba-3.5', 'simba-3.5', 'gemini-3.8-flash-tts'])
})

test('long lines are cut at sentences without losing words', () => {
  const text = 'One short line. ' + 'word '.repeat(80) + 'end! Bye?'
  const parts = pieces(text, 170)
  assert.ok(parts.every(part => part.length <= 170))
  assert.equal(parts.join(' ').replace(/\s+/g, ' '), text.replace(/\s+/g, ' ').trim())
})

test('raw audio gets a playable header, finished audio is left alone', () => {
  const wav = asWav(Buffer.alloc(100))
  assert.equal(wav.length, 144)
  assert.equal(wav.readUInt32LE(40), 100)
  assert.equal(asWav(wav), wav)
})

test('only her fixed lines can be fetched and shared publicly', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ audio_data: btoa('RIFF') }))
  const get = text => voice(new Request(`https://pip.test/api/voice?${new URLSearchParams({ text, mood: 'grape' })}`))
  assert.match((await get('Water. Stretch. Then conquer.')).headers.get('netlify-cdn-cache-control'), /durable/)
  assert.equal((await get('something private')).status, 400)
})

test('Groq answers when Claude and Gemini are both out', async t => {
  t.mock.method(globalThis, 'fetch', async url => new URL(url).host === 'api.groq.com'
    ? Response.json({ choices: [{ message: { content: '[happy] Backup here!' } }] })
    : new Response('', { status: 429 }))
  const res = await call(chat, { messages: [{ role: 'user', content: 'hi' }] })
  assert.deepEqual(await res.json(), { act: 'happy', say: 'Backup here!' })
})

test('a voice failure says which service refused, never the key', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 401 }))
  const text = await (await call(voice, { text: 'hi' })).text()
  assert.match(text, /"speechify 401"/)
  assert.doesNotMatch(text, /sk_d|AIzaB|gsk_c/)
})
