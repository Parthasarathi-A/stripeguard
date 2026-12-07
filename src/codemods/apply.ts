import { Project, SyntaxKind } from 'ts-morph';
import type { CodemodRule, RuleApplication } from './types.js';

/**
 * Applies one or more codemod rules to a single source file.
 *
 * Reads the file from disk → parses to AST → for every CallExpression,
 * tests each rule's matcher → if matched, applies the rule's transform →
 * writes the modified AST back to disk (or returns the new text if dryRun).
 *
 * Rules are applied in the order given. If multiple rules match the same
 * call, all are applied (first → next → etc.); if that ever causes conflicts,
 * we'll add ordering/conflict-detection in a later day.
 */
export interface ApplyRulesOptions {
  /** Absolute path to the file to transform */
  filePath: string;
  /** Rules to try, in order */
  rules: CodemodRule[];
  /**
   * If true, do NOT write the file back; return the new text only.
   * Useful for tests and diff previews.
   */
  dryRun?: boolean;
}

export interface ApplyRulesResult {
  /** The absolute file path that was (or would be) changed */
  filePath: string;
  /** The new source text after applying rules */
  newText: string;
  /** The original source text before any changes */
  originalText: string;
  /** Per-rewrite records */
  applications: RuleApplication[];
  /** True if the file text changed at all */
  changed: boolean;
}

export async function applyRulesToFile(options: ApplyRulesOptions): Promise<ApplyRulesResult> {
  const { filePath, rules, dryRun = false } = options;

  // Create an isolated Project for this file — don't let tsconfig.json pull in extras
  const project = new Project({
    skipAddingFilesFromTsConfig: true,
    compilerOptions: { allowJs: true },
  });

  const sourceFile = project.addSourceFileAtPath(filePath);
  const originalText = sourceFile.getFullText();
  const applications: RuleApplication[] = [];

  // Walk every CallExpression (and NewExpression, for rules with kind: 'new') in the file
  sourceFile.forEachDescendant((node) => {
    if (!node.isKind(SyntaxKind.CallExpression) && !node.isKind(SyntaxKind.NewExpression)) return;
    const nodeKind = node.isKind(SyntaxKind.NewExpression) ? 'new' : 'call';

    for (const rule of rules) {
      // Only offer the node to rules that target this node kind (default: 'call')
      if ((rule.kind ?? 'call') !== nodeKind) continue;

      // Re-check matches() each iteration — an earlier rule may have transformed
      // the node in a way that invalidates later rules (defensive, not strictly needed today)
      if (!rule.matches(node)) continue;

      // Capture the "before" snippet (first line, capped at 120 chars for readability)
      const before = node.getText().split('\n')[0].substring(0, 120);
      const { line } = sourceFile.getLineAndColumnAtPos(node.getStart());

      // Apply the mutation
      rule.apply(node);

      // Capture the "after" snippet
      const after = node.getText().split('\n')[0].substring(0, 120);

      applications.push({
        ruleId: rule.id,
        file: filePath,
        line,
        before,
        after,
      });
    }
  });

  const newText = sourceFile.getFullText();
  const changed = newText !== originalText;

  // Persist to disk unless this was a dry run
  if (changed && !dryRun) {
    await sourceFile.save();
  }

  return {
    filePath,
    newText,
    originalText,
    applications,
    changed,
  };
}