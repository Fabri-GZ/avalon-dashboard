/**
 * Text format of the manual "Presencia en la subasta" section of the Google
 * complete report (`report_texts.section_key = 'subasta'`). Shared contract
 * with the n8n render (`gSubasta`), which skips the section when it is empty or
 * unreadable:
 *
 *   ## Métricas
 *   - 20,9% | de las búsquedas posibles mostraron un anuncio de Friar
 *   - 39,7% | de las veces el anuncio salió en la parte superior
 *   ## Competidores
 *   - Mercado Libre | 44,3%
 *   - Friar | 20,9%
 *   ## Nota
 *   Empresa López, Totaline y Made-in-China aparecen con menos del 10% de cuota cada uno.
 *
 * Pure module (no React). Percentages live in the form without the `%` sign.
 */

export const SUBASTA_SECTION_KEY = 'subasta'
export const SUBASTA_SECTION_LABEL = 'Presencia en la subasta'

export interface SubastaCompetitor {
  name: string
  share: string
}

export interface SubastaDoc {
  /** Search impression share: "de las búsquedas posibles mostraron un anuncio de X". */
  searchShare: string
  /** Top of page rate: "de las veces el anuncio salió en la parte superior". */
  topShare: string
  competitors: SubastaCompetitor[]
  note: string
}

export const SEARCH_SHARE_PREFIX = 'de las búsquedas posibles mostraron un anuncio de'
export const TOP_SHARE_SENTENCE = 'de las veces el anuncio salió en la parte superior'

export const emptySubasta = (): SubastaDoc => ({ searchShare: '', topShare: '', competitors: [], note: '' })

/** "20.9 %" -> "20,9": decimal comma, no sign, no spaces. */
export function normalizePercent(value: string): string {
  return value.replace(/[%\s]/g, '').replace(/\./g, ',')
}

export type ParseSubastaResult = { ok: true; doc: SubastaDoc } | { ok: false }

// "- a | b" -> ["a", "b"]; null when the line is not a list item with a pipe.
function splitItem(line: string): [string, string] | null {
  if (!line.startsWith('- ')) return null
  const body = line.slice(2)
  const i = body.indexOf('|')
  if (i < 0) return null
  return [body.slice(0, i).trim(), body.slice(i + 1).trim()]
}

/** Parses a saved text back into the form. Anything it cannot map is `ok: false`. */
export function parseSubasta(text: string): ParseSubastaResult {
  const doc = emptySubasta()
  const noteLines: string[] = []
  let block: 'metricas' | 'competidores' | 'nota' | null = null

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    const header = line.match(/^##\s+(.+)$/)
    if (header) {
      const name = header[1].trim().toLowerCase()
      if (name === 'métricas' || name === 'metricas') block = 'metricas'
      else if (name === 'competidores') block = 'competidores'
      else if (name === 'nota') block = 'nota'
      else return { ok: false }
      continue
    }
    if (line === '') continue
    if (block === 'nota') {
      noteLines.push(line)
      continue
    }
    const item = splitItem(line)
    if (!item || block === null) return { ok: false }
    if (block === 'competidores') {
      doc.competitors.push({ name: item[0], share: normalizePercent(item[1]) })
      continue
    }
    const [value, sentence] = item
    if (sentence.startsWith(SEARCH_SHARE_PREFIX) && !doc.searchShare) doc.searchShare = normalizePercent(value)
    else if (sentence === TOP_SHARE_SENTENCE && !doc.topShare) doc.topShare = normalizePercent(value)
    else return { ok: false }
  }

  doc.note = noteLines.join(' ')
  return { ok: true, doc }
}

/**
 * Builds the section text. Empty metrics and competitor rows without a name are
 * skipped (a name without a share is kept so it survives a reload; the render
 * ignores it). An empty form gives an empty string: the section is not rendered.
 */
export function serializeSubasta(doc: SubastaDoc, clientName: string): string {
  const out: string[] = []
  const pct = (v: string) => `${normalizePercent(v)}%`

  const metrics: string[] = []
  if (normalizePercent(doc.searchShare)) {
    metrics.push(`- ${pct(doc.searchShare)} | ${SEARCH_SHARE_PREFIX} ${clientName.trim()}`.trimEnd())
  }
  if (normalizePercent(doc.topShare)) metrics.push(`- ${pct(doc.topShare)} | ${TOP_SHARE_SENTENCE}`)
  if (metrics.length) out.push('## Métricas', ...metrics)

  const competitors = doc.competitors
    .map((c) => ({ name: c.name.replace(/\|/g, '/').trim(), share: normalizePercent(c.share) }))
    .filter((c) => c.name)
    .map((c) => `- ${c.name} | ${c.share ? `${c.share}%` : ''}`.trimEnd())
  if (competitors.length) out.push('## Competidores', ...competitors)

  // One paragraph: a line starting with "##" would open a new block.
  const note = doc.note.replace(/\s*\n\s*/g, ' ').trim()
  if (note) out.push('## Nota', note)

  return out.join('\n')
}
