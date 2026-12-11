import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import ActivityList from '../components/ActivityList.jsx'
import SectionCard from '../components/SectionCard.jsx'
import { activitiesOn } from '../utils/activities.js'
import { addDays, addMonths, calendarDays, formatDate } from '../utils/dates.js'

const views = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']]
const headingFormat = { month: 'long', year: 'numeric' }
const shortDate = { weekday: 'short', month: 'short', day: 'numeric' }

function periodLabel(view, date, days) {
  if (view === 'day') return formatDate(date)
  if (view === 'month') return formatDate(date, headingFormat)
  const boundaries = days.filter((_, index) => index === 0 || index === 6)
  return boundaries.map(day => formatDate(day, { month: 'short', day: 'numeric' })).join(' – ')
}

export default function Calendar({ activities, today, onNewActivity, onEditActivity, onToggleActivity }) {
  const [date, setDate] = useState(today)
  const [view, setView] = useState('week')
  const dates = calendarDays(date, view)
  const selectDay = day => { setDate(day); setView('day') }

  function move(direction) {
    setDate(previous => view === 'month' ? addMonths(previous, direction) : addDays(previous, view === 'week' ? direction * 7 : direction))
  }

  function dayList(day) {
    const items = activitiesOn(activities, day)
    return items.length ? (
      <ActivityList activities={items} onEdit={onEditActivity} onToggle={onToggleActivity} />
    ) : <p className="calendar-empty">No activities planned.</p>
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <h1>Calendar</h1>
        <button className="button button-primary" type="button" onClick={() => onNewActivity(date)}><Plus size={17} />New activity</button>
      </div>
      <section className="card calendar-card" aria-label="Activity calendar">
        <div className="calendar-toolbar">
          <div className="calendar-range">
            <div className="calendar-arrows">
              <button className="icon-button" type="button" aria-label="Previous period" onClick={() => move(-1)}><ChevronLeft size={19} /></button>
              <button className="icon-button" type="button" aria-label="Next period" onClick={() => move(1)}><ChevronRight size={19} /></button>
            </div>
            <h2>{periodLabel(view, date, dates)}</h2>
          </div>
          <div className="calendar-options">
            <button className="button button-small" type="button" onClick={() => setDate(today)}>Today</button>
            <div className="segmented" role="group" aria-label="Calendar view">
              {views.map(([value, label]) => <button type="button" aria-pressed={view === value} key={value} onClick={() => setView(value)}>{label}</button>)}
            </div>
          </div>
        </div>
        {view === 'day' && <div className="calendar-day">{dayList(date)}</div>}
        {view === 'week' && (
          <div className="calendar-week">
            {dates.map(day => (
              <section className="week-day" key={day}>
                <div className="week-day-heading">
                  <button className={day === today ? 'day-label is-today' : 'day-label'} type="button" onClick={() => selectDay(day)}>{formatDate(day, shortDate)}</button>
                  <button type="button" className="icon-button" onClick={() => onNewActivity(day)} aria-label={`New activity for ${formatDate(day)}`}><Plus size={16} /></button>
                </div>
                {dayList(day)}
              </section>
            ))}
          </div>
        )}
        {view === 'month' && (
          <>
            <div className="month-weekdays" aria-hidden="true">
              {dates.slice(0, 7).map(day => <span key={day}>{formatDate(day, { weekday: 'short' })}</span>)}
            </div>
            <div className="calendar-month">
              {dates.map(day => {
                const items = activitiesOn(activities, day)
                return (
                  <button type="button" className="month-day" key={day} aria-pressed={date === day} aria-current={day === today ? 'date' : undefined}
                    data-adjacent={day.slice(0, 7) !== date.slice(0, 7)}
                    aria-label={`${formatDate(day)}, ${items.length} ${items.length === 1 ? 'activity' : 'activities'}`} onClick={() => setDate(day)}>
                    <span className="month-number">{Number(day.slice(-2))}</span>
                    {items.length > 0 && <span className="month-dot" aria-hidden="true" />}
                    {items.slice(0, 2).map(activity => <span className="month-item" key={activity.id}>{activity.title}</span>)}
                    {items.length > 2 && <span className="month-more">+{items.length - 2} more</span>}
                  </button>
                )
              })}
            </div>
          </>
        )}
      </section>
      {view === 'month' && (
        <SectionCard title={formatDate(date)} icon={CalendarDays} action={
          <button type="button" className="button button-small" onClick={() => onNewActivity(date)}><Plus size={16} />Add activity</button>
        }>{dayList(date)}</SectionCard>
      )}
    </div>
  )
}
