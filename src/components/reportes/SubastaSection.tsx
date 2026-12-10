import { useState } from 'react'
import { LuPlus, LuX } from 'react-icons/lu'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  SEARCH_SHARE_PREFIX,
  SUBASTA_SECTION_LABEL,
  TOP_SHARE_SENTENCE,
  emptySubasta,
  parseSubasta,
  serializeSubasta,
  type SubastaCompetitor,
  type SubastaDoc,
} from '@/lib/reportes/subasta-format'
import { ManualChip } from './SectionChrome'

const INPUT_CLASS =
  'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/15 read-only:opacity-70'

const COMPETITOR_ROW = 'grid grid-cols-[minmax(0,1fr)_110px_2rem] items-center gap-2'

// Same hover tints as IdeasEditor (sidebar pattern / destructive removal).
const HOVER_PRIMARY = 'hover:bg-primary/10 hover:text-primary dark:hover:bg-primary/15'
const HOVER_DESTRUCTIVE =
  'text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/10'

// Digits and one decimal separator; "%" is drawn inside the input.
const cleanPercent = (v: string) => v.replace(/[^\d.,]/g, '').slice(0, 6)

function PercentInput({
  id,
  value,
  readOnly,
  onChange,
  label,
}: {
  id: string
  value: string
  readOnly: boolean
  onChange: (value: string) => void
  label?: string
}) {
  return (
    <div className="relative w-[110px] shrink-0">
      <input
        id={id}
        value={value}
        readOnly={readOnly}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0,0"
        aria-label={label}
        onChange={(e) => onChange(cleanPercent(e.target.value))}
        className={`${INPUT_CLASS} pr-7 text-right tabular-nums`}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
      >
        %
      </span>
    </div>
  )
}

/** One headline percentage: a big input followed by the sentence it completes. */
function StatField({
  id,
  value,
  readOnly,
  label,
  sentence,
  onChange,
}: {
  id: string
  value: string
  readOnly: boolean
  label: string
  sentence: string
  onChange: (value: string) => void
}) {
  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-4">
      <div className="flex items-baseline gap-1.5">
        <input
          id={id}
          value={value}
          readOnly={readOnly}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,0"
          aria-label={label}
          onChange={(e) => onChange(cleanPercent(e.target.value))}
          className={`${INPUT_CLASS} h-12 w-32 text-right font-unbounded text-2xl font-bold tabular-nums`}
        />
        <span aria-hidden className="font-unbounded text-xl font-bold text-muted-foreground">
          %
        </span>
      </div>
      <p className="text-[13px] leading-snug text-foreground/85">{sentence}</p>
    </div>
  )
}

interface Props {
  /** The saved `subasta` text ('' when the row does not exist yet). */
  value: string
  /** Client name used in the first metric sentence. */
  clientName: string
  readOnly: boolean
  onChange: (text: string) => void
}

/**
 * Manual "Presencia en la subasta" form of the Google complete report. Google
 * does not expose auction insights by API, so the team copies them here. The
 * form state is the source of truth while editing; each change is serialized to
 * the shared text format and handed to the editor's debounced save.
 */
