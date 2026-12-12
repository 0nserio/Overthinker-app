export const FOCUS_PRESETS = [15, 25, 45, 60, 90]
export const MINUTE = 60_000

export function remainingTime(timer, now = Date.now()) {
  const remaining = timer.endsAt === null ? timer.remainingMs : timer.endsAt - now
  return Math.max(0, Math.min(timer.durationMs, remaining))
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
      endsAt: now + durationMs,
      remainingMs: durationMs,
      durationMs,
    },
  }
}

export function finishTimer(workspace, timerId, now, outcome = 'completed') {
  const { timer } = workspace
  if (!timer || timer.id !== timerId) return workspace
  const remaining = remainingTime(timer, now)
  if (outcome === 'completed' && remaining > 0) return workspace
  const completed = remaining === 0
  const session = {
    id: timer.id,
    mode: timer.mode,
    activityId: timer.activityId,
    startedAt: timer.startedAt,
    endedAt: Math.max(timer.startedAt, completed ? (timer.endsAt ?? now) : now),
    elapsedMs: Math.min(timer.durationMs, timer.durationMs - remaining),
    status: completed ? 'completed' : outcome,
  }
  const breakAvailable = completed && timer.mode === 'focus' && workspace.preferences.breakMinutes > 0
  const restartingBreak = !completed && outcome === 'reset' && timer.mode === 'break'
  return {
    ...workspace,
    timer: null,
    timerMode: breakAvailable || restartingBreak ? 'break' : 'focus',
    sessions: [...workspace.sessions, session],
  }
}

export function toggleTimerPause(workspace, timerId, now) {
  const { timer } = workspace
  if (!timer || timer.id !== timerId) return workspace
  const remainingMs = remainingTime(timer, now)
  if (remainingMs === 0) return finishTimer(workspace, timerId, now)
  return {
    ...workspace,
    timer: {
      ...timer,
      remainingMs,
      changedAt: now,
      endsAt: timer.endsAt === null ? now + remainingMs : null,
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
