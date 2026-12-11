import { useState } from 'react'
import { BookOpen, Check, CircleCheck, Radio, Sprout, Timer } from 'lucide-react'
import SectionCard from '../components/SectionCard.jsx'
import { dailySummary, reflectionStreak } from '../utils/reflection.js'
import { formatDuration } from '../utils/timer.js'

function ReflectionEditor({ date, entry, update }) {
  const [draft, setDraft] = useState(null)
  const [status, setStatus] = useState('')
  const value = draft ?? entry?.text ?? ''

  function save(event) {
    event.preventDefault()
    const text = value.trim()
    if (!text) return
    if (update(data => ({
      ...data,
      reflections: [...data.reflections.filter(item => item.date !== date), { date, text, updatedAt: Date.now() }],
    }))) {
      setDraft(null)
      setStatus('Reflection saved.')
    } else setStatus('The reflection could not be saved.')
  }

  return (
    <SectionCard title="Daily reflection" icon={BookOpen}>
      <form className="capture-form" onSubmit={save}>
        <textarea aria-label="Daily reflection" rows={7} maxLength={10000} value={value}
          placeholder="What worked today? What would you like to make space for tomorrow?"
          onChange={event => { setDraft(event.target.value); setStatus('') }} />
        <div className="capture-actions">
          <span role="status">{status}</span>
          <button className="button button-primary" type="submit" disabled={!value.trim() || value.trim() === entry?.text}>Save reflection</button>
        </div>
      </form>
    </SectionCard>
  )
}

export default function Reflect({ data, update, today }) {
  const [selected, setSelected] = useState(null)
  const date = selected ?? today
  const { completed, sessions, focusMs, counts } = dailySummary(data, date)
  const streak = reflectionStreak(data.reflections, today)
  return (
    <div className="page-stack">
      <div className="page-heading">
        <h1>Reflect</h1>
        <label className="date-picker"><span className="sr-only">Reflection date</span><input type="date" min="1000-01-01" max={today} value={date}
          onChange={event => { if (event.target.validity.valid && event.target.value) setSelected(event.target.value) }} /></label>
      </div>
      <div className="reflection-stats">
        <div className="stat card"><span><CircleCheck size={17} />Completed</span><strong>{completed.length}</strong></div>
        <div className="stat card"><span><Timer size={17} />Focus time</span><strong>{formatDuration(focusMs)}</strong><small>{sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}</small></div>
        <div className="stat card"><span><Sprout size={17} />Reflection streak</span><strong>{streak} {streak === 1 ? 'day' : 'days'}</strong><small>Consecutive days with a reflection</small></div>
      </div>
      <div className="reflection-grid">
        <SectionCard title="Completed activities" icon={CircleCheck}>
          {completed.length ? <ul className="summary-list">{completed.map(activity =>
            <li key={activity.id}><Check size={16} />{activity.title}</li>
          )}</ul> : <p className="section-empty">No completed activities for this day.</p>}
        </SectionCard>
        <SectionCard title="Mental check-ins" icon={Radio}>
          {counts.size ? <ul className="summary-list">{[...counts].map(([tag, count]) =>
            <li key={tag}><span>{tag}</span><strong>{count}</strong></li>
          )}</ul> : <p className="section-empty">No check-ins for this day.</p>}
        </SectionCard>
      </div>
      <ReflectionEditor key={date} date={date} entry={data.reflections.find(item => item.date === date)} update={update} />
    </div>
  )
}
