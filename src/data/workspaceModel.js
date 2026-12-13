import { TIME_PATTERN, validateActivity } from '../utils/activities.js'
import { isDateKey } from '../utils/dates.js'
import { FOCUS_STRATEGIES, MINUTE } from '../utils/timer.js'

export const STORAGE_KEY = 'overthinker.workspace.v1'
export const ENERGY_RATINGS = ['Drained', 'Steady', 'Peak']
export const MENTAL_STATES = ['Focused', 'In flow', 'Distracted', 'Overthinking', 'Curious', 'Calm', 'Stuck', 'Tired']

export const DEFAULT_FOCUS_PREFERENCES = {
  focusStrategy: 'pomodoro',
  flowRatio: 5,
  flowMin: 1,
  flowMax: 30,
  completionSound: false,
  completionNotification: false,
}

export function emptyWorkspace() {
  return {
    version: 1,
    activities: [],
    notes: [],
    observations: [],
    customTags: [],
    tags: [],
    sessionEvents: [],
    thoughts: [],
    sessions: [],
    reflections: [],
    timer: null,
    timerMode: 'focus',
    breakOffer: null,
    preferences: {
      name: '',
      theme: 'system',
      sidebarCollapsed: false,
      focusMinutes: 25,
      breakMinutes: 5,
      focusActivityId: null,
      ...DEFAULT_FOCUS_PREFERENCES,
    },
  }
}

const isString = value => typeof value === 'string'
const isNumber = value => Number.isFinite(value) && Math.abs(value) <= 8.64e15
const isLink = value => value === null || isString(value)
const isTimestamp = value => value === null || isNumber(value)
const validList = (value, check) => Array.isArray(value) && value.every(check)
const validMinutes = (value, min) => Number.isInteger(value) && value >= min && value <= 180
const validMode = value => value === 'focus' || value === 'break'
const optional = (value, check) => value === undefined || check(value)
const isBoolean = value => typeof value === 'boolean'
const validStrategy = value => FOCUS_STRATEGIES.includes(value)

export function normalizePreferences(preferences) {
  return preferences && { ...DEFAULT_FOCUS_PREFERENCES, ...preferences }
}

function validActivity(activity) {
  return activity && ['id', 'title', 'date', 'start', 'end', 'category'].every(field => isString(activity[field])) &&
    [activity.start, activity.end].every(time => !time || TIME_PATTERN.test(time)) &&
    validList(activity.tags, isString) && isTimestamp(activity.completedAt) &&
    !validateActivity(activity)
}

function validNote(note) {
  return note && ['id', 'title', 'body'].every(field => isString(note[field])) &&
    [note.createdAt, note.updatedAt].every(isNumber) && isLink(note.activityId) && isLink(note.sessionId)
}

function validObservation(entry) {
  return entry && isString(entry.id) && isNumber(entry.timestamp) &&
    (entry.tag === null || nonempty(entry.tag, 30)) &&
    (entry.energy == null || ENERGY_RATINGS.includes(entry.energy)) &&
    (entry.tag !== null || ENERGY_RATINGS.includes(entry.energy)) &&
    isLink(entry.activityId) && isLink(entry.sessionId)
}

function validSession(session) {
  return session && isString(session.id) && validMode(session.mode) && isLink(session.activityId) &&
    [session.startedAt, session.endedAt, session.elapsedMs].every(isNumber) && session.elapsedMs >= 0 &&
    ['completed', 'stopped', 'reset'].includes(session.status)
}

function validLegacyTimer(timer) {
  return timer === null || (timer && isString(timer.id) && validMode(timer.mode) &&
    isLink(timer.activityId) && isNumber(timer.startedAt) && isTimestamp(timer.endsAt) &&
    isNumber(timer.durationMs) && isNumber(timer.remainingMs) &&
    timer.durationMs >= 60_000 && timer.durationMs <= 180 * 60_000 &&
    timer.remainingMs >= 0 && timer.remainingMs <= timer.durationMs)
}

function validTimer(timer) {
  return timer === null || (timer && isString(timer.id) && validMode(timer.mode) &&
    isLink(timer.activityId) && isNumber(timer.startedAt) && isTimestamp(timer.runningSince) &&
    optional(timer.strategy, validStrategy) && optional(timer.needsReview, isBoolean) &&
    (timer.durationMs === null ? timer.mode === 'focus' && ['open', 'flowtime'].includes(timer.strategy)
      : isNumber(timer.durationMs) && timer.durationMs >= MINUTE && timer.durationMs <= 180 * MINUTE &&
        (timer.mode === 'focus' ? timer.strategy !== 'open' && timer.strategy !== 'flowtime' : timer.strategy !== 'open')) &&
    isNumber(timer.elapsedMs) && timer.elapsedMs >= 0 && (timer.durationMs === null || timer.elapsedMs <= timer.durationMs) &&
    Number.isSafeInteger(timer.revision) && timer.revision >= 0)
}

