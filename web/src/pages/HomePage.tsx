import { useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"

export default function HomePage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["health"],
    queryFn: api.health,
  })

  return (
    <div>
      <h2 className="text-2xl font-bold mb-2">Welcome to StripeGuard</h2>
      <p className="text-muted-foreground mb-6">
        A GitHub App that auto-generates migration PRs when Stripe SDK ships breaking changes.
      </p>

      <div className="bg-card border rounded-lg p-6 max-w-md">
        <h3 className="text-sm font-medium text-muted-foreground mb-2">Backend Health</h3>

        {isLoading && (
          <p className="text-sm text-muted-foreground">Checking...</p>
        )}

        {error && (
          <div className="text-sm">
            <span className="inline-block px-2 py-1 bg-red-100 text-red-800 rounded font-medium">
              🔥 Unreachable
            </span>
            <p className="mt-2 text-xs text-muted-foreground font-mono">
              {(error as Error).message}
            </p>
          </div>
        )}

        {data && (
          <div className="text-sm">
            <span className="inline-block px-2 py-1 bg-green-100 text-green-800 rounded font-medium">
              ✅ {data.status}
            </span>
            <p className="mt-2 text-xs text-muted-foreground">
              Last checked: {new Date(data.timestamp).toLocaleString()}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}