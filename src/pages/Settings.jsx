import { useState } from 'react'
import { Moon, Monitor, Sun, UserRound } from 'lucide-react'
import CompletionAlerts from '../components/CompletionAlerts.jsx'
import DataOwnership from '../components/DataOwnership.jsx'
import SectionCard from '../components/SectionCard.jsx'

const themes = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

export default function Settings({ preferences, updatePreferences, service, onErase }) {
  const [draft, setDraft] = useState(null)
  const [status, setStatus] = useState('')
  const name = draft ?? preferences.name

  async function save(event) {
    event.preventDefault()
    if (await updatePreferences({ name: name.trim() })) {
      setDraft(null)
      setStatus('Name saved.')
    } else setStatus('The name could not be saved.')
  }

  return (
    <div className="page-stack settings-page">
      <div className="page-heading"><h1>Settings</h1></div>
      <SectionCard title="Personalise" icon={UserRound}>
        <form className="form-stack" onSubmit={save}>
          <label>Your name<input value={name} maxLength={45} autoComplete="given-name" placeholder="What should we call you?" onChange={event => { setDraft(event.target.value); setStatus('') }} /></label>
          <div className="capture-actions">
            <span role="status">{status}</span>
            <button className="button button-primary" type="submit" disabled={name.trim() === preferences.name}>Save name</button>
          </div>
        </form>
      </SectionCard>
      <SectionCard title="Appearance" icon={Sun}>
        <div className="appearance-options" role="group" aria-label="Appearance">
          {themes.map(({ value, label, icon: Icon }) => (
            <button key={value} type="button" className="button" aria-pressed={preferences.theme === value}
              onClick={() => updatePreferences({ theme: value })}><Icon size={17} />{label}</button>
          ))}
        </div>
      </SectionCard>
      <CompletionAlerts preferences={preferences} updatePreferences={updatePreferences} />
      <DataOwnership service={service} onErase={() => { setDraft(null); setStatus(''); onErase() }} />
    </div>
  )
}
