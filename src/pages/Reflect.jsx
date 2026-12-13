import { useState } from 'react'
import { BookOpen, Check, CircleCheck, LibraryBig, Radio, Sprout, Timer } from 'lucide-react'
import CheckInHistory from '../components/CheckInHistory.jsx'
import WeeklyReflection from '../components/WeeklyReflection.jsx'
import SectionCard from '../components/SectionCard.jsx'
import { dailySummary, reflectionStreak, weeklySummary } from '../utils/reflection.js'
import { formatDuration } from '../utils/timer.js'

function ReflectionEditor({ date, entry, update }) {
  const [draft, setDraft] = useState(null)
  const [status, setStatus] = useState('')
  const value = draft ?? entry?.text ?? ''

  async function save(event) {
    event.preventDefault()
    const text = value.trim()
    if (!text) return
    if (await update(data => {
      const existing = data.reflections.find(item => item.date === date)
      const now = Date.now()
      const reflection = { id: existing?.id ?? crypto.randomUUID(), date, text, createdAt: existing ? existing.createdAt : now, updatedAt: now }
      return { ...data, reflections: [...data.reflections.filter(item => item.date !== date), reflection] }
    })) {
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
  const [view, setView] = useState('day')
  const date = selected ?? today
  const week = view === 'week' ? weeklySummary(data, date) : null
  const { completed, sessions, focusMs, counts, observations } = dailySummary(data, date)
  const streak = reflectionStreak(data.reflections, today)
  return (
    <div className="page-stack">
      <div className="page-heading">
        <h1>Reflect</h1>
        <div className="reflection-controls">
          <div className="segmented" role="group" aria-label="Reflection view">
            <button type="button" aria-pressed={view === 'day'} onClick={() => setView('day')}>Day</button>
            <button type="button" aria-pressed={view === 'week'} onClick={() => setView('week')}>Week</button>
          </div>
          <label className="date-picker"><span className="sr-only">Reflection date</span><input type="date" min="1000-01-01" max={today} value={date}
            onChange={event => { if (event.target.validity.valid && event.target.value) setSelected(event.target.value) }} /></label>
          <a className="button" href="#reflect/library"><LibraryBig size={16} aria-hidden="true" />Library</a>
        </div>
      </div>
      {week ? <WeeklyReflection summary={week} /> : <>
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
            )}</ul> : <p className="section-empty">No mental-state tags for this day.</p>}
          </SectionCard>
        </div>
        <ReflectionEditor key={date} date={date} entry={data.reflections.find(item => item.date === date)} update={update} />
      </>}
      <CheckInHistory entries={week?.observations ?? observations} data={data} update={update} />
    </div>
  )
}
