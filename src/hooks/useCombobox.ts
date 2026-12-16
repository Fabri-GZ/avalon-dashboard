import { useEffect, useRef, useState } from 'react'

interface Options {
  id?: string
  /** How many options the arrow keys can reach. */
  count: number
  /** Identifies the current options: when it changes, the highlight is dropped. */
  optionsKey: string
  onCommit: (index: number) => void
}

/**
 * Open state, keyboard navigation and ARIA wiring of a text input with a
 * suggestion list. The component keeps its own text, filtering and markup.
 *
 * Nothing is highlighted at first (-1), so the input behaves as a plain text
 * field and Enter still submits the form. Only the navigation keys are
 * intercepted: typing, deleting and pasting always work with the list open.
 */
export function useCombobox({ id, count, optionsKey, onCommit }: Options) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = `${id ?? 'combobox'}-listbox`

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  // Option 2 of the previous list is not option 2 of this one.
  const [prevOptionsKey, setPrevOptionsKey] = useState(optionsKey)
  if (optionsKey !== prevOptionsKey) {
    setPrevOptionsKey(optionsKey)
    setActiveIndex(-1)
  }

  useEffect(() => {
    if (activeIndex < 0) return
    document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, listId])

  function close() {
    setOpen(false)
    setActiveIndex(-1)
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      close()
      return
    }

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!open) {
        setOpen(true)
        return
      }
      if (count === 0) return
      // Without this the arrow also moves the caret to one end of the text.
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      // Down starts at the first option, up at the last; both wrap around.
      setActiveIndex((i) => (i === -1 ? (step === 1 ? 0 : count - 1) : (i + step + count) % count))
      return
    }

    if (e.key === 'Enter' && activeIndex >= 0) {
      // Without this, Enter submits the form instead of picking the option.
      e.preventDefault()
      onCommit(activeIndex)
    }
  }

  return {
    open,
    setOpen,
    close,
    activeIndex,
    rootRef,
    listId,
    getInputProps: (listOpen: boolean) => ({
      id,
      onFocus: () => setOpen(true),
      onKeyDown,
      autoComplete: 'off',
      role: 'combobox',
      'aria-expanded': listOpen,
      'aria-controls': listId,
      'aria-autocomplete': 'list' as const,
      'aria-activedescendant': activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined,
    }),
    getOptionProps: (index: number) => ({
      id: `${listId}-${index}`,
      type: 'button' as const,
      // Keyboard and mouse share one highlight.
      onMouseEnter: () => setActiveIndex(index),
    }),
  }
}
