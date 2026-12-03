const dateTimeFmt = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" })
const relFmt = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" })

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—"
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? "—" : dateTimeFmt.format(d)
}

export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return "—"
  const diffSec = Math.round((new Date(iso).getTime() - Date.now()) / 1000)
  if (Number.isNaN(diffSec)) return "—"
  const abs = Math.abs(diffSec)
  if (abs < 60) return relFmt.format(diffSec, "second")
  if (abs < 3600) return relFmt.format(Math.round(diffSec / 60), "minute")
  if (abs < 86400) return relFmt.format(Math.round(diffSec / 3600), "hour")
  if (abs < 86400 * 30) return relFmt.format(Math.round(diffSec / 86400), "day")
  return formatDateTime(iso)
}
