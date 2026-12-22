import test from 'node:test'
import assert from 'node:assert/strict'
import { bag } from '../src/bag.js'

test('bag yields every item once per cycle', () => {
  const next = bag([1, 2, 3, 4])
  const cycle = () => [next(), next(), next(), next()].sort()
  assert.deepEqual(cycle(), [1, 2, 3, 4])
  assert.deepEqual(cycle(), [1, 2, 3, 4])
})
