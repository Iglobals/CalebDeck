import {test} from 'node:test'
import assert from 'node:assert/strict'
import {launchGate} from './access.js'

test('launch requires explicit true and verified custom sign-in, pilots retain access', () => {
  const gate = launchGate(new Map())
  const student = {firebase:{sign_in_provider:'custom'}}
  for (const value of [undefined, null, 'true', 1, false, true]) {
    gate.update(value)
    assert.equal(gate.allows(student), value === true)
    assert.equal(gate.allows({calebLifePilot:true}), true)
    assert.equal(gate.allows({calebLifePilot:'true'}), false)
    assert.equal(gate.allows({firebase:{sign_in_provider:'anonymous'}}), false)
  }
})

test('rollback closes active student connections and leaves testers online', () => {
  const closed = []
  const gate = launchGate(new Map([
    ['student',{close:code=>closed.push(code)}],
    ['tester',{pilot:true,close:()=>assert.fail()}]
  ]))
  gate.update(true)
  assert.deepEqual(closed, [])
  gate.update(false)
  assert.deepEqual(closed, [4004])
})
