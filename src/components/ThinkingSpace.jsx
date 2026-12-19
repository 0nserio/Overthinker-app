import { useState } from 'react'
import { ArrowLeft, BookOpen, CircleCheck, Pause, Wind } from 'lucide-react'
import { dateKey, formatDate } from '../utils/dates.js'
import SectionCard from './SectionCard.jsx'

const filters = [['open', 'To consider'], ['park', 'Parked'], ['all', 'All thoughts']]
const states = { inbox: 'New', do: 'Activity created', park: 'Parked', explore: 'Developed note', 'let-go': 'Let go' }

export default function ThinkingSpace({ data, update, onPlan, onExplore, onOpenActivity, onOpenNote }) {
  const [filter, setFilter] = useState('open')
  const [pending, setPending] = useState(null)
  const [status, setStatus] = useState('')
  const thoughts = data.thoughts.filter(row => filter === 'all' || (filter === 'open' ? row.status === 'inbox' : row.status === filter))
    .sort((first, second) => second.updatedAt - first.updatedAt)

  async function mark(thought, next) {
    if (pending) return
    setPending(thought.id)
    let stale = false
    const saved = await update(current => {
      const row = current.thoughts.find(item => item.id === thought.id && item.updatedAt === thought.updatedAt)
      if (!row) {
        stale = true
        return current
      }
      return {
        ...current,
        thoughts: current.thoughts.map(item => item === row
          ? { ...item, status: next, updatedAt: Math.max(Date.now(), item.updatedAt + 1) }
          : item),
      }
    })
    if (saved) setStatus(next === 'let-go' ? 'Thought let go.' : 'Thought parked.')
    else if (stale) setStatus('This thought has changed. Try again.')
    setPending(null)
  }

  return (
    <div className="page-stack motion-workspace">
      <a href="#notes" className="text-link self-start"><ArrowLeft size={15} />Notes</a>
      <div className="page-heading"><h1>Thinking Space</h1></div>
      <div className="thought-toolbar">
        <div role="group" aria-label="Thoughts filter" className="segmented">
          {filters.map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
        </div>
        <p className="check-in-status" role="status">
          {status && <span className="motion-feedback" key={status}>{status}</span>}
        </p>
      </div>
      {!thoughts.length && <SectionCard icon={BookOpen} title={filter === 'park' ? 'No parked thoughts' : 'No thoughts here'}>
        <p className="card-description"><a className="text-link" href="#today">Capture a thought from Today</a></p>
      </SectionCard>}
      <ul className="thought-list">
        {thoughts.map(thought => {
          const activity = data.activities.find(row => row.id === thought.activityId)
          const note = data.notes.find(row => row.id === thought.noteId)
          const open = thought.status === 'inbox' || thought.status === 'park'
          return <li className="card thought-card" key={thought.id}>
            <p className="thought-meta">{states[thought.status]} · {formatDate(dateKey(new Date(thought.createdAt)), { month: 'short', day: 'numeric' })}</p>
            <p className="thought-body">{thought.body}</p>
            <div className="data-actions">
              {open && <>
                <button className="button button-small" type="button" onClick={() => onPlan(thought)} disabled={Boolean(pending)}><CircleCheck size={15} />Do</button>
                {thought.status !== 'park' && <button className="button button-small" type="button" onClick={() => mark(thought, 'park')} disabled={Boolean(pending)}><Pause size={15} />Park</button>}
                <button className="button button-small" type="button" onClick={() => onExplore(thought)} disabled={Boolean(pending)}><BookOpen size={15} />Explore</button>
                <button className="button button-small" type="button" onClick={() => mark(thought, 'let-go')} disabled={Boolean(pending)}><Wind size={15} />Let go</button>
              </>}
              {thought.status === 'do' && activity && <button className="button button-small" type="button" onClick={() => onOpenActivity(activity)}>Open activity</button>}
              {thought.status === 'explore' && note && <button className="button button-small" type="button" onClick={() => onOpenNote(note)}>Open note</button>}
              {thought.status === 'let-go' && <button className="button button-small" type="button" onClick={() => mark(thought, 'park')} disabled={Boolean(pending)}>Bring back</button>}
            </div>
          </li>
        })}
      </ul>
    </div>
  )
}
