import { useState } from 'react'
import { LuPlus, LuX } from 'react-icons/lu'
import { Button } from '@/components/ui/button'

// Grows with the text (field-sizing), so long items stay readable without scrolling.
const ITEM_CLASS =
  'field-sizing-content min-h-9 w-full resize-none rounded-lg border border-border bg-background px-3 py-1.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/15 read-only:opacity-70'

// Same hover tints as IdeasEditor (sidebar pattern / destructive removal).
const HOVER_PRIMARY = 'hover:bg-primary/10 hover:text-primary dark:hover:bg-primary/15'
const HOVER_DESTRUCTIVE =
  'text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/10'

interface Props {
  /** Used for the input ids and the accessible names. */
  idPrefix: string
  label: string
  items: string[]
  onChange: (items: string[]) => void
  readOnly: boolean
}

/** One input per "- item" line of a Google report section; the markup is never shown. */
export function LinesEditor({ idPrefix, label, items, onChange, readOnly }: Props) {
  // Rows from this index on were added in this visit: only they play the entry animation.
  const [addedFrom, setAddedFrom] = useState(Infinity)

  return (
    <div className="space-y-2">
      {items.map((item, index) => {
        const id = `${idPrefix}-${index}`
        return (
          <div key={id} className={`flex items-start gap-2 ${index >= addedFrom ? 'animate-row-in' : ''}`}>
            <span aria-hidden="true" className="mt-[15px] size-1.5 shrink-0 rounded-full bg-primary/60" />
            <label htmlFor={id} className="sr-only">
              {label}, punto {index + 1}
            </label>
            <textarea
              id={id}
              value={item}
              readOnly={readOnly}
              rows={1}
              maxLength={600}
              onChange={(e) => onChange(items.map((x, i) => (i === index ? e.target.value : x)))}
              className={ITEM_CLASS}
            />
            {!readOnly && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Quitar punto ${index + 1} de ${label}`}
                className={`mt-0.5 ${HOVER_DESTRUCTIVE}`}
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
            onChange([...items, ''])
          }}
        >
          <LuPlus /> Agregar punto
        </Button>
      )}
    </div>
  )
}
