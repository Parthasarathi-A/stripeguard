const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000"

/** Prefer the backend's `{ error }` body; fall back to the HTTP status line. */
async function errorMessage(response: Response, label: string): Promise<string> {
  try {
    const body = await response.json()
    if (body && typeof body.error === "string") return body.error
  } catch {
    // non-JSON body — fall through
  }
  return `${label} failed: ${response.status} ${response.statusText}`
}

/** fetch() rejects with a bare "Failed to fetch" when the server is down — say so plainly. */
async function request(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_BASE_URL}${path}`, init)
  } catch {
    throw new Error(`Can't reach the StripeGuard API at ${API_BASE_URL}. Is the backend running?`)
  }
}

export async function apiGet<T>(path: string): Promise<T> {
  const response = await request(path)
  if (!response.ok) {
    throw new Error(await errorMessage(response, `GET ${path}`))
  }
  return response.json() as Promise<T>
}

export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  // Only send Content-Type when there's an actual body.
  // Fastify rejects Content-Type: application/json with an empty body as malformed JSON.
  const init: RequestInit = { method: "POST" }
  if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" }
    init.body = JSON.stringify(body)
  }
  const response = await request(path, init)
  if (!response.ok) {
    throw new Error(await errorMessage(response, `POST ${path}`))
  }
  return response.json() as Promise<T>
}

// ---- Domain types (mirror prisma/schema.prisma; dates arrive as ISO strings) ----

export type InstallationStatus = "active" | "suspended" | (string & {})
export type MigrationStatus =
  | "success"
  | "no_changes"
  | "push_failed"
  | "pr_failed"
  | "failed"
  | (string & {})

export interface Installation {
  id: number
  /** BigInt on the server, serialized as a string */
  githubInstallationId: string
  accountName: string
  accountType: string
  repos: string[]
  status: InstallationStatus
  createdAt: string
  updatedAt: string
}

export interface StripeCall {
  file: string
  line: number
  method: string
  snippet: string
}

export interface ScanResult {
  id: number
  installationId: number
  repoName: string
  filesScanned: number
  filesUsingStripe: number
  calls: StripeCall[] | null
  status: "success" | "failed" | (string & {})
  errorMessage: string | null
  scannedAt: string
}

export interface Rewrite {
  ruleId: string
  file: string
  line: number
  before: string
  after: string
}

export interface MigrationResult {
  id: number
  installationId: number
  repoName: string
  totalRewrites: number
  rulesApplied: string[]
  rewrites: Rewrite[] | null
  branchName: string | null
  commitSha: string | null
  prNumber: number | null
  prUrl: string | null
  stripeReleaseId: number | null
  status: MigrationStatus
  errorMessage: string | null
  migratedAt: string
}

export interface StripeRelease {
  id: number
  version: string
  seenAt: string
  processedAt: string | null
}

export interface RunSummary {
  installationId: number
  totalRepos: number
  successCount: number
  failedCount: number
  results: Array<{ repo: string; status: string; error?: string } & Record<string, unknown>>
}

export interface ReleaseCheckResult {
  isNew: boolean
  version: string
  releaseId?: number
  fanOut?: ReleaseProcessResult
  fanOutError?: string
}

export interface ReleaseProcessResult {
  releaseId: number
  version: string
  totalInstallations: number
  successCount: number
  failedCount: number
  perInstallation: Array<{
    installationId: number
    accountName: string
    status: "completed" | "threw"
    error?: string
  }>
}

// Typed helpers for specific endpoints — extend as needed
export const api = {
  health: () => apiGet<{ status: string; timestamp: string }>("/health"),
  listInstallations: () =>
    apiGet<{ count: number; installations: Installation[] }>("/installations"),
  listReleases: () => apiGet<{ count: number; releases: StripeRelease[] }>("/releases"),
  listScans: (installationId: number) =>
    apiGet<{ count: number; scans: ScanResult[] }>(`/scans/${installationId}`),
  listMigrations: (installationId: number) =>
    apiGet<{ count: number; migrations: MigrationResult[] }>(`/migrations/${installationId}`),
  triggerScan: (installationId: number) =>
    apiPost<RunSummary>(`/scan/${installationId}`),
  triggerMigrate: (installationId: number) =>
    apiPost<RunSummary>(`/migrate/${installationId}`),
  checkReleases: () => apiPost<ReleaseCheckResult>("/releases/check"),
  listReleaseMigrations: (releaseId: number) =>
    apiGet<{ releaseId: number; count: number; migrations: MigrationResult[] }>(
      `/releases/${releaseId}/migrations`,
    ),
  processRelease: (releaseId: number) =>
    apiPost<ReleaseProcessResult>(`/releases/${releaseId}/process`),
}