import { addDays, dateKey } from './dates.js'

export function reflectionStreak(reflections, today) {
  const days = new Set(reflections.map(reflection => reflection.date))
  let day = days.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (days.has(day)) {
    streak += 1
    day = addDays(day, -1)
  }
  return streak
}

export function dailySummary(workspace, day) {
  const completed = workspace.activities.filter(activity =>
    activity.completedAt !== null && dateKey(new Date(activity.completedAt)) === day
  )
  const sessions = workspace.sessions.filter(session =>
    session.mode === 'focus' && dateKey(new Date(session.endedAt)) === day && session.elapsedMs > 0
  )
  const focusMs = sessions.reduce((total, session) => total + session.elapsedMs, 0)
  const observations = workspace.observations.filter(observation =>
    dateKey(new Date(observation.timestamp)) === day
  )
  const counts = new Map()
  for (const { tag } of observations) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  return { completed, sessions, focusMs, observations, counts }
}
