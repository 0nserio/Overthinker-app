import Dexie from 'dexie'

export const WORKSPACE_SCHEMA_V1 = {
  activities: 'id, date, completedAt',
  focusSessions: 'id, endedAt, activityId',
  sessionEvents: 'id, sessionId, timestamp',
  checkIns: 'id, timestamp, activityId, sessionId, tag',
  tags: 'id, &nameKey',
  notes: 'id, updatedAt, activityId, sessionId',
  reflections: 'id, &date',
  settings: 'key',
}

export class WorkspaceDatabase extends Dexie {
  constructor(name = 'OverthinkerWorkspace', options) {
    super(name, options)
    this.version(1).stores(WORKSPACE_SCHEMA_V1)
    this.version(2).stores({
      thoughts: 'id, status, updatedAt',
    })
  }
}

export class Repository {
  constructor(table) {
    this.table = table
  }

  all() {
    return this.table.toArray()
  }

  async apply(before, after) {
    if (before === after) return
    const previous = new Map(before.map(row => [row.id, row]))
    const ids = new Set(after.map(row => row.id))
    const deleted = before.filter(row => !ids.has(row.id)).map(row => row.id)
    const changed = after.filter(row => previous.get(row.id) !== row)
    if (deleted.length) await this.table.bulkDelete(deleted)
    if (changed.length) await this.table.bulkPut(changed)
  }
}
