import { useState } from 'react'
import { ArrowUpRight, NotebookPen } from 'lucide-react'
import SectionCard from './SectionCard.jsx'
import { remainingTime } from '../utils/timer.js'

export default function ThoughtCapture({ update }) {
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')

  function save(event) {
    event.preventDefault()
    const body = text.trim()
    if (!body) {
      setStatus('Write a thought to save.')
      return
    }
    const id = crypto.randomUUID()
    const now = Date.now()
    const title = body.split('\n')[0].replace(/^#+\s+/, '').slice(0, 80)
    if (update(data => {
      const timer = data.timer && remainingTime(data.timer, now) > 0 ? data.timer : null
      const note = { id, title, body, createdAt: now, updatedAt: now, activityId: timer?.activityId ?? null, sessionId: timer?.id ?? null }
      return { ...data, notes: [note, ...data.notes] }
    })) {
      setText('')
      setStatus('Saved to Notes.')
    } else setStatus('The thought could not be saved.')
  }

  return (
    <SectionCard icon={NotebookPen} title="Quick capture" className="quick-capture-card" action={
      <a className="text-link" href="#notes">Open notes <ArrowUpRight size={14} /></a>
    }>
      <form className="capture-form" onSubmit={save}>
        <textarea
          aria-label="Quick thought"
          value={text}
          rows={3}
          placeholder="What’s on your mind?"
          maxLength={10000}
          onChange={event => { setText(event.target.value); setStatus('') }}
        />
        <div className="capture-actions">
          <span role="status">{status}</span>
          <button className="button" type="submit" disabled={!text.trim()}>Save thought</button>
        </div>
      </form>
    </SectionCard>
  )
}
