export const FOCUS_PRESETS = [15, 25, 45, 60, 90]
export const MINUTE = 60_000

export function elapsedTime(timer, now = Date.now()) {
  const elapsed = timer.elapsedMs + (timer.runningSince === null ? 0 : Math.max(0, now - timer.runningSince))
  return timer.durationMs === null ? elapsed : Math.min(timer.durationMs, elapsed)
}

export function remainingTime(timer, now = Date.now()) {
  return timer.durationMs === null ? null : timer.durationMs - elapsedTime(timer, now)
}

export function timerDeadline(timer) {
  if (!timer || timer.runningSince === null || timer.durationMs === null) return null
  return timer.runningSince + timer.durationMs - timer.elapsedMs
}

export function startTimer(workspace, now = Date.now(), id = crypto.randomUUID()) {
  if (workspace.timer) return workspace
  const { timerMode, preferences } = workspace
  const durationMs = (timerMode === 'focus' ? preferences.focusMinutes : preferences.breakMinutes) * MINUTE
  if (!durationMs) return workspace
  return {
    ...workspace,
    timer: {
      id,
      mode: timerMode,
      activityId: timerMode === 'focus' ? preferences.focusActivityId : null,
      startedAt: now,
      changedAt: now,
      runningSince: now,
      elapsedMs: 0,
      revision: 0,
      durationMs,
    },
  }
}

function finishTimer(workspace, timer, now, action, due) {
  const completed = due !== null && now >= due
  const endedAt = Math.max(timer.startedAt, timer.changedAt ?? timer.startedAt, completed ? due : now)
  const session = {
    id: timer.id,
    mode: timer.mode,
    activityId: timer.activityId,
    startedAt: timer.startedAt,
    endedAt,
    elapsedMs: elapsedTime(timer, endedAt),
    status: completed ? 'completed' : action === 'reset' ? 'reset' : 'stopped',
  }
  const breakAvailable = completed && timer.mode === 'focus' && workspace.preferences.breakMinutes > 0
  const restartingBreak = !completed && action === 'reset' && timer.mode === 'break'
  return {
    ...workspace,
    timer: null,
    timerMode: breakAvailable || restartingBreak ? 'break' : 'focus',
    sessions: [...workspace.sessions, session],
  }
}

export function transitionTimer(workspace, expected, action, now = Date.now()) {
  const { timer } = workspace
  if (!timer || timer.id !== expected.id || timer.revision !== expected.revision) return workspace
  const running = timer.runningSince !== null
  const due = timerDeadline(timer)
  const dueNow = due !== null && now >= due

  if (action === 'expire') return dueNow ? finishTimer(workspace, timer, now, action, due) : workspace
  if (action === 'stop' || action === 'reset') return finishTimer(workspace, timer, now, action, due)
  if ((action !== 'pause' || !running) && (action !== 'resume' || running)) return workspace
  if (dueNow) return finishTimer(workspace, timer, now, action, due)
  const changedAt = Math.max(now, timer.changedAt ?? timer.startedAt)
  return {
    ...workspace,
    timer: {
      ...timer,
      elapsedMs: elapsedTime(timer, changedAt),
      runningSince: action === 'resume' ? changedAt : null,
      changedAt,
      revision: timer.revision + 1,
    },
  }
}

export function formatCountdown(milliseconds) {
  const seconds = Math.ceil(milliseconds / 1000)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export function formatDuration(milliseconds) {
  if (milliseconds > 0 && milliseconds < MINUTE) return '<1 min'
  const minutes = Math.round(milliseconds / MINUTE)
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours} hr${minutes % 60 ? ` ${minutes % 60} min` : ''}` : `${minutes} min`
}
