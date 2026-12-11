import { Check, Pencil } from 'lucide-react'
import { activityTime } from '../utils/activities.js'

export default function ActivityList({ activities, onEdit, onToggle }) {
  return (
    <ul className="activity-list">
      {activities.map(activity => {
        const done = activity.completedAt !== null
        const time = activityTime(activity)
        return (
          <li className="activity-row" key={activity.id}>
            <label className="check-control">
              <input type="checkbox" checked={done} onChange={() => onToggle(activity.id)} aria-label={`Complete ${activity.title}`} />
              <span aria-hidden="true"><Check size={13} strokeWidth={2.5} /></span>
            </label>
            <button className={`activity-text ${done ? 'activity-done' : ''}`} onClick={() => onEdit(activity)} type="button">
              <span className="activity-title">{activity.title}</span>
              {(time || activity.category || activity.tags.length > 0) && (
                <span className="activity-meta">
                  {time && <span>{time}</span>}
                  {activity.category && <span className="category">{activity.category}</span>}
                  {activity.tags.map(tag => <span className="tag-text" key={tag}>#{tag}</span>)}
                </span>
              )}
            </button>
            <button className="icon-button edit-activity" type="button" aria-label={`Edit ${activity.title}`} onClick={() => onEdit(activity)}><Pencil size={15} /></button>
          </li>
        )
      })}
    </ul>
  )
}
