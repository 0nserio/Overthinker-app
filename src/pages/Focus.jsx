import { History } from 'lucide-react'
import FocusTimer from '../components/FocusTimer.jsx'
import SectionCard from '../components/SectionCard.jsx'
import { dateKey, formatDate, formatTimestamp } from '../utils/dates.js'
import { formatDuration } from '../utils/timer.js'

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

export default function Focus({ data, update, updatePreferences }) {
  const groups = buildTimeline(data.sessions)
  return (
    <div className="page-stack">
      <div className="page-heading"><h1>Focus</h1></div>
      <div className="focus-grid">
        <FocusTimer data={data} update={update} updatePreferences={updatePreferences} />
        <SectionCard icon={History} title="Session timeline">
          {!groups.length && <p className="section-empty">Your sessions will appear here after you finish or stop a timer.</p>}
          {groups.map(([day, sessions]) => (
            <section key={day} className="timeline-day">
              <h3>{formatDate(day)}</h3>
              <ol className="timeline">
                {sessions.map(session => {
                  const activity = data.activities.find(item => item.id === session.activityId)
                  const observations = data.observations.filter(entry => entry.sessionId === session.id)
                  return (
                    <li key={session.id}>
                      <div className="timeline-details">
                        <strong>{session.mode === 'focus' ? 'Focus session' : 'Break'}</strong>
                        <span>{formatTimestamp(session.endedAt)} · {session.status === 'completed' ? 'Completed' : session.status === 'reset' ? 'Reset' : 'Stopped'}</span>
                        {activity && <span>{activity.title}</span>}
                        {observations.length > 0 && <span>{observations.map(entry => entry.tag).join(', ')}</span>}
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
