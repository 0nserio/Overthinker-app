import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import test from 'node:test'
import { WorkspaceDatabase } from '../src/data/database.js'
import { WorkspaceRepository } from '../src/services/workspace.js'
import { addCheckIn, changeCheckIn, restoreCheckIn } from '../src/utils/checkIns.js'
import { saveReflection } from '../src/utils/reflection.js'

const date = '2026-12-12'
const now = new Date(2026, 11, 12, 10).getTime()

function twoTabs(t) {
  const name = 'reliability-' + crypto.randomUUID()
  const first = new WorkspaceDatabase(name)
  const second = new WorkspaceDatabase(name)
  t.after(async () => { second.close(); await first.delete() })
  return [new WorkspaceRepository(first, () => null), new WorkspaceRepository(second, () => null)]
}

test('an old reflection draft cannot overwrite a concurrent creation or save', async t => {
  const [first, second] = twoTabs(t)
  assert.equal((await first.update(data => saveReflection(data, date, 'First', null, now))).status, 'applied')
  assert.equal((await second.update(data => saveReflection(data, date, 'Other first draft', null, now))).status, 'unchanged')
  const original = (await first.load()).reflections[0]
  assert.equal((await second.update(data => saveReflection(data, date, 'Newer version', original, now))).status, 'applied')
  assert.equal((await first.update(data => saveReflection(data, date, 'Older draft', original, now))).status, 'unchanged')
  const newer = (await first.load()).reflections[0]
  assert.equal(newer.text, 'Newer version')
  assert.equal(newer.updatedAt, now + 1)
  assert.equal(newer.id, original.id)
})

test('historical check-in deletion guards stale revisions and undo restores the same record once', async t => {
  const [first, second] = twoTabs(t)
  const id = crypto.randomUUID()
  await first.update(data => addCheckIn(data, { id, timestamp: now, tag: 'Calm', energy: 'Steady' }))
  const original = (await first.load()).observations[0]
  await second.update(data => changeCheckIn(data, original, row => ({ ...row, energy: 'Peak' })))
  assert.equal((await first.update(data => changeCheckIn(data, original, () => null))).status, 'unchanged')
  const current = (await first.load()).observations[0]
  assert.equal((await first.update(data => changeCheckIn(data, current, () => null))).status, 'applied')
  assert.equal((await second.load()).observations.length, 0)
  const results = await Promise.all([first, second].map(repo => repo.update(data => restoreCheckIn(data, current, now))))
  assert.deepEqual(results.map(result => result.status).sort(), ['applied', 'unchanged'])
  const restored = (await second.load()).observations[0]
  assert.deepEqual(restored, { ...current, updatedAt: current.updatedAt + 1 })
  assert.equal((await second.update(data => changeCheckIn(data, current, () => null))).status, 'unchanged')
})
