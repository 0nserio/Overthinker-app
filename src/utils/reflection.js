import { addDays, dateKey, startOfWeek } from './dates.js'
import { ENERGY_RATINGS } from '../data/workspaceModel.js'
import { hasPendingReview } from './focusSessions.js'

export function sameReflection(first, second) {
  return first?.id === second?.id && first?.updatedAt === second?.updatedAt && first?.text === second?.text
}

export function saveReflection(workspace, date, text, base, now = Date.now()) {
  const existing = workspace.reflections.find(entry => entry.date === date)
  if (!sameReflection(existing, base)) return workspace
  const reflection = {
    id: existing?.id ?? crypto.randomUUID(), date, text,
    createdAt: existing ? existing.createdAt : now,
    updatedAt: existing ? Math.max(now, existing.updatedAt + 1) : now,
  }
  return { ...workspace, reflections: [...workspace.reflections.filter(entry => entry.date !== date), reflection] }
}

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
  const allSessions = workspace.sessions.filter(session =>
    session.mode === 'focus' && dateKey(new Date(session.endedAt)) === day && session.elapsedMs > 0
  )
  const sessions = allSessions.filter(session => !hasPendingReview(session))
  const focusMs = sessions.reduce((total, session) => total + session.elapsedMs, 0)
  const observations = workspace.observations.filter(observation =>
    dateKey(new Date(observation.timestamp)) === day
  )
  const counts = new Map()
  for (const { tag } of observations) {
    if (tag) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }
  return { completed, sessions, focusMs, observations, counts, pendingReview: allSessions.length - sessions.length }
}

const TIME_BLOCKS = ['Overnight', 'Morning', 'Afternoon', 'Evening']
const localDay = timestamp => dateKey(new Date(timestamp))

function energyContext(sessions, observations, pendingReview) {
  const eligible = new Map(sessions.map(row => [row.id, row]))
  const latest = new Map()
  for (const entry of observations) {
    const session = eligible.get(entry.sessionId)
    if (!entry.energy || !session || entry.timestamp < session.startedAt || entry.timestamp > session.endedAt) continue
    const previous = latest.get(session.id)
    if (!previous || entry.timestamp > previous.timestamp || (entry.timestamp === previous.timestamp && entry.id > previous.id)) {
      latest.set(session.id, entry)
    }
  }

  const groups = new Map(ENERGY_RATINGS.map(rating => [rating, { durations: [], days: new Set() }]))
  for (const [id, entry] of latest) {
    const session = eligible.get(id)
    const group = groups.get(entry.energy)
    group.durations.push(session.elapsedMs)
    group.days.add(localDay(entry.timestamp))
  }
  const comparisons = []
  for (const [rating, { durations, days }] of groups) {
    const count = durations.length
    if (count < 3 || days.size < 2) continue
    durations.sort((a, b) => a - b)
    const medianMs = (durations[Math.floor((count - 1) / 2)] + durations[Math.floor(count / 2)]) / 2
    comparisons.push({ rating, count, medianMs })
  }
  return {
    ratedSessions: latest.size,
    eligibleSessions: eligible.size,
    pendingReview,
    comparisons: comparisons.length >= 2 ? comparisons : [],
  }
}

export function weeklySummary(workspace, date) {
  const monday = startOfWeek(date)
  const sunday = addDays(monday, 6)
  const includes = day => day >= monday && day <= sunday
  const observations = workspace.observations.filter(row => includes(localDay(row.timestamp)))
  const allSessions = workspace.sessions.filter(row => row.mode === 'focus' && row.elapsedMs > 0 && includes(localDay(row.endedAt)))
  const sessions = allSessions.filter(row => !hasPendingReview(row))
  const planned = workspace.activities.filter(row => includes(row.date))
  const completed = workspace.activities.filter(row => row.completedAt !== null && includes(localDay(row.completedAt)))
  const categories = new Map()
  for (const row of planned) {
    const name = row.category || 'Uncategorised'
    categories.set(name, (categories.get(name) ?? 0) + 1)
  }

  const checkIns = new Map()
  const energyCounts = new Map()
  const timeOfDay = new Map(TIME_BLOCKS.map(label => [label, 0]))
  for (const row of observations) {
    if (row.tag) checkIns.set(row.tag, (checkIns.get(row.tag) ?? 0) + 1)
    if (row.energy) energyCounts.set(row.energy, (energyCounts.get(row.energy) ?? 0) + 1)
    const block = TIME_BLOCKS[Math.floor(new Date(row.timestamp).getHours() / 6)]
    timeOfDay.set(block, timeOfDay.get(block) + 1)
  }
  const distinctDays = new Set(observations.map(row => localDay(row.timestamp))).size
  const ranked = [...timeOfDay].sort((a, b) => b[1] - a[1])
  const [block, count] = ranked[0]
  const enough = observations.length >= 5 && distinctDays >= 3
  const activityIds = new Set(workspace.activities.map(row => row.id))
  const sessionIds = new Set(workspace.sessions.filter(row => !hasPendingReview(row)).map(row => row.id))
  if (workspace.timer) sessionIds.add(workspace.timer.id)
  const focusByMethod = new Map()
  for (const row of sessions) {
    const method = row.strategy ?? 'pomodoro'
    const totals = focusByMethod.get(method) ?? { count: 0, elapsedMs: 0 }
    totals.count += 1
    totals.elapsedMs += row.elapsedMs
    focusByMethod.set(method, totals)
  }
  return {
    monday, sunday, observations, sessions, planned, completed,
    focusMs: sessions.reduce((sum, row) => sum + row.elapsedMs, 0),
    categories, checkIns, timeOfDay, energyCounts, focusByMethod,
    ratedCheckIns: observations.filter(row => row.energy).length,
    linkedActivities: observations.filter(row => row.activityId && activityIds.has(row.activityId)).length,
    linkedSessions: observations.filter(row => row.sessionId && sessionIds.has(row.sessionId)).length,
    focusWithActivity: sessions.filter(row => row.activityId && activityIds.has(row.activityId)).length,
    energyContext: energyContext(sessions, observations, allSessions.length - sessions.length),
    pattern: enough && count > ranked[1][1] ? { block, count } : null,
    enough,
  }
}
