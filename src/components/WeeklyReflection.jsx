import { Battery, CalendarDays, Clock, ListTodo, Radio, Timer } from 'lucide-react'
import SectionCard from './SectionCard.jsx'
import { formatDate } from '../utils/dates.js'
import { formatDuration, STRATEGY_LABELS } from '../utils/timer.js'

function Counts({ items, empty }) {
  if (!items.size) return <p className="section-empty">{empty}</p>
  return <ul className="summary-list">{[...items].map(([label, count]) => <li key={label}><span>{label}</span><strong>{count}</strong></li>)}</ul>
}

export default function WeeklyReflection({ summary }) {
  const shortDate = { month: 'short', day: 'numeric' }
  const { ratedSessions, eligibleSessions, pendingReview, comparisons } = summary.energyContext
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
          {summary.observations.length ? <Counts items={summary.timeOfDay} /> : <p className="section-empty">No check-ins to group by time.</p>}
        </SectionCard>
        <SectionCard title="Possible pattern">
          {summary.pattern
            ? <p className="card-description">{summary.pattern.count} of {summary.observations.length} check-ins were logged in the {summary.pattern.block.toLowerCase()}. This reflects when you recorded check-ins and may reflect your logging habits.</p>
            : <p className="card-description">{summary.enough ? 'The most-recorded times of day are tied this week.' : 'This view looks for patterns after at least five check-ins across three days.'}</p>}
        </SectionCard>
        <SectionCard title="Focus by method" icon={Timer}>
          {summary.sessions.length ? <>
            <p className="card-description">{summary.focusWithActivity} of {summary.sessions.length} focus sessions linked to an activity.</p>
            <ul className="summary-list">{[...summary.focusByMethod].map(([method, { count, elapsedMs }]) => (
              <li key={method}><span>{STRATEGY_LABELS[method]}</span><strong>{formatDuration(elapsedMs)} · {count} {count === 1 ? 'session' : 'sessions'}</strong></li>
            ))}</ul>
          </> : <p className="section-empty">No recorded focus sessions this week.</p>}
        </SectionCard>
        <SectionCard title="Energy check-ins" icon={Battery}>
          <p className="card-description">{summary.ratedCheckIns} of {summary.observations.length} check-ins include an energy rating.</p>
          {summary.energyCounts.size > 0 && <Counts items={summary.energyCounts} />}
        </SectionCard>
      </div>
      <SectionCard title="Energy and focus duration">
        <p className="card-description">{ratedSessions} of {eligibleSessions} eligible focus sessions had an energy check-in during the session. Each session uses its latest rating recorded this week.</p>
        {pendingReview > 0 && <p className="card-description"><a className="text-link" href="#focus">{pendingReview} {pendingReview === 1 ? 'long session is' : 'long sessions are'} awaiting review</a>. Focus totals and comparisons omit those sessions.</p>}
        {comparisons.length > 0 ? <>
          <p className="card-description">Median recorded focus duration per rating. These figures describe this week’s sessions.</p>
          <ul className="summary-list">{comparisons.map(({ rating, count, medianMs }) => (
            <li key={rating}><span>{rating}</span><strong>{formatDuration(medianMs)} · {count} sessions</strong></li>
          ))}</ul>
        </> : <p className="section-empty">A comparison needs two energy ratings with at least three sessions across two days each.</p>}
      </SectionCard>
    </>
  )
}
