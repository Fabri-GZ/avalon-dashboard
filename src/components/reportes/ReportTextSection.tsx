import { useId, useState } from 'react'
import { LuChevronDown, LuRotateCcw, LuSparkles } from 'react-icons/lu'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { IDEAS_SECTION_KEY, parseIdeas, serializeIdeas, type IdeasDoc } from '@/lib/reportes/ideas-format'
import { parseLines, serializeLines } from '@/lib/reportes/lines-format'
import { parseReading, serializeReading, type Reading } from '@/lib/reportes/reading-format'
import { getRationaleMetrics, type DeltaTone } from '@/lib/reportes/rationale-metrics'
import type { ReportText } from '@/lib/reportes/types'
import { IdeasEditor } from './IdeasEditor'
import { LinesEditor } from './LinesEditor'
import { ReadingsEditor } from './ReadingsEditor'
import { EditedChip, IaChip, NumberedSection } from './SectionChrome'

// Soft tinted pill (CRM style): the triangle gives the direction, the color
// whether that is good. Spend is never judged, so it stays muted.
const DELTA_STYLE: Record<DeltaTone, string> = {
  success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  danger: 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400',
  neutral: 'border-border bg-muted text-muted-foreground',
}

// Tinted block of a reading: green for strengths, amber for opportunities.
const READING_TONE = {
  success: {
    box: 'border-emerald-500/25 bg-emerald-500/[0.05] dark:border-emerald-400/20 dark:bg-emerald-400/[0.05]',
    title: 'text-emerald-700 dark:text-emerald-300',
    noun: 'fortaleza',
  },
  warning: {
    box: 'border-amber-500/30 bg-amber-500/[0.06] dark:border-amber-400/20 dark:bg-amber-400/[0.05]',
    title: 'text-amber-700 dark:text-amber-300',
    noun: 'oportunidad',
  },
} as const

function DeltaTriangle({ direction }: { direction: 'up' | 'down' | 'flat' }) {
  if (direction === 'flat') return null
  return (
    <svg viewBox="0 0 10 10" className={`size-2 fill-current ${direction === 'down' ? 'rotate-180' : ''}`} aria-hidden>
      <path d="M5 1.5 9 8.5H1z" />
    </svg>
  )
}

interface Props {
  text: Pick<ReportText, 'id' | 'section_key' | 'section_label' | 'ai_text' | 'ai_rationale'>
  value: string
  /** The saved text differs from the AI text (drives the badge and the restore button). */
  edited: boolean
  readOnly: boolean
  onChange: (value: string) => void
  onRestore: () => void
  /** `reports.report_data`; feeds the metric chips of the rationale. */
  reportData?: unknown
  /** The text is a "- item" list (Google sections): edited one input per item. */
  lineFormat?: boolean
  /** Position in the editor ("01"); a reading inside a group has none. */
  number?: string
  /** A Google reading: "- value | text" items, drawn as a tinted block. */
  reading?: 'success' | 'warning'
}

// Sections whose prose marks key words with **x** (the render highlights them).
const RICH_SECTIONS: ReadonlySet<string> = new Set(['aprendizaje_clave'])

/** The text with each **x** drawn bold, as the reader will see it highlighted. */
function RichText({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/g)
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <strong key={i} className="font-semibold text-foreground">
            {part}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  )
}

function parseOrNull(isIdeas: boolean, text: string): IdeasDoc | null {
  if (!isIdeas) return null
  const parsed = parseIdeas(text)
  return parsed.ok ? parsed.doc : null
}

function linesOrNull(lineFormat: boolean, text: string): string[] | null {
  if (!lineFormat) return null
  const items = parseLines(text)
  return items && items.length > 0 ? items : null
}

