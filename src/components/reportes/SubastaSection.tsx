import { useState } from 'react'
import { LuPlus, LuTrash2 } from 'react-icons/lu'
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

const INPUT_CLASS =
  'h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/15 read-only:opacity-70'

// Field label style of AccountForm.
const LABEL_CLASS = 'mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground'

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

  const competitors = doc?.competitors ?? []
  const setCompetitor = (index: number, patch: Partial<SubastaCompetitor>) =>
    update({ competitors: competitors.map((c, i) => (i === index ? { ...c, ...patch } : c)) })

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-5">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-foreground">{SUBASTA_SECTION_LABEL}</h2>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            Manual
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Google no comparte estos datos por API. Se copian de Estadísticas de subasta en Google Ads.
        </p>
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
            className="min-h-[160px] font-mono text-xs leading-relaxed"
          />
        </>
      ) : (
        <>
          <div>
            <span className={LABEL_CLASS}>Métricas</span>
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <PercentInput
                  id="subasta-search-share"
                  value={doc.searchShare}
                  readOnly={readOnly}
                  label="Porcentaje de búsquedas con anuncio"
                  onChange={(v) => update({ searchShare: v })}
                />
                <span className="text-sm text-muted-foreground">
                  {SEARCH_SHARE_PREFIX} {clientName}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <PercentInput
                  id="subasta-top-share"
                  value={doc.topShare}
                  readOnly={readOnly}
                  label="Porcentaje en la parte superior"
                  onChange={(v) => update({ topShare: v })}
                />
                <span className="text-sm text-muted-foreground">{TOP_SHARE_SENTENCE}</span>
              </div>
            </div>
          </div>

          <div>
            <span className={LABEL_CLASS}>Competidores · cuota de impresiones</span>
            <div className="space-y-2">
              {competitors.map((c, index) => {
                const id = `subasta-competitor-${index}`
                return (
                  <div key={id} className="flex items-center gap-2">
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
                        <LuTrash2 />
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
                  onClick={() => update({ competitors: [...competitors, { name: '', share: '' }] })}
                >
                  <LuPlus /> Agregar competidor
                </Button>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="subasta-note" className={LABEL_CLASS}>
              Nota
            </label>
            <Textarea
              id="subasta-note"
              value={doc.note}
              readOnly={readOnly}
              rows={2}
              maxLength={1000}
              placeholder="Ej: Empresa López y Totaline aparecen con menos del 10% de cuota cada uno."
              onChange={(e) => update({ note: e.target.value })}
              className="min-h-[64px] leading-relaxed"
            />
          </div>
        </>
      )}

      <p className="text-xs text-muted-foreground">
        Se guarda solo. Si dejás todo vacío, la sección no sale en el reporte.
      </p>
    </section>
  )
}
