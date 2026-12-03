import { useQuery } from "@tanstack/react-query"
import {
  ArrowRight,
  Binary,
  ClipboardList,
  GitPullRequest,
  ListChecks,
  ScanSearch,
  Wand2,
  Workflow,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api"
import { cn } from "@/lib/utils"

const GITHUB_APP_URL = "https://github.com/apps/stripeguard"
const YEAR = new Date().getFullYear()

const steps: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: ScanSearch,
    title: "Detect",
    body: "We watch npm for new stripe-node releases and scan your repos for every Stripe SDK call that a breaking change touches.",
  },
  {
    icon: Wand2,
    title: "Rewrite",
    body: "Per-rule codemods rewrite affected calls on the syntax tree, then commit the changes to a fresh branch.",
  },
  {
    icon: GitPullRequest,
    title: "Review",
    body: "You get a pull request listing every rewrite with before/after snippets. Review it and merge it like any other PR.",
  },
]

const features: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Binary,
    title: "AST-based, deterministic",
    body: "Rewrites run on the TypeScript AST, not regexes or an LLM. The same input always produces the same diff.",
  },
  {
    icon: Workflow,
    title: "Per-rule codemods",
    body: "Each breaking change is its own small rule with a selector and a transform, so each one can be tested and reviewed on its own.",
  },
  {
    icon: ListChecks,
    title: "Structured PRs",
    body: "PR bodies group changes by rule, with file, line, and before/after for each rewrite. No guessing what changed.",
  },
  {
    icon: ClipboardList,
    title: "Full audit trail",
    body: "Every scan, migration, and release that triggered it is recorded, so you can trace any PR back to the version that caused it.",
  },
]

function HealthIndicator() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["health"],
    queryFn: api.health,
    refetchInterval: 30_000,
  })

  const state = isLoading ? "checking" : error ? "down" : data?.status === "ok" ? "up" : "down"
  const label = {
    checking: "Checking API…",
    up: "API operational",
    down: "API unreachable",
  }[state]

  return (
    <span
      className="inline-flex items-center gap-2 text-xs text-muted-foreground"
      title={data ? `Last checked ${new Date(data.timestamp).toLocaleString()}` : error ? (error as Error).message : undefined}
    >
      <span
        className={cn(
          "size-2 rounded-full",
          state === "checking" && "bg-muted-foreground/50 animate-pulse",
          state === "up" && "bg-green-500",
          state === "down" && "bg-red-500",
        )}
      />
      {label}
    </span>
  )
}

export default function HomePage() {
  return (
    <div className="flex flex-col gap-20">
      {/* Hero */}
      <section className="pt-10 text-center flex flex-col items-center gap-6">
        <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">
          GitHub App for stripe-node upgrades
        </span>
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight max-w-3xl">StripeGuard</h1>
        <p className="text-lg text-muted-foreground max-w-2xl">
          When the Stripe SDK ships a breaking change, StripeGuard opens a pull request that fixes your code.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg" className="h-10 px-4">
            <a href={GITHUB_APP_URL} target="_blank" rel="noreferrer">
              Install on GitHub
              <ArrowRight data-icon="inline-end" />
            </a>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-10 px-4">
            <a href="#how-it-works">How it works</a>
          </Button>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-8">
        <h2 className="text-2xl font-semibold text-center mb-8">How it works</h2>
        <ol className="grid gap-6 md:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title} className="rounded-xl border bg-card p-6">
              <div className="flex items-center gap-3 mb-3">
                <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <step.icon className="size-5" />
                </span>
                <span className="text-xs font-medium text-muted-foreground">Step {i + 1}</span>
              </div>
              <h3 className="text-lg font-semibold mb-1">{step.title}</h3>
              <p className="text-sm text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Features */}
      <section>
        <h2 className="text-2xl font-semibold text-center mb-8">Built for code you have to trust</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {features.map((f) => (
            <div key={f.title} className="rounded-xl border bg-card p-6 flex gap-4">
              <f.icon className="size-6 shrink-0 text-muted-foreground mt-0.5" />
              <div>
                <h3 className="font-semibold mb-1">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t pt-6 pb-2 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>© {YEAR} StripeGuard</span>
        <HealthIndicator />
      </footer>
    </div>
  )
}
