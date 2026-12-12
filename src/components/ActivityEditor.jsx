import { useState } from 'react'
import { AlertCircle, Trash2 } from 'lucide-react'
import { findConflicts, uniqueLabels, validateActivity } from '../utils/activities.js'
import Modal, { dismissModal } from './Modal.jsx'

export default function ActivityEditor({ activity, exists, thought, update, onClose }) {
  const [draft, setDraft] = useState({ ...activity, tags: activity.tags.join(', ') })
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const [conflicts, setConflicts] = useState([])
  const [confirmDelete, setConfirmDelete] = useState(false)

  function change(event) {
    const { name, value } = event.target
    setDraft(previous => ({ ...previous, [name]: value }))
    setConflicts([])
    setMessage('')
  }

  async function save(event) {
    event.preventDefault()
    if (pending) return
    const candidate = {
      ...draft,
      title: draft.title.trim(),
      category: draft.category.trim(),
      tags: uniqueLabels(draft.tags.split(',')),
    }
    const error = validateActivity(candidate)
    if (error) {
      setMessage(error)
      return
    }

    let newConflicts = []
    let missing = false
    setPending(true)
    const saved = await update(data => {
      const existing = data.activities.find(item => item.id === candidate.id)
      const source = thought && data.thoughts.find(row => row.id === thought.id && row.updatedAt === thought.updatedAt)
      if ((exists && !existing) || (thought && !source)) {
        missing = true
        return data
      }
      const overlaps = findConflicts(candidate, data.activities)
      newConflicts = overlaps.filter(item => !conflicts.some(previous =>
        previous.id === item.id && previous.start === item.start && previous.end === item.end
      ))
      if (newConflicts.length) {
        newConflicts = overlaps
        return data
      }
      const value = { ...candidate, completedAt: existing?.completedAt ?? null, updatedAt: Date.now() }
      return {
        ...data,
        thoughts: source ? data.thoughts.map(row => row.id === source.id ? { ...row, status: 'do', activityId: value.id, updatedAt: value.updatedAt } : row) : data.thoughts,
        activities: exists ? data.activities.map(item => item.id === value.id ? value : item) : [...data.activities, value],
      }
    })
    setPending(false)
    if (!saved) setMessage('The activity could not be saved.')
    else if (missing) setMessage(thought ? 'This thought changed in another tab.' : 'This activity was removed in another tab.')
    else if (newConflicts.length) setConflicts(newConflicts)
    else onClose()
  }

  async function remove() {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    const saved = await update(data => ({
      ...data,
      activities: data.activities.filter(item => item.id !== activity.id),
      preferences: {
        ...data.preferences,
        focusActivityId: data.preferences.focusActivityId === activity.id ? null : data.preferences.focusActivityId,
      },
    }))
    if (saved) onClose()
    else setMessage('The activity could not be deleted.')
  }

  return (
    <Modal title={exists ? 'Edit activity' : 'New activity'} onClose={onClose}>
      <form className="form-stack" onSubmit={save}>
        <label>Activity name<input autoFocus name="title" value={draft.title} onChange={change} required maxLength={120} placeholder="What do you want to do?" /></label>
        <div className="field-grid">
          <label className="date-field">Date<input name="date" type="date" value={draft.date} onChange={change} required min="1000-01-01" max="9999-12-31" /></label>
          <label>Category<input name="category" value={draft.category} onChange={change} maxLength={40} placeholder="Optional" /></label>
          <label>Start time<input name="start" type="time" value={draft.start} onChange={change} /></label>
          <label>End time<input name="end" type="time" value={draft.end} onChange={change} /></label>
        </div>
        <label>Tags<input name="tags" value={draft.tags} onChange={change} maxLength={160} placeholder="Separate tags with commas" /></label>
        {message && <p className="form-message" role="alert">{message}</p>}
        {conflicts.length > 0 && (
          <div className="notice" role="status">
            <AlertCircle size={17} />
            <div>
              <strong>Schedule overlap</strong>
              <p>This overlaps with {conflicts.map(item => item.title).join(', ')}. Adjust the time or save both activities.</p>
            </div>
          </div>
        )}
        <div className="modal-actions">
          {exists && (
            <button className="button button-danger mr-auto" type="button" onClick={remove}>
              <Trash2 size={15} />{confirmDelete ? 'Confirm delete' : 'Delete'}
            </button>
          )}
          <button className="button" type="button" onClick={dismissModal}>Cancel</button>
          <button className="button button-primary" type="submit" disabled={pending}>{conflicts.length ? 'Save with overlap' : 'Save activity'}</button>
        </div>
      </form>
    </Modal>
  )
}
