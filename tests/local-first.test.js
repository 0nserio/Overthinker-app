import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import test from 'node:test'
import Dexie from 'dexie'
import { exportCsv, makeBackup, parseBackup } from '../src/data/backup.js'
import { WORKSPACE_SCHEMA_V1, WorkspaceDatabase } from '../src/data/database.js'
import { emptyWorkspace, STORAGE_KEY } from '../src/data/workspaceModel.js'
import { WorkspaceRepository } from '../src/services/workspace.js'
import { newActivity } from '../src/utils/activities.js'
import { reviewLongSession } from '../src/utils/focusSessions.js'
import { dailySummary, weeklySummary } from '../src/utils/reflection.js'
import { MINUTE, startTimer, transitionTimer } from '../src/utils/timer.js'

function fixture(t, raw = null) {
  const db = new WorkspaceDatabase(`test-${crypto.randomUUID()}`)
  t.after(() => db.delete())
  let oldData = raw
  const storage = {
    getItem: key => { assert.equal(key, STORAGE_KEY); return oldData },
    removeItem: key => { assert.equal(key, STORAGE_KEY); oldData = null },
  }
  return { repository: new WorkspaceRepository(db, () => storage), db, storage }
}

const date = '2026-12-12'
const timestamp = new Date(2026, 11, 12, 10).getTime()

test('upgrades an existing Dexie v1 database to add thoughts without clearing settings', async t => {
  const name = `test-v1-${crypto.randomUUID()}`
  const old = new WorkspaceDatabase(name)
  const first = new Dexie(name)
  first.version(1).stores(WORKSPACE_SCHEMA_V1)
  t.after(async () => {
    first.close()
    await old.delete()
  })
  await first.table('settings').put({ key: 'workspace', ...{
    preferences: { ...emptyWorkspace().preferences, name: 'Still here' },
    timer: null, timerMode: 'focus',
  } })
  first.close()
  const upgraded = new WorkspaceRepository(old, () => null)
  assert.equal((await upgraded.load()).preferences.name, 'Still here')
  assert.deepEqual((await upgraded.load()).thoughts, [])
})

test('migrates the whole V1 snapshot with links and active timer, once across tabs', async t => {
  const snapshot = emptyWorkspace()
  const activity = { ...newActivity(date, 'Legacy activity'), id: 'old-activity' }
  snapshot.activities = [activity]
  snapshot.preferences.name = 'Amani'
  snapshot.preferences.focusActivityId = activity.id
  snapshot.customTags = ['Restless']
  snapshot.observations = [{ id: 'obs', tag: 'Restless', timestamp, activityId: activity.id, sessionId: 'old-timer' }]
  snapshot.notes = [{ id: 'note', body: 'Legacy note', title: '', activityId: activity.id, sessionId: 'old-timer', createdAt: timestamp, updatedAt: timestamp }]
  snapshot.sessions = [{ id: 'finished', mode: 'focus', activityId: activity.id, startedAt: timestamp - MINUTE, endedAt: timestamp, elapsedMs: MINUTE, status: 'completed' }]
  snapshot.reflections = [{ date, text: 'A journal entry.', updatedAt: timestamp }]
  const legacy = { ...snapshot, timer: { id: 'old-timer', mode: 'focus', activityId: activity.id, startedAt: timestamp, endsAt: timestamp + 25 * MINUTE, durationMs: 25 * MINUTE, remainingMs: 25 * MINUTE } }
  const { repository, db, storage } = fixture(t, JSON.stringify(legacy))
  const parallel = new WorkspaceRepository(db, () => storage)
  await Promise.all([repository.initialize(), parallel.initialize()])
  assert.equal(storage.getItem(STORAGE_KEY), null)
  const result = await repository.load()
  assert.equal(result.preferences.name, 'Amani')
  assert.equal(result.activities.length, 1)
  assert.equal(result.activities[0].createdAt, null)
  assert.equal(result.observations[0].activityId, result.activities[0].id)
  assert.equal(result.observations[0].sessionId, result.timer.id)
  assert.equal(result.notes[0].sessionId, result.timer.id)
  assert.equal(result.sessions[0].activityId, result.activities[0].id)
  assert.deepEqual(result.customTags, ['Restless'])
  assert.equal(result.reflections[0].text, 'A journal entry.')
})

test('preserves unreadable legacy data and does not seed records from it', async t => {
  const { repository, storage } = fixture(t, '{invalid')
  assert.match(await repository.initialize(), /could not be migrated/)
  assert.equal(storage.getItem(STORAGE_KEY), '{invalid')
  assert.deepEqual((await repository.load()).activities, [])
})

