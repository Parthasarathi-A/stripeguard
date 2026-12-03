import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

type Tone = "green" | "amber" | "red" | "gray" | "blue"

const TONES: Record<Tone, string> = {
  green: "bg-green-100 text-green-800 border-green-200",
  amber: "bg-amber-100 text-amber-800 border-amber-200",
  red: "bg-red-100 text-red-800 border-red-200",
  gray: "bg-muted text-muted-foreground border-border",
  blue: "bg-blue-100 text-blue-800 border-blue-200",
}

const STATUS_TONE: Record<string, Tone> = {
  active: "green",
  success: "green",
  completed: "green",
  processed: "green",
  suspended: "amber",
  no_changes: "gray",
  pending: "blue",
  push_failed: "red",
  pr_failed: "red",
  failed: "red",
  deleted: "red",
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const tone = STATUS_TONE[status] ?? "gray"
  return (
    <Badge variant="outline" className={cn(TONES[tone], className)}>
      {status.replace(/_/g, " ")}
    </Badge>
  )
}
