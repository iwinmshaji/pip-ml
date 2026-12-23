import test from 'node:test'
import assert from 'node:assert/strict'
import { createBrain } from '../src/brain.js'

const setup = () => {
  const events = []
  const sound = new Proxy({}, { get: () => () => {} })
  const brain = createBrain({ sound, emit: (name, detail) => events.push(detail ? `${name} ${detail}` : name), ledge: () => ({ z: 0.4, wall: -900, stand: -1000, y: 800, hit: { x: -920, y: 500 } }) })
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

test('four quiet minutes make her cry, sleep and wake up', () => {
  const { events, run } = setup()
  run(235)
  assert.ok(!events.includes('lonely'))
  run(120, () => events.includes('awake'))
  const story = events.filter(name => ['lonely', 'crying', 'tired', 'awake'].includes(name))
  assert.deepEqual(story, ['lonely', 'crying', 'tired', 'awake'])
  assert.ok(events.includes('tear') && events.includes('zzz'))
  events.length = 0
  run(90)
  assert.ok(events.some(name => name.startsWith('wreck')) && events.includes('top'))
})

test('coming back early cheers her up', () => {
  const { brain, events, run } = setup()
  run(290, () => events.includes('crying'))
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

test('she opens with a climb, then rides a different vehicle every minute', () => {
  const { brain, events, run } = setup()
  brain.play('wave')
  const seen = pattern => events.filter(name => pattern.test(name))
  run(45, () => seen(/^wreck/).length)
  assert.equal(seen(/^(top|wreck)/)[0], 'top')
  for (let i = 0; i < 160 && seen(/^wreck/).length < 3; i++) { run(1); brain.seen() }
  assert.deepEqual(seen(/^wreck/), ['wreck bike', 'wreck car', 'wreck plane'])
  run(4)
  assert.equal(brain.update(1 / 60, 0).gear, null)
})

test('the bazooka fires once and is put away when interrupted', () => {
  const { brain, events, run } = setup()
  brain.play('bazooka')
  assert.equal(run(1).gear, 'bazooka')
  run(3)
  assert.equal(events.filter(name => name.startsWith('fire')).length, 1)
  brain.play('bazooka')
  run(1)
  brain.play('think')
  assert.equal(run(1).gear, null)
})

test('she spins into a costume and lands back on her feet', () => {
  const { brain, run } = setup()
  brain.play('morph')
  let turned = false
  run(1.2, pose => { turned ||= pose?.uniforms.twirl < 0; return false })
  assert.ok(turned)
  const pose = run(3)
  assert.equal(pose.uniforms.twirl, 1)
  assert.equal(pose.y, 0)
})

test('Santa Pip flies every Christmas ride, Vampire Pip flies with bats', () => {
  const { brain, events, run } = setup()
  const rides = () => events.filter(name => name.startsWith('wreck')).map(name => name.split(' ')[1])
  brain.feel('xmas')
  for (let i = 0; i < 160 && rides().length < 4; i++) { run(1); brain.seen() }
  assert.deepEqual(rides(), ['sleigh', 'snowbike', 'snowcar', 'snowplane'])
  events.length = 0
  brain.feel('vampire')
  run(60, () => rides().length)
  assert.deepEqual(rides(), ['bats'])
})
