import { useState } from 'react'
import { Coffee, Pause, Play, RotateCcw, Settings2, Square, Timer } from 'lucide-react'
import { chooseFlowBreak, defaultDuration, FOCUS_PRESETS, FOCUS_STRATEGIES, MINUTE, startTimer, STRATEGY_LABELS, transitionTimer } from '../utils/timer.js'
import Modal, { dismissModal } from './Modal.jsx'
import SectionCard from './SectionCard.jsx'
import TimerReadout from './TimerReadout.jsx'
import { unlockCompletionSound } from '../services/completionAlerts.js'

function TimerSettings({ preferences, activities, onSave, onClose }) {
  const [focus, setFocus] = useState(preferences.focusMinutes)
  const [breakTime, setBreakTime] = useState(preferences.breakMinutes)
  const [activityId, setActivityId] = useState(preferences.focusActivityId ?? '')
  const [flow, setFlow] = useState({ ratio: preferences.flowRatio, min: preferences.flowMin, max: preferences.flowMax })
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
    const [flowRatio, flowMin, flowMax] = [flow.ratio, flow.min, flow.max].map(Number)
    if (!Number.isInteger(flowRatio) || flowRatio < 1 || flowRatio > 60 ||
      !Number.isInteger(flowMin) || !Number.isInteger(flowMax) || flowMin < 1 || flowMax < flowMin || flowMax > 180) {
      setError('Set a work-to-rest ratio from 1 to 60 and break bounds from 1 to 180 minutes.')
      return
    }
    if (await onSave({ focusMinutes, breakMinutes, focusActivityId: activityId || null, flowRatio, flowMin, flowMax })) onClose()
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
        <fieldset className="form-stack">
          <legend>Flowtime</legend>
          <label>Work minutes per minute of rest<input type="number" min="1" max="60" step="1" required
            value={flow.ratio} onChange={event => setFlow({ ...flow, ratio: event.target.value })} /></label>
          <div className="field-grid">
            <label>Minimum suggested break<input type="number" min="1" max="180" step="1" required
              value={flow.min} onChange={event => setFlow({ ...flow, min: event.target.value })} /></label>
            <label>Maximum suggested break<input type="number" min="1" max="180" step="1" required
              value={flow.max} onChange={event => setFlow({ ...flow, max: event.target.value })} /></label>
          </div>
        </fieldset>
        <label>Link to activity
          <select value={activityId} onChange={event => setActivityId(event.target.value)}>
            <option value="">No linked activity</option>
            {activities.map(activity => <option value={activity.id} key={activity.id}>{activity.title}</option>)}
          </select>
        </label>
        <p className="muted text-sm">Set Pomodoro breaks to 0 to turn them off.</p>
        {error && <p className="form-message" role="alert">{error}</p>}
        <div className="modal-actions">
          <button className="button" type="button" onClick={dismissModal}>Cancel</button>
          <button className="button button-primary" type="submit">Save settings</button>
        </div>
      </form>
    </Modal>
  )
}

function FlowBreak({ offer, choose }) {
  const [minutes, setMinutes] = useState(offer.minutes)
  return (
    <form className="form-stack flow-break" onSubmit={event => { event.preventDefault(); choose(Number(minutes)) }}>
      <label>Suggested break (minutes)
        <input type="number" name="breakDuration" min={offer.min} max={offer.max} step="1" required
          value={minutes} onChange={event => setMinutes(event.target.value)} />
      </label>
      <div className="data-actions">
        <button className="button button-primary" type="submit"><Coffee size={16} aria-hidden="true" />Start break</button>
        <button className="button" type="button" onClick={() => choose(null)}>Skip break</button>
      </div>
    </form>
  )
}

export default function FocusTimer({ data, update, updatePreferences, runTimer }) {
  const [settings, setSettings] = useState(false)
  const { timer, timerMode, preferences, activities, breakOffer } = data
  const mode = timer?.mode ?? timerMode
  const running = Boolean(timer && timer.runningSince !== null)
  const strategy = timer?.strategy ?? preferences.focusStrategy
  const offer = mode === 'break' && !timer ? breakOffer : null
  const duration = timer ? timer.durationMs : offer ? offer.minutes * MINUTE : defaultDuration(mode, preferences)
  const activityId = timer ? timer.activityId : preferences.focusActivityId
  const activity = mode === 'focus' && activities.find(item => item.id === activityId)
  const label = running ? 'Pause' : timer ? 'Resume' : mode === 'focus' ? 'Start focus' : 'Start break'

  function selectMode(timerMode) {
    update(current => {
      if (current.timer || current.timerMode === timerMode) return current
      if (current.breakOffer) return offer?.sessionId === current.breakOffer.sessionId
        ? chooseFlowBreak(current, offer.sessionId, null) : current
      return { ...current, timerMode }
    })
  }

  function toggle() {
    if (preferences.completionSound && !running) unlockCompletionSound()
    const clickedAt = Date.now()
    runTimer(current => {
      if (timer) return transitionTimer(current, timer, running ? 'pause' : 'resume', clickedAt)
      if (current.timerMode !== timerMode ||
        (timerMode === 'focus' && current.preferences.focusStrategy !== preferences.focusStrategy)) return current
      return startTimer(current, clickedAt)
    })
  }

  function chooseBreak(minutes) {
    if (minutes !== null && preferences.completionSound) unlockCompletionSound()
    runTimer(current => chooseFlowBreak(current, offer.sessionId, minutes))
  }

  function finish(outcome) {
    runTimer(current => transitionTimer(current, timer, outcome))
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
          <button type="button" aria-pressed={mode === 'break'} disabled={Boolean(timer) || (!preferences.breakMinutes && !breakOffer)} onClick={() => selectMode('break')}>Break</button>
        </div>
        {mode === 'focus' && <label className="timer-strategy">Focus method
          <select value={strategy} disabled={Boolean(timer)} onChange={event => {
            const focusStrategy = event.target.value
            update(current => current.timer ? current : { ...current, preferences: { ...current.preferences, focusStrategy } })
          }}>
            {FOCUS_STRATEGIES.map(item => <option value={item} key={item}>{STRATEGY_LABELS[item]}</option>)}
          </select>
        </label>}
        <TimerReadout timer={timer} duration={duration} mode={mode} />
        {activity && <p className="timer-association" title={activity.title}>{activity.title}</p>}
        {offer ? <FlowBreak key={offer.sessionId} offer={offer} choose={chooseBreak} /> : (
          <div className="timer-actions">
            <button className="button button-primary" type="button" onClick={toggle} disabled={duration === 0}>
              {running ? <Pause size={16} /> : mode === 'break' && !timer ? <Coffee size={16} /> : <Play size={16} />}
              {label}
            </button>
            {timer && (duration === null
              ? <button className="button" type="button" onClick={() => finish('finish')}>Finish focus</button>
              : <button className="icon-button" type="button" aria-label="Stop timer" title="Stop timer" onClick={() => finish('stop')}><Square size={16} /></button>)}
            {timer && <button className="icon-button" type="button" aria-label="Reset timer" title="Reset timer" onClick={() => finish('reset')}><RotateCcw size={16} /></button>}
          </div>
        )}
      </div>
      {settings && (
        <TimerSettings
          preferences={preferences}
          activities={activities}
          onSave={updatePreferences}
          onClose={() => setSettings(false)}
        />
      )}
    </SectionCard>
  )
}
