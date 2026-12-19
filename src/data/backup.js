import { COLLECTIONS, emptyWorkspace, normalizePreferences, normalizeTimer, pickRecord, validRecord, validSettings } from './workspaceModel.js'
import { timerChangedAt } from '../utils/timer.js'

const BACKUP_FORMAT = 'overthinker.workspace'
const BACKUP_VERSION = 2
export const MAX_BACKUP_SIZE = 32 * 1024 * 1024
const collectionKeys = Object.keys(COLLECTIONS)

export function validateWorkspace(data) {
  if (!data || !validSettings(data)) throw new Error('The workspace settings or active timer are invalid.')
  for (const key of collectionKeys) {
    const rows = data[key]
    if (!Array.isArray(rows) || !rows.every(row => validRecord(key, row))) {
      throw new Error(`The ${key} collection contains invalid records.`)
    }
    const identities = new Set()
    for (const row of rows) {
      const logical = key === 'reflections' ? row.date : key === 'tags' ? row.nameKey : row.id
      if (identities.has(row.id) || identities.has(logical)) throw new Error(`The ${key} collection contains duplicate records.`)
      identities.add(row.id)
      identities.add(logical)
    }
  }
  if (data.breakOffer && !data.sessions.some(session => session.id === data.breakOffer.sessionId &&
    session.strategy === 'flowtime' && session.mode === 'focus' && session.status === 'completed')) {
    throw new Error('The suggested break has no completed Flowtime session.')
  }
  if (data.timer && data.sessions.some(session => session.id === data.timer.id)) {
    throw new Error('The backup has the same session marked active and finished.')
  }
}

export function makeBackup(data) {
  const { timer, timerMode, preferences, breakOffer } = data
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    workspace: {
      ...Object.fromEntries(collectionKeys.map(key => [key, data[key]])),
      timer,
      timerMode,
      preferences,
      breakOffer,
    },
  }
}

function validateSessionHistory(workspace) {
  const sessions = new Map(workspace.sessions.map(row => [row.id, row]))
  for (const session of workspace.sessions) {
    const recorded = session.originalElapsedMs ?? session.elapsedMs
    if (recorded > session.endedAt - session.startedAt ||
      (session.reviewedAt != null && session.reviewedAt < session.endedAt)) {
      throw new Error('A focus session has out of order timestamps or duration.')
    }
  }
  for (const event of workspace.sessionEvents) {
    const active = workspace.timer?.id === event.sessionId ? workspace.timer : null
    const finished = sessions.get(event.sessionId)
    const session = active ?? finished
    if (!session) continue // Historical backups may have incomplete event history.
    const last = active ? timerChangedAt(active) : finished.endedAt
    if (event.timestamp < session.startedAt || event.timestamp > last ||
      (event.type === 'started' && event.timestamp !== session.startedAt) ||
      (['completed', 'stopped', 'reset'].includes(event.type) &&
        (!finished || event.type !== finished.status || event.timestamp !== finished.endedAt))) {
      throw new Error('A timer event has out of order timestamps.')
    }
  }
}

export function parseBackup(text) {
  let backup
  try {
    backup = JSON.parse(text)
  } catch {
    throw new Error('Choose a valid Overthinker JSON backup.')
  }
  if (backup?.format !== BACKUP_FORMAT || ![1, BACKUP_VERSION].includes(backup.version)) {
    throw new Error('This Overthinker backup format is unsupported.')
  }
  const workspace = backup.workspace
  const source = workspace && {
    ...workspace,
    breakOffer: workspace.breakOffer === undefined ? null : workspace.breakOffer,
    preferences: normalizePreferences(workspace.preferences),
    timer: backup.version === 1 ? normalizeTimer(workspace.timer) : workspace.timer,
  }
  validateWorkspace(source)
  validateSessionHistory(source)
  return {
    ...emptyWorkspace(),
    ...Object.fromEntries(collectionKeys.map(key => [key, source[key].map(row => pickRecord(key, row))])),
    preferences: pickRecord('preferences', source.preferences),
    timer: source.timer && pickRecord('timer', source.timer),
    timerMode: source.timerMode,
    breakOffer: source.breakOffer && { sessionId: source.breakOffer.sessionId, minutes: source.breakOffer.minutes, min: source.breakOffer.min, max: source.breakOffer.max },
  }
}

export function mergeWorkspace(current, incoming, hasSettings) {
  const next = { ...current }
  let added = 0
  for (const key of collectionKeys) {
    const identity = row => key === 'tags' ? row.nameKey : key === 'reflections' ? row.date : row.id
    const ids = new Set(current[key].map(row => row.id))
    const identities = new Set(current[key].map(identity))
    const additions = incoming[key].filter(row =>
      !ids.has(row.id) && !identities.has(identity(row)) &&
      !(key === 'sessions' && row.id === current.timer?.id) &&
      !(key === 'sessionEvents' && row.sessionId === current.timer?.id)
    )
    added += additions.length
    next[key] = [...current[key], ...additions]
  }
  if (!hasSettings) next.preferences = incoming.preferences
  if (!current.timer && !current.breakOffer && incoming.timer && !next.sessions.some(row => row.id === incoming.timer.id)) {
    next.timer = incoming.timer
    next.timerMode = incoming.timerMode
  } else if (!hasSettings && !current.timer) {
    next.timerMode = incoming.timerMode
    next.breakOffer = incoming.breakOffer
  }
  return { next, added }
}

const iso = value => value === null ? '' : new Date(value).toISOString()
const csvText = value => {
  let cell = String(value ?? '')
  if (typeof value === 'string' && /^[\s]*[=+@-]|^[\t\r\n]/.test(cell)) cell = `'${cell}`
  return `"${cell.replaceAll('"', '""')}"`
}

const CSV = {
  activities: {
    header: ['ID', 'Title', 'Date', 'Start', 'End', 'Category', 'Tags', 'Completed at', 'Created at', 'Updated at'],
    row: a => [a.id, a.title, a.date, a.start, a.end, a.category, a.tags.join('; '), iso(a.completedAt), iso(a.createdAt), iso(a.updatedAt)],
  },
  sessions: {
    header: ['ID', 'Mode', 'Activity ID', 'Start', 'End', 'Elapsed seconds', 'Status', 'Strategy', 'Needs review', 'Reviewed at'],
    row: s => [s.id, s.mode, s.activityId, iso(s.startedAt), iso(s.endedAt), s.elapsedMs / 1000, s.status, s.strategy ?? 'pomodoro', s.needsReview ? 'Yes' : 'No', iso(s.reviewedAt ?? null)],
  },
  observations: {
    header: ['ID', 'Tag', 'Recorded at', 'Activity ID', 'Session ID', 'Updated at', 'Energy'],
    row: o => [o.id, o.tag, iso(o.timestamp), o.activityId, o.sessionId, iso(o.updatedAt), o.energy],
  },
}

export function exportCsv(data, key) {
  const format = CSV[key]
  if (!format) throw new Error('Choose an available CSV export.')
  return [format.header, ...data[key].map(format.row)].map(row => row.map(csvText).join(',')).join('\r\n') + '\r\n'
}
