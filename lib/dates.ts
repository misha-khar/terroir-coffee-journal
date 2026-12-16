// Calendar-day helpers. A drink date is a plain day ("2026-12-16"), not a
// moment in time. `new Date("2026-12-16")` reads it as midnight UTC, which
// is still the 15th anywhere west of London, so day strings are parsed as
// local dates here instead.

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/

/** Parse "YYYY-MM-DD" as a local calendar day; full timestamps as usual. */
export function parseDay(value: string): Date {
  const m = DAY.exec(value)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value)
}

/** Format a day string (or timestamp) in en-US, without a time-zone shift. */
export function formatDay(value: string, opts: Intl.DateTimeFormatOptions): string {
  return parseDay(value).toLocaleDateString('en-US', opts)
}

/** Today's date on the user's own clock, as "YYYY-MM-DD". */
export function localToday(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}
