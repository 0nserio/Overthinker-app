import { NotebookPen } from 'lucide-react'
import SectionCard from './SectionCard.jsx'
import { sessionThoughts } from '../utils/thoughts.js'

export default function SessionThoughts({ data }) {
  const thoughts = sessionThoughts(data)
  if (!thoughts.length) return null

  return (
    <SectionCard className="session-thoughts-card" icon={NotebookPen} title="Thoughts from your last focus session"
      action={<a className="text-link" href="#notes/thinking">Thinking Space</a>}>
      <ul className="session-thoughts">
        {thoughts.slice(0, 3).map(thought => <li key={thought.id}>{thought.body}</li>)}
      </ul>
      {thoughts.length > 3 && <p className="muted">See all {thoughts.length} in Thinking Space.</p>}
    </SectionCard>
  )
}
