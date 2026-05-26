/**
 * Escapes `%`, `_`, and `#` for PostgreSQL `ILIKE ... ESCAPE '#'` so search terms are treated as literals, not wildcards.
 */
export function escapeForIlikePattern(s: string): string {
  return s.replace(/#/g, "##").replace(/%/g, "#%").replace(/_/g, "#_");
}
