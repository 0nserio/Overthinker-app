import { liveQuery } from 'dexie'
import { mergeWorkspace, parseBackup, validateWorkspace } from '../data/backup.js'
import { Repository, WorkspaceDatabase } from '../data/database.js'
import { COLLECTIONS, emptyWorkspace, migrateLegacy, normalizePreferences, normalizeTimer, STORAGE_KEY, tagKey } from '../data/workspaceModel.js'
import { COMPLETION_ALERT_MAX_AGE, COMPLETION_ALERT_PREFERENCES } from './completionAlerts.js'

const STATE_KEY = 'workspace'
const MIGRATION_KEY = 'legacy-v1'
const COMPLETION_KEY = 'timer-completion'
const RESET_GENERATION_KEY = 'workspace-reset-generation'

function loggedEvent(before, next) {
  const previous = before.timer
  const current = next.timer
  if (!previous && current) return { sessionId: current.id, type: 'started', timestamp: current.startedAt }
  if (previous && !current) {
    const session = next.sessions.find(row => row.id === previous.id)
    return session && { sessionId: session.id, type: session.status, timestamp: session.endedAt }
  }
  if (previous && current && previous.id === current.id && (previous.runningSince === null) !== (current.runningSince === null)) {
    return { sessionId: current.id, type: current.runningSince === null ? 'paused' : 'resumed', timestamp: current.changedAt }
  }
  return null
}

function describeStorageError(error) {
  if (['QuotaExceededError', 'UnknownError'].includes(error.name)) {
    return new Error('Browser storage could not complete the change. Your saved workspace was kept.')
  }
  if (['MissingAPIError', 'SecurityError', 'OpenFailedError', 'InvalidStateError', 'DatabaseClosedError'].includes(error.name)) {
    return new Error('IndexedDB is unavailable. Check your browser storage settings and reload.')
  }
  return error
}

export class WorkspaceRepository {
  constructor(database, legacyStorage) {
    this.db = database
    this.legacyStorage = legacyStorage
    this.collections = Object.fromEntries(Object.entries(COLLECTIONS).map(([key, table]) =>
      [key, new Repository(database.table(table))]
    ))
    this.settings = database.table('settings')
  }

  async read() {
    const [setting, reset, ...rows] = await Promise.all([
      this.settings.get(STATE_KEY),
      this.settings.get(RESET_GENERATION_KEY),
      ...Object.values(this.collections).map(repository => repository.all()),
    ])
    const workspace = {
      ...emptyWorkspace(),
      resetGeneration: reset?.id ?? null,
      ...Object.fromEntries(Object.keys(this.collections).map((key, index) => [key, rows[index]])),
    }
    if (setting) {
      workspace.preferences = normalizePreferences(setting.preferences)
      workspace.timer = normalizeTimer(setting.timer)
      workspace.timerMode = workspace.timer?.mode ?? setting.timerMode
      workspace.breakOffer = !workspace.timer && workspace.timerMode === 'break' ? setting.breakOffer ?? null : null
    }
    workspace.observations.sort((a, b) => a.timestamp - b.timestamp)
    workspace.customTags = workspace.tags.map(tag => tag.label).sort((a, b) => a.localeCompare(b))
    return { workspace, hasSettings: Boolean(setting) }
  }

  async write(before, next, forceSettings = false) {
    validateWorkspace(next)
    await Promise.all(Object.entries(this.collections).map(([key, repository]) => repository.apply(before[key], next[key])))
    if (forceSettings || before.timer !== next.timer || before.timerMode !== next.timerMode || before.preferences !== next.preferences || before.breakOffer !== next.breakOffer) {
      const { preferences, timer, timerMode, breakOffer } = next
      await this.settings.put({ key: STATE_KEY, preferences, timer, timerMode, breakOffer })
    }
  }

  initialize() {
    this.initialized ??= this.migrate().catch(error => { throw describeStorageError(error) })
    return this.initialized
  }

  async migrate() {
    let importedRaw = null
    const warning = await this.db.transaction('rw', this.db.tables, async () => {
      if (await this.settings.get(MIGRATION_KEY)) return ''
      let raw
      try {
        raw = this.legacyStorage()?.getItem(STORAGE_KEY)
      } catch {
        return 'The browser denied access to the previous localStorage workspace. IndexedDB is available.'
      }
      if (raw != null) {
        let previous
        try {
          previous = migrateLegacy(JSON.parse(raw))
          validateWorkspace(previous)
        } catch {
          return 'The previous workspace could not be migrated. Its original data is still in localStorage.'
        }
        const { workspace, hasSettings } = await this.read()
        const { next } = mergeWorkspace(workspace, previous, hasSettings)
        await this.write(workspace, next, true)
        importedRaw = raw
      }
      await this.settings.put({ key: MIGRATION_KEY, done: true })
      return ''
    })
    if (importedRaw !== null) {
      try {
        const storage = this.legacyStorage()
        if (storage?.getItem(STORAGE_KEY) === importedRaw) storage.removeItem(STORAGE_KEY)
      } catch {
        return 'The previous workspace was migrated. Its original copy remains in localStorage.'
      }
    }
    return warning
  }

