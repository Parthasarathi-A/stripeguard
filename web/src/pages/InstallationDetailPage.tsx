import { Fragment, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { ArrowLeft, ChevronRight, FileSearch, GitMerge, ScanSearch, SearchX, Wand2 } from "lucide-react"
import { api, type Installation, type ScanResult } from "@/lib/api"
import { mutationKeys, useIsRunning, useMigrateMutation, useScanMutation } from "@/lib/mutations"
import { formatDateTime, formatRelative } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { StatusBadge } from "@/components/StatusBadge"
import { EmptyState, ErrorState } from "@/components/States"
import { MigrationCard } from "@/components/MigrationCard"
import { ConfirmActionButton } from "@/components/ConfirmActionButton"

type Tab = "scans" | "migrations"

export default function InstallationDetailPage() {
  const { id: rawId } = useParams()
  const id = Number(rawId)
  const validId = Number.isInteger(id) && id > 0

  const [searchParams, setSearchParams] = useSearchParams()
  const tab: Tab = searchParams.get("tab") === "migrations" ? "migrations" : "scans"

  // Three independent queries — they run in parallel. There's no GET /installations/:id,
  // so the installation comes from the list (same cache key as the list page).
  const installationQ = useQuery({
    queryKey: ["installations"],
    queryFn: api.listInstallations,
    select: (d) => d.installations.find((i) => i.id === id) ?? null,
    enabled: validId,
  })
  const scansQ = useQuery({
    queryKey: ["scans", id],
    queryFn: () => api.listScans(id),
    enabled: validId,
  })
  const migrationsQ = useQuery({
    queryKey: ["migrations", id],
    queryFn: () => api.listMigrations(id),
    enabled: validId,
  })

  if (!validId) {
    return (
      <Shell>
        <EmptyState icon={SearchX} title={`"${rawId}" isn't a valid installation id`} />
      </Shell>
    )
  }

  const installation = installationQ.data

  return (
    <Shell>
      {/* Header */}
      {installationQ.isLoading ? (
        <HeaderSkeleton />
      ) : installationQ.error ? (
        <ErrorState
          title="Couldn't load installation"
          error={installationQ.error}
          onRetry={() => installationQ.refetch()}
        />
      ) : !installation ? (
        <EmptyState icon={SearchX} title={`Installation #${id} not found`}>
          It may have been deleted, or the id is wrong.{" "}
          <Link to="/installations" className="underline underline-offset-4">
            Back to installations
          </Link>
        </EmptyState>
      ) : (
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-bold truncate">{installation.accountName}</h2>
              <StatusBadge status={installation.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {installation.accountType} · installation #{installation.id} · GitHub id{" "}
              <span className="font-mono">{installation.githubInstallationId}</span> · installed{" "}
              <span title={formatDateTime(installation.createdAt)}>{formatDateTime(installation.createdAt)}</span>
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {installation.repos.length === 0 ? (
                <span className="text-xs text-muted-foreground">No repositories selected</span>
              ) : (
                installation.repos.map((repo) => (
                  <Badge key={repo} variant="outline" asChild className="font-mono font-normal">
                    <a href={`https://github.com/${repo}`} target="_blank" rel="noreferrer">
                      {repo}
                    </a>
                  </Badge>
                ))
              )}
            </div>
          </div>
          <InstallationActions installation={installation} />
        </header>
      )}

      {/* History */}
      <Tabs
        value={tab}
        onValueChange={(v) =>
          setSearchParams(
            (prev) => {
              const next = new URLSearchParams(prev)
              if (v === "scans") next.delete("tab")
              else next.set("tab", v)
              return next
            },
            { replace: true },
          )
        }
        className="gap-4"
      >
        <TabsList>
          <TabsTrigger value="scans">
            <FileSearch />
            Scans
            {scansQ.data && <CountPill n={scansQ.data.count} />}
          </TabsTrigger>
          <TabsTrigger value="migrations">
            <GitMerge />
            Migrations
            {migrationsQ.data && <CountPill n={migrationsQ.data.count} />}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="scans">
          {scansQ.isLoading ? (
            <ListSkeleton rows={4} height="h-9" />
          ) : scansQ.error ? (
            <ErrorState title="Couldn't load scans" error={scansQ.error} onRetry={() => scansQ.refetch()} />
          ) : scansQ.data!.scans.length === 0 ? (
            <EmptyState icon={FileSearch} title="No scans yet">
              Scans record which Stripe SDK calls each repo makes.
            </EmptyState>
          ) : (
            <ScansTable scans={scansQ.data!.scans} />
          )}
        </TabsContent>

        <TabsContent value="migrations">
          {migrationsQ.isLoading ? (
            <ListSkeleton rows={3} height="h-24" />
          ) : migrationsQ.error ? (
            <ErrorState
              title="Couldn't load migrations"
              error={migrationsQ.error}
              onRetry={() => migrationsQ.refetch()}
            />
          ) : migrationsQ.data!.migrations.length === 0 ? (
            <EmptyState icon={GitMerge} title="No migrations yet">
              Migrations run the codemods and open a PR when something changes.
            </EmptyState>
          ) : (
            <div className="flex flex-col gap-3">
              {migrationsQ.data!.migrations.map((m) => (
                <MigrationCard key={m.id} migration={m} />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </Shell>
  )
}

function InstallationActions({ installation }: { installation: Installation }) {
  const id = installation.id
  const scan = useScanMutation(id)
  const migrate = useMigrateMutation(id)
  // Covers runs started before a remount (e.g. navigated away and back mid-migration).
  const scanning = useIsRunning(mutationKeys.scan(id))
  const migrating = useIsRunning(mutationKeys.migrate(id))
  const inactive = installation.status !== "active"
  const noRepos = installation.repos.length === 0
  const blockedReason = inactive
    ? `Installation is ${installation.status} — actions only run on active installations.`
    : noRepos
      ? "No repositories selected for this installation."
      : undefined
  const repoList = (
    <ul className="mt-2 list-disc pl-5 font-mono text-xs">
      {installation.repos.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
  )

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap gap-2">
        <ConfirmActionButton
          icon={ScanSearch}
          label="Run Scan Now"
          pendingLabel="Scanning…"
          title={`Scan ${installation.accountName}?`}
          description={
            <>
              Clones and scans {installation.repos.length} repo
              {installation.repos.length === 1 ? "" : "s"} for Stripe SDK calls. Read-only: nothing is pushed.
              {repoList}
            </>
          }
          confirmLabel="Run scan"
          onConfirm={() => scan.mutate()}
          isPending={scanning}
          disabled={!!blockedReason}
        />
        <ConfirmActionButton
          icon={Wand2}
          variant="default"
          label="Run Migration Now"
          pendingLabel="Migrating…"
          title={`Run migration for ${installation.accountName}?`}
          description={
            <>
              Applies every codemod rule. For each repo with changes, StripeGuard <strong>pushes a branch</strong>{" "}
              and <strong>opens a pull request</strong> on GitHub. Takes about 20 seconds.
              {repoList}
            </>
          }
          confirmLabel="Run migration"
          onConfirm={() => migrate.mutate()}
          isPending={migrating}
          disabled={!!blockedReason}
        />
      </div>
      {blockedReason && <p className="text-xs text-muted-foreground">{blockedReason}</p>}
    </div>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/installations"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Installations
      </Link>
      {children}
    </div>
  )
}

function CountPill({ n }: { n: number }) {
  return <span className="rounded-full bg-muted-foreground/15 px-1.5 text-xs tabular-nums">{n}</span>
}

function ScansTable({ scans }: { scans: ScanResult[] }) {
  const [expanded, setExpanded] = useState<number | null>(null)

  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4 w-8" />
            <TableHead>Repository</TableHead>
            <TableHead className="text-right">Files scanned</TableHead>
            <TableHead className="text-right">Using Stripe</TableHead>
            <TableHead className="text-right">Calls</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="pr-4">Scanned</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {scans.map((s) => {
            const calls = Array.isArray(s.calls) ? s.calls : []
            const canExpand = calls.length > 0 || !!s.errorMessage
            const isOpen = expanded === s.id
            return (
              <Fragment key={s.id}>
                <TableRow
                  className={cn(canExpand && "cursor-pointer")}
                  onClick={() => canExpand && setExpanded(isOpen ? null : s.id)}
                  aria-expanded={canExpand ? isOpen : undefined}
                >
                  <TableCell className="pl-4">
                    {canExpand && (
                      <ChevronRight
                        className={cn("size-4 text-muted-foreground transition-transform", isOpen && "rotate-90")}
                      />
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{s.repoName}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.filesScanned}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.filesUsingStripe}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium">{calls.length}</TableCell>
                  <TableCell>
                    <StatusBadge status={s.status} />
                  </TableCell>
                  <TableCell className="pr-4 text-muted-foreground" title={formatDateTime(s.scannedAt)}>
                    {formatRelative(s.scannedAt)}
                  </TableCell>
                </TableRow>
                {isOpen && (
                  <TableRow className="hover:bg-transparent bg-muted/30">
                    <TableCell />
                    <TableCell colSpan={6} className="py-3 pr-4 whitespace-normal">
                      {s.errorMessage && (
                        <p className="mb-2 font-mono text-xs text-red-700 break-words">{s.errorMessage}</p>
                      )}
                      {calls.length > 0 && (
                        <ul className="flex flex-col gap-1 font-mono text-xs">
                          {calls.map((c, i) => (
                            <li key={i} className="flex flex-wrap gap-x-3">
                              <span className="text-muted-foreground">
                                {c.file}:{c.line}
                              </span>
                              <span className="font-medium">{c.method}</span>
                              <span className="text-muted-foreground truncate max-w-full">{c.snippet}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

function HeaderSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96" />
      <div className="flex gap-2 pt-1">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-5 w-32" />
      </div>
    </div>
  )
}

function ListSkeleton({ rows, height }: { rows: number; height: string }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className={cn("w-full", height)} />
      ))}
    </div>
  )
}