test('serializes concurrent writes and records session transitions in the same transaction', async t => {
  const { repository, db } = fixture(t)
  const other = new WorkspaceRepository(db, () => null)
  const id = crypto.randomUUID()
  await Promise.all([
    repository.update(data => ({ ...data, activities: [newActivity(date, 'Planner')] })),
    other.update(data => ({ ...data, customTags: ['Restless'] })),
  ])
  await repository.update(data => startTimer(data, timestamp, id))
  const running = (await repository.load()).timer
  const pauses = await Promise.all([
    repository.update(data => transitionTimer(data, running, 'pause', timestamp + 3000)),
    other.update(data => transitionTimer(data, running, 'pause', timestamp + 3000)),
  ])
  assert.deepEqual(pauses.map(result => result.status).sort(), ['applied', 'unchanged'])
  const paused = (await repository.load()).timer
  assert.equal(paused.runningSince, null)
  await repository.update(data => transitionTimer(data, paused, 'resume', timestamp + 5000))
  const resumed = (await repository.load()).timer
  const stale = await other.update(data => transitionTimer(data, running, 'pause', timestamp + 6000))
  assert.equal(stale.status, 'unchanged')
  const finishes = await Promise.all([
    repository.update(data => transitionTimer(data, resumed, 'expire', timestamp + 200 * MINUTE)),
    other.update(data => transitionTimer(data, resumed, 'expire', timestamp + 200 * MINUTE)),
  ])
  assert.equal(finishes.filter(result => result.event?.type === 'completed').length, 1)
  const saved = await repository.load()
  assert.equal(saved.activities.length, 1)
  assert.deepEqual(saved.customTags, ['Restless'])
  assert.equal(saved.sessions.length, 1)
  assert.deepEqual(saved.sessionEvents.sort((a, b) => a.timestamp - b.timestamp).map(event => event.type), ['started', 'paused', 'resumed', 'completed'])
  await assert.rejects(repository.update(data => ({
    ...data,
    activities: [...data.activities, { ...newActivity(date, '') }],
    customTags: ['Should roll back'],
  })), /invalid records/)
  assert.deepEqual((await repository.load()).customTags, ['Restless'])
})

test('backup is complete, repeatedly merging is idempotent, and replace restores settings', async t => {
  const { repository } = fixture(t)
  const another = fixture(t).repository
  const thought = {
    id: crypto.randomUUID(), body: 'A thought', status: 'park', createdAt: timestamp, updatedAt: timestamp,
    activityId: null, sessionId: null, noteId: null,
  }
  await repository.update(data => ({
    ...data, thoughts: [thought], activities: [newActivity(date, '=2+2')], customTags: ['Curious-ish'],
    preferences: { ...data.preferences, name: 'Amani' },
  }))
  await repository.update(data => startTimer(data, timestamp))
  const original = await repository.load()
  const backup = makeBackup(original)
  const text = JSON.stringify(backup)
  assert.equal(await another.restore(text), 4)
  assert.equal(await another.restore(text), 0)
  assert.deepEqual((await another.load()).thoughts, [thought])
  assert.equal((await another.load()).timer.id, original.timer.id)
  assert.equal((await another.load()).sessionEvents.length, 1)
  await another.update(data => ({ ...data, preferences: { ...data.preferences, name: 'Other' } }))
  await another.restore(text)
  assert.equal((await another.load()).preferences.name, 'Other')
  await another.restore(text, true)
  assert.equal((await another.load()).preferences.name, 'Amani')
  backup.workspace.activities.push(backup.workspace.activities[0])
  await assert.rejects(another.restore(JSON.stringify(backup), true), /duplicate/)
  assert.equal((await another.load()).activities.length, 1)
  assert.match(exportCsv(original, 'activities'), /"'=2\+2"/)
  await another.erase()
  const erased = await another.load()
  assert.equal(erased.activities.length, 0)
  assert.equal(erased.preferences.name, '')
  assert.equal(erased.timer, null)
})

test('validation rejects unusable formats and ignores extra imported fields', () => {
  assert.throws(() => parseBackup('{"version":99}'), /unsupported/)
  const backup = makeBackup(emptyWorkspace())
  backup.workspace.activities.push({ ...newActivity(date, 'Valid'), extra: 'discarded' })
  assert.equal(parseBackup(JSON.stringify(backup)).activities[0].extra, undefined)
  backup.workspace.activities[0].start = 'garbage'
  assert.throws(() => parseBackup(JSON.stringify(backup)), /activities/)
})

