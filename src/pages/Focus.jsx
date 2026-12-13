import { History } from 'lucide-react'
import FocusTimer from '../components/FocusTimer.jsx'
import { BrainDump } from '../components/ThoughtCapture.jsx'
import SessionThoughts from '../components/SessionThoughts.jsx'
import SectionCard from '../components/SectionCard.jsx'
import { checkInLabel } from '../utils/checkIns.js'
import { dateKey, formatDate, formatTimestamp } from '../utils/dates.js'
import { formatDuration, STRATEGY_LABELS } from '../utils/timer.js'

function buildTimeline(sessions) {
  const groups = new Map()
  const sorted = [...sessions].sort((first, second) => second.endedAt - first.endedAt)
  for (const session of sorted) {
    const day = dateKey(new Date(session.endedAt))
    if (!groups.has(day)) groups.set(day, [])
    groups.get(day).push(session)
  }
  return [...groups]
}

export default function Focus({ data, update, updatePreferences, runTimer }) {
  const groups = buildTimeline(data.sessions)
  const activities = new Map(data.activities.map(activity => [activity.id, activity]))
  const checkIns = new Map()
  for (const entry of data.observations) {
    if (!entry.sessionId) continue
    if (!checkIns.has(entry.sessionId)) checkIns.set(entry.sessionId, [])
    checkIns.get(entry.sessionId).push(entry)
  }
  return (
    <div className="page-stack">
      <div className="page-heading"><h1>Focus</h1></div>
      <div className="focus-grid">
        <div className="page-stack">
          <FocusTimer data={data} update={update} updatePreferences={updatePreferences} runTimer={runTimer} />
          <SessionThoughts data={data} />
          <BrainDump update={update} />
        </div>
        <SectionCard icon={History} title="Session timeline">
          {!groups.length && <p className="section-empty">Your sessions will appear here after you finish or stop a timer.</p>}
          {groups.map(([day, sessions]) => (
            <section key={day} className="timeline-day">
              <h3>{formatDate(day)}</h3>
              <ol className="timeline">
                {sessions.map(session => {
                  const activity = activities.get(session.activityId)
                  const observations = checkIns.get(session.id)
                  return (
                    <li key={session.id}>
                      <div className="timeline-details">
                        <strong>{session.mode === 'focus' ? 'Focus session' : 'Break'}</strong>
                        <span>{formatTimestamp(session.endedAt)} · {session.status === 'completed' ? 'Completed' : session.status === 'reset' ? 'Reset' : 'Stopped'}</span>
                        {session.strategy && session.strategy !== 'pomodoro' && <span>{STRATEGY_LABELS[session.strategy]}</span>}
                        {activity && <span>{activity.title}</span>}
                        {session.needsReview && (session.reviewedAt ? <span>Long session reviewed</span> :
                          <button className="text-link self-start" type="button" onClick={() => update(current => {
                            const row = current.sessions.find(item => item.id === session.id)
                            if (!row?.needsReview || row.reviewedAt) return current
                            return { ...current, sessions: current.sessions.map(item => item === row ? { ...item, reviewedAt: Date.now() } : item) }
                          })}>Mark long session reviewed</button>)}
                        {observations && <span>{observations.map(checkInLabel).join(', ')}</span>}
                      </div>
                      <span className="session-duration">{formatDuration(session.elapsedMs)}</span>
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}
        </SectionCard>
      </div>
    </div>
  )
}
