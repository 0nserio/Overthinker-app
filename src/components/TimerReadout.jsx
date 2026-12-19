import { useClock } from '../hooks/useClock.js'
import { elapsedTime, formatCountdown, formatElapsed, needsSessionReview, remainingTime } from '../utils/timer.js'

export default function TimerReadout({ timer, duration, mode }) {
  const running = Boolean(timer && timer.runningSince !== null)
  const now = useClock(duration === null ? 1000 : 250, running)
  const time = timer ? Math.max(now, timer.runningSince ?? timer.startedAt) : now
  const elapsed = timer ? elapsedTime(timer, time) : 0
  const progress = duration ? elapsed / duration : 0
  const phase = running ? (mode === 'focus' ? 'Focusing' : 'On a break') : timer ? 'Paused' : 'Ready when you are'

  return (
    <>
      <div className="timer-dial" style={{ '--timer-progress': `${progress * 100}%` }}>
        <div className="timer-face" role="timer" aria-label={duration === null ? 'Elapsed time' : 'Time remaining'}>
          <strong>{duration === null ? formatElapsed(elapsed) : formatCountdown(timer ? remainingTime(timer, time) : duration)}</strong>
          <span className="motion-feedback" key={phase}>{phase}</span>
        </div>
      </div>
      {timer && needsSessionReview(timer, time) && <p className="card-description" role="status">Long session. Review the recorded time when you finish.</p>}
    </>
  )
}
