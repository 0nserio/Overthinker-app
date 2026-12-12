import { useState } from 'react'
import { ArrowUpRight, NotebookPen } from 'lucide-react'
import SectionCard from './SectionCard.jsx'
import { thoughtTitle } from '../utils/thoughts.js'
import { remainingTime } from '../utils/timer.js'

export default function ThoughtCapture({ update }) {
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)

  async function save(asNote) {
    const body = text.trim()
    if (!body || pending) return
    setPending(true)
    const id = crypto.randomUUID()
    const now = Date.now()
    const saved = await update(data => {
      const timer = data.timer && remainingTime(data.timer, now) > 0 ? data.timer : null
      const capture = { id, body, createdAt: now, updatedAt: now, activityId: timer?.activityId ?? null, sessionId: timer?.id ?? null }
      if (asNote) {
        return { ...data, notes: [{ ...capture, title: thoughtTitle(body) }, ...data.notes] }
      }
      return { ...data, thoughts: [...data.thoughts, { ...capture, status: 'inbox', noteId: null }] }
    })
    if (saved) {
      setText('')
      setStatus(asNote ? 'Saved to Notes.' : 'Saved to Thinking Space.')
    } else setStatus('The thought could not be saved.')
    setPending(false)
  }

  return (
    <SectionCard icon={NotebookPen} title="Quick capture" className="quick-capture-card" action={
      <a className="text-link" href="#notes/thinking">Thinking Space <ArrowUpRight size={14} /></a>
    }>
      <form className="capture-form" onSubmit={event => { event.preventDefault(); save(false) }}>
        <textarea
          aria-label="Quick thought"
          value={text}
          rows={3}
          placeholder="What’s on your mind?"
          maxLength={10000}
          disabled={pending}
          onChange={event => { setText(event.target.value); setStatus('') }}
        />
        <div className="capture-actions thought-capture-actions">
          <span role="status">{status && <span key={status} className="motion-feedback">{status}</span>}</span>
          <div className="data-actions">
            <button className="text-link" type="button" onClick={() => save(true)} disabled={!text.trim() || pending}>Save as note</button>
            <button className="button" type="submit" disabled={!text.trim() || pending}>Save thought</button>
          </div>
        </div>
      </form>
    </SectionCard>
  )
}