export function timerChangedAt(timer) {
  // Older format 2 exports may have a null change time for a migrated timer.
  return timer.changedAt ?? timer.runningSince ?? timer.startedAt + timer.elapsedMs
}

function validTimerTimeline(timer) {
  if (!timer) return true
  const changedAt = timerChangedAt(timer)
  return isNumber(changedAt) && (timer.changedAt != null || timer.strategy === undefined) &&
    timer.elapsedMs <= changedAt - timer.startedAt &&
    (timer.runningSince === null || (timer.runningSince === changedAt && timer.elapsedMs < (timer.durationMs ?? Infinity)))
}

export function normalizeTimer(timer) {
  if (!timer || Object.hasOwn(timer, 'runningSince') || !validLegacyTimer(timer)) return timer
  const runningSince = timer.endsAt === null ? null : timer.endsAt - timer.remainingMs
  const elapsedMs = timer.durationMs - timer.remainingMs
  return {
    ...timer,
    runningSince,
    changedAt: runningSince ?? Math.max(timer.startedAt + elapsedMs, timer.changedAt ?? timer.startedAt),
    elapsedMs,
    revision: 0,
  }
}

function validReflection(entry) {
  return entry && isDateKey(entry.date) && isString(entry.text) && isNumber(entry.updatedAt)
}

function validPreferences(preferences) {
  return preferences && isString(preferences.name) && ['system', 'light', 'dark'].includes(preferences.theme) &&
    typeof preferences.sidebarCollapsed === 'boolean' && validMinutes(preferences.focusMinutes, 1) &&
    validMinutes(preferences.breakMinutes, 0) && isLink(preferences.focusActivityId)
}

export function validLegacyWorkspace(data) {
  return data?.version === 1 && validPreferences(data.preferences) && validMode(data.timerMode) &&
    (validLegacyTimer(data.timer) || validTimer(data.timer)) && validList(data.activities, validActivity) && validList(data.notes, validNote) &&
    validList(data.sessions, validSession) && validList(data.observations, validObservation) &&
    validList(data.reflections, validReflection) && validList(data.customTags, isString)
}

