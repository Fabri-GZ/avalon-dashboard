/**
 * "value | text" items of the Google readings (fortalezas, oportunidades).
 * The n8n render splits each line on its first "|" (`gSplitStat`), so the
 * value can never hold one. Pure module (no React).
 */

/** Google sections whose items are "value | text" readings. */
export const READING_SECTIONS: ReadonlySet<string> = new Set(['fortalezas', 'oportunidades'])

export interface Reading {
  value: string
  text: string
}

/** Splits an item on its first "|"; an item without one is all text. */
export function parseReading(item: string): Reading {
  const i = item.indexOf('|')
  if (i === -1) return { value: '', text: item.trim() }
  return { value: item.slice(0, i).trim(), text: item.slice(i + 1).trim() }
}

/** Back to one item; a "|" typed in the value is dropped so it stays one field. */
export function serializeReading({ value, text }: Reading): string {
  const v = value.replaceAll('|', '').trim()
  const t = text.trim()
  if (!v) return t
  return t ? `${v} | ${t}` : v
}