export function SubastaSection({ value, clientName, readOnly, onChange }: Props) {
  // Decided on mount: an unreadable saved text falls back to a plain textarea.
  const [doc, setDoc] = useState<SubastaDoc | null>(() => {
    const parsed = parseSubasta(value)
    return parsed.ok ? parsed.doc : null
  })

  function update(patch: Partial<SubastaDoc>) {
    const next = { ...(doc ?? emptySubasta()), ...patch }
    setDoc(next)
    onChange(serializeSubasta(next, clientName))
  }

  // Rows from this index on were added in this visit: only they play the entry animation.
  const [addedFrom, setAddedFrom] = useState(Infinity)
  const competitors = doc?.competitors ?? []
  const setCompetitor = (index: number, patch: Partial<SubastaCompetitor>) =>
    update({ competitors: competitors.map((c, i) => (i === index ? { ...c, ...patch } : c)) })

  return (
    <div className="space-y-5 rounded-2xl border border-primary/25 bg-primary/[0.03] p-4 sm:p-6 dark:bg-primary/[0.04]">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex items-center gap-2.5">
          <h2 className="font-poppins text-lg font-semibold text-foreground">{SUBASTA_SECTION_LABEL}</h2>
          <ManualChip />
        </div>
        <p className="text-xs text-muted-foreground">Vacía no sale en el reporte</p>
      </div>

      {doc === null ? (
        <>
          <p className="text-xs text-muted-foreground">
            Este texto no tiene el formato de la sección; se edita como texto libre.
          </p>
          <Textarea
            aria-label={SUBASTA_SECTION_LABEL}
            value={value}
            readOnly={readOnly}
            rows={8}
            maxLength={10000}
            onChange={(e) => onChange(e.target.value)}
            className="field-sizing-content min-h-[160px] resize-none font-mono text-xs leading-relaxed"
          />
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <StatField
              id="subasta-search-share"
              value={doc.searchShare}
              readOnly={readOnly}
              label="Porcentaje de búsquedas con anuncio"
              sentence={`${SEARCH_SHARE_PREFIX} ${clientName}`}
              onChange={(v) => update({ searchShare: v })}
            />
            <StatField
              id="subasta-top-share"
              value={doc.topShare}
              readOnly={readOnly}
              label="Porcentaje en la parte superior"
              sentence={TOP_SHARE_SENTENCE}
              onChange={(v) => update({ topShare: v })}
            />
          </div>

          <div className="space-y-2">
            <div aria-hidden className={`${COMPETITOR_ROW} px-1 text-xs font-semibold text-foreground/80`}>
              <span>Competidor</span>
              <span className="text-right">Cuota de impresiones</span>
            </div>
            {competitors.map((c, index) => {
              const id = `subasta-competitor-${index}`
              return (
                <div key={id} className={`${COMPETITOR_ROW} ${index >= addedFrom ? 'animate-row-in' : ''}`}>
                  <input
                    id={`${id}-name`}
                    value={c.name}
                    readOnly={readOnly}
                    maxLength={80}
                    autoComplete="off"
                    placeholder="Competidor"
                    aria-label={`Competidor ${index + 1}`}
                    onChange={(e) => setCompetitor(index, { name: e.target.value })}
                    className={INPUT_CLASS}
                  />
                  <PercentInput
                    id={`${id}-share`}
                    value={c.share}
                    readOnly={readOnly}
                    label={`Cuota de impresiones del competidor ${index + 1}`}
                    onChange={(v) => setCompetitor(index, { share: v })}
                  />
                  {!readOnly && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Quitar competidor ${index + 1}`}
                      className={HOVER_DESTRUCTIVE}
                      onClick={() => update({ competitors: competitors.filter((_, i) => i !== index) })}
                    >
                      <LuX />
                    </Button>
                  )}
                </div>
              )
            })}
            {!readOnly && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className={`text-muted-foreground ${HOVER_PRIMARY}`}
                onClick={() => {
                  setAddedFrom((prev) => Math.min(prev, competitors.length))
                  update({ competitors: [...competitors, { name: '', share: '' }] })
                }}
              >
                <LuPlus /> Agregar competidor
              </Button>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="subasta-note" className="block text-xs font-semibold text-foreground/80">
              Nota (opcional)
            </label>
            <Textarea
              id="subasta-note"
              value={doc.note}
              readOnly={readOnly}
              rows={2}
              maxLength={1000}
              placeholder="Ej: los demás competidores aparecen con menos del 10% de cuota cada uno"
              onChange={(e) => update({ note: e.target.value })}
              className="field-sizing-content min-h-16 resize-none leading-relaxed"
            />
          </div>
        </>
      )}
    </div>
  )
}
