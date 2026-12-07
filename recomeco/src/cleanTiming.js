export function cleanDuration(since, now) {
  const start = new Date(since)
  const end = new Date(Math.max(since, now))
  const monthsBetween = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth()
  const monthAnchor = (months) => {
    const anchor = new Date(start)
    anchor.setMonth(start.getMonth() + months, 1)
    anchor.setDate(Math.min(start.getDate(), new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate()))
    return anchor.getTime()
  }
  const months = monthAnchor(monthsBetween) > end.getTime() ? monthsBetween - 1 : monthsBetween
  const seconds = Math.floor((end.getTime() - monthAnchor(months)) / 1000)
  return [Math.floor(months / 12), months % 12, Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
}
