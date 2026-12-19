import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ActivityEditor from './components/ActivityEditor.jsx'
import AppUpdateNotice from './components/AppUpdateNotice.jsx'
import { thoughtTitle } from './utils/thoughts.js'
import WorkspaceShell, { WORKSPACES } from './components/WorkspaceShell.jsx'
import { useClock, useTimerCompletion } from './hooks/useClock.js'
import { useCompletionAlerts } from './hooks/useCompletionAlerts.js'
import { useTheme } from './hooks/useTheme.js'
import { useWorkspace } from './hooks/useWorkspace.js'
import Calendar from './pages/Calendar.jsx'
import Focus from './pages/Focus.jsx'
import Library from './pages/Library.jsx'
import Notes from './pages/Notes.jsx'
import Reflect from './pages/Reflect.jsx'
import Settings from './pages/Settings.jsx'
import Today from './pages/Today.jsx'
import { newActivity } from './utils/activities.js'
import { dateKey } from './utils/dates.js'

function currentRoute() {
  const key = window.location.hash.slice(1)
  if (key === 'notes/thinking' || key === 'reflect/library') return key
  return WORKSPACES.some(workspace => workspace.key === key) ? key : 'today'
}

export default function App() {
  const [route, setRoute] = useState(currentRoute)
  const page = route.split('/')[0]
  const inLibrary = route === 'reflect/library'
  const previousRoute = useRef(route)
  const [editor, setEditor] = useState(null)
  const [reflectionDate, setReflectionDate] = useState(null)
  const [reflectionDrafts, setReflectionDrafts] = useState({})
  const hasReflectionDrafts = Object.keys(reflectionDrafts).length > 0
  const { data, error, loading, migrationWarning, update, commit, service, clearMigrationWarning } = useWorkspace()
  const [completion, setCompletion] = useState(null)
  const [dismissedCompletion, setDismissedCompletion] = useState(null)
  const runTimer = useCallback(async change => {
    const result = await commit(change)
    if (result.completion) setCompletion(result.completion)
    return result
  }, [commit])
  const now = new Date(useClock(30_000))
  const today = dateKey(now)
  const dark = useTheme(data.preferences.theme)
  useTimerCompletion(data.timer, runTimer)
  useCompletionAlerts(service, data.preferences.completionSound, data.preferences.completionNotification)
  const recentDeadline = useMemo(() => data.sessions.reduce((latest, session) =>
    session.completion === 'deadline' && (!latest || session.endedAt > latest.endedAt) ? session : latest, null), [data.sessions])
  const notice = completion && completion.id === recentDeadline?.id ? completion
    : recentDeadline && now.getTime() - recentDeadline.endedAt < 10 * 60_000 ? recentDeadline : null

  useEffect(() => {
    const onHashChange = () => setRoute(currentRoute())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    if (!hasReflectionDrafts) return
    const protectDrafts = event => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', protectDrafts)
    return () => window.removeEventListener('beforeunload', protectDrafts)
  }, [hasReflectionDrafts])

  useEffect(() => {
    const workspace = WORKSPACES.find(item => item.key === page)
    document.title = `${inLibrary ? 'Library' : workspace.title} · Overthinker`
    window.scrollTo(0, 0)
    if (inLibrary || previousRoute.current === 'reflect/library') {
      document.getElementById('workspace-content').focus({ preventScroll: true })
    }
    previousRoute.current = route
  }, [inLibrary, page, route])

  function updatePreferences(patch) {
    return update(current => ({
      ...current,
      preferences: { ...current.preferences, ...patch },
      timerMode: patch.breakMinutes === 0 && !current.timer && !current.breakOffer ? 'focus' : current.timerMode,
    }))
  }

  function addQuickActivity(date, title) {
    const activity = newActivity(date, title)
    return update(current => ({ ...current, activities: [...current.activities, activity] }))
  }

  function toggleActivity(id) {
    const completedAt = Date.now()
    update(current => ({
      ...current,
      activities: current.activities.map(activity => activity.id === id
        ? { ...activity, updatedAt: completedAt, completedAt: activity.completedAt === null ? completedAt : null }
        : activity),
    }))
  }

  const activityActions = {
    onNewActivity: date => setEditor({ activity: newActivity(date), exists: false }),
    onEditActivity: activity => setEditor({ activity, exists: true }),
    onToggleActivity: toggleActivity,
  }

  return (
    <WorkspaceShell page={page} section={inLibrary ? 'Library' : undefined} preferences={data.preferences} updatePreferences={updatePreferences} dark={dark} error={error || migrationWarning}>
      <AppUpdateNotice hasReflectionDrafts={hasReflectionDrafts} />
      <div className="completion-notice" role="status">
        {!data.timer && notice && notice.id !== dismissedCompletion && (
          <div className="notice data-actions motion-feedback">
            <span>{notice.mode === 'focus' ? 'Focus timer complete.' : 'Break timer complete.'}</span>
            <button className="text-link" type="button" onClick={() => setDismissedCompletion(notice.id)}>Dismiss</button>
          </div>
        )}
      </div>
      {loading ? <p role="status" className="muted">Opening your workspace…</p> : (
        <div key={page} className="motion-workspace">
          {page === 'today' && <Today {...activityActions} data={data} update={update} updatePreferences={updatePreferences}
            day={today} hour={now.getHours()} runTimer={runTimer} onQuickActivity={addQuickActivity} />}
          {page === 'calendar' && <Calendar {...activityActions} activities={data.activities} today={today} />}
          {page === 'focus' && <Focus data={data} update={update} updatePreferences={updatePreferences} runTimer={runTimer} />}
          {page === 'notes' && <Notes data={data} update={update} thinking={route === 'notes/thinking'} onPlan={thought =>
            setEditor({ activity: newActivity(today, thoughtTitle(thought.body)), exists: false, thought })
          } onOpenActivity={activityActions.onEditActivity} />}
          {page === 'reflect' && (
            <>
              <div hidden={inLibrary}><Reflect data={data} update={update} today={today} selected={reflectionDate}
                onSelect={setReflectionDate} drafts={reflectionDrafts} setDrafts={setReflectionDrafts} /></div>
              {inLibrary && <Library />}
            </>
          )}
          {page === 'settings' && <Settings preferences={data.preferences} updatePreferences={updatePreferences} service={service} onErase={() => {
            setReflectionDrafts({})
            clearMigrationWarning()
          }} />}
        </div>
      )}
      {editor && <ActivityEditor {...editor} update={update} onClose={() => setEditor(null)} />}
    </WorkspaceShell>
  )
}
