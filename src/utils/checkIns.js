import { ENERGY_RATINGS, MENTAL_STATES } from '../data/workspaceModel.js'
import { currentActivity, uniqueLabels } from './activities.js'
import { captureTimer } from './timer.js'

export function checkInLabel(entry) {
  if (!entry.energy) return entry.tag
  return entry.tag ? `${entry.tag} · Energy: ${entry.energy}` : `Energy: ${entry.energy}`
}

export function addCheckIn(workspace, { id, timestamp, tag = null, energy = null, addCustom = false }) {
  const name = tag?.trim() || null
  if ((energy !== null && !ENERGY_RATINGS.includes(energy)) || (name === null && energy === null)) return workspace
  const existing = name && [...MENTAL_STATES, ...workspace.customTags].find(item => item.toLowerCase() === name.toLowerCase())
  const timer = captureTimer(workspace.timer, timestamp)
  const activityId = timer ? timer.activityId : currentActivity(workspace.activities, new Date(timestamp))?.id ?? null
  return {
    ...workspace,
    customTags: addCustom && name && !existing ? uniqueLabels([...workspace.customTags, name]) : workspace.customTags,
    observations: [...workspace.observations, {
      id, tag: existing ?? name, energy, timestamp, createdAt: timestamp, updatedAt: timestamp,
      activityId, sessionId: timer?.id ?? null,
    }],
  }
}

export function changeCheckIn(workspace, expected, change) {
  const current = workspace.observations.find(row => row.id === expected.id && row.updatedAt === expected.updatedAt)
  if (!current) return workspace
  const next = change(current)
  return {
    ...workspace,
    observations: next
      ? workspace.observations.map(row => row === current ? { ...next, updatedAt: Math.max(Date.now(), current.updatedAt + 1) } : row)
      : workspace.observations.filter(row => row !== current),
  }
}

export function restoreCheckIn(workspace, entry, resetGeneration, now = Date.now()) {
  if (workspace.resetGeneration !== resetGeneration || workspace.observations.some(row => row.id === entry.id)) return workspace
  const restored = { ...entry, updatedAt: Math.max(now, entry.updatedAt + 1) }
  return { ...workspace, observations: [...workspace.observations, restored] }
}
