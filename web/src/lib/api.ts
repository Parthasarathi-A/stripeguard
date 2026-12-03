const API_BASE_URL = "http://localhost:3000"

export async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`)
  if (!response.ok) {
    throw new Error(`GET ${path} failed: ${response.status} ${response.statusText}`)
  }
  return response.json() as Promise<T>
}

export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) {
    throw new Error(`POST ${path} failed: ${response.status} ${response.statusText}`)
  }
  return response.json() as Promise<T>
}

// Typed helpers for specific endpoints — extend as needed
export const api = {
  health: () => apiGet<{ status: string; timestamp: string }>("/health"),
  listInstallations: () =>
    apiGet<{ count: number; installations: any[] }>("/installations"),
  listReleases: () => apiGet<{ count: number; releases: any[] }>("/releases"),
  listScans: (installationId: number) =>
    apiGet<{ count: number; scans: any[] }>(`/scans/${installationId}`),
  listMigrations: (installationId: number) =>
    apiGet<{ count: number; migrations: any[] }>(`/migrations/${installationId}`),
  triggerScan: (installationId: number) =>
    apiPost<unknown>(`/scan/${installationId}`),
  triggerMigrate: (installationId: number) =>
    apiPost<unknown>(`/migrate/${installationId}`),
  checkReleases: () => apiPost<unknown>("/releases/check"),
}