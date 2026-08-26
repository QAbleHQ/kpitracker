// The DB and native <input type="date"> always use ISO (YYYY-MM-DD) — that's a browser
// requirement for the date picker to work and can't be changed. This only reformats the
// string for *display* in tables/detail views, per the app's dd-mm-yyyy convention.
export function formatDate(value) {
  if (!value) return null
  const [y, m, d] = value.slice(0, 10).split('-')
  if (!y || !m || !d) return null
  return `${d}-${m}-${y}`
}
