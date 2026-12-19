import { useState } from 'react'
import { ArrowUpRight, NotebookPen } from 'lucide-react'
import SectionCard from './SectionCard.jsx'
import { addThoughtCapture } from '../utils/thoughts.js'

function ThinkingSpaceLink() {
  return <a className="text-link" href="#notes/thinking">Thinking Space <ArrowUpRight size={14} aria-hidden="true" /></a>
}

function CaptureForm({ update, label, children }) {
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)
  const canSave = Boolean(text.trim()) && !pending

  async function save(asNote = false) {
    if (!canSave) return
    setPending(true)
    const id = crypto.randomUUID()
    const timestamp = Date.now()
    const saved = await update(data => addThoughtCapture(data, text, { id, timestamp, asNote }))
    if (saved) {
      setText('')
      setStatus(asNote ? 'Saved to Notes.' : 'Saved to Thinking Space.')
    } else setStatus('The thought could not be saved.')
    setPending(false)
  }

  return (
    <form className="capture-form" onSubmit={event => { event.preventDefault(); save(event.nativeEvent.submitter?.value === 'note') }}>
      <textarea
        aria-label={label}
        value={text}
        rows={3}
        placeholder="What’s on your mind?"
        maxLength={10000}
        disabled={pending}
        onChange={event => { setText(event.target.value); setStatus('') }}
      />
      <div className="capture-actions thought-capture-actions">
        <span role="status">{status && <span key={status} className="motion-feedback">{status}</span>}</span>
        <fieldset className="data-actions" disabled={!canSave}>
          <button className="button" type="submit">Save thought</button>
          {children}
        </fieldset>
      </div>
    </form>
  )
}

export default function ThoughtCapture({ update }) {
  return (
    <SectionCard icon={NotebookPen} title="Quick capture" className="quick-capture-card" action={<ThinkingSpaceLink />}>
      <CaptureForm update={update} label="Quick thought">
        <button className="text-link" type="submit" name="destination" value="note">Save as note</button>
      </CaptureForm>
    </SectionCard>
  )
}

export function BrainDump({ update }) {
  return (
    <SectionCard icon={NotebookPen} title="Brain Dump" action={<ThinkingSpaceLink />}>
      <CaptureForm update={update} label="Brain Dump thought" />
    </SectionCard>
  )
}
