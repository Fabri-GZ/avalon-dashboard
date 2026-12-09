/**
 * Line format of the Google complete report sections the AI writes as a list:
 * one item per line, each starting with "- " (the n8n render reads only those).
 * Pure module (no React).
 */

/** Google sections written as "- item" lines. `aprendizaje_clave` is prose. */
export const GOOGLE_LINE_SECTIONS: ReadonlySet<string> = new Set([
  'cuenta_estructura',
  'fortalezas',
  'oportunidades',
  'optimizaciones',
  'proximos_pasos',
])

/** Items of a text where every non-blank line is "- item"; null otherwise. */
export function parseLines(text: string): string[] | null {
  const items: string[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (line === '') continue
    if (!line.startsWith('- ')) return null
    items.push(line.slice(2).trim())
  }
  return items
}

/** One "- item" per line; empty items are skipped and newlines inside an item flattened. */
export function serializeLines(items: string[]): string {
  return items
    .map((item) => item.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean)
    .map((item) => `- ${item}`)
    .join('\n')
}
