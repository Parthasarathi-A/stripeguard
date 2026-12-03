import type { LucideIcon } from "lucide-react"
import { AlertTriangle, RotateCw } from "lucide-react"
import { Button } from "@/components/ui/button"

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon
  title: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-10 text-center">
      <Icon className="size-8 text-muted-foreground" />
      <p className="font-medium">{title}</p>
      {children && <div className="text-sm text-muted-foreground max-w-md">{children}</div>}
    </div>
  )
}

export function ErrorState({
  title = "Something went wrong",
  error,
  onRetry,
}: {
  title?: string
  error: unknown
  onRetry?: () => void
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 p-8 text-center"
    >
      <AlertTriangle className="size-7 text-red-600" />
      <p className="font-medium text-red-900">{title}</p>
      <p className="text-xs font-mono text-red-800/80 max-w-xl break-words">
        {error instanceof Error ? error.message : String(error)}
      </p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-2">
          <RotateCw data-icon="inline-start" />
          Retry
        </Button>
      )}
    </div>
  )
}
