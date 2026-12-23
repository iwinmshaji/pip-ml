import test from 'node:test'
import assert from 'node:assert/strict'
import { guiseFor } from '../shared/lines.js'

test('words turn her into Santa Pip or Vampire Pip, and back', () => {
  for (const text of ['Happy Christmas Pip!', 'merry xmas', 'are you SANTA?']) assert.equal(guiseFor(text), 'xmas')
  for (const text of ['tell me a scary story', 'Boo!', 'be a vampire']) assert.equal(guiseFor(text), 'vampire')
  assert.equal(guiseFor('go back to normal', 'xmas'), null)
  for (const text of ['go back to normal', 'tell me a joke', 'I read a book about boots', 'is this normal?']) assert.equal(guiseFor(text), undefined)
})
