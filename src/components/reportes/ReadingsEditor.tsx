import { useState } from 'react'
import { LuPlus, LuX } from 'react-icons/lu'
import { Button } from '@/components/ui/button'
import type { Reading } from '@/lib/reportes/reading-format'

const FIELD_CLASS =
  'min-h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors duration-200 hover:border-foreground/25 focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/15 read-only:opacity-70'

// Same hover tints as LinesEditor (sidebar pattern / destructive removal).
const HOVER_PRIMARY = 'hover:bg-primary/10 hover:text-primary dark:hover:bg-primary/15'
const HOVER_DESTRUCTIVE =
  'text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/10'

const ROW = 'grid grid-cols-[minmax(84px,130px)_minmax(0,1fr)_2rem] items-start gap-2'

interface Props {
  /** Used for the input ids and the accessible names. */
  idPrefix: string
  /** Singular name of one reading, for labels ("fortaleza"). */
  noun: string
  items: Reading[]
  onChange: (items: Reading[]) => void
  readOnly: boolean
}

/** Google readings: the figure and what it means as two always-editable fields. */
export function ReadingsEditor({ idPrefix, noun, items, onChange, readOnly }: Props) {
  // Rows from this index on were added in this visit: only they play the entry animation.
  const [addedFrom, setAddedFrom] = useState(Infinity)
  const set = (index: number, patch: Partial<Reading>) =>
    onChange(items.map((r, i) => (i === index ? { ...r, ...patch } : r)))

  return (
    <div className="space-y-2">
      <div aria-hidden className={`${ROW} text-xs font-semibold text-foreground/80`}>
        <span className="text-right">Valor</span>
        <span>Lectura</span>
      </div>
      {items.map((r, index) => {
        const id = `${idPrefix}-${index}`
        return (
          <div key={id} className={`${ROW} ${index >= addedFrom ? 'animate-row-in' : ''}`}>
            <input
              id={`${id}-value`}
              value={r.value}
              readOnly={readOnly}
              maxLength={40}
              autoComplete="off"
              placeholder="Valor"
              aria-label={`${noun} ${index + 1}, valor`}
              onChange={(e) => set(index, { value: e.target.value })}
              className={`${FIELD_CLASS} text-right font-unbounded text-[15px] font-bold tabular-nums`}
            />
            <textarea
              id={`${id}-text`}
              value={r.text}
              readOnly={readOnly}
              rows={1}
              maxLength={560}
              placeholder="Qué significa"
              aria-label={`${noun} ${index + 1}, lectura`}
              onChange={(e) => set(index, { text: e.target.value })}
              className={`${FIELD_CLASS} field-sizing-content resize-none leading-relaxed`}
            />
            {!readOnly && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Quitar ${noun} ${index + 1}`}
                className={`mt-1 ${HOVER_DESTRUCTIVE}`}
                onClick={() => onChange(items.filter((_, i) => i !== index))}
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
            setAddedFrom((prev) => Math.min(prev, items.length))
            onChange([...items, { value: '', text: '' }])
          }}
        >
          <LuPlus /> Agregar {noun}
        </Button>
      )}
    </div>
  )
}
