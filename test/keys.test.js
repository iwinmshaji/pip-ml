import test from 'node:test'
import assert from 'node:assert/strict'
import { ApiError, keyRing, parseKeys } from '../netlify/lib/keys.js'

console.warn = () => {}
const keys = parseKeys('AIzaOne, sk-ant-two\nsk-three nonsense sk-three')

test('keys are recognised by prefix, in order, without duplicates', () => {
  assert.deepEqual(keys.map(({ kind }) => kind), ['gemini', 'claude', 'openai'])
  assert.equal(parseKeys('gsk_four')[0].kind, 'groq')
  assert.equal(parseKeys('sk_five')[0].kind, 'speechify')
})

test('a limited key hands over to the next and the last wraps to the first', async () => {
  let clock = 0
  const limited = new Set()
  const rotate = keyRing(keys, { now: () => clock })
  const use = () => rotate(async ({ key }) => {
    if (limited.has(key)) throw new ApiError(429)
    return key
  })
  assert.equal(await use(), 'AIzaOne')
  limited.add('AIzaOne')
  assert.equal(await use(), 'sk-ant-two')
  assert.equal(await use(), 'sk-ant-two')
  limited.add('sk-ant-two')
  assert.equal(await use(), 'sk-three')
  limited.add('sk-three')
  limited.delete('AIzaOne')
  clock += 61_000
  assert.equal(await use(), 'AIzaOne')
})

test('when every key is resting they are all tried again, then it fails cleanly', async () => {
  const rotate = keyRing(keys, { now: () => 0 })
  let calls = 0
  const broken = async () => { calls++; throw new ApiError(429) }
  await assert.rejects(rotate(broken), { status: 429 })
  await assert.rejects(rotate(broken), { status: 429 })
  assert.equal(calls, 6)
  assert.equal(await rotate(async ({ key }) => key), 'AIzaOne')
})
