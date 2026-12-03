/**
 * TEMPORARY stand-in for shadcn's `sonner` component.
 *
 * The real one needs the `sonner` npm package, which couldn't be installed in the
 * session that built this. This file mirrors the subset of sonner's API the app uses
 * (`toast.success/error/warning/info/loading/dismiss`, `{ id, description, duration }`,
 * and `<Toaster />`), so swapping in the real thing is:
 *
 *   1. npx shadcn@latest add sonner      (overwrites this file with the real <Toaster />)
 *   2. in src/lib/toast.ts: export { toast } from "sonner"
 */
import { useSyncExternalStore } from "react"
import { CheckCircle2, Info, Loader2, TriangleAlert, XCircle, XIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export type ToastType = "success" | "error" | "warning" | "info" | "loading"
export type ToastId = string | number
export interface ToastOptions {
  id?: ToastId
  description?: React.ReactNode
  /** ms; loading toasts never auto-dismiss */
  duration?: number
}
interface ToastItem {
  id: ToastId
  type: ToastType
  title: React.ReactNode
  description?: React.ReactNode
}

let toasts: ToastItem[] = []
let nextId = 1
const timers = new Map<ToastId, ReturnType<typeof setTimeout>>()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function dismiss(id?: ToastId) {
  toasts = id === undefined ? [] : toasts.filter((t) => t.id !== id)
  if (id !== undefined) {
    clearTimeout(timers.get(id))
    timers.delete(id)
  }
  emit()
}

function show(type: ToastType, title: React.ReactNode, opts: ToastOptions = {}): ToastId {
  const id = opts.id ?? nextId++
  const item: ToastItem = { id, type, title, description: opts.description }
  // Same id replaces in place — this is how loading → success/error works.
  toasts = toasts.some((t) => t.id === id)
    ? toasts.map((t) => (t.id === id ? item : t))
    : [...toasts, item].slice(-5)
  clearTimeout(timers.get(id))
  if (type !== "loading") {
    timers.set(
      id,
      setTimeout(() => dismiss(id), opts.duration ?? (type === "error" ? 8000 : 5000)),
    )
  }
  emit()
  return id
}

export const toast = Object.assign((title: React.ReactNode, opts?: ToastOptions) => show("info", title, opts), {
  success: (t: React.ReactNode, o?: ToastOptions) => show("success", t, o),
  error: (t: React.ReactNode, o?: ToastOptions) => show("error", t, o),
  warning: (t: React.ReactNode, o?: ToastOptions) => show("warning", t, o),
  info: (t: React.ReactNode, o?: ToastOptions) => show("info", t, o),
  loading: (t: React.ReactNode, o?: ToastOptions) => show("loading", t, o),
  dismiss,
})

const ICONS = {
  success: <CheckCircle2 className="size-4 text-green-600" />,
  error: <XCircle className="size-4 text-red-600" />,
  warning: <TriangleAlert className="size-4 text-amber-600" />,
  info: <Info className="size-4 text-blue-600" />,
  loading: <Loader2 className="size-4 animate-spin text-muted-foreground" />,
} satisfies Record<ToastType, React.ReactNode>

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const getSnapshot = () => toasts

export function Toaster() {
  const items = useSyncExternalStore(subscribe, getSnapshot)
  return (
    <ol
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed right-4 bottom-4 z-[100] flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-2"
    >
      {items.map((t) => (
        <li
          key={t.id}
          role={t.type === "error" ? "alert" : "status"}
          className={cn(
            "pointer-events-auto flex items-start gap-3 rounded-lg border bg-popover p-4 text-sm text-popover-foreground shadow-lg",
            "animate-in fade-in-0 slide-in-from-bottom-2",
          )}
        >
          <span className="mt-0.5 shrink-0">{ICONS[t.type]}</span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="font-medium">{t.title}</p>
            {t.description && <div className="text-xs text-muted-foreground break-words">{t.description}</div>}
          </div>
          {t.type !== "loading" && (
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => dismiss(t.id)}
              className="shrink-0 rounded-sm opacity-50 hover:opacity-100"
            >
              <XIcon className="size-3.5" />
            </button>
          )}
        </li>
      ))}
    </ol>
  )
}
