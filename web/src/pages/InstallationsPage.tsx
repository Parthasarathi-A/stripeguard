import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { ExternalLink, PackageOpen, SearchX } from "lucide-react"
import { api, type Installation } from "@/lib/api"
import { formatDateTime, formatRelative } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { StatusBadge } from "@/components/StatusBadge"
import { EmptyState, ErrorState } from "@/components/States"

const FILTERS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
] as const
type Filter = (typeof FILTERS)[number]["value"]

function parseFilter(raw: string | null): Filter {
  return FILTERS.some((f) => f.value === raw) ? (raw as Filter) : "all"
}

export default function InstallationsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const filter = parseFilter(searchParams.get("status"))

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["installations"],
    queryFn: api.listInstallations,
  })

  const all = data?.installations ?? []
  const visible = filter === "all" ? all : all.filter((i) => i.status === filter)
  const countFor = (f: Filter) => (f === "all" ? all.length : all.filter((i) => i.status === f).length)

  function setFilter(f: Filter) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (f === "all") next.delete("status")
        else next.set("status", f)
        return next
      },
      { replace: true },
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Installations</h2>
          <p className="text-muted-foreground text-sm">
            GitHub accounts that have installed StripeGuard.
            {isFetching && !isLoading && <span className="ml-2 text-xs">Refreshing…</span>}
          </p>
        </div>

        <div role="group" aria-label="Filter by status" className="inline-flex rounded-lg border p-0.5 bg-card">
          {FILTERS.map((f) => (
            <Button
              key={f.value}
              size="sm"
              variant={filter === f.value ? "default" : "ghost"}
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
              {data && (
                <span
                  className={cn(
                    "ml-1 tabular-nums text-xs",
                    filter === f.value ? "text-primary-foreground/70" : "text-muted-foreground",
                  )}
                >
                  {countFor(f.value)}
                </span>
              )}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <InstallationsSkeleton />
      ) : error ? (
        <ErrorState title="Couldn't load installations" error={error} onRetry={() => refetch()} />
      ) : all.length === 0 ? (
        <EmptyState icon={PackageOpen} title="No installations yet">
          Install the GitHub App on an account and it will show up here.{" "}
          <a
            className="underline underline-offset-4 inline-flex items-center gap-1"
            href="https://github.com/apps/stripeguard"
            target="_blank"
            rel="noreferrer"
          >
            Install on GitHub <ExternalLink className="size-3" />
          </a>
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState icon={SearchX} title={`No ${filter} installations`}>
          <Button variant="link" className="p-0 h-auto" onClick={() => setFilter("all")}>
            Show all installations
          </Button>
        </EmptyState>
      ) : (
        <InstallationsTable installations={visible} />
      )}
    </div>
  )
}

function InstallationsTable({ installations }: { installations: Installation[] }) {
  const navigate = useNavigate()
  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4 w-16">ID</TableHead>
            <TableHead>Account</TableHead>
            <TableHead>Type</TableHead>
            <TableHead className="text-right">Repos</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="pr-4">Installed</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {installations.map((inst) => (
            <TableRow
              key={inst.id}
              className="cursor-pointer"
              onClick={() => navigate(`/installations/${inst.id}`)}
            >
              <TableCell className="pl-4 font-mono text-muted-foreground">{inst.id}</TableCell>
              <TableCell className="font-medium">
                {/* Real link for keyboard / middle-click; the row click is a convenience */}
                <Link
                  to={`/installations/${inst.id}`}
                  className="hover:underline underline-offset-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  {inst.accountName}
                </Link>
              </TableCell>
              <TableCell className="text-muted-foreground">{inst.accountType}</TableCell>
              <TableCell className="text-right tabular-nums">{inst.repos.length}</TableCell>
              <TableCell>
                <StatusBadge status={inst.status} />
              </TableCell>
              <TableCell className="pr-4 text-muted-foreground" title={formatDateTime(inst.createdAt)}>
                {formatRelative(inst.createdAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function InstallationsSkeleton() {
  return (
    <div className="rounded-xl border bg-card p-4 flex flex-col gap-3" aria-busy="true" aria-label="Loading installations">
      <Skeleton className="h-5 w-full" />
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-9 w-full" />
      ))}
    </div>
  )
}
