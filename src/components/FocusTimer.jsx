import { useState } from 'react'
import { Coffee, Pause, Play, RotateCcw, Settings2, Square, Timer } from 'lucide-react'
import { useClock } from '../hooks/useClock.js'
import { FOCUS_PRESETS, MINUTE, formatCountdown, remainingTime, startTimer, transitionTimer } from '../utils/timer.js'
import Modal, { dismissModal } from './Modal.jsx'
import SectionCard from './SectionCard.jsx'

function TimerSettings({ preferences, activities, onSave, onClose }) {
  const [focus, setFocus] = useState(preferences.focusMinutes)
  const [breakTime, setBreakTime] = useState(preferences.breakMinutes)
  const [activityId, setActivityId] = useState(preferences.focusActivityId ?? '')
  const [error, setError] = useState('')

  async function save(event) {
    event.preventDefault()
    const focusMinutes = Number(focus)
    const breakMinutes = Number(breakTime)
    if (!Number.isInteger(focusMinutes) || focusMinutes < 1 || focusMinutes > 180) {
      setError('Set focus time between 1 and 180 minutes.')
      return
    }
    if (breakTime === '' || !Number.isInteger(breakMinutes) || breakMinutes < 0 || breakMinutes > 180) {
      setError('Set break time between 0 and 180 minutes.')
      return
    }
    if (await onSave({ focusMinutes, breakMinutes, focusActivityId: activityId || null })) onClose()
    else setError('Timer settings could not be saved.')
  }

  return (
    <Modal title="Timer settings" onClose={onClose}>
      <form className="form-stack" onSubmit={save}>
        <fieldset>
          <legend>Focus presets</legend>
          <div className="preset-list">
            {FOCUS_PRESETS.map(minutes => (
              <button type="button" className="button" aria-pressed={Number(focus) === minutes} key={minutes} onClick={() => setFocus(minutes)}>{minutes} min</button>
            ))}
          </div>
        </fieldset>
        <div className="field-grid">
          <label>Focus minutes<input type="number" min="1" max="180" step="1" required value={focus} onChange={event => setFocus(event.target.value)} /></label>
          <label>Break minutes<input type="number" min="0" max="180" step="1" required value={breakTime} onChange={event => setBreakTime(event.target.value)} /></label>
        </div>
        <label>Link to activity
          <select value={activityId} onChange={event => setActivityId(event.target.value)}>
            <option value="">No linked activity</option>
            {activities.map(activity => <option value={activity.id} key={activity.id}>{activity.title}</option>)}
          </select>
        </label>
        <p className="muted text-sm">Set the break to 0 to turn it off.</p>
        {error && <p className="form-message" role="alert">{error}</p>}
        <div className="modal-actions">
          <button className="button" type="button" onClick={dismissModal}>Cancel</button>
          <button className="button button-primary" type="submit">Save settings</button>
        </div>
      </form>
    </Modal>
  )
}

export default function FocusTimer({ data, update, updatePreferences }) {
  const [settings, setSettings] = useState(false)
  const { timer, timerMode, preferences, activities } = data
  const mode = timer?.mode ?? timerMode
  const running = timer !== null && timer.runningSince !== null
  const now = useClock(250, running)
  const duration = timer?.durationMs ?? (mode === 'focus' ? preferences.focusMinutes : preferences.breakMinutes) * MINUTE
  const remaining = timer ? remainingTime(timer, running ? Math.max(now, timer.startedAt) : now) : duration
  const progress = duration ? Math.max(0, 1 - remaining / duration) : 0
  const activityId = timer ? timer.activityId : preferences.focusActivityId
  const activity = mode === 'focus' && activities.find(item => item.id === activityId)
  const phase = running ? (mode === 'focus' ? 'Focusing' : 'On a break') : timer ? 'Paused' : 'Ready when you are'
  const label = running ? 'Pause' : timer ? 'Resume' : mode === 'focus' ? 'Start focus' : 'Start break'

  function selectMode(timerMode) {
    update(current => current.timer ? current : { ...current, timerMode })
  }

  function toggle() {
    const clickedAt = Date.now()
    update(current => {
      if (timer) return transitionTimer(current, timer, running ? 'pause' : 'resume', clickedAt)
      if (current.timerMode !== timerMode) return current
      if (current.timerMode === 'break' && current.preferences.breakMinutes === 0) return current
      return startTimer(current, clickedAt)
    })
  }

  function finish(outcome) {
    update(current => transitionTimer(current, timer, outcome))
  }

  return (
    <SectionCard className="timer-card" icon={Timer} title="Focus timer" action={
      <button className="icon-button" aria-label="Timer settings" title="Timer settings" type="button" onClick={() => setSettings(true)} disabled={Boolean(timer)}>
        <Settings2 size={17} />
      </button>
    }>
      <div className="timer-body">
        <div className="segmented" role="group" aria-label="Timer mode">
          <button type="button" aria-pressed={mode === 'focus'} disabled={Boolean(timer)} onClick={() => selectMode('focus')}>Focus</button>
          <button type="button" aria-pressed={mode === 'break'} disabled={Boolean(timer) || !preferences.breakMinutes} onClick={() => selectMode('break')}>Break</button>
        </div>
        <div className="timer-dial" style={{ '--timer-progress': `${progress * 100}%` }}>
          <div className="timer-face" role="timer" aria-label="Time remaining">
            <strong>{formatCountdown(remaining)}</strong>
            <span className="motion-feedback" key={phase}>{phase}</span>
          </div>
        </div>
        {activity && <p className="timer-association" title={activity.title}>{activity.title}</p>}
        <div className="timer-actions">
          <button className="button button-primary" type="button" onClick={toggle} disabled={!duration}>
            {running ? <Pause size={16} /> : mode === 'break' && !timer ? <Coffee size={16} /> : <Play size={16} />}
            {label}
          </button>
          {timer && (
            <>
              <button className="icon-button" type="button" aria-label="Stop timer" title="Stop timer" onClick={() => finish('stop')}><Square size={16} /></button>
              <button className="icon-button" type="button" aria-label="Reset timer" title="Reset timer" onClick={() => finish('reset')}><RotateCcw size={16} /></button>
            </>
          )}
        </div>
      </div>
      {settings && (
        <TimerSettings
          preferences={preferences}
          activities={activities}
          onSave={patch => updatePreferences(patch)}
          onClose={() => setSettings(false)}
        />
      )}
    </SectionCard>
  )
}
