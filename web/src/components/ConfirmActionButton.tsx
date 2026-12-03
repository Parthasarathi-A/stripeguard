import { useState } from "react"
import type { LucideIcon } from "lucide-react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

/**
 * Button → confirmation dialog → onConfirm. The dialog closes immediately on confirm;
 * progress is shown on the button (spinner + disabled) and in a loading toast.
 */
export function ConfirmActionButton({
  icon: Icon,
  label,
  pendingLabel,
  title,
  description,
  confirmLabel,
  onConfirm,
  isPending,
  disabled,
  disabledReason,
  variant = "outline",
  size = "default",
}: {
  icon: LucideIcon
  label: string
  pendingLabel: string
  title: string
  description: React.ReactNode
  confirmLabel: string
  onConfirm: () => void
  isPending: boolean
  disabled?: boolean
  disabledReason?: string
  variant?: React.ComponentProps<typeof Button>["variant"]
  size?: React.ComponentProps<typeof Button>["size"]
}) {
  const [open, setOpen] = useState(false)
  const isDisabled = isPending || !!disabled

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant={variant}
          size={size}
          disabled={isDisabled}
          aria-busy={isPending}
          title={!isPending && disabled ? disabledReason : undefined}
        >
          {isPending ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Icon data-icon="inline-start" />}
          {isPending ? pendingLabel : label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription asChild>
            <div>{description}</div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            onClick={() => {
              setOpen(false)
              onConfirm()
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
