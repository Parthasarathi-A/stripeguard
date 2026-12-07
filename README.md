# StripeGuard

A GitHub App that auto-generates migration pull requests when Stripe SDK ships breaking changes. Uses AST analysis (not LLMs) for deterministic, safe code rewrites.

## What it does

When Stripe ships a new API version with breaking changes, StripeGuard:

1. Detects the new release from the Stripe SDK
2. Finds every repo it's installed on that uses Stripe
3. Clones the repo, scans the TypeScript AST for affected Stripe API calls
4. Rewrites the calls per Stripe's official migration guide
5. Opens a merge-ready PR with version bump + code changes + safety checklist

No LLMs. No approximate fixes. Every rewrite is a deterministic AST transformation defined by a codemod rule.

## Live

**Dashboard:** https://stripeguard.vercel.app  
**Install the GitHub App:** https://github.com/apps/stripeguard

## How it works

```mermaid
flowchart LR
    A[npm registry<br/>stripe package] -->|polled every 6h| B[GitHub Actions<br/>cron]
    B -->|POST /releases/check| C[Render backend]
    C -->|new version?| D{Compare<br/>vs last seen}
    D -->|no change| E[Done]
    D -->|new release| F[AST scanner<br/>ts-morph]
    F -->|per-rule codemods| G[Rewrite + commit<br/>+ push branch]
    G -->|@octokit/rest| H[Open PR on repo]
    H --> I[User reviews<br/>and merges]

    C -.->|state| J[(Supabase<br/>Postgres)]
    F -.->|state| J
    K[Vercel dashboard] -.->|reads| J
```

Every fire of the cron follows this path. No human in the loop until 
step **I** — StripeGuard opens the PR; a human merges it.
