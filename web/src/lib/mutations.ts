import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query"
import { api, type RunSummary } from "@/lib/api"
import { toast } from "@/lib/toast"

/**
 * Each action: loading toast → API call → success/error toast (same id, replaced in place)
 * → invalidate affected queries.
 *
 * Toasts and invalidation live in the useMutation options (not in mutate() callbacks), so
 * they still fire if the user navigates away while a long migration is running.
 * Mutation keys let any screen check `useIsMutating` and keep the button disabled after
 * a remount, so the same run can't be fired twice.
 */

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e))
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

function summarizeRun(s: RunSummary, verb: string) {
  if (s.totalRepos === 0) return { kind: "warning" as const, title: `Nothing to ${verb} — no repos on this installation` }
  const failed = s.results.filter((r) => r.status === "failed" || !!r.error)
  const failedNote = failed.length
    ? ` Failed: ${failed.map((r) => `${r.repo}${r.error ? ` (${r.error})` : ""}`).join(", ")}.`
    : ""
  return {
    kind: s.failedCount === 0 ? ("success" as const) : s.successCount === 0 ? ("error" as const) : ("warning" as const),
    description: `${s.successCount} of ${plural(s.totalRepos, "repo")} succeeded.${failedNote}`,
  }
}

export const mutationKeys = {
  scan: (id: number) => ["scan", id] as const,
  migrate: (id: number) => ["migrate", id] as const,
  checkReleases: ["checkReleases"] as const,
  processRelease: (id: number) => ["processRelease", id] as const,
}

export function useScanMutation(installationId: number) {
  const qc = useQueryClient()
  const toastId = `scan-${installationId}`
  return useMutation({
    mutationKey: mutationKeys.scan(installationId),
    mutationFn: () => api.triggerScan(installationId),
    onMutate: () => {
      toast.loading("Scanning repositories…", { id: toastId, description: "Cloning and parsing each repo." })
    },
    onSuccess: (s) => {
      const sum = summarizeRun(s, "scan")
      toast[sum.kind]("title" in sum ? sum.title : "Scan finished", { id: toastId, description: sum.description })
    },
    onError: (e) => toast.error("Scan failed", { id: toastId, description: errorText(e) }),
    // Partial failures still write rows, so refresh either way.
    onSettled: () => qc.invalidateQueries({ queryKey: ["scans", installationId] }),
  })
}

export function useMigrateMutation(installationId: number) {
  const qc = useQueryClient()
  const toastId = `migrate-${installationId}`
  return useMutation({
    mutationKey: mutationKeys.migrate(installationId),
    mutationFn: () => api.triggerMigrate(installationId),
    onMutate: () => {
      toast.loading("Running migration…", {
        id: toastId,
        description: "Applying codemods, pushing branches and opening PRs. This can take ~20s.",
      })
    },
    onSuccess: (s) => {
      const sum = summarizeRun(s, "migrate")
      const prs = s.results.filter((r) => typeof r.prUrl === "string").length
      const noChanges = s.results.filter((r) => r.status === "no_changes").length
      const extra = [prs && `${plural(prs, "PR")} opened`, noChanges && `${noChanges} with no changes`]
        .filter(Boolean)
        .join(", ")
      toast[sum.kind]("title" in sum ? sum.title : "Migration finished", {
        id: toastId,
        description: [sum.description, extra && `${extra}.`].filter(Boolean).join(" "),
      })
    },
    onError: (e) => toast.error("Migration failed", { id: toastId, description: errorText(e) }),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["migrations", installationId] }),
        qc.invalidateQueries({ queryKey: ["releaseMigrations"] }),
      ]),
  })
}

export function useCheckReleasesMutation() {
  const qc = useQueryClient()
  const toastId = "check-releases"
  return useMutation({
    mutationKey: mutationKeys.checkReleases,
    mutationFn: api.checkReleases,
    onMutate: () => {
      toast.loading("Checking npm for a new stripe-node release…", { id: toastId })
    },
    onSuccess: (r) => {
      if (!r.isNew) {
        toast.info("Already up to date", { id: toastId, description: `Latest on npm is stripe@${r.version}.` })
      } else if (r.fanOutError) {
        toast.warning(`New release stripe@${r.version} recorded`, {
          id: toastId,
          description: `Fan-out failed: ${r.fanOutError}`,
        })
      } else {
        const f = r.fanOut
        toast.success(`New release stripe@${r.version}`, {
          id: toastId,
          description: f
            ? `Migrated ${f.successCount} of ${plural(f.totalInstallations, "active installation")}${f.failedCount ? `, ${f.failedCount} failed` : ""}.`
            : undefined,
        })
      }
    },
    onError: (e) => toast.error("Release check failed", { id: toastId, description: errorText(e) }),
    onSettled: (r) =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["releases"] }),
        // A new release fans out migrations to every active installation.
        r?.isNew ? qc.invalidateQueries({ queryKey: ["migrations"] }) : null,
        r?.isNew ? qc.invalidateQueries({ queryKey: ["releaseMigrations"] }) : null,
      ]),
  })
}

export function useProcessReleaseMutation(releaseId: number, version: string) {
  const qc = useQueryClient()
  const toastId = `process-release-${releaseId}`
  return useMutation({
    mutationKey: mutationKeys.processRelease(releaseId),
    mutationFn: () => api.processRelease(releaseId),
    onMutate: () => {
      toast.loading(`Re-processing stripe@${version}…`, {
        id: toastId,
        description: "Running migrations for every active installation.",
      })
    },
    onSuccess: (r) => {
      const threw = r.perInstallation.filter((p) => p.status === "threw")
      const desc =
        r.totalInstallations === 0
          ? "No active installations to migrate."
          : `${r.successCount} of ${plural(r.totalInstallations, "installation")} completed.` +
            (threw.length ? ` Failed: ${threw.map((p) => `${p.accountName} (${p.error ?? "error"})`).join(", ")}` : "")
      const kind = r.failedCount === 0 ? "success" : r.successCount === 0 ? "error" : "warning"
      toast[kind](`Processed stripe@${r.version}`, { id: toastId, description: desc })
    },
    onError: (e) => toast.error(`Re-processing stripe@${version} failed`, { id: toastId, description: errorText(e) }),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["releases"] }),
        qc.invalidateQueries({ queryKey: ["releaseMigrations", releaseId] }),
        qc.invalidateQueries({ queryKey: ["migrations"] }),
      ]),
  })
}

/** True while a mutation with this key is in flight anywhere in the app. */
export function useIsRunning(mutationKey: readonly unknown[]) {
  return useIsMutating({ mutationKey }) > 0
}