test('restore rejects inconsistent timer modes, elapsed time and event timestamps before replacing records', async t => {
  const { repository } = fixture(t)
  const kept = newActivity(date, 'Keep this')
  await repository.update(data => ({ ...data, activities: [kept] }))
  const running = startTimer(emptyWorkspace(), timestamp)
  const badBackups = [
    { ...running, timerMode: 'break' },
    { ...running, timer: { ...running.timer, runningSince: timestamp + MINUTE } },
    { ...running, timer: { ...running.timer, elapsedMs: MINUTE } },
    { ...running, timer: { ...running.timer, changedAt: timestamp + 25 * MINUTE, runningSince: null, elapsedMs: 25 * MINUTE } },
    { ...running, timer: { ...running.timer, durationMs: null } },
    { ...running, sessionEvents: [{ id: crypto.randomUUID(), sessionId: running.timer.id, type: 'paused', timestamp: timestamp - 1 }] },
  ]
  const flow = startTimer({ ...emptyWorkspace(), preferences: { ...running.preferences, focusStrategy: 'flowtime' } }, timestamp)
  const offered = transitionTimer(flow, flow.timer, 'finish', timestamp + 10 * MINUTE)
  badBackups.push({ ...offered, timerMode: 'focus' }, {
    ...offered, sessions: [{ ...offered.sessions[0], elapsedMs: 11 * MINUTE }],
  })
  for (const data of badBackups) {
    await assert.rejects(repository.restore(JSON.stringify(makeBackup(data)), true), /invalid|out of order/)
    assert.deepEqual((await repository.load()).activities, [kept])
  }
  const paused = transitionTimer(running, running.timer, 'pause', timestamp + MINUTE)
  assert.equal(parseBackup(JSON.stringify(makeBackup(paused))).timer.elapsedMs, MINUTE)
})

test('stopping a migrated timer after a clock rollback preserves valid session chronology', () => {
  const running = startTimer(emptyWorkspace(), timestamp)
  const timer = { ...running.timer, strategy: undefined, changedAt: null, runningSince: timestamp + 4 * MINUTE, elapsedMs: MINUTE }
  const imported = parseBackup(JSON.stringify(makeBackup({ ...running, timer })))
  const stopped = transitionTimer(imported, imported.timer, 'stop', timestamp - MINUTE)
  assert.equal(stopped.sessions[0].endedAt, timer.runningSince)
  assert.equal(parseBackup(JSON.stringify(makeBackup(stopped))).sessions[0].elapsedMs, MINUTE)
})

test('a long session can be corrected or deleted atomically without deleting its check-ins', async t => {
  const { repository, db } = fixture(t)
  const other = new WorkspaceRepository(db, () => null)
  await repository.update(data => ({ ...data, preferences: { ...data.preferences, focusStrategy: 'flowtime' } }))
  await repository.update(data => startTimer(data, timestamp))
  const timer = (await repository.load()).timer
  await repository.update(data => ({ ...data, observations: [{
    id: crypto.randomUUID(), tag: 'Calm', timestamp, createdAt: timestamp, updatedAt: timestamp, activityId: null, sessionId: timer.id,
  }] }))
  await repository.update(data => transitionTimer(data, timer, 'finish', timestamp + 181 * MINUTE))
  const original = await repository.load()
  const session = original.sessions[0]
  assert.equal(dailySummary(original, date).focusMs, 0)
  assert.equal(weeklySummary(original, date).focusMs, 0)
  assert.equal((await repository.update(data => reviewLongSession(data, session, 50 * MINUTE))).status, 'applied')
  assert.equal((await other.update(data => reviewLongSession(data, session, null))).status, 'unchanged')
  const corrected = await other.load()
  assert.equal(dailySummary(corrected, date).focusMs, 50 * MINUTE)
  assert.equal(weeklySummary(corrected, date).focusMs, 50 * MINUTE)
  assert.equal(corrected.breakOffer.minutes, 10)
  assert.equal(parseBackup(JSON.stringify(makeBackup(corrected))).sessions[0].originalElapsedMs, 181 * MINUTE)
  await other.update(data => reviewLongSession(data, corrected.sessions[0], null))
  const deleted = await repository.load()
  assert.equal(deleted.sessions.length, 0)
  assert.equal(deleted.sessionEvents.length, 0)
  assert.equal(deleted.breakOffer, null)
  assert.equal(deleted.observations.length, 1)
  assert.equal(deleted.observations[0].sessionId, null)
})

