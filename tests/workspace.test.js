import assert from 'node:assert/strict'
import test from 'node:test'
import { createLocalWorkspace, emptyWorkspace, STORAGE_KEY } from '../src/services/workspace.js'
import { findConflicts, newActivity, validateActivity } from '../src/utils/activities.js'
import { addDays, addMonths, calendarDays, isDateKey } from '../src/utils/dates.js'
import { dailySummary, reflectionStreak } from '../src/utils/reflection.js'
import { finishTimer, MINUTE, remainingTime, startTimer, toggleTimerPause } from '../src/utils/timer.js'

const day = '2026-12-12'

test('activity validation and overlap allow adjacent blocks, optional times and rescheduling', () => {
  const first = { ...newActivity(day, 'First'), start: '09:00', end: '10:00' }
  const next = { ...newActivity(day, 'Next'), start: '10:00', end: '11:00' }
  const overlap = { ...newActivity(day, 'Overlap'), start: '09:30', end: '10:30' }
  assert.equal(validateActivity({ ...next, end: '' }), '')
  assert.match(validateActivity({ ...next, end: '09:00' }), /after start/)
  assert.match(validateActivity({ ...next, date: '2026-02-31' }), /valid date/)
  assert.deepEqual(findConflicts(next, [first, next]), [])
  assert.deepEqual(findConflicts(overlap, [first, next]), [first, next])
  assert.deepEqual(findConflicts({ ...overlap, date: addDays(day, 1) }, [first, next]), [])
  assert.deepEqual(findConflicts({ ...overlap, start: '' }, [first, next]), [])
})

test('calendar uses local dates across leap days and month boundaries', () => {
  assert.equal(addMonths('2024-01-31', 1), '2024-02-29')
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(isDateKey('2025-02-29'), false)
  assert.deepEqual(calendarDays(day, 'day'), [day])
  assert.deepEqual(calendarDays(day, 'week'), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', day, '2026-12-13'])
  assert.equal(calendarDays(day, 'month').length, 42)
})

test('timer elapsed time excludes pauses and completing twice records one session', () => {
  const initial = emptyWorkspace()
  initial.preferences.focusMinutes = 1
  initial.preferences.focusActivityId = 'activity'
  const start = 1000
  const running = startTimer(initial, start, 'session')
  const pauseAt = start + 20_000
  const paused = toggleTimerPause(running, 'session', pauseAt)
  assert.equal(remainingTime(paused.timer, pauseAt + MINUTE), 40_000)
  assert.equal(remainingTime(running.timer, 0), MINUTE)
  const resumedAt = pauseAt + MINUTE
  const resumed = toggleTimerPause(paused, 'session', resumedAt)
  const completed = finishTimer(resumed, 'session', resumedAt + MINUTE)
  assert.equal(completed.sessions[0].elapsedMs, MINUTE)
  assert.equal(completed.sessions[0].endedAt, resumedAt + 40_000)
  assert.equal(completed.sessions[0].activityId, 'activity')
  assert.equal(completed.timerMode, 'break')
  assert.equal(finishTimer(completed, 'session', resumedAt + MINUTE), completed)
})

test('stop and reset preserve history and breaks respect preferences', () => {
  const initial = emptyWorkspace()
  const running = startTimer(initial, 1000, 'focus')
  const stopped = finishTimer(running, 'focus', 31_000, 'stopped')
  assert.equal(stopped.sessions[0].elapsedMs, 30_000)
  assert.equal(stopped.sessions[0].status, 'stopped')
  const restarted = startTimer(stopped, 32_000, 'restart')
  const reset = finishTimer(restarted, 'restart', 32_000, 'reset')
  assert.equal(reset.sessions[1].status, 'reset')
  const disabled = { ...reset, timerMode: 'break', preferences: { ...reset.preferences, breakMinutes: 0 } }
  assert.equal(startTimer(disabled, 33_000, 'break'), disabled)
})

test('the local adapter reads the latest state and preserves failed or unreadable writes', () => {
  const values = new Map()
  let failWrites = false
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => {
      if (failWrites) throw new Error('quota')
      values.set(key, value)
    },
  }
  const firstTab = createLocalWorkspace(() => storage)
  const secondTab = createLocalWorkspace(() => storage)
  firstTab.update(data => ({ ...data, activities: [newActivity(day, 'First')] }))
  secondTab.update(data => ({ ...data, customTags: ['Restless'] }))
  assert.equal(firstTab.load().activities[0].title, 'First')
  assert.deepEqual(firstTab.load().customTags, ['Restless'])
  failWrites = true
  assert.throws(() => secondTab.update(data => ({ ...data, activities: [] })), /could not be saved/)
  assert.equal(firstTab.load().activities.length, 1)
  values.set(STORAGE_KEY, '{incomplete')
  assert.throws(() => firstTab.update(() => emptyWorkspace()), /could not be read/)
  assert.equal(values.get(STORAGE_KEY), '{incomplete')
})

test('reflection streaks and daily totals use meaningful local activity', () => {
  const workspace = emptyWorkspace()
  const noon = new Date(2026, 11, 12, 12).getTime()
  workspace.reflections = [{ date: '2026-12-11' }, { date: '2026-12-10' }, { date: '2026-12-08' }]
  workspace.activities = [{ ...newActivity('2026-12-11', 'Finished today'), completedAt: noon }]
  workspace.sessions = [{ mode: 'focus', endedAt: noon, elapsedMs: MINUTE }, { mode: 'break', endedAt: noon, elapsedMs: MINUTE }]
  workspace.observations = [{ tag: 'Calm', timestamp: noon }, { tag: 'Calm', timestamp: noon + 1000 }]
  assert.equal(reflectionStreak(workspace.reflections, day), 2)
  assert.equal(reflectionStreak(workspace.reflections, '2026-12-15'), 0)
  const summary = dailySummary(workspace, day)
  assert.equal(summary.completed.length, 1)
  assert.equal(summary.focusMs, MINUTE)
  assert.equal(summary.counts.get('Calm'), 2)
})
