import test from 'node:test'
import assert from 'node:assert/strict'
import { createBrain } from '../src/brain.js'

const setup = () => {
  const events = []
  const sound = new Proxy({}, { get: () => () => {} })
  const brain = createBrain({ sound, emit: name => events.push(name), ledge: () => ({ z: 0.4, wall: -900, stand: -1000, y: 800 }) })
  const run = (seconds, until = () => false) => {
    let pose
    for (let t = 0; t < seconds && !until(pose); t += 1 / 60) {
      pose = brain.update(1 / 60, 0)
      assert.ok([pose.x, pose.y, pose.z, ...Object.values(pose.uniforms).flat()].every(Number.isFinite))
    }
    return pose
  }
  return { brain, events, run }
}

test('climbs the title, falls off and walks home', () => {
  const { brain, events, run } = setup()
  brain.play('climb')
  assert.ok(run(20, () => events.includes('top')).y > 700)
  run(20, () => events.includes('crash'))
  const home = run(8, () => brain.name !== 'climb')
  assert.ok(home.y >= 0)
  brain.play('think')
  const { x, z } = run(6)
  assert.ok(x >= brain.bounds.min - 5 && z > 0.99)
})

test('being asked something mid-climb brings her safely down', () => {
  const { brain, events, run } = setup()
  brain.play('climb')
  run(20, () => events.includes('top'))
  brain.play('think')
  assert.equal(run(6).y, 0)
})

test('three quiet minutes make her cry, sleep and wake up', () => {
  const { events, run } = setup()
  run(175)
  assert.ok(!events.includes('lonely'))
  run(120, () => events.includes('awake'))
  const story = events.filter(name => ['lonely', 'crying', 'tired', 'awake'].includes(name))
  assert.deepEqual(story, ['lonely', 'crying', 'tired', 'awake'])
  assert.ok(events.includes('tear') && events.includes('zzz'))
})

test('coming back early cheers her up', () => {
  const { brain, events, run } = setup()
  run(230, () => events.includes('crying'))
  brain.seen()
  run(1)
  assert.ok(events.includes('back'))
})

test('a dropped Pip lands and tumbles', () => {
  const { brain, events, run } = setup()
  brain.grab(100, 1600)
  assert.ok(run(1).y > 500)
  brain.drop()
  assert.equal(run(3).y, 0)
  assert.ok(events.includes('crash'))
})
