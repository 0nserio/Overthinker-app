import { useState } from 'react'
import { FileText, Link2, Plus, Search, Trash2 } from 'lucide-react'
import Markdown from '../components/Markdown.jsx'
import ThinkingSpace from '../components/ThinkingSpace.jsx'
import { thoughtTitle } from '../utils/thoughts.js'
import Modal, { dismissModal } from '../components/Modal.jsx'
import { dateKey, formatDate, formatTimestamp } from '../utils/dates.js'

function sessionLabel(session) {
  const type = session.mode === 'focus' ? 'Focus' : 'Break'
  const date = formatDate(dateKey(new Date(session.startedAt)), { month: 'short', day: 'numeric' })
  return `${type} · ${date}, ${formatTimestamp(session.startedAt)}`
}

function NoteEditor({ note, exists, thought, activities, sessions, update, onClose }) {
  const [draft, setDraft] = useState(note)
  const [preview, setPreview] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  function change(event) {
    const { name, value } = event.target
    setDraft(previous => ({ ...previous, [name]: value }))
    setMessage('')
  }

  async function save(event) {
    event.preventDefault()
    if (pending) return
    const title = draft.title.trim()
    const body = draft.body.trim()
    if (!title && !body) {
      setMessage('Enter a title or some note text.')
      return
    }
    const value = {
      ...draft, title, body,
      updatedAt: Date.now(), activityId: draft.activityId || null, sessionId: draft.sessionId || null,
    }
    let missing = false
    setPending(true)
    const saved = await update(data => {
      const source = thought && data.thoughts.find(row => row.id === thought.id && row.updatedAt === thought.updatedAt)
      if ((exists && !data.notes.some(item => item.id === value.id)) || (thought && !source)) {
        missing = true
        return data
      }
      return {
        ...data,
        thoughts: source ? data.thoughts.map(row => row.id === source.id ? { ...row, status: 'explore', noteId: value.id, updatedAt: value.updatedAt } : row) : data.thoughts,
        notes: exists ? data.notes.map(item => item.id === value.id ? value : item) : [value, ...data.notes],
      }
    })
    setPending(false)
    if (!saved) setMessage('The note could not be saved.')
    else if (missing) setMessage(thought ? 'This thought changed in another tab.' : 'This note was removed in another tab.')
    else onClose()
  }

  async function remove() {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    if (await update(data => ({ ...data, notes: data.notes.filter(item => item.id !== note.id) }))) onClose()
    else setMessage('The note could not be deleted.')
  }

  return (
    <Modal title={exists ? 'Edit note' : 'New note'} onClose={onClose} className="note-modal">
      <form className="form-stack" onSubmit={save}>
        <label>Title<input name="title" autoFocus value={draft.title} maxLength={120} onChange={change} placeholder="Untitled note" /></label>
        <div className="note-mode">
          <span>Note text</span>
          <div className="segmented" role="group" aria-label="Note view">
            <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>Write</button>
            <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>Preview</button>
          </div>
        </div>
        {preview
          ? <div className="note-preview">{draft.body.trim() ? <Markdown text={draft.body} /> : <p className="muted">The note is empty.</p>}</div>
          : <textarea aria-label="Note text" name="body" rows={8} maxLength={10000} value={draft.body} onChange={change} placeholder="Write anything. Simple Markdown works here." />}
        <div className="field-grid">
          <label>Link to activity
            <select name="activityId" value={draft.activityId ?? ''} onChange={change}>
              <option value="">No activity</option>
              {draft.activityId && !activities.some(activity => activity.id === draft.activityId) && <option value={draft.activityId}>Removed activity</option>}
              {activities.map(activity => <option value={activity.id} key={activity.id}>{activity.title}</option>)}
            </select>
          </label>
          <label>Link to session
            <select name="sessionId" value={draft.sessionId ?? ''} onChange={change}>
              <option value="">No session</option>
              {sessions.map(session => <option value={session.id} key={session.id}>{sessionLabel(session)}</option>)}
            </select>
          </label>
        </div>
        {message && <p className="form-message" role="alert">{message}</p>}
        <div className="modal-actions">
          {exists && <button className="button button-danger mr-auto" type="button" onClick={remove}><Trash2 size={15} />{confirmDelete ? 'Confirm delete' : 'Delete'}</button>}
          <button className="button" type="button" onClick={dismissModal}>Cancel</button>
          <button className="button button-primary" type="submit" disabled={pending}>Save note</button>
        </div>
      </form>
    </Modal>
  )
}

export default function Notes({ data, update, thinking, onPlan, onOpenActivity }) {
  const [search, setSearch] = useState('')
  const [editor, setEditor] = useState(null)
  const { notes, activities, sessions, timer } = data
  const visible = notes.filter(note => `${note.title} ${note.body}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((first, second) => second.updatedAt - first.updatedAt)
  const sessionOptions = timer ? [timer, ...sessions.slice().reverse()] : sessions.slice().reverse()

  function newNote(thought = null) {
    const now = Date.now()
    setEditor({
      exists: false,
      thought,
      note: {
        id: crypto.randomUUID(), title: thought ? thoughtTitle(thought.body) : '', body: thought?.body ?? '',
        createdAt: now, updatedAt: now, activityId: thought?.activityId ?? null, sessionId: thought?.sessionId ?? null,
      },
    })
  }

  return (
    <>
      {thinking ? <ThinkingSpace data={data} update={update} onPlan={onPlan} onExplore={newNote}
        onOpenActivity={onOpenActivity} onOpenNote={note => setEditor({ exists: true, note })} /> : <div className="page-stack">
        <div className="page-heading">
          <h1>Notes</h1>
          <div className="data-actions">
            <a className="button" href="#notes/thinking">Thinking Space</a>
            <button className="button button-primary" type="button" onClick={() => newNote()}><Plus size={17} />New note</button>
          </div>
        </div>
        <label className="search-field"><Search size={18} /><input type="search" aria-label="Search notes" placeholder="Search notes…" value={search} onChange={event => setSearch(event.target.value)} /></label>
        {!visible.length && (
          <div className="card empty-panel">
            <span className="empty-icon"><FileText size={21} /></span>
            <h2>{search.trim() ? 'No matching notes' : 'A place for your thoughts'}</h2>
            <p>{search.trim() ? 'Try a different search.' : 'Start a note or capture a thought from Today.'}</p>
          </div>
        )}
        <ul className="notes-grid">
          {visible.map(note => {
            const activity = activities.find(item => item.id === note.activityId)
            const session = sessionOptions.find(item => item.id === note.sessionId)
            return (
              <li key={note.id}>
                <button className="card note-card" type="button" onClick={() => setEditor({ exists: true, note })}>
                  <span className="note-date">{formatDate(dateKey(new Date(note.updatedAt)), { month: 'short', day: 'numeric' })}</span>
                  <strong>{note.title || 'Untitled note'}</strong>
                  {note.body && <span className="note-excerpt">{note.body}</span>}
                  {Boolean(note.activityId || session) && <span className="note-link"><Link2 size={14} />{[activity?.title ?? (note.activityId ? 'Removed activity' : ''), session && sessionLabel(session)].filter(Boolean).join(' · ')}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      </div>}
      {editor && <NoteEditor {...editor} activities={activities} sessions={sessionOptions} update={update} onClose={() => setEditor(null)} />}
    </>
  )
}
