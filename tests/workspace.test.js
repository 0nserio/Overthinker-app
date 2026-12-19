import assert from 'node:assert/strict'
import test from 'node:test'
import { emptyWorkspace } from '../src/data/workspaceModel.js'
import { findConflicts, newActivity, validateActivity } from '../src/utils/activities.js'
import { addDays, addMonths, calendarDays, isDateKey } from '../src/utils/dates.js'
import { dailySummary, reflectionStreak } from '../src/utils/reflection.js'
import { captureTimer, chooseFlowBreak, elapsedTime, MINUTE, remainingTime, startTimer, suggestFlowBreak, timerDeadline, transitionTimer } from '../src/utils/timer.js'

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
  const paused = transitionTimer(running, running.timer, 'pause', pauseAt)
  assert.equal(remainingTime(paused.timer, pauseAt + MINUTE), 40_000)
  assert.equal(remainingTime(running.timer, 0), MINUTE)
  const resumedAt = pauseAt + MINUTE
  const resumed = transitionTimer(paused, paused.timer, 'resume', resumedAt)
  const completed = transitionTimer(resumed, resumed.timer, 'expire', resumedAt + MINUTE)
  assert.equal(completed.sessions[0].elapsedMs, MINUTE)
  assert.equal(completed.sessions[0].endedAt, resumedAt + 40_000)
  assert.equal(completed.sessions[0].activityId, 'activity')
  assert.equal(completed.timerMode, 'break')
  assert.equal(transitionTimer(completed, resumed.timer, 'expire', resumedAt + MINUTE), completed)
})

