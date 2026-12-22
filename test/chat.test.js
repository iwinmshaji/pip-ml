import test from 'node:test'
import assert from 'node:assert/strict'

console.warn = () => {}
process.env.AI_KEYS = 'sk-ant-a,AIzaB,gsk_c'
const { default: chat, cleanMessages, parseReply } = await import('../netlify/functions/chat.mjs')
const { asWav, default: voice } = await import('../netlify/functions/voice.mjs')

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

test('voice returns the last audio block and other sites are refused', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ steps: [{ content: [{ type: 'audio', data: btoa('RIFF') }] }] }))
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

test('each voice model has its own limit, so the next one takes over', async t => {
  const models = []
  t.mock.method(globalThis, 'fetch', async (_, { body }) => {
    const { model } = JSON.parse(body)
    models.push(model)
    return model.includes('lite') ? Response.json({ steps: [{ content: [{ type: 'audio', data: btoa('RIFF') }] }] }) : new Response('', { status: 429 })
  })
  const res = await call(voice, { text: 'hi', mood: 'red', act: 'angry' })
  assert.equal(res.headers.get('x-voice-model'), 'gemini-3.8-flash-lite-tts')
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.deepEqual(models, ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'])
})

test('raw audio gets a playable header, finished audio is left alone', () => {
  const wav = asWav(Buffer.alloc(100))
  assert.equal(wav.length, 144)
  assert.equal(wav.readUInt32LE(40), 100)
  assert.equal(asWav(wav), wav)
})

test('only her fixed lines can be fetched and shared publicly', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ steps: [{ content: [{ type: 'audio', data: btoa('RIFF') }] }] }))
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