  snapshot() {
    return this.db.transaction('r', this.db.tables, async () => (await this.read()).workspace)
  }

  async load() {
    await this.initialize()
    return this.snapshot()
  }

  subscribe(listener, onError) {
    const subscription = liveQuery(() => this.snapshot()).subscribe({
      next: listener,
      error: error => onError(describeStorageError(error)),
    })
    return () => subscription.unsubscribe()
  }

  subscribeCompletion(listener, onError) {
    const subscription = liveQuery(() => this.settings.get(COMPLETION_KEY)).subscribe({ next: listener, error: onError })
    return () => subscription.unsubscribe()
  }

  claimCompletionAlert(id, channel, now = Date.now()) {
    const preference = COMPLETION_ALERT_PREFERENCES[channel]
    if (!Object.hasOwn(COMPLETION_ALERT_PREFERENCES, channel)) return false
    return this.db.transaction('rw', this.settings, async () => {
      const completion = await this.settings.get(COMPLETION_KEY)
      if (completion?.id !== id || !completion[channel] || completion.claimed[channel] ||
        now < completion.endedAt || now - completion.endedAt > COMPLETION_ALERT_MAX_AGE) return false
      const settings = await this.settings.get(STATE_KEY)
      if (!settings?.preferences[preference]) return false
      await this.settings.put({ ...completion, claimed: { ...completion.claimed, [channel]: true } })
      return true
    })
  }

  async update(change) {
    await this.initialize()
    try {
      return await this.db.transaction('rw', this.db.tables, async () => {
        const { workspace } = await this.read()
        const next = change(workspace)
        if (next === workspace) return { status: 'unchanged' }
        const now = Date.now()
        const transition = loggedEvent(workspace, next)
        const event = transition ? { ...transition, id: crypto.randomUUID() } : null
        if (event) next.sessionEvents = [...next.sessionEvents, event]
        if (next.customTags !== workspace.customTags) {
          const prior = new Map(workspace.tags.map(row => [row.nameKey, row]))
          next.tags = next.customTags.map(label => {
            const nameKey = tagKey(label)
            return prior.get(nameKey) ?? { id: crypto.randomUUID(), label, nameKey, createdAt: now }
          })
        }
        await this.write(workspace, next)
        const completed = event?.type === 'completed' && next.sessions.find(session =>
          session.id === event.sessionId && session.completion === 'deadline'
        )
        const completion = completed ? {
          id: completed.id, mode: completed.mode, endedAt: completed.endedAt,
          sound: next.preferences.completionSound, notification: next.preferences.completionNotification,
        } : null
        if (completion?.sound || completion?.notification) {
          await this.settings.put({ key: COMPLETION_KEY, ...completion, claimed: {} })
        }
        return { status: 'applied', event, completion }
      })
    } catch (error) {
      throw describeStorageError(error)
    }
  }

  async restore(text, replace = false) {
    const restored = parseBackup(text)
    await this.initialize()
    try {
      return await this.db.transaction('rw', this.db.tables, async () => {
        const { workspace, hasSettings } = await this.read()
        const { next, added } = replace
          ? { next: restored, added: Object.keys(COLLECTIONS).reduce((sum, key) => sum + restored[key].length, 0) }
          : mergeWorkspace(workspace, restored, hasSettings)
        await this.write(workspace, next, true)
        if (replace) {
          await this.settings.delete(COMPLETION_KEY)
          await this.settings.put({ key: RESET_GENERATION_KEY, id: crypto.randomUUID() })
        }
        return added
      })
    } catch (error) {
      throw describeStorageError(error)
    }
  }

  async erase() {
    await this.initialize()
    try {
      this.legacyStorage()?.removeItem(STORAGE_KEY)
    } catch {
      throw new Error('Browser settings prevented removing the previous localStorage workspace.')
    }
    await this.db.transaction('rw', this.db.tables, async () => {
      await Promise.all(Object.values(this.collections).map(repository => repository.table.clear()))
      await this.settings.delete(STATE_KEY)
      await this.settings.delete(COMPLETION_KEY)
      await this.settings.put({ key: RESET_GENERATION_KEY, id: crypto.randomUUID() })
      await this.settings.put({ key: MIGRATION_KEY, done: true })
    })
  }
}

export const localWorkspace = new WorkspaceRepository(new WorkspaceDatabase(), () => globalThis.window?.localStorage)