test('stop and reset preserve history and breaks respect preferences', () => {
  const initial = emptyWorkspace()
  const running = startTimer(initial, 1000, 'focus')
  const stopped = transitionTimer(running, running.timer, 'stop', 31_000)
  assert.equal(stopped.sessions[0].elapsedMs, 30_000)
  assert.equal(stopped.sessions[0].status, 'stopped')
  const restarted = startTimer(stopped, 32_000, 'restart')
  const reset = transitionTimer(restarted, restarted.timer, 'reset', 32_000)
  assert.equal(reset.sessions[1].status, 'reset')
  const disabled = { ...reset, timerMode: 'break', preferences: { ...reset.preferences, breakMinutes: 0 } }
  assert.equal(startTimer(disabled, 33_000, 'break'), disabled)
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

test('a stale check-in edit or undo leaves the newer record intact', async () => {
  const { changeCheckIn } = await import('../src/utils/checkIns.js')
  const original = { id: 'check-in', tag: 'Calm', updatedAt: Date.now() }
  const initial = { ...emptyWorkspace(), observations: [original] }
  const edited = changeCheckIn(initial, original, row => ({ ...row, tag: 'Curious' }))
  assert.ok(edited.observations[0].updatedAt > original.updatedAt)
  assert.equal(changeCheckIn(edited, original, () => null), edited)
  assert.deepEqual(changeCheckIn(edited, edited.observations[0], () => null).observations, [])
})

test('Open tracks elapsed time without a deadline and flags a long run without truncating it', () => {
  const initial = emptyWorkspace()
  initial.preferences.focusStrategy = 'open'
  const start = 1000
  const open = startTimer(initial, start, 'open')
  assert.equal(timerDeadline(open.timer), null)
  assert.equal(captureTimer(open.timer, start + MINUTE), open.timer)
  assert.equal(transitionTimer(open, open.timer, 'expire', start + 200 * MINUTE), open)
  const paused = transitionTimer(open, open.timer, 'pause', start + 200 * MINUTE)
  assert.equal(elapsedTime(paused.timer, start + 400 * MINUTE), 200 * MINUTE)
  const resumed = transitionTimer(paused, paused.timer, 'resume', start + 500 * MINUTE)
  const finished = transitionTimer(resumed, resumed.timer, 'finish', start + 501 * MINUTE)
  assert.equal(finished.sessions[0].elapsedMs, 201 * MINUTE)
  assert.equal(finished.sessions[0].needsReview, true)
  assert.equal(finished.sessions[0].status, 'completed')
  assert.equal(finished.breakOffer, null)
})

test('Flowtime applies the ratio and bounds to active time, then allows adjust or skip once', () => {
  const initial = emptyWorkspace()
  initial.preferences.focusStrategy = 'flowtime'
  assert.equal(suggestFlowBreak(0, initial.preferences), 1)
  assert.equal(suggestFlowBreak(250 * MINUTE, initial.preferences), 30)
  assert.equal(suggestFlowBreak(36 * MINUTE, { ...initial.preferences, flowRatio: 4 }), 9)
  const running = startTimer(initial, 0, 'flow')
  const paused = transitionTimer(running, running.timer, 'pause', 10 * MINUTE)
  const resumed = transitionTimer(paused, paused.timer, 'resume', 90 * MINUTE)
  const offered = transitionTimer(resumed, resumed.timer, 'finish', 115 * MINUTE)
  assert.equal(offered.sessions[0].elapsedMs, 35 * MINUTE)
  assert.deepEqual(offered.breakOffer, { sessionId: 'flow', minutes: 7, min: 1, max: 30 })
  assert.equal(chooseFlowBreak(offered, 'flow', 31), offered)
  assert.equal(chooseFlowBreak(offered, 'other', 8), offered)
  const started = chooseFlowBreak(offered, 'flow', 8, 116 * MINUTE, 'break')
  assert.equal(started.timer.durationMs, 8 * MINUTE)
  assert.equal(started.timer.strategy, 'flowtime')
  assert.equal(started.breakOffer, null)
  assert.equal(chooseFlowBreak(started, 'flow', null), started)
  const skipped = chooseFlowBreak(offered, 'flow', null)
  assert.equal(skipped.timerMode, 'focus')
  assert.equal(skipped.breakOffer, null)
})

test('Brain Dump links an Open thought and surfaces active inbox thoughts once focus is over', async () => {
  const { addThoughtCapture, sessionThoughts } = await import('../src/utils/thoughts.js')
  const initial = emptyWorkspace()
  initial.preferences.focusStrategy = 'open'
  const started = startTimer(initial, 1000, 'focus-session')
  const empty = addThoughtCapture(started, '   ', { id: 'ignored', timestamp: 1100 })
  assert.equal(empty, started)
  const captured = addThoughtCapture(started, '  A useful thought  ', { id: 'thought', timestamp: 1200 })
  assert.equal(captured.thoughts[0].body, 'A useful thought')
  assert.equal(captured.thoughts[0].sessionId, 'focus-session')
  assert.deepEqual(sessionThoughts(captured), [])
  const finished = transitionTimer(captured, captured.timer, 'finish', 3000)
  assert.deepEqual(sessionThoughts(finished).map(row => row.id), ['thought'])
  const released = { ...finished, thoughts: [{ ...finished.thoughts[0], status: 'let-go' }] }
  assert.deepEqual(sessionThoughts(released), [])
})

test('optional energy is recorded without inventing a mental-state tag or assigning a different activity', async () => {
  const { addCheckIn } = await import('../src/utils/checkIns.js')
  const start = new Date(2026, 11, 12, 12).getTime()
  const initial = emptyWorkspace()
  initial.preferences.focusStrategy = 'open'
  initial.activities = [{ ...newActivity(day, 'Planned but unlinked'), start: '11:00', end: '13:00' }]
  const open = startTimer(initial, start, 'session')
  const logged = addCheckIn(open, { energy: 'Peak', id: 'entry', timestamp: start + MINUTE })
  const [entry] = logged.observations
  assert.equal(entry.tag, null)
  assert.equal(entry.energy, 'Peak')
  assert.equal(entry.activityId, null)
  assert.equal(entry.sessionId, 'session')
  assert.equal(dailySummary(logged, day).counts.size, 0)
  assert.equal(addCheckIn(logged, { energy: 'Other', timestamp: start }), logged)
})
