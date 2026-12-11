export function dateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function dateFromKey(key) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

export function isDateKey(value) {
  return typeof value === 'string' &&
    /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) &&
    dateKey(dateFromKey(value)) === value
}

export function addDays(key, days) {
  const date = dateFromKey(key)
  date.setDate(date.getDate() + days)
  return dateKey(date)
}

export function addMonths(key, months) {
  const date = dateFromKey(key)
  const day = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + months)
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(day, lastDay))
  return dateKey(date)
}

export function startOfWeek(key) {
  return addDays(key, -(dateFromKey(key).getDay() + 6) % 7)
}

export function calendarDays(key, view) {
  if (view === 'day') return [key]
  const first = view === 'month' ? `${key.slice(0, 7)}-01` : key
  const start = startOfWeek(first)
  const count = view === 'month' ? 42 : 7
  return Array.from({ length: count }, (_, index) => addDays(start, index))
}

export function formatDate(key, options = { weekday: 'long', month: 'long', day: 'numeric' }) {
  return new Intl.DateTimeFormat(undefined, options).format(dateFromKey(key))
}

export function formatTime(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
    .format(new Date(2000, 0, 1, hours, minutes))
}

export function formatTimestamp(timestamp) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
    .format(timestamp)
}
