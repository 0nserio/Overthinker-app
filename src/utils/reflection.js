import { addDays, dateKey, startOfWeek } from './dates.js'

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
  for (const { tag } of observations) {
    if (tag) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }
  return { completed, sessions, focusMs, observations, counts }
}

const TIME_BLOCKS = ['Overnight', 'Morning', 'Afternoon', 'Evening']

export function weeklySummary(workspace, date) {
  const monday = startOfWeek(date)
  const sunday = addDays(monday, 6)
  const includes = day => day >= monday && day <= sunday
  const localDay = timestamp => dateKey(new Date(timestamp))
  const observations = workspace.observations.filter(row => includes(localDay(row.timestamp)))
  const sessions = workspace.sessions.filter(row => row.mode === 'focus' && row.elapsedMs > 0 && includes(localDay(row.endedAt)))
  const planned = workspace.activities.filter(row => includes(row.date))
  const completed = workspace.activities.filter(row => row.completedAt !== null && includes(localDay(row.completedAt)))
  const categories = new Map()
  for (const row of planned) {
    const name = row.category || 'Uncategorised'
    categories.set(name, (categories.get(name) ?? 0) + 1)
  }

  const checkIns = new Map()
  const timeOfDay = new Map(TIME_BLOCKS.map(label => [label, 0]))
  for (const row of observations) {
    if (row.tag) checkIns.set(row.tag, (checkIns.get(row.tag) ?? 0) + 1)
    const block = TIME_BLOCKS[Math.floor(new Date(row.timestamp).getHours() / 6)]
    timeOfDay.set(block, timeOfDay.get(block) + 1)
  }
  const distinctDays = new Set(observations.map(row => localDay(row.timestamp))).size
  const ranked = [...timeOfDay].sort((a, b) => b[1] - a[1])
  const [block, count] = ranked[0]
  const enough = observations.length >= 5 && distinctDays >= 3
  return {
    monday, sunday, observations, sessions, planned, completed,
    focusMs: sessions.reduce((sum, row) => sum + row.elapsedMs, 0),
    categories, checkIns, timeOfDay,
    linkedActivities: observations.filter(row => row.activityId).length,
    linkedSessions: observations.filter(row => row.sessionId).length,
    pattern: enough && count > ranked[1][1] ? { block, count } : null,
    enough,
  }
}
