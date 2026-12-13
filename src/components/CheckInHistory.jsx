import { useState } from 'react'
import { Pencil, Radio, Trash2 } from 'lucide-react'
import { ENERGY_RATINGS, MENTAL_STATES } from '../data/workspaceModel.js'
import { dateKey, formatDate, formatTimestamp } from '../utils/dates.js'
import { changeCheckIn, checkInLabel, restoreCheckIn } from '../utils/checkIns.js'
import Modal, { dismissModal } from './Modal.jsx'
import SectionCard from './SectionCard.jsx'

function dateTimeInput(timestamp) {
  const date = new Date(timestamp)
  const pad = value => String(value).padStart(2, '0')
  return `${dateKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function sessionName(session) {
  return `${session.mode === 'focus' ? 'Focus' : 'Break'} · ${formatDate(dateKey(new Date(session.startedAt)), { month: 'short', day: 'numeric' })}, ${formatTimestamp(session.startedAt)}`
}

function CheckInEditor({ entry, data, update, onSaved, onClose }) {
  const [tag, setTag] = useState(entry.tag ?? '')
  const [energy, setEnergy] = useState(entry.energy ?? '')
  const [when, setWhen] = useState(dateTimeInput(entry.timestamp))
  const [activityId, setActivityId] = useState(entry.activityId ?? '')
  const [sessionId, setSessionId] = useState(entry.sessionId ?? '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const tags = [...new Set([...MENTAL_STATES, ...data.customTags, ...(entry.tag ? [entry.tag] : [])])]
  const sessions = data.timer ? [data.timer, ...data.sessions] : data.sessions

  async function save(event) {
    event.preventDefault()
    if (pending) return
    const timestamp = when === dateTimeInput(entry.timestamp) ? entry.timestamp : new Date(when).getTime()
    if (!Number.isFinite(timestamp)) {
      setError('Choose a valid date and time.')
      return
    }
    if (!tag && !energy) {
      setError('Choose a tag or an energy rating.')
      return
    }
    setPending(true)
    let changed
    let stale = false
    const saved = await update(data => {
      const next = changeCheckIn(data, entry, row => ({
        ...row, tag: tag || null, energy: energy || null, timestamp, activityId: activityId || null, sessionId: sessionId || null,
      }))
      stale = next === data
      if (!stale) changed = next.observations.find(row => row.id === entry.id)
      return next
    })
    if (saved) onSaved(entry, changed)
    else {
      setPending(false)
      setError(stale ? 'This check-in changed in another tab. Reopen it to edit the latest version.' : 'The check-in could not be saved.')
    }
  }

  return (
    <Modal title="Edit check-in" onClose={onClose}>
      <form className="form-stack" onSubmit={save}>
        <div className="field-grid">
          <label>Tag<select aria-label="Tag" value={tag} onChange={event => setTag(event.target.value)}><option value="">No tag</option>{tags.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Energy<select aria-label="Energy" value={energy} onChange={event => setEnergy(event.target.value)}>
            <option value="">No energy rating</option>
            {ENERGY_RATINGS.map(item => <option key={item}>{item}</option>)}
          </select></label>
          <label>Recorded at<input type="datetime-local" value={when} onChange={event => setWhen(event.target.value)} required /></label>
          <label>Activity<select aria-label="Activity" value={activityId} onChange={event => setActivityId(event.target.value)}>
            <option value="">No activity</option>
            {activityId && !data.activities.some(row => row.id === activityId) && <option value={activityId}>Removed activity</option>}
            {data.activities.map(activity => <option key={activity.id} value={activity.id}>{activity.title}</option>)}
          </select></label>
          <label>Session<select aria-label="Session" value={sessionId} onChange={event => setSessionId(event.target.value)}>
            <option value="">No session</option>
            {sessionId && !sessions.some(row => row.id === sessionId) && <option value={sessionId}>Unavailable session</option>}
            {sessions.map(session => <option key={session.id} value={session.id}>{sessionName(session)}</option>)}
          </select></label>
        </div>
        {error && <p role="alert" className="form-message">{error}</p>}
        <div className="modal-actions">
          <button className="button" type="button" onClick={dismissModal}>Cancel</button>
          <button className="button button-primary" type="submit" disabled={pending}>Save check-in</button>
        </div>
      </form>
    </Modal>
  )
}

export default function CheckInHistory({ entries, data, update }) {
  const [editing, setEditing] = useState(null)
  const [lastEdit, setLastEdit] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [lastDeletion, setLastDeletion] = useState(null)
  const [deletingPending, setDeletingPending] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [status, setStatus] = useState('')
  const [undoing, setUndoing] = useState(false)
  const sessions = data.timer ? [data.timer, ...data.sessions] : data.sessions

  async function undo() {
    if (undoing) return
    setUndoing(true)
    let stale = false
    const saved = await update(data => {
      const next = changeCheckIn(data, lastEdit.after, () => lastEdit.before)
      stale = next === data
      return next
    })
    if (saved || stale) {
      setLastEdit(null)
      setStatus(saved ? 'Edit undone.' : 'The check-in was changed elsewhere.')
    }
    setUndoing(false)
  }

  async function deleteEntry() {
    if (deletingPending) return
    setDeletingPending(true)
    let stale = false
    let resetGeneration
    const saved = await update(current => {
      resetGeneration = current.resetGeneration
      const next = changeCheckIn(current, deleting, () => null)
      stale = next === current
      return next
    })
    if (saved) {
      setLastDeletion({ entry: deleting, resetGeneration })
      if (lastEdit?.after.id === deleting.id) setLastEdit(null)
      setDeleting(null)
      setStatus('Check-in deleted.')
    } else setDeleteError(stale ? 'This check-in changed elsewhere. Close and reopen it.' : 'The check-in could not be deleted.')
    setDeletingPending(false)
  }

  async function undoDeletion() {
    if (undoing) return
    setUndoing(true)
    let unavailable = false
    const saved = await update(current => {
      const next = restoreCheckIn(current, lastDeletion.entry, lastDeletion.resetGeneration)
      unavailable = next === current
      return next
    })
    if (saved || unavailable) setLastDeletion(null)
    setStatus(saved ? 'Check-in restored.' : unavailable ? 'This deletion can no longer be undone.' : 'The check-in could not be restored.')
    setUndoing(false)
  }

  return (
    <SectionCard title="Recorded check-ins" icon={Radio}>
      {!entries.length && <p className="section-empty">No check-ins were recorded in this period.</p>}
      {Boolean(entries.length) && <ul className="summary-list">
        {[...entries].sort((a, b) => b.timestamp - a.timestamp).map(entry => {
          const activity = data.activities.find(item => item.id === entry.activityId)
          const session = sessions.find(item => item.id === entry.sessionId)
          const context = [activity?.title ?? (entry.activityId && 'Removed activity'), session ? sessionName(session) : entry.sessionId && 'Unavailable session'].filter(Boolean)
          return (
            <li key={entry.id}>
              <span className="check-in-record"><strong>{checkInLabel(entry)}</strong><small>
                {formatDate(dateKey(new Date(entry.timestamp)), { month: 'short', day: 'numeric' })} · {formatTimestamp(entry.timestamp)}
                {context.length ? ` · ${context.join(' · ')}` : ''}
              </small></span>
              <div className="flex shrink-0">
                <button className="icon-button" type="button" aria-label={`Edit ${checkInLabel(entry)} check-in`} onClick={() => setEditing(entry)}><Pencil size={15} aria-hidden="true" /></button>
                <button className="icon-button" type="button" aria-label={`Delete ${checkInLabel(entry)} check-in`}
                  onClick={() => { setDeleteError(''); setDeleting(entry) }}><Trash2 size={15} aria-hidden="true" /></button>
              </div>
            </li>
          )
        })}
      </ul>}
      <div className="check-in-feedback">
        <p role="status" className="check-in-status">{status && <span className="motion-feedback" key={status}>{status}</span>}</p>
        {lastEdit && <button className="text-link" type="button" disabled={undoing} onClick={undo}>Undo edit</button>}
        {lastDeletion && <button className="text-link" type="button" disabled={undoing} onClick={undoDeletion}>Undo deletion</button>}
      </div>
      {deleting && <Modal title="Delete check-in" canClose={!deletingPending} onClose={() => setDeleting(null)}>
        <div className="form-stack">
          <p>Delete the check-in “{checkInLabel(deleting)}”? You can undo the deletion in Reflect.</p>
          {deleteError && <p className="form-message" role="alert">{deleteError}</p>}
          <div className="modal-actions">
            <button className="button" type="button" disabled={deletingPending} onClick={dismissModal}>Cancel</button>
            <button className="button button-danger" type="button" disabled={deletingPending} onClick={deleteEntry}>Delete check-in</button>
          </div>
        </div>
      </Modal>}
      {editing && <CheckInEditor entry={editing} data={data} update={update} onClose={() => setEditing(null)}
        onSaved={(before, after) => { setEditing(null); setLastEdit({ before, after }); setStatus('Check-in updated.') }} />}
    </SectionCard>
  )
}
