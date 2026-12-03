import { useState } from "react"
import { Link } from "react-router-dom"
import { ChevronDown, ExternalLink, GitBranch, GitCommitHorizontal, GitPullRequest } from "lucide-react"
import type { MigrationResult } from "@/lib/api"
import { formatDateTime, formatRelative } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { StatusBadge } from "@/components/StatusBadge"
import { DiffBlock } from "@/components/DiffBlock"

export function MigrationCard({
  migration: m,
  showInstallationLink = false,
  defaultOpen = false,
}: {
  migration: MigrationResult
  /** On the releases page, link back to the installation the migration ran for */
  showInstallationLink?: boolean
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const rewrites = Array.isArray(m.rewrites) ? m.rewrites : []
  const canExpand = rewrites.length > 0 || !!m.errorMessage
  const detailsId = `migration-${m.id}-details`

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="flex flex-wrap items-start justify-between gap-3 py-4">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`https://github.com/${m.repoName}`}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-sm font-medium hover:underline underline-offset-4 truncate"
            >
              {m.repoName}
            </a>
            <StatusBadge status={m.status} />
            {m.stripeReleaseId != null && !showInstallationLink && (
              <Badge variant="outline" className="text-muted-foreground" title="Triggered by a Stripe release">
                release #{m.stripeReleaseId}
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span title={formatDateTime(m.migratedAt)}>{formatRelative(m.migratedAt)}</span>
            <span>
              {m.totalRewrites} rewrite{m.totalRewrites === 1 ? "" : "s"}
            </span>
            {showInstallationLink && (
              <Link to={`/installations/${m.installationId}`} className="hover:underline underline-offset-4">
                installation #{m.installationId}
              </Link>
            )}
            {m.branchName && (
              <span className="inline-flex items-center gap-1 font-mono">
                <GitBranch className="size-3" />
                {m.branchName}
              </span>
            )}
            {m.commitSha && (
              <span className="inline-flex items-center gap-1 font-mono" title={m.commitSha}>
                <GitCommitHorizontal className="size-3" />
                {m.commitSha.slice(0, 7)}
              </span>
            )}
          </div>
          {m.rulesApplied.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {m.rulesApplied.map((rule) => (
                <Badge key={rule} variant="secondary" className="font-mono font-normal">
                  {rule}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {m.prUrl && (
            <Button asChild variant="outline" size="sm">
              <a href={m.prUrl} target="_blank" rel="noreferrer">
                <GitPullRequest data-icon="inline-start" />
                PR #{m.prNumber}
                <ExternalLink data-icon="inline-end" />
              </a>
            </Button>
          )}
          {canExpand && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls={detailsId}
            >
              {open ? "Hide" : "Details"}
              <ChevronDown data-icon="inline-end" className={cn("transition-transform", open && "rotate-180")} />
            </Button>
          )}
        </div>
      </CardHeader>

      {open && canExpand && (
        <CardContent id={detailsId} className="flex flex-col gap-3 border-t py-4">
          {m.errorMessage && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 font-mono text-xs text-red-800 break-words">
              {m.errorMessage}
            </p>
          )}
          {rewrites.map((r, i) => (
            <DiffBlock
              key={`${r.file}:${r.line}:${i}`}
              before={r.before}
              after={r.after}
              startLine={r.line}
              header={
                <span className="flex flex-wrap justify-between gap-2">
                  <span>
                    {r.file}:{r.line}
                  </span>
                  <span>{r.ruleId}</span>
                </span>
              }
            />
          ))}
        </CardContent>
      )}
    </Card>
  )
}
