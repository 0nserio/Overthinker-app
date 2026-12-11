import { TIME_PATTERN, validateActivity } from '../utils/activities.js'
import { isDateKey } from '../utils/dates.js'

export const STORAGE_KEY = 'overthinker.workspace.v1'
export const MENTAL_STATES = ['Focused', 'In flow', 'Distracted', 'Overthinking', 'Curious', 'Calm', 'Stuck', 'Tired']

export function emptyWorkspace() {
  return {
    version: 1,
    activities: [],
    notes: [],
    observations: [],
    customTags: [],
    sessions: [],
    reflections: [],
    timer: null,
    timerMode: 'focus',
    preferences: {
      name: '',
      theme: 'system',
      sidebarCollapsed: false,
      focusMinutes: 25,
      breakMinutes: 5,
      focusActivityId: null,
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
  return entry && isString(entry.id) && isString(entry.tag) && isNumber(entry.timestamp) &&
    isLink(entry.activityId) && isLink(entry.sessionId)
}

function validSession(session) {
  return session && isString(session.id) && validMode(session.mode) && isLink(session.activityId) &&
    [session.startedAt, session.endedAt, session.elapsedMs].every(isNumber) && session.elapsedMs >= 0 &&
    ['completed', 'stopped', 'reset'].includes(session.status)
}

function validTimer(timer) {
  return timer === null || (timer && isString(timer.id) && validMode(timer.mode) &&
    isLink(timer.activityId) && isNumber(timer.startedAt) && isTimestamp(timer.endsAt) &&
    isNumber(timer.durationMs) && isNumber(timer.remainingMs) &&
    timer.durationMs >= 60_000 && timer.durationMs <= 180 * 60_000 &&
    timer.remainingMs >= 0 && timer.remainingMs <= timer.durationMs)
}

function validReflection(entry) {
  return entry && isDateKey(entry.date) && isString(entry.text) && isNumber(entry.updatedAt)
}

function validPreferences(preferences) {
  return preferences && isString(preferences.name) && ['system', 'light', 'dark'].includes(preferences.theme) &&
    typeof preferences.sidebarCollapsed === 'boolean' && validMinutes(preferences.focusMinutes, 1) &&
    validMinutes(preferences.breakMinutes, 0) && isLink(preferences.focusActivityId)
}

function validWorkspace(data) {
  return data?.version === 1 && validPreferences(data.preferences) && validMode(data.timerMode) &&
    validTimer(data.timer) && validList(data.activities, validActivity) && validList(data.notes, validNote) &&
    validList(data.sessions, validSession) && validList(data.observations, validObservation) &&
    validList(data.reflections, validReflection) && validList(data.customTags, isString)
}

export function createLocalWorkspace(getStorage, events) {
  function load() {
    let raw
    try {
      raw = getStorage().getItem(STORAGE_KEY)
    } catch {
      throw new Error('Browser storage is unavailable. Check your browser settings to save changes.')
    }
    if (raw === null) return emptyWorkspace()
    try {
      const data = JSON.parse(raw)
      if (validWorkspace(data)) return data
    } catch {
      // Preserve the stored value so it can be recovered outside the app.
    }
    throw new Error('Saved workspace data could not be read. Your existing data is still in browser storage.')
  }

  function update(change) {
    const current = load()
    const next = change(current)
    if (next === current) return current
    if (!validWorkspace(next)) throw new Error('The workspace change is invalid.')
    try {
      getStorage().setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      throw new Error('Changes could not be saved. Browser storage may be full or disabled.')
    }
    return next
  }

  function subscribe(listener) {
    function changed(event) {
      if (event.key === null || event.key === STORAGE_KEY) listener()
    }
    events?.addEventListener('storage', changed)
    return () => events?.removeEventListener('storage', changed)
  }

  return { load, update, subscribe }
}

export const localWorkspace = createLocalWorkspace(() => window.localStorage, globalThis.window)
