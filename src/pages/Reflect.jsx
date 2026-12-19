import { useState } from 'react'
import { BookOpen, Check, CircleCheck, LibraryBig, Radio, Sprout, Timer } from 'lucide-react'
import CheckInHistory from '../components/CheckInHistory.jsx'
import WeeklyReflection from '../components/WeeklyReflection.jsx'
import SectionCard from '../components/SectionCard.jsx'
import { dailySummary, reflectionStreak, sameReflection, saveReflection, weeklySummary } from '../utils/reflection.js'
import { formatDuration } from '../utils/timer.js'

function ReflectionEditor({ date, entry, update, draft, setDrafts }) {
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)
  const value = draft?.text ?? entry?.text ?? ''
  const conflict = Boolean(draft && !sameReflection(entry, draft.base))

  function writeDraft(text) {
    const base = draft ? draft.base : entry
    setStatus('')
    setDrafts(current => {
      if (text !== (base?.text ?? '')) return { ...current, [date]: { text, base } }
      const { [date]: discarded, ...rest } = current
      return rest
    })
  }

  function discardDraft() {
    setDrafts(current => {
      if (current[date] !== draft) return current
      const { [date]: discarded, ...rest } = current
      return rest
    })
  }

  async function save(base) {
    const text = value.trim()
    if (!draft || pending || !text) return
    setPending(true)
    let stale = false
    if (await update(data => {
      const next = saveReflection(data, date, text, base)
      stale = next === data
      return next
    })) {
      discardDraft()
      setStatus('Reflection saved.')
    } else setStatus(stale ? 'The saved reflection changed. Your draft is still here.' : 'The reflection could not be saved.')
    setPending(false)
  }

  return (
    <SectionCard title="Daily reflection" icon={BookOpen}>
      <form className="capture-form" onSubmit={event => { event.preventDefault(); if (!conflict && draft) save(draft.base) }}>
        <textarea aria-label="Daily reflection" rows={7} maxLength={10000} value={value} readOnly={pending}
          placeholder="What worked today? What would you like to make space for tomorrow?"
          onChange={event => writeDraft(event.target.value)} />
        {conflict && <div className="notice">
          <p>The saved reflection changed while you were editing. Review it before replacing it with your draft.</p>
          {entry ? <p className="thought-body mt-2">{entry.text}</p> : <p className="mt-2">There is no saved reflection for this date.</p>}
        </div>}
        <p role="status" className="check-in-status">{status || (draft ? 'Draft kept in this tab until you save or discard it.' : '')}</p>
        <div className="data-actions">
          {draft && <button className="button" type="button" disabled={pending} onClick={() => { discardDraft(); setStatus('Draft discarded.') }}>Discard draft</button>}
          {conflict ? <button className="button button-primary" type="button" disabled={pending || !value.trim()}
            onClick={() => save(entry)}>Save draft over this version</button>
            : <button className="button button-primary" type="submit" disabled={pending || !draft || !value.trim()}>Save reflection</button>}
        </div>
      </form>
    </SectionCard>
  )
}

export default function Reflect({ data, update, today, selected, onSelect, drafts, setDrafts }) {
  const [view, setView] = useState('day')
  const date = selected ?? today
  const week = view === 'week' ? weeklySummary(data, date) : null
  const { completed, sessions, focusMs, counts, observations, pendingReview } = dailySummary(data, date)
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
            onChange={event => { if (event.target.validity.valid && event.target.value) onSelect(event.target.value) }} /></label>
          <a className="button" href="#reflect/library"><LibraryBig size={16} aria-hidden="true" />Library</a>
        </div>
      </div>
      {week ? <WeeklyReflection summary={week} /> : <>
        <div className="reflection-stats">
          <div className="stat card"><span><CircleCheck size={17} />Completed</span><strong>{completed.length}</strong></div>
          <div className="stat card"><span><Timer size={17} />Focus time</span><strong>{formatDuration(focusMs)}</strong><small>{sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}{pendingReview > 0 && <> · <a className="text-link" href="#focus">{pendingReview} awaiting review</a></>}</small></div>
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
        <ReflectionEditor key={date} date={date} entry={data.reflections.find(item => item.date === date)} update={update}
          draft={drafts[date]} setDrafts={setDrafts} />
      </>}
      <CheckInHistory entries={week?.observations ?? observations} data={data} update={update} />
    </div>
  )
}
