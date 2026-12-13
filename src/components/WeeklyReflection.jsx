import { CalendarDays, Clock, ListTodo, Radio, Timer } from 'lucide-react'
import SectionCard from './SectionCard.jsx'
import { formatDate } from '../utils/dates.js'
import { formatDuration } from '../utils/timer.js'

function Counts({ items, empty }) {
  if (!items.size) return <p className="section-empty">{empty}</p>
  return <ul className="summary-list">{[...items].map(([label, count]) => <li key={label}><span>{label}</span><strong>{count}</strong></li>)}</ul>
}

export default function WeeklyReflection({ summary }) {
  const shortDate = { month: 'short', day: 'numeric' }
  return (
    <>
      <div className="week-summary-heading">
        <h2>Recorded this week</h2>
        <p className="muted">{formatDate(summary.monday, shortDate)} – {formatDate(summary.sunday, shortDate)}</p>
      </div>
      <div className="reflection-stats">
        <div className="stat card"><span><ListTodo size={17} />Activities</span><strong>{summary.completed.length}</strong><small>Completed · {summary.planned.length} planned</small></div>
        <div className="stat card"><span><Timer size={17} />Focus time</span><strong>{formatDuration(summary.focusMs)}</strong><small>{summary.sessions.length} {summary.sessions.length === 1 ? 'session' : 'sessions'}</small></div>
        <div className="stat card"><span><Radio size={17} />Check-ins</span><strong>{summary.observations.length}</strong><small>{summary.linkedActivities} linked to activities · {summary.linkedSessions} to sessions</small></div>
      </div>
      <div className="reflection-grid">
        <SectionCard title="Mental-state tags" icon={Radio}><Counts items={summary.checkIns} empty="No mental-state tags this week." /></SectionCard>
        <SectionCard title="Planned activity by category" icon={CalendarDays}><Counts items={summary.categories} empty="No activities were planned this week." /></SectionCard>
        <SectionCard title="Check-ins by time of day" icon={Clock}>
          <Counts items={summary.observations.length ? summary.timeOfDay : new Map()} empty="No check-ins to group by time." />
        </SectionCard>
        <SectionCard title="Possible pattern">
          {summary.pattern
            ? <p className="card-description">{summary.pattern.count} of {summary.observations.length} check-ins were logged in the {summary.pattern.block.toLowerCase()}. This reflects when you recorded check-ins and may reflect your logging habits.</p>
            : <p className="card-description">{summary.enough ? 'The most-recorded times of day are tied this week.' : 'This view looks for patterns after at least five check-ins across three days.'}</p>}
        </SectionCard>
      </div>
    </>
  )
}
