import { useState } from 'react'
import { ArrowRight, CalendarDays, CircleCheck, ListTodo, Plus } from 'lucide-react'
import ActivityList from '../components/ActivityList.jsx'
import FocusTimer from '../components/FocusTimer.jsx'
import MentalTags from '../components/MentalTags.jsx'
import SectionCard from '../components/SectionCard.jsx'
import SessionThoughts from '../components/SessionThoughts.jsx'
import ThoughtCapture from '../components/ThoughtCapture.jsx'
import { activitiesOn } from '../utils/activities.js'
import { formatDate } from '../utils/dates.js'
import { dailySummary } from '../utils/reflection.js'

function DailyProgress({ completed, count }) {
  const percentage = count ? (completed / count) * 100 : 0
  return (
    <div className="daily-progress">
      <div className="progress-caption"><CircleCheck size={16} /><span>Daily progress</span><strong>{completed}/{count}</strong></div>
      <progress className="sr-only" max="100" value={percentage} aria-label="Daily progress" />
      <div className="progress-track" aria-hidden="true">
        <span style={{ '--progress-scale': percentage / 100 }} />
      </div>
    </div>
  )
}

export default function Today({ data, update, updatePreferences, runTimer, day, hour, onNewActivity, onQuickActivity, onEditActivity, onToggleActivity }) {
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const activities = activitiesOn(data.activities, day)
  const completed = activities.filter(activity => activity.completedAt !== null).length
  const observations = dailySummary(data, day).observations
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const name = data.preferences.name

  async function add(event) {
    event.preventDefault()
    if (!title.trim() || saving) return
    setSaving(true)
    if (await onQuickActivity(day, title.trim())) setTitle('')
    setSaving(false)
  }

  return (
    <>
      <div className="today-heading">
        <div>
          <p className="page-date"><CalendarDays size={16} />{formatDate(day)}</p>
          <h1>{greeting}{name ? `, ${name}` : ''}.</h1>
          <p className="page-subtitle">Make space for your mind.</p>
        </div>
        <DailyProgress completed={completed} count={activities.length} />
      </div>
      <div className="today-grid">
        <div className="page-stack">
          <SectionCard icon={ListTodo} title="Today’s intentions" className="intentions-card" action={
            <button className="button button-small" type="button" onClick={() => onNewActivity(day)}><Plus size={16} />Add activity</button>
          }>
            {activities.length ? (
              <ActivityList activities={activities} onEdit={onEditActivity} onToggle={onToggleActivity} />
            ) : (
              <div className="intentions-empty">
                <span className="empty-icon"><ListTodo size={22} strokeWidth={1.6} /></span>
                <strong>No activities planned</strong>
              </div>
            )}
            <form className="quick-intention" onSubmit={add}>
              <Plus size={17} aria-hidden="true" />
              <input aria-label="Add an intention" placeholder="Add an intention…" maxLength={120} value={title} disabled={saving} onChange={event => setTitle(event.target.value)} />
              <button className="icon-button" type="submit" aria-label="Save intention" disabled={!title.trim() || saving}><ArrowRight size={17} /></button>
            </form>
          </SectionCard>
          <ThoughtCapture update={update} />
          <SessionThoughts data={data} />
        </div>
        <div className="page-stack">
          <FocusTimer data={data} update={update} updatePreferences={updatePreferences} runTimer={runTimer} />
          <MentalTags data={data} update={update} today={observations} />
        </div>
      </div>
    </>
  )
}
