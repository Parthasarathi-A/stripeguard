import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ChevronDown, GitMerge, PackageSearch, RefreshCw, RotateCcw, Tag } from "lucide-react"
import { api, type StripeRelease } from "@/lib/api"
import { formatDateTime, formatRelative } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState, ErrorState } from "@/components/States"
import { MigrationCard } from "@/components/MigrationCard"
import { ConfirmActionButton } from "@/components/ConfirmActionButton"
import {
  mutationKeys,
  useCheckReleasesMutation,
  useIsRunning,
  useProcessReleaseMutation,
} from "@/lib/mutations"

export default function ReleasesPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["releases"],
    queryFn: api.listReleases,
  })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Stripe releases</h2>
          <p className="text-sm text-muted-foreground">
            stripe-node versions StripeGuard has seen on npm, and the migrations each one triggered.
          </p>
        </div>
        <CheckNpmButton />
      </div>

      {isLoading ? (
        <TimelineSkeleton />
      ) : error ? (
        <ErrorState title="Couldn't load releases" error={error} onRetry={() => refetch()} />
      ) : data!.releases.length === 0 ? (
        <EmptyState icon={PackageSearch} title="No releases recorded yet">
          The poller records a release the first time it sees a new stripe-node version on npm.
        </EmptyState>
      ) : (
        <ol className="relative flex flex-col gap-4 pl-8">
          {/* timeline rail */}
          <span aria-hidden className="absolute left-[11px] top-2 bottom-2 w-px bg-border" />
          {data!.releases.map((r, i) => (
            <ReleaseItem key={r.id} release={r} isLatest={i === 0} />
          ))}
        </ol>
      )}
    </div>
  )
}

function CheckNpmButton() {
  const check = useCheckReleasesMutation()
  const running = useIsRunning(mutationKeys.checkReleases)
  return (
    <ConfirmActionButton
      icon={RefreshCw}
      variant="default"
      label="Check npm Now"
      pendingLabel="Checking npm…"
      title="Check npm for a new stripe-node release?"
      description={
        <>
          If npm has a version StripeGuard hasn't seen, it's recorded and a migration is{" "}
          <strong>run immediately for every active installation</strong>, which can push branches and open PRs.
          If nothing is new, nothing happens.
        </>
      }
      confirmLabel="Check now"
      onConfirm={() => check.mutate()}
      isPending={running}
    />
  )
}

function ReprocessButton({ release }: { release: StripeRelease }) {
  const mutation = useProcessReleaseMutation(release.id, release.version)
  const running = useIsRunning(mutationKeys.processRelease(release.id))
  return (
    <ConfirmActionButton
      icon={RotateCcw}
      size="sm"
      label={release.processedAt ? "Re-process" : "Process"}
      pendingLabel="Processing…"
      title={`${release.processedAt ? "Re-process" : "Process"} stripe@${release.version}?`}
      description={
        <>
          Runs a migration for <strong>every active installation</strong> and links the results to this release.
          Repos with changes get a pushed branch and a new pull request. This can take a while with many
          installations.
        </>
      }
      confirmLabel={release.processedAt ? "Re-process" : "Process"}
      onConfirm={() => mutation.mutate()}
      isPending={running}
    />
  )
}

function ReleaseItem({ release: r, isLatest }: { release: StripeRelease; isLatest: boolean }) {
  const [open, setOpen] = useState(false)
  const processed = !!r.processedAt

  return (
    <li className="relative">
      <span
        aria-hidden
        className={cn(
          "absolute -left-8 top-5 flex size-6 items-center justify-center rounded-full border-2 bg-background",
          processed ? "border-green-500" : "border-amber-500",
        )}
      >
        <span className={cn("size-2 rounded-full", processed ? "bg-green-500" : "bg-amber-500")} />
      </span>

      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-wrap items-start justify-between gap-3 py-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Tag className="size-4 text-muted-foreground" />
              <a
                href={`https://www.npmjs.com/package/stripe/v/${r.version}`}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-lg font-semibold hover:underline underline-offset-4"
              >
                stripe@{r.version}
              </a>
              {isLatest && <Badge variant="secondary">latest</Badge>}
              {processed ? (
                <Badge variant="outline" className="bg-green-100 text-green-800 border-green-200">
                  processed
                </Badge>
              ) : (
                <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-200">
                  not processed
                </Badge>
              )}
            </div>
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
              <div className="flex gap-1">
                <dt>Seen</dt>
                <dd className="text-foreground" title={formatDateTime(r.seenAt)}>
                  {formatRelative(r.seenAt)}
                </dd>
              </div>
              <div className="flex gap-1">
                <dt>Processed</dt>
                <dd className="text-foreground" title={formatDateTime(r.processedAt)}>
                  {processed ? formatRelative(r.processedAt) : "—"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex items-center gap-2">
            <ReprocessButton release={r} />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls={`release-${r.id}-migrations`}
            >
              <GitMerge data-icon="inline-start" />
              Migrations
              <ChevronDown data-icon="inline-end" className={cn("transition-transform", open && "rotate-180")} />
            </Button>
          </div>
        </CardHeader>

        {open && (
          <CardContent id={`release-${r.id}-migrations`} className="border-t py-4">
            <ReleaseMigrations releaseId={r.id} />
          </CardContent>
        )}
      </Card>
    </li>
  )
}

/** Mounted only when the card is expanded, so the query is lazy. */
function ReleaseMigrations({ releaseId }: { releaseId: number }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["releaseMigrations", releaseId],
    queryFn: () => api.listReleaseMigrations(releaseId),
  })

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    )
  }
  if (error) {
    return <ErrorState title="Couldn't load migrations" error={error} onRetry={() => refetch()} />
  }
  if (data!.migrations.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-4">
        This release hasn't triggered any migrations.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">
        {data!.count} migration{data!.count === 1 ? "" : "s"} across{" "}
        {new Set(data!.migrations.map((m) => m.installationId)).size} installation(s)
      </p>
      {data!.migrations.map((m) => (
        <MigrationCard key={m.id} migration={m} showInstallationLink />
      ))}
    </div>
  )
}

function TimelineSkeleton() {
  return (
    <div className="flex flex-col gap-4 pl-8" aria-busy="true">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-20 w-full" />
      ))}
    </div>
  )
}
