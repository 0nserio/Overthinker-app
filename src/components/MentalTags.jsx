import { useState } from 'react'
import { Anchor, Brain, Crosshair, Leaf, Moon, Plus, Radio, Shuffle, Sparkles, Tag, Waves } from 'lucide-react'
import { MENTAL_STATES } from '../services/workspace.js'
import { currentActivity, uniqueLabels } from '../utils/activities.js'
import { formatTimestamp } from '../utils/dates.js'
import { remainingTime } from '../utils/timer.js'
import SectionCard from './SectionCard.jsx'

const tagIcons = [Crosshair, Waves, Shuffle, Brain, Sparkles, Leaf, Anchor, Moon]

export default function MentalTags({ data, update, today }) {
  const [formOpen, setFormOpen] = useState(false)
  const [custom, setCustom] = useState('')
  const [message, setMessage] = useState('')
  const tags = [...MENTAL_STATES, ...data.customTags]
  const recent = today.at(-1)

  function log(tag, addCustom = false) {
    const name = tag.trim()
    if (!name) return
    const observationId = crypto.randomUUID()
    const timestamp = Date.now()
    const saved = update(current => {
      const existing = [...MENTAL_STATES, ...current.customTags].find(item => item.toLowerCase() === name.toLowerCase())
      const label = existing ?? name
      const activeTimer = current.timer && remainingTime(current.timer, timestamp) > 0 ? current.timer : null
      const activityId = activeTimer?.activityId ?? currentActivity(current.activities, new Date(timestamp))?.id ?? null
      return {
        ...current,
        customTags: addCustom && !existing ? uniqueLabels([...current.customTags, label]) : current.customTags,
        observations: [...current.observations, { id: observationId, tag: label, timestamp, activityId, sessionId: activeTimer?.id ?? null }],
      }
    })
    if (saved) {
      setMessage(`Logged ${name}.`)
      setCustom('')
      setFormOpen(false)
    } else setMessage('The check-in could not be saved.')
  }

  return (
    <SectionCard icon={Radio} title="Mental check-in" className="check-in-card">
      <p className="card-description">How’s your mind right now?</p>
      <div className="tag-grid">
        {tags.map((tag, index) => {
          const Icon = tagIcons[index] ?? Tag
          return <button className="mental-tag" type="button" key={tag} onClick={() => log(tag)}><Icon size={15} />{tag}</button>
        })}
        <button className="mental-tag custom-tag" type="button" aria-expanded={formOpen} onClick={() => setFormOpen(!formOpen)}><Plus size={15} />Custom</button>
      </div>
      {formOpen && (
        <form className="inline-form mt-3" onSubmit={event => { event.preventDefault(); log(custom, true) }}>
          <input aria-label="Custom tag" autoFocus maxLength={30} required placeholder="Name your tag" value={custom} onChange={event => setCustom(event.target.value)} />
          <button className="button" type="submit">Add tag</button>
        </form>
      )}
      <p role="status" className="check-in-status">{message || (recent ? `Last check-in · ${recent.tag} at ${formatTimestamp(recent.timestamp)}` : '')}</p>
    </SectionCard>
  )
}
