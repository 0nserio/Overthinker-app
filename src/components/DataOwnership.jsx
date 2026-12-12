import { useRef, useState } from 'react'
import { Database, Download, Trash2, Upload } from 'lucide-react'
import { exportCsv, makeBackup, MAX_BACKUP_SIZE, parseBackup } from '../data/backup.js'
import { dateKey } from '../utils/dates.js'
import Modal from './Modal.jsx'
import SectionCard from './SectionCard.jsx'

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function DataOwnership({ service, onErase }) {
  const fileInput = useRef(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [restore, setRestore] = useState(null)
  const [replace, setReplace] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [csv, setCsv] = useState('activities')

  async function run(operation) {
    if (busy) return
    setBusy(true)
    setError('')
    setStatus('')
    try {
      await operation()
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  function backup() {
    return run(async () => {
      const data = await service.load()
      download(`overthinker-backup-${dateKey()}.json`, JSON.stringify(makeBackup(data), null, 2), 'application/json')
      setStatus('JSON backup downloaded.')
    })
  }

  function saveCsv() {
    return run(async () => {
      const data = await service.load()
      const name = csv === 'observations' ? 'check-ins' : csv
      download(`overthinker-${name}-${dateKey()}.csv`, exportCsv(data, csv), 'text/csv;charset=utf-8')
      setStatus('CSV downloaded.')
    })
  }

  function selectFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    return run(async () => {
      if (file.size > MAX_BACKUP_SIZE) throw new Error('This backup exceeds the 32 MB import limit.')
      const text = await file.text()
      parseBackup(text)
      setRestore({ name: file.name, text })
      setReplace(false)
    })
  }

  function restoreFile(event) {
    event.preventDefault()
    return run(async () => {
      const added = await service.restore(restore.text, replace)
      setRestore(null)
      setStatus(replace ? `Workspace restored with ${added} records.` : `Backup merged. ${added} new records added.`)
    })
  }

  function erase(event) {
    event.preventDefault()
    if (confirmation !== 'DELETE') return
    return run(async () => {
      await service.erase()
      setConfirmDelete(false)
      setConfirmation('')
      onErase()
      setStatus('Workspace data deleted from this browser.')
    })
  }

  return (
    <SectionCard title="Workspace data" icon={Database}>
      <div className="form-stack">
        <p className="card-description">Your workspace is stored in this browser. Backup files contain personal data, so keep them somewhere private.</p>
        <div className="data-actions">
          <button className="button" type="button" onClick={backup} disabled={busy}><Download size={16} />Download JSON backup</button>
          <button className="button" type="button" onClick={() => fileInput.current.click()} disabled={busy}><Upload size={16} />Restore JSON backup</button>
          <input ref={fileInput} type="file" hidden accept=".json,application/json" aria-label="Choose JSON backup" onChange={selectFile} />
        </div>
        <div className="data-actions csv-actions">
          <label>CSV records
            <select value={csv} onChange={event => setCsv(event.target.value)}>
              <option value="activities">Activities</option>
              <option value="sessions">Focus sessions</option>
              <option value="observations">Check-ins</option>
            </select>
          </label>
          <button className="button" type="button" onClick={saveCsv} disabled={busy}><Download size={16} />Export CSV</button>
        </div>
        <button className="button button-danger self-start justify-self-start" type="button"
          onClick={() => { setError(''); setConfirmDelete(true) }} disabled={busy}>
          <Trash2 size={16} />Delete all workspace data
        </button>
        {status && <p className="check-in-status" role="status">{status}</p>}
        {error && !restore && !confirmDelete && <p className="form-message" role="alert">{error}</p>}
      </div>
      {restore && <Modal title="Restore workspace backup" onClose={() => { if (!busy) setRestore(null) }}>
        <form className="form-stack" onSubmit={restoreFile}>
          <p className="card-description break-all">{restore.name}</p>
          <fieldset className="restore-options">
            <legend>Restore options</legend>
            <label><input type="radio" name="restore-mode" checked={!replace} onChange={() => setReplace(false)} />Merge and keep existing records</label>
            <label><input type="radio" name="restore-mode" checked={replace} onChange={() => setReplace(true)} />Replace all workspace data with this backup</label>
          </fieldset>
          {replace && <p className="notice">Records and settings currently on this device will be replaced.</p>}
          {error && <p className="form-message" role="alert">{error}</p>}
          <div className="modal-actions">
            <button className="button" type="button" onClick={() => setRestore(null)} disabled={busy}>Cancel</button>
            <button className={`button ${replace ? 'button-danger' : 'button-primary'}`} type="submit" disabled={busy}>{replace ? 'Replace workspace' : 'Merge backup'}</button>
          </div>
        </form>
      </Modal>}
      {confirmDelete && <Modal title="Delete all workspace data" onClose={() => { if (!busy) { setConfirmDelete(false); setConfirmation('') } }}>
        <form className="form-stack" onSubmit={erase}>
          <p className="card-description">This permanently removes your activities, focus history, check-ins, notes, thoughts, reflections, and settings from this browser.</p>
          <label>Type DELETE to confirm<input value={confirmation} onChange={event => setConfirmation(event.target.value)} autoComplete="off" required /></label>
          {error && <p className="form-message" role="alert">{error}</p>}
          <div className="modal-actions">
            <button className="button" type="button" onClick={() => { setConfirmDelete(false); setConfirmation('') }} disabled={busy}>Cancel</button>
            <button className="button button-danger" type="submit" disabled={confirmation !== 'DELETE' || busy}>Permanently delete data</button>
          </div>
        </form>
      </Modal>}
    </SectionCard>
  )
}