test('weekly summary counts evidence and only offers a pattern with enough days', () => {
  const data = emptyWorkspace()
  data.activities = [{ ...newActivity(date, 'Plan'), category: 'Work', completedAt: timestamp }]
  data.observations = [7, 8, 8, 12, 12].map((day, index) => ({
    tag: index === 1 ? 'Calm' : 'Focused',
    timestamp: new Date(2026, 11, day, index < 4 ? 9 : 21).getTime(),
    activityId: index === 0 ? data.activities[0].id : null,
    sessionId: null,
  }))
  data.sessions = [
    { mode: 'focus', endedAt: timestamp, elapsedMs: 30 * MINUTE },
    { mode: 'break', endedAt: timestamp, elapsedMs: 5 * MINUTE },
  ]
  const week = weeklySummary(data, date)
  assert.equal(week.monday, '2026-12-07')
  assert.equal(week.sunday, '2026-12-13')
  assert.equal(week.focusMs, 30 * MINUTE)
  assert.equal(week.categories.get('Work'), 1)
  assert.equal(week.checkIns.get('Focused'), 4)
  assert.equal(week.linkedActivities, 1)
  assert.deepEqual(week.pattern, { block: 'Morning', count: 4 })
  assert.equal(weeklySummary({ ...data, observations: data.observations.slice(0, 2) }, date).pattern, null)
})

test('weekly context uses linked records, the latest in-session rating, and sample thresholds', () => {
  const data = emptyWorkspace()
  const time = (day, hour = 10) => new Date(2026, 11, day, hour).getTime()
  const activity = newActivity(date, 'Plan')
  data.activities = [activity]
  const minutes = [10, 20, 30, 40, 50, 60, 240]
  data.sessions = minutes.map((duration, index) => ({
    id: `session-${index}`,
    mode: 'focus',
    strategy: index < 3 ? 'open' : 'flowtime',
    activityId: index === 0 ? activity.id : 'removed',
    startedAt: time(7 + index % 2),
    endedAt: time(7 + index % 2) + duration * MINUTE,
    elapsedMs: duration * MINUTE,
    needsReview: index === 6,
  }))
  data.observations = data.sessions.map((row, index) => ({
    id: `check-in-${index}`,
    sessionId: row.id,
    activityId: row.activityId,
    timestamp: row.startedAt + MINUTE,
    energy: index < 3 ? 'Steady' : 'Peak',
  }))
  data.observations.push(
    { id: 'first', sessionId: 'session-0', timestamp: time(7), energy: 'Drained' },
    { id: 'after', sessionId: 'session-0', timestamp: time(7, 22), energy: 'Peak' },
    { id: 'unlinked', sessionId: 'missing', timestamp: time(7), energy: 'Drained' },
  )
  const week = weeklySummary(data, date)
  assert.equal(week.ratedCheckIns, 10)
  assert.equal(week.linkedActivities, 1)
  assert.equal(week.linkedSessions, 8)
  assert.equal(week.focusWithActivity, 1)
  assert.equal(week.focusMs, 210 * MINUTE)
  assert.equal(week.sessions.length, 6)
  assert.deepEqual(week.focusByMethod.get('open'), { count: 3, elapsedMs: 60 * MINUTE })
  assert.deepEqual(week.energyContext, {
    ratedSessions: 6, eligibleSessions: 6, pendingReview: 1,
    comparisons: [{ rating: 'Steady', count: 3, medianMs: 20 * MINUTE }, { rating: 'Peak', count: 3, medianMs: 50 * MINUTE }],
  })

  data.sessions[6].reviewedAt = time(9)
  const reviewed = weeklySummary(data, date).energyContext
  assert.equal(reviewed.ratedSessions, 7)
  assert.deepEqual(reviewed.comparisons[1], { rating: 'Peak', count: 4, medianMs: 55 * MINUTE })

  data.observations[1].timestamp = time(7)
  data.sessions[1].startedAt = time(7)
  assert.deepEqual(weeklySummary(data, date).energyContext.comparisons, [])
  assert.deepEqual(weeklySummary(data, '2026-12-20').energyContext, {
    ratedSessions: 0, eligibleSessions: 0, pendingReview: 0, comparisons: [],
  })
})

