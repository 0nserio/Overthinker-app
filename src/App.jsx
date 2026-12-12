import { useEffect, useState } from 'react'
import ActivityEditor from './components/ActivityEditor.jsx'
import { thoughtTitle } from './utils/thoughts.js'
import WorkspaceShell, { WORKSPACES } from './components/WorkspaceShell.jsx'
import { useClock, useTimerCompletion } from './hooks/useClock.js'
import { useTheme } from './hooks/useTheme.js'
import { useWorkspace } from './hooks/useWorkspace.js'
import Calendar from './pages/Calendar.jsx'
import Focus from './pages/Focus.jsx'
import Notes from './pages/Notes.jsx'
import Reflect from './pages/Reflect.jsx'
import Settings from './pages/Settings.jsx'
import Today from './pages/Today.jsx'
import { newActivity } from './utils/activities.js'
import { dateKey } from './utils/dates.js'

function currentRoute() {
  const key = window.location.hash.slice(1)
  if (key === 'notes/thinking') return key
  return WORKSPACES.some(workspace => workspace.key === key) ? key : 'today'
}

export default function App() {
  const [route, setRoute] = useState(currentRoute)
  const page = route.split('/')[0]
  const [editor, setEditor] = useState(null)
  const { data, error, loading, migrationWarning, update, service, clearMigrationWarning } = useWorkspace()
  const now = new Date(useClock(30_000))
  const today = dateKey(now)
  const dark = useTheme(data.preferences.theme)
  useTimerCompletion(data.timer, update)

  useEffect(() => {
    const onHashChange = () => setRoute(currentRoute())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    const workspace = WORKSPACES.find(item => item.key === page)
    document.title = `${workspace.title} · Overthinker`
    window.scrollTo(0, 0)
  }, [page, route])

  function updatePreferences(patch) {
    return update(current => ({
      ...current,
      preferences: { ...current.preferences, ...patch },
      timerMode: patch.breakMinutes === 0 && !current.timer ? 'focus' : current.timerMode,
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
    <WorkspaceShell page={page} preferences={data.preferences} updatePreferences={updatePreferences} dark={dark} error={error || migrationWarning}>
      {loading ? <p role="status" className="muted">Opening your workspace…</p> : <>
        {page === 'today' && <Today {...activityActions} data={data} update={update} updatePreferences={updatePreferences}
          day={today} hour={now.getHours()} onQuickActivity={addQuickActivity} />}
        {page === 'calendar' && <Calendar {...activityActions} activities={data.activities} today={today} />}
        {page === 'focus' && <Focus data={data} update={update} updatePreferences={updatePreferences} />}
        {page === 'notes' && <Notes data={data} update={update} thinking={route === 'notes/thinking'} onPlan={thought =>
          setEditor({ activity: newActivity(today, thoughtTitle(thought.body)), exists: false, thought })
        } onOpenActivity={activityActions.onEditActivity} />}
        {page === 'reflect' && <Reflect data={data} update={update} today={today} />}
        {page === 'settings' && <Settings preferences={data.preferences} updatePreferences={updatePreferences} service={service} onErase={clearMigrationWarning} />}
        {editor && <ActivityEditor {...editor} update={update} onClose={() => setEditor(null)} />}
      </>}
    </WorkspaceShell>
  )
}
