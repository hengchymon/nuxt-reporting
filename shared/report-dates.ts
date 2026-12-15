// Use the browser's local calendar date for report defaults.
export function todayReportDate(): string {
  const today = new Date()
  const day = String(today.getDate()).padStart(2, '0')
  const month = String(today.getMonth() + 1).padStart(2, '0')
  return `${day}/${month}/${today.getFullYear()}`
}

// Convert a user-entered calendar date to the ISO date expected by the APIs.
export function toIsoDate(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  if (!match) return null
  const iso = `${match[3]}-${match[2]}-${match[1]}`
  const date = new Date(`${iso}T00:00:00.000Z`)
  if (iso < '1753-01-01' || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return null
  return iso
}

// Only call this for known date columns; preserve unknown formats and blanks.
export function formatReportDate(value: string | number | null | undefined): string | number | null | undefined {
  if (typeof value !== 'string') return value
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(value)
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`
  const dmy = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value)
  return dmy ? `${dmy[1]}/${dmy[2]}/${dmy[3]}` : value
}
