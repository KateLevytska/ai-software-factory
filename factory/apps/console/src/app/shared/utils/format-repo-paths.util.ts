const IN_REPOSITORY =
  /(^|[\s"'=(])\/[^"'\n]*?\/(?:\.worktrees\/[^/\s"']+\/[A-Z]+-\d+|workspace\/(?!\.worktrees)[^/\s"']+)(?:\/|(?=[\s"']|$))/g;

/**
 * Text as people read it: absolute paths of the product repository (or of a task's
 * worktree) shown relative to the repository, e.g. docs/product/backlog.md.
 */
export function formatRepoPaths(text: string): string {
  return text.replace(IN_REPOSITORY, (_whole, before: string) => before);
}
