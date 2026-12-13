import { useState } from 'react'
import { Anchor, Brain, Crosshair, Leaf, Moon, Plus, Radio, Shuffle, Sparkles, Tag, Waves } from 'lucide-react'
import { MENTAL_STATES } from '../data/workspaceModel.js'
import { currentActivity, uniqueLabels } from '../utils/activities.js'
import { changeCheckIn } from '../utils/checkIns.js'
import { formatTimestamp } from '../utils/dates.js'
import { remainingTime } from '../utils/timer.js'
import SectionCard from './SectionCard.jsx'

const tagIcons = [Crosshair, Waves, Shuffle, Brain, Sparkles, Leaf, Anchor, Moon]

export default function MentalTags({ data, update, today }) {
  const [formOpen, setFormOpen] = useState(false)
  const [custom, setCustom] = useState('')
  const [message, setMessage] = useState('')
  const [lastCheckIn, setLastCheckIn] = useState(null)
  const [pending, setPending] = useState(false)
  const tags = [...MENTAL_STATES, ...data.customTags]
  const recent = today.at(-1)

  async function log(tag, addCustom = false) {
    const name = tag.trim()
    if (!name || pending) return
    setPending(true)
    const observationId = crypto.randomUUID()
    const timestamp = Date.now()
    const saved = await update(current => {
      const existing = [...MENTAL_STATES, ...current.customTags].find(item => item.toLowerCase() === name.toLowerCase())
      const label = existing ?? name
      const activeTimer = current.timer && remainingTime(current.timer, timestamp) > 0 ? current.timer : null
      const activityId = activeTimer?.activityId ?? currentActivity(current.activities, new Date(timestamp))?.id ?? null
      return {
        ...current,
        customTags: addCustom && !existing ? uniqueLabels([...current.customTags, label]) : current.customTags,
        observations: [...current.observations, { id: observationId, tag: label, timestamp, createdAt: timestamp, updatedAt: timestamp, activityId, sessionId: activeTimer?.id ?? null }],
      }
    })
    setPending(false)
    if (saved) {
      setLastCheckIn({ id: observationId, updatedAt: timestamp })
      setMessage(`Logged ${name}.`)
      setCustom('')
      setFormOpen(false)
    } else setMessage('The check-in could not be saved.')
  }

  async function undo() {
    if (pending) return
    setPending(true)
    let stale = false
    const saved = await update(data => {
      const next = changeCheckIn(data, lastCheckIn, () => null)
      stale = next === data
      return next
    })
    if (saved || stale) {
      setLastCheckIn(null)
      setMessage(saved ? 'Check-in undone.' : 'The check-in changed in another tab.')
    }
    setPending(false)
  }

  return (
    <SectionCard icon={Radio} title="Mental check-in" className="check-in-card">
      <p className="card-description">How’s your mind right now?</p>
      <div className="tag-grid">
        {tags.map((tag, index) => {
          const Icon = tagIcons[index] ?? Tag
          return <button className="mental-tag" type="button" key={tag} onClick={() => log(tag)} disabled={pending}><Icon size={15} />{tag}</button>
        })}
        <button className="mental-tag custom-tag" type="button" aria-expanded={formOpen} onClick={() => setFormOpen(!formOpen)}><Plus size={15} />Custom</button>
      </div>
      {formOpen && (
        <form className="inline-form motion-feedback mt-3" onSubmit={event => { event.preventDefault(); log(custom, true) }}>
          <input aria-label="Custom tag" autoFocus maxLength={30} required placeholder="Name your tag" value={custom} onChange={event => setCustom(event.target.value)} />
          <button className="button" type="submit">Add tag</button>
        </form>
      )}
      <div className="check-in-feedback">
        <p role="status" className="check-in-status">
          {message ? <span className="motion-feedback" key={lastCheckIn?.id ?? message}>{message}</span> : recent && `Last check-in · ${recent.tag} at ${formatTimestamp(recent.timestamp)}`}
        </p>
        {lastCheckIn && today.some(entry => entry.id === lastCheckIn.id && entry.updatedAt === lastCheckIn.updatedAt) &&
          <button className="text-link" type="button" onClick={undo} disabled={pending}>Undo</button>}
      </div>
    </SectionCard>
  )
}
