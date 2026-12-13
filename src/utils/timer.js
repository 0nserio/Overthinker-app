export const FOCUS_PRESETS = [15, 25, 45, 60, 90]
export const MINUTE = 60_000
export const FOCUS_STRATEGIES = ['pomodoro', 'open', 'flowtime']
export const STRATEGY_LABELS = { pomodoro: 'Pomodoro', open: 'Open', flowtime: 'Flowtime' }
export const LONG_RUN_MS = 180 * MINUTE

export function defaultDuration(mode, preferences) {
  if (mode === 'break') return preferences.breakMinutes * MINUTE
  return (preferences.focusStrategy ?? 'pomodoro') === 'pomodoro' ? preferences.focusMinutes * MINUTE : null
}

export function suggestFlowBreak(elapsedMs, preferences) {
  const { flowRatio, flowMin, flowMax } = preferences
  return Math.max(flowMin, Math.min(flowMax, Math.round(elapsedMs / MINUTE / flowRatio)))
}

export function needsSessionReview(timer, now) {
  return Boolean(timer.needsReview || (timer.mode === 'focus' && timer.durationMs === null &&
    timer.runningSince !== null && now - timer.runningSince >= LONG_RUN_MS))
}

export function elapsedTime(timer, now = Date.now()) {
  const elapsed = timer.elapsedMs + (timer.runningSince === null ? 0 : Math.max(0, now - timer.runningSince))
  return timer.durationMs === null ? elapsed : Math.min(timer.durationMs, elapsed)
}

export function remainingTime(timer, now = Date.now()) {
  return timer.durationMs === null ? null : timer.durationMs - elapsedTime(timer, now)
}

export function captureTimer(timer, now = Date.now()) {
  return timer && now >= timer.startedAt && (timer.durationMs === null || remainingTime(timer, now) > 0) ? timer : null
}

export function timerDeadline(timer) {
  if (!timer || timer.runningSince === null || timer.durationMs === null) return null
  return timer.runningSince + timer.durationMs - timer.elapsedMs
}

export function timerChangedAt(timer) {
  // Older format 2 exports may have a null change time for a migrated timer.
  return timer.changedAt ?? timer.runningSince ?? timer.startedAt + timer.elapsedMs
}

export function startTimer(workspace, now = Date.now(), id = crypto.randomUUID()) {
  if (workspace.timer) return workspace
  const { timerMode, preferences } = workspace
  const durationMs = defaultDuration(timerMode, preferences)
  if (durationMs === 0 || (timerMode === 'break' && workspace.breakOffer)) return workspace
  return beginTimer(workspace, now, id, durationMs, timerMode === 'focus' ? preferences.focusStrategy ?? 'pomodoro' : 'pomodoro')
}

function beginTimer(workspace, now, id, durationMs, strategy) {
  const { timerMode, preferences } = workspace
  return {
    ...workspace,
    breakOffer: null,
    timer: {
      id,
      mode: timerMode,
      strategy,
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

export function chooseFlowBreak(workspace, sessionId, minutes, now = Date.now(), id = crypto.randomUUID()) {
  const offer = workspace.breakOffer
  if (!offer || workspace.timer || workspace.timerMode !== 'break' || offer.sessionId !== sessionId) return workspace
  if (minutes === null) return { ...workspace, breakOffer: null, timerMode: 'focus' }
  if (!Number.isInteger(minutes) || minutes < offer.min || minutes > offer.max) return workspace
  return beginTimer(workspace, now, id, minutes * MINUTE, 'flowtime')
}

function finishTimer(workspace, timer, now, action, due) {
  const expired = due !== null && now >= due
  const completed = expired || action === 'finish'
  const endedAt = Math.max(timerChangedAt(timer), expired ? due : now)
  const session = {
    id: timer.id,
    mode: timer.mode,
    strategy: timer.strategy ?? 'pomodoro',
    activityId: timer.activityId,
    startedAt: timer.startedAt,
    endedAt,
    elapsedMs: elapsedTime(timer, endedAt),
    status: completed ? 'completed' : action === 'reset' ? 'reset' : 'stopped',
    completion: expired ? 'deadline' : completed ? 'manual' : null,
    needsReview: needsSessionReview(timer, endedAt),
  }
  const { preferences } = workspace
  const breakOffer = completed && timer.mode === 'focus' && session.strategy === 'flowtime'
    ? { sessionId: session.id, minutes: suggestFlowBreak(session.elapsedMs, preferences), min: preferences.flowMin, max: preferences.flowMax }
    : null
  const breakAvailable = completed && timer.mode === 'focus' && session.strategy === 'pomodoro' && preferences.breakMinutes > 0
  const restartingBreak = !completed && action === 'reset' && timer.mode === 'break' && session.strategy === 'pomodoro'
  return {
    ...workspace,
    timer: null,
    timerMode: breakOffer || breakAvailable || restartingBreak ? 'break' : 'focus',
    breakOffer,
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
  if (action === 'stop' || action === 'reset' || (action === 'finish' && timer.durationMs === null)) return finishTimer(workspace, timer, now, action, due)
  if ((action !== 'pause' || !running) && (action !== 'resume' || running)) return workspace
  if (dueNow) return finishTimer(workspace, timer, now, action, due)
  const changedAt = Math.max(now, timerChangedAt(timer))
  return {
    ...workspace,
    timer: {
      ...timer,
      elapsedMs: elapsedTime(timer, changedAt),
      needsReview: needsSessionReview(timer, changedAt),
      runningSince: action === 'resume' ? changedAt : null,
      changedAt,
      revision: timer.revision + 1,
    },
  }
}

export function formatCountdown(milliseconds) {
  return clockLabel(Math.ceil(milliseconds / 1000))
}

export function formatElapsed(milliseconds) {
  return clockLabel(Math.floor(milliseconds / 1000))
}

function clockLabel(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export function formatDuration(milliseconds) {
  if (milliseconds > 0 && milliseconds < MINUTE) return '<1 min'
  const minutes = Math.round(milliseconds / MINUTE)
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours} hr${minutes % 60 ? ` ${minutes % 60} min` : ''}` : `${minutes} min`
}
