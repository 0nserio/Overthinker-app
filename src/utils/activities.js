import { dateKey, formatTime, isDateKey } from './dates.js'

export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

export function uniqueLabels(labels) {
  const result = new Map()
  for (const label of labels) {
    const text = label.trim()
    if (text && !result.has(text.toLowerCase())) result.set(text.toLowerCase(), text)
  }
  return [...result.values()]
}

export function validateActivity(activity) {
  if (!activity.title.trim()) return 'Enter an activity name.'
  if (!isDateKey(activity.date)) return 'Choose a valid date.'
  if ([activity.start, activity.end].some(time => time && !TIME_PATTERN.test(time))) {
    return 'Enter a valid start or end time.'
  }
  if (activity.start && activity.end && activity.end <= activity.start) {
    return 'End time must be after start time.'
  }
  return ''
}

export function findConflicts(candidate, activities) {
  if (!candidate.start || !candidate.end) return []
  return activities.filter(activity =>
    activity.id !== candidate.id && activity.date === candidate.date &&
    activity.start && activity.end &&
    candidate.start < activity.end && activity.start < candidate.end
  )
}

export function activitiesOn(activities, date) {
  return activities
    .filter(activity => activity.date === date)
    .sort((first, second) => (first.start || first.end || '24:00').localeCompare(second.start || second.end || '24:00'))
}

export function currentActivity(activities, now = new Date()) {
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return activitiesOn(activities, dateKey(now)).find(activity =>
    !activity.completedAt && activity.start && activity.end && activity.start <= time && time < activity.end
  )
}

export function activityTime(activity) {
  if (activity.start && activity.end) return `${formatTime(activity.start)} – ${formatTime(activity.end)}`
  if (activity.start) return formatTime(activity.start)
  if (activity.end) return `Until ${formatTime(activity.end)}`
  return ''
}

export function newActivity(date, title = '') {
  const now = Date.now()
  return {
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    title,
    date,
    start: '',
    end: '',
    category: '',
    tags: [],
    completedAt: null,
  }
}
