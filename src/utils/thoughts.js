import { captureTimer } from './timer.js'

export function thoughtTitle(body) {
  return body.split('\n')[0].replace(/^#+\s+/, '').slice(0, 80).trim()
}

export function addThoughtCapture(workspace, text, { id, timestamp, asNote = false }) {
  const body = text.trim()
  if (!body) return workspace
  const timer = captureTimer(workspace.timer, timestamp)
  const capture = {
    id, body, createdAt: timestamp, updatedAt: timestamp,
    activityId: timer?.activityId ?? null, sessionId: timer?.id ?? null,
  }
  if (asNote) return { ...workspace, notes: [{ ...capture, title: thoughtTitle(body) }, ...workspace.notes] }
  return { ...workspace, thoughts: [...workspace.thoughts, { ...capture, status: 'inbox', noteId: null }] }
}

export function sessionThoughts(workspace) {
  if (workspace.timer?.mode === 'focus') return []
  const latest = workspace.breakOffer
    ? workspace.sessions.find(session => session.id === workspace.breakOffer.sessionId)
    : workspace.sessions.reduce((current, session) =>
      session.mode === 'focus' && (!current || session.endedAt > current.endedAt) ? session : current, null)
  if (!latest) return []
  return workspace.thoughts.filter(thought => thought.sessionId === latest.id &&
    (thought.status === 'inbox' || thought.status === 'park'))
    .sort((first, second) => first.createdAt - second.createdAt)
}
