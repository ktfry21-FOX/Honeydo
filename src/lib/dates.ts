export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function toISO(date: Date): string {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function fromISO(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1)
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function daysFromNow(days: number, now = new Date()): string {
  return toISO(addDays(startOfDay(now), days))
}

export function nextWeekday(target: number, now = new Date(), includeToday = false): string {
  const base = startOfDay(now)
  let diff = (target - base.getDay() + 7) % 7
  if (diff === 0 && !includeToday) diff = 7
  return toISO(addDays(base, diff))
}

export function dayDiff(iso: string, now = new Date()): number {
  return Math.round((fromISO(iso).getTime() - startOfDay(now).getTime()) / 86_400_000)
}

export function formatDue(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return ''
  const diff = dayDiff(iso, now)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  const date = fromISO(iso)
  const withinWeek = diff > 1 && diff < 7
  return date.toLocaleDateString('en-US', {
    weekday: withinWeek ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
  })
}

export function isOverdue(iso: string | null | undefined, now = new Date()): boolean {
  return Boolean(iso) && dayDiff(iso as string, now) < 0
}

export function greetingFor(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function timeLabel(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function headerDate(date = new Date()): string {
  return date
    .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    .toUpperCase()
}