export const THOUGHT_STATUSES = ['inbox', 'do', 'park', 'explore', 'let-go']
export const COLLECTIONS = {
  activities: 'activities',
  sessions: 'focusSessions',
  sessionEvents: 'sessionEvents',
  observations: 'checkIns',
  tags: 'tags',
  notes: 'notes',
  reflections: 'reflections',
  thoughts: 'thoughts',
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const isUuid = value => isString(value) && uuidPattern.test(value)
const uuidLink = value => value === null || isUuid(value)
const bounded = (value, length) => isString(value) && value.length <= length
const nonempty = (value, length) => bounded(value, length) && Boolean(value.trim())
export const tagKey = label => label.trim().toLowerCase()

// Field lists keep imported records within the application's data model.
const shapes = {
  activities: ['id', 'title', 'date', 'start', 'end', 'category', 'tags', 'completedAt', 'createdAt', 'updatedAt'],
  notes: ['id', 'title', 'body', 'createdAt', 'updatedAt', 'activityId', 'sessionId'],
  observations: ['id', 'tag', 'energy', 'timestamp', 'activityId', 'sessionId', 'createdAt', 'updatedAt'],
  sessions: ['id', 'mode', 'activityId', 'startedAt', 'endedAt', 'elapsedMs', 'status', 'strategy', 'completion', 'needsReview', 'reviewedAt', 'originalElapsedMs'],
  sessionEvents: ['id', 'sessionId', 'type', 'timestamp'],
  tags: ['id', 'label', 'nameKey', 'createdAt'],
  reflections: ['id', 'date', 'text', 'createdAt', 'updatedAt'],
  thoughts: ['id', 'body', 'status', 'createdAt', 'updatedAt', 'activityId', 'sessionId', 'noteId'],
  preferences: ['name', 'theme', 'sidebarCollapsed', 'focusMinutes', 'breakMinutes', 'focusActivityId', ...Object.keys(DEFAULT_FOCUS_PREFERENCES)],
  timer: ['id', 'mode', 'activityId', 'startedAt', 'changedAt', 'runningSince', 'elapsedMs', 'revision', 'durationMs', 'strategy', 'needsReview'],
}

export function pickRecord(key, row) {
  return Object.fromEntries(shapes[key].map(field => [field, row[field]]))
}

const checks = {
  activities: row => validActivity(row) && bounded(row.title, 120) && bounded(row.category, 40) &&
    validList(row.tags, tag => nonempty(tag, 160)) && isTimestamp(row.createdAt) && isTimestamp(row.updatedAt),
  notes: row => validNote(row) && bounded(row.title, 120) && bounded(row.body, 10000) &&
    Boolean(row.title.trim() || row.body.trim()) && uuidLink(row.activityId) && uuidLink(row.sessionId),
  observations: row => validObservation(row) && uuidLink(row.activityId) &&
    uuidLink(row.sessionId) && isNumber(row.createdAt) && isNumber(row.updatedAt),
  sessions: row => validSession(row) && uuidLink(row.activityId) && row.endedAt >= row.startedAt &&
    optional(row.strategy, validStrategy) && optional(row.completion, value => value === null || value === 'deadline' || value === 'manual') &&
    optional(row.needsReview, isBoolean) && optional(row.reviewedAt, isNumber) &&
    optional(row.originalElapsedMs, value => isNumber(value) && value >= row.elapsedMs && row.needsReview === true && row.reviewedAt != null) &&
    (row.mode === 'focus' && ['open', 'flowtime'].includes(row.strategy) || row.elapsedMs <= 180 * MINUTE),
  sessionEvents: row => isUuid(row.sessionId) && isNumber(row.timestamp) &&
    ['started', 'paused', 'resumed', 'completed', 'stopped', 'reset'].includes(row.type),
  tags: row => nonempty(row.label, 30) && row.nameKey === tagKey(row.label) && isTimestamp(row.createdAt),
  reflections: row => validReflection(row) && nonempty(row.text, 10000) && isTimestamp(row.createdAt),
  thoughts: row => nonempty(row.body, 10000) && THOUGHT_STATUSES.includes(row.status) &&
    isNumber(row.createdAt) && isNumber(row.updatedAt) && [row.activityId, row.sessionId, row.noteId].every(uuidLink),
}

export function validRecord(key, row) {
  return row && isUuid(row.id) && checks[key](row)
}

function validOffer(offer) {
  return offer === null || (offer && isUuid(offer.sessionId) && validMinutes(offer.min, 1) &&
    validMinutes(offer.max, offer.min) && Number.isInteger(offer.minutes) &&
    offer.minutes >= offer.min && offer.minutes <= offer.max)
}

export function validSettings(data) {
  const { preferences } = data
  return validPreferences(preferences) && bounded(preferences.name, 45) &&
    validStrategy(preferences.focusStrategy) && Number.isInteger(preferences.flowRatio) &&
    preferences.flowRatio >= 1 && preferences.flowRatio <= 60 &&
    validMinutes(preferences.flowMin, 1) && validMinutes(preferences.flowMax, preferences.flowMin) &&
    isBoolean(preferences.completionSound) && isBoolean(preferences.completionNotification) &&
    uuidLink(preferences.focusActivityId) && validMode(data.timerMode) && validTimer(data.timer) &&
    validOffer(data.breakOffer) && (!data.breakOffer || data.timerMode === 'break') &&
    (!data.timer || (data.breakOffer === null && data.timer.mode === data.timerMode &&
      isUuid(data.timer.id) && uuidLink(data.timer.activityId) && isTimestamp(data.timer.changedAt) && validTimerTimeline(data.timer)))
}

function stableIds() {
  const ids = new Map()
  return old => {
    if (!old) return null
    if (isUuid(old)) return old
    if (!ids.has(old)) ids.set(old, crypto.randomUUID())
    return ids.get(old)
  }
}

export function migrateLegacy(data) {
  if (!validLegacyWorkspace(data)) throw new Error('The previous workspace could not be read.')
  const id = stableIds()
  const links = row => ({
    ...row,
    id: id(row.id) ?? crypto.randomUUID(),
    activityId: id(row.activityId),
    sessionId: id(row.sessionId),
  })
  const tags = new Map()
  for (const label of data.customTags) {
    const nameKey = tagKey(label)
    if (nameKey && !tags.has(nameKey)) tags.set(nameKey, { id: crypto.randomUUID(), label, nameKey, createdAt: null })
  }
  return {
    ...emptyWorkspace(),
    activities: data.activities.map(row => pickRecord('activities', {
      ...row, id: id(row.id) ?? crypto.randomUUID(), createdAt: null, updatedAt: row.completedAt,
    })),
    sessions: data.sessions.map(row => pickRecord('sessions', links(row))),
    observations: data.observations.map(row => pickRecord('observations', {
      ...links(row), createdAt: row.timestamp, updatedAt: row.timestamp,
    })),
    notes: data.notes.map(row => pickRecord('notes', links(row))),
    reflections: data.reflections.map(row => pickRecord('reflections', {
      ...row, id: crypto.randomUUID(), createdAt: null,
    })),
    tags: [...tags.values()],
    timer: data.timer && pickRecord('timer', links(normalizeTimer(data.timer))),
    timerMode: data.timerMode,
    preferences: pickRecord('preferences', { ...normalizePreferences(data.preferences), focusActivityId: id(data.preferences.focusActivityId) }),
  }
}
