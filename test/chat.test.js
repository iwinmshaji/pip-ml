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

test('voice returns her audio and other sites are refused', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ audio_data: btoa('RIFF') }))
  const res = await call(voice, { text: 'hi' })
  assert.equal(await res.text(), 'RIFF')
  assert.equal((await call(voice, { text: 'hi' }, 'https://evil.test')).status, 403)
})

test('hair colour changes the persona, unknown moods do not', async t => {
  const systems = []
  t.mock.method(globalThis, 'fetch', async (_, { body }) => {
    const { system, messages } = JSON.parse(body)
    systems.push(system ?? messages[0].content)
    return Response.json({ content: [{ type: 'text', text: 'ok' }], choices: [{ message: { content: 'ok' } }] })
  })
  const messages = [{ role: 'user', content: 'hi' }]
  const acts = []
  for (const mood of ['red', 'pink', 'constructor']) acts.push((await (await call(chat, { messages, mood })).json()).act)
  assert.deepEqual(acts, ['angry', 'cuddle', 'happy'])
  assert.ok(systems.every(system => system.includes('Your dad is Iwin')))
  assert.match(systems[0], /RED/)
  assert.match(systems[1], /PINK.*Never call the visitor "Papa"/)
  assert.doesNotMatch(systems[2], /undefined|RED|PINK/)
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
