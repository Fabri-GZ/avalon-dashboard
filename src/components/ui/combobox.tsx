'use client'

import { useMemo } from 'react'
import { useCombobox } from '@/hooks/useCombobox'
import { cn, foldText } from '@/lib/utils'
import { INPUT_CLASS } from './form-styles'

export interface ComboboxItem {
  id: string
  label: string
  /** Secondary text on the right. It is searchable too. */
  meta?: string
  icon?: React.ReactNode
}

interface Props {
  id: string
  items: ComboboxItem[]
  query: string
  onQueryChange: (query: string) => void
  onSelect: (id: string) => void
  placeholder?: string
  /** Shown when nothing matches. Without it the list just closes. */
  emptyMessage?: string
  /** Hint under the options. */
  footer?: React.ReactNode
  invalid?: boolean
  describedBy?: string
  inputClassName?: string
}

/**
 * Text input with suggestions picked by id, so two options can share a name.
 * The text is controlled by the parent, which decides whether free text counts.
 */
export function Combobox({
  id,
  items,
  query,
  onQueryChange,
  onSelect,
  placeholder,
  emptyMessage,
  footer,
  invalid = false,
  describedBy,
  inputClassName,
}: Props) {
  const matches = useMemo(() => {
    const q = foldText(query)
    return q ? items.filter((i) => foldText(`${i.label} ${i.meta ?? ''}`).includes(q)) : items
  }, [items, query])

  const { open, setOpen, close, activeIndex, rootRef, listId, getInputProps, getOptionProps } = useCombobox({
    id,
    count: matches.length,
    optionsKey: matches.map((m) => m.id).join('|'),
    onCommit: (index) => select(matches[index].id),
  })
  const listOpen = open && (matches.length > 0 || emptyMessage !== undefined)

  function select(itemId: string) {
    onSelect(itemId)
    close()
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close()
      }}
    >
      <input
        {...getInputProps(listOpen)}
        value={query}
        onChange={(e) => {
          onQueryChange(e.target.value)
          setOpen(true)
        }}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cn(INPUT_CLASS, inputClassName, invalid && 'border-destructive')}
      />

      {listOpen && (
        <div
          // Keeps the focus in the input: otherwise the blur closes the list
          // before the click lands (Safari does not focus buttons).
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-30 mt-1 w-full overflow-hidden rounded-lg border border-border bg-card shadow-lg"
        >
          <div id={listId} role="listbox" className="max-h-56 overflow-y-auto p-1.5">
            {matches.map((item, i) => (
              <button
                key={item.id}
                {...getOptionProps(i)}
                role="option"
                tabIndex={-1}
                aria-selected={i === activeIndex}
                onClick={() => select(item.id)}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm',
                  i === activeIndex && 'bg-secondary',
                )}
              >
                {item.icon}
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.meta && (
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{item.meta}</span>
                )}
              </button>
            ))}
            {matches.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">{emptyMessage}</p>}
          </div>
          {footer && (
            <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">{footer}</p>
          )}
        </div>
      )}
    </div>
  )
}
