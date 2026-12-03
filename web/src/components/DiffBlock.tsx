import { cn } from "@/lib/utils"

type DiffLine = { kind: "context" | "del" | "add"; text: string }

/**
 * Line-level diff via LCS. Rewrite snippets are small (a single call expression),
 * so the O(n·m) table is fine and keeps unchanged lines visible as context.
 */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split("\n")
  const b = after.split("\n")
  const n = a.length
  const m = b.length
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
    }
  }
  const out: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ kind: "context", text: a[i] })
      i++
      j++
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      out.push({ kind: "del", text: a[i++] })
    } else {
      out.push({ kind: "add", text: b[j++] })
    }
  }
  while (i < n) out.push({ kind: "del", text: a[i++] })
  while (j < m) out.push({ kind: "add", text: b[j++] })
  return out
}

function numberLines(lines: DiffLine[], start: number) {
  let oldNo = start
  let newNo = start
  return lines.map((line) => ({
    ...line,
    old: line.kind === "add" ? "" : oldNo++,
    new: line.kind === "del" ? "" : newNo++,
  }))
}

const PREFIX = { context: " ", del: "-", add: "+" } as const

export function DiffBlock({
  before,
  after,
  header,
  startLine,
}: {
  before: string
  after: string
  header?: React.ReactNode
  /** 1-indexed line of the original snippet, used for the gutter */
  startLine?: number
}) {
  const lines = numberLines(diffLines(before, after), startLine ?? 1)

  return (
    <div className="overflow-hidden rounded-lg border text-xs">
      {header && <div className="border-b bg-muted/60 px-3 py-1.5 font-mono text-muted-foreground">{header}</div>}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse font-mono leading-5">
          <tbody>
            {lines.map(({ old: o, new: nn, ...line }, idx) => {
              return (
                <tr
                  key={idx}
                  className={cn(
                    line.kind === "del" && "bg-red-50 text-red-900",
                    line.kind === "add" && "bg-green-50 text-green-900",
                  )}
                >
                  <td className="w-10 select-none px-2 text-right text-muted-foreground/70 tabular-nums">{o}</td>
                  <td className="w-10 select-none px-2 text-right text-muted-foreground/70 tabular-nums">{nn}</td>
                  <td
                    className={cn(
                      "w-5 select-none text-center",
                      line.kind === "del" && "text-red-600",
                      line.kind === "add" && "text-green-600",
                    )}
                  >
                    {PREFIX[line.kind]}
                  </td>
                  <td className="whitespace-pre pr-4">{line.text || " "}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