test('publishes an initial snapshot and observes subsequent repository writes', { timeout: 3000 }, async t => {
  const { repository, db } = fixture(t)
  await repository.initialize()
  const initial = Promise.withResolvers()
  const changed = Promise.withResolvers()
  const unsubscribe = repository.subscribe(data => {
    if (data.activities.length) changed.resolve(data.activities[0].title)
    else initial.resolve()
  }, error => {
    initial.reject(error)
    changed.reject(error)
  })
  t.after(unsubscribe)
  await initial.promise
  const writer = new WorkspaceRepository(db, () => null)
  await writer.update(data => ({ ...data, activities: [newActivity(date, 'Updated snapshot')] }))
  assert.equal(await changed.promise, 'Updated snapshot')
})

test('a V1 backup and old IndexedDB timer keep remaining time and identity', async t => {
  const { repository, db } = fixture(t)
  const timer = {
    id: crypto.randomUUID(), mode: 'focus', activityId: null, startedAt: timestamp, changedAt: timestamp + MINUTE,
    endsAt: timestamp + 26 * MINUTE, remainingMs: 20 * MINUTE, durationMs: 25 * MINUTE,
  }
  const legacy = { ...emptyWorkspace(), timer }
  const oldBackup = { ...makeBackup(legacy), version: 1 }
  const imported = parseBackup(JSON.stringify(oldBackup))
  assert.equal(imported.timer.id, timer.id)
  assert.equal(imported.timer.runningSince, timestamp + 6 * MINUTE)
  assert.equal(imported.timer.elapsedMs, 5 * MINUTE)
  await db.table('settings').put({ key: 'workspace', preferences: legacy.preferences, timerMode: 'focus', timer })
  assert.equal((await repository.load()).timer.runningSince, imported.timer.runningSince)
  oldBackup.workspace.timer = { ...timer, endsAt: null }
  const paused = parseBackup(JSON.stringify(oldBackup)).timer
  assert.equal(paused.id, timer.id)
  assert.equal(paused.runningSince, null)
  assert.equal(paused.elapsedMs, 5 * MINUTE)
})

test('a natural completion yields one alert receipt and manual completion yields none', async t => {
  const { repository, db } = fixture(t)
  const other = new WorkspaceRepository(db, () => null)
  await repository.update(data => ({
    ...data, preferences: { ...data.preferences, focusMinutes: 1, completionSound: true },
  }))
  await repository.update(data => startTimer(data, timestamp))
  const expected = (await repository.load()).timer
  const results = await Promise.all([
    repository.update(data => transitionTimer(data, expected, 'expire', timestamp + MINUTE)),
    other.update(data => transitionTimer(data, expected, 'expire', timestamp + MINUTE)),
  ])
  const receipts = results.flatMap(result => result.completion ? [result.completion] : [])
  assert.deepEqual(receipts, [{ id: expected.id, mode: 'focus', endedAt: timestamp + MINUTE, sound: true, notification: false }])
  await repository.update(data => ({
    ...data, timerMode: 'focus', preferences: { ...data.preferences, focusStrategy: 'flowtime' },
  }))
  await repository.update(data => startTimer(data, timestamp + MINUTE))
  const flow = (await repository.load()).timer
  const finish = await repository.update(data => transitionTimer(data, flow, 'finish', timestamp + 36 * MINUTE))
  assert.equal(finish.completion, null)
  const saved = await repository.load()
  assert.equal(saved.breakOffer.minutes, 7)
  const restored = fixture(t).repository
  await restored.restore(JSON.stringify(makeBackup(saved)), true)
  assert.deepEqual((await restored.load()).breakOffer, saved.breakOffer)
})

test('energy-only records round-trip and old observations retain missing energy', async t => {
  const { addCheckIn } = await import('../src/utils/checkIns.js')
  const { repository } = fixture(t)
  await repository.update(data => addCheckIn(data, { id: crypto.randomUUID(), timestamp, energy: 'Drained' }))
  const workspace = await repository.load()
  const restored = parseBackup(JSON.stringify(makeBackup(workspace)))
  assert.equal(restored.observations[0].tag, null)
  assert.equal(restored.observations[0].energy, 'Drained')
  assert.match(exportCsv(restored, 'observations'), /"Energy"\r\n.*"Drained"/)
  const old = makeBackup({ ...workspace, observations: [{ ...workspace.observations[0], tag: 'Calm', energy: undefined }] })
  old.version = 1
  assert.equal(parseBackup(JSON.stringify(old)).observations[0].energy, undefined)
})