export function ReportTextSection({
  text,
  value,
  edited,
  readOnly,
  onChange,
  onRestore,
  reportData,
  lineFormat = false,
  number,
  reading,
}: Props) {
  const [rationaleOpen, setRationaleOpen] = useState(false)
  // Rich prose shows its bold words until it is clicked; then the raw text is edited.
  const [editingRich, setEditingRich] = useState(false)
  const rationaleId = useId()
  const metrics = getRationaleMetrics(reportData)
  const inputId = `report-text-${text.id}`
  // Safety net: legacy labels were stored as "A — B".
  const sectionLabel = text.section_label.replaceAll(' — ', ': ')
  // A reading's block title drops the shared "Lecturas: " prefix of its label.
  const title = reading ? sectionLabel.replace(/^Lecturas:\s*/, '') : sectionLabel
  const isIdeas = text.section_key === IDEAS_SECTION_KEY
  // Structured doc while the text follows the ideas format; null = free text.
  // Decided on mount and on restore, so typing never swaps the editor mid-way.
  const [ideasDoc, setIdeasDoc] = useState<IdeasDoc | null>(() => parseOrNull(isIdeas, value))
  // Same idea for list sections: items while every line is "- item"; null = free text.
  const [lineItems, setLineItems] = useState<string[] | null>(() => linesOrNull(lineFormat, value))
  // Readings keep the two fields as typed; only the save joins them.
  const [readings, setReadings] = useState<Reading[] | null>(() =>
    reading ? (linesOrNull(lineFormat, value)?.map(parseReading) ?? null) : null,
  )
  // Also offered while an unsaved edit is pending, not only after it was saved.
  const canRestore = !readOnly && (edited || value !== text.ai_text)
  const isRich = RICH_SECTIONS.has(text.section_key)
  const structured = Boolean(ideasDoc || lineItems || readings) || (isRich && !editingRich)

  function handleIdeasChange(doc: IdeasDoc) {
    setIdeasDoc(doc)
    onChange(serializeIdeas(doc))
  }

  function handleLinesChange(items: string[]) {
    setLineItems(items)
    onChange(serializeLines(items))
  }

  function handleReadingsChange(items: Reading[]) {
    setReadings(items)
    onChange(serializeLines(items.map(serializeReading)))
  }

  function handleRestore() {
    setIdeasDoc(parseOrNull(isIdeas, text.ai_text))
    setLineItems(linesOrNull(lineFormat, text.ai_text))
    setReadings(reading ? (linesOrNull(lineFormat, text.ai_text)?.map(parseReading) ?? null) : null)
    onRestore()
  }

  const chip = edited ? <EditedChip /> : <IaChip />
  const tone = reading ? READING_TONE[reading] : null

  const heading = tone ? (
    <div className="flex items-center justify-between gap-3">
      {structured ? (
        <h3 className={`text-[15px] font-semibold font-poppins ${tone.title}`}>{title}</h3>
      ) : (
        <label htmlFor={inputId} className={`text-[15px] font-semibold ${tone.title}`}>
          {title}
        </label>
      )}
      {chip}
    </div>
  ) : (
    <div className="flex flex-wrap items-center gap-2.5">
      {structured ? (
        <h2 className="font-poppins text-lg font-semibold text-foreground">{title}</h2>
      ) : (
        <label htmlFor={inputId} className="text-lg font-semibold text-foreground">
          {title}
        </label>
      )}
      {chip}
    </div>
  )

  const body = (
    <>
      {heading}

      {ideasDoc ? (
        <IdeasEditor value={ideasDoc} readOnly={readOnly} onChange={handleIdeasChange} />
      ) : readings && tone ? (
        <ReadingsEditor
          idPrefix={inputId}
          noun={tone.noun}
          items={readings}
          readOnly={readOnly}
          onChange={handleReadingsChange}
        />
      ) : lineItems ? (
        <LinesEditor
          idPrefix={inputId}
          label={sectionLabel}
          items={lineItems}
          readOnly={readOnly}
          onChange={handleLinesChange}
        />
      ) : (
        <>
          {isIdeas && (
            <p className="text-xs text-muted-foreground">
              Este texto no tiene el formato de ideas; se edita como texto libre.
            </p>
          )}
          {isRich && !editingRich ? (
            readOnly ? (
              <p className="whitespace-pre-line rounded-md border border-border bg-background px-4 py-3 text-[15px] leading-relaxed text-foreground/85">
                <RichText text={value} />
              </p>
            ) : (
              <button
                type="button"
                aria-label={`Editar ${sectionLabel}`}
                onClick={() => setEditingRich(true)}
                className="w-full cursor-text whitespace-pre-line rounded-md border border-border bg-background px-4 py-3 text-left text-[15px] leading-relaxed text-foreground/85 transition-colors duration-200 hover:border-foreground/25 focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/15 focus-visible:outline-none"
              >
                <RichText text={value} />
              </button>
            )
          ) : (
            <Textarea
              id={inputId}
              value={value}
              readOnly={readOnly}
              rows={3}
              maxLength={10000}
              autoFocus={isRich}
              onBlur={isRich ? () => setEditingRich(false) : undefined}
              onChange={(e) => onChange(e.target.value)}
              className="field-sizing-content min-h-24 resize-none text-[15px] leading-relaxed"
            />
          )}
          {isRich && !readOnly && (
            <p className="text-xs text-muted-foreground">
              {editingRich
                ? 'Lo que está entre ** sale en negrita en el reporte.'
                : 'Las palabras en negrita salen destacadas en el reporte. Clic para editar.'}
            </p>
          )}
        </>
      )}

      {canRestore && (
        <div className="flex justify-end">
          <Button type="button" size="sm" variant="outline" onClick={handleRestore}>
            <LuRotateCcw /> Restaurar texto IA
          </Button>
        </div>
      )}

      {text.ai_rationale && (
        <div className="rounded-lg border border-border bg-accent/50 dark:bg-accent/40">
          <button
            type="button"
            onClick={() => setRationaleOpen((o) => !o)}
            aria-expanded={rationaleOpen}
            aria-controls={rationaleId}
            className="flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <LuSparkles className="size-4 shrink-0 text-primary" aria-hidden />
            <span className="flex-1">Por qué la IA escribió esto</span>
            <LuChevronDown
              className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${rationaleOpen ? 'rotate-180' : ''}`}
              aria-hidden
            />
          </button>
          {rationaleOpen && (
            <div id={rationaleId} className="space-y-3 px-3 pb-3">
              <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{text.ai_rationale}</p>
              {metrics.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {metrics.map((m) => (
                    <li
                      key={m.key}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs tabular-nums"
                    >
                      <span className="text-muted-foreground">{m.label}</span>
                      <span className="font-semibold text-foreground">{m.value}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] font-semibold ${DELTA_STYLE[m.tone]}`}
                      >
                        <DeltaTriangle direction={m.direction} />
                        {m.delta}
                        <span className="sr-only">
                          {m.direction === 'up' ? 'más' : m.direction === 'down' ? 'menos' : 'sin cambios'} que el mes
                          anterior
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </>
  )

  if (tone) {
    return <section className={`space-y-3 rounded-2xl border p-4 sm:p-5 ${tone.box}`}>{body}</section>
  }
  return (
    <NumberedSection number={number}>
      <div className="space-y-3.5">{body}</div>
    </NumberedSection>
  )
}
