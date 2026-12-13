export function hasPendingReview(session) {
  return Boolean(session.needsReview && session.reviewedAt == null)
}

export function reviewLongSession(workspace, expected, elapsedMs, now = Date.now()) {
  const session = workspace.sessions.find(row => row.id === expected.id)
  if (!session?.needsReview || session.reviewedAt !== expected.reviewedAt || session.elapsedMs !== expected.elapsedMs) return workspace

  if (elapsedMs === null) {
    const clearLink = row => row.sessionId === session.id
      ? { ...row, sessionId: null, updatedAt: Math.max(now, row.updatedAt + 1) } : row
    const offeredBreak = workspace.breakOffer?.sessionId === session.id
    return {
      ...workspace,
      sessions: workspace.sessions.filter(row => row !== session),
      sessionEvents: workspace.sessionEvents.filter(event => event.sessionId !== session.id),
      observations: workspace.observations.map(clearLink),
      notes: workspace.notes.map(clearLink),
      thoughts: workspace.thoughts.map(clearLink),
      breakOffer: offeredBreak ? null : workspace.breakOffer,
      timerMode: offeredBreak ? 'focus' : workspace.timerMode,
    }
  }

  const recorded = session.originalElapsedMs ?? session.elapsedMs
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs <= 0 || elapsedMs > recorded) return workspace
  const reviewed = {
    ...session, elapsedMs, reviewedAt: Math.max(now, session.endedAt, (session.reviewedAt ?? 0) + 1),
    originalElapsedMs: elapsedMs === recorded ? undefined : recorded,
  }
  let breakOffer = workspace.breakOffer
  if (breakOffer?.sessionId === session.id && elapsedMs !== session.elapsedMs) {
    const minutes = suggestFlowBreak(elapsedMs, { ...workspace.preferences, flowMin: breakOffer.min, flowMax: breakOffer.max })
    breakOffer = { ...breakOffer, minutes }
  }
  return { ...workspace, breakOffer, sessions: workspace.sessions.map(row => row === session ? reviewed : row) }
}
import { suggestFlowBreak } from './timer.js'

