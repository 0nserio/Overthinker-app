import { useEffect, useState } from 'react'
import { timerDeadline, transitionTimer } from '../utils/timer.js'

export function useClock(interval, enabled = true) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!enabled) return
    const tick = () => setNow(Date.now())
    tick()
    const id = window.setInterval(tick, interval)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', tick)
    }
  }, [interval, enabled])
  return now
}

export function useTimerCompletion(timer, commit) {
  const timerId = timer?.id
  const revision = timer?.revision
  const endsAt = timerDeadline(timer)

  useEffect(() => {
    if (endsAt === null) return
    let timeout
    const finish = () => {
      window.clearTimeout(timeout)
      const now = Date.now()
      if (now >= endsAt) commit(data => transitionTimer(data, { id: timerId, revision }, 'expire', now))
      else timeout = window.setTimeout(finish, endsAt - now)
    }
    finish()
    document.addEventListener('visibilitychange', finish)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', finish)
    }
  }, [timerId, revision, endsAt, commit])
}
