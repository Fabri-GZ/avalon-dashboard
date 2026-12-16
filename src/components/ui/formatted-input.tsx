'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { INPUT_CLASS } from './form-styles'

interface Props extends Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'ref'> {
  /** Clean value, without separators. */
  value: string
  onValueChange: (value: string) => void
  /** Clean value -> text shown. It may only add separators. */
  format: (value: string) => string
  /** Typed or pasted text -> clean value. */
  parse: (raw: string, pasted: boolean) => string
}

/** Characters that belong to the clean value; the rest are separators. */
const countClean = (text: string) => text.replace(/[^\d,]/g, '').length

/**
 * Input that shows its value with separators ("1.500.000", "30-12345678-9")
 * and keeps the caret next to the same character after reformatting. Without
 * that, the browser sends the caret to the end and the next key lands there.
 */
export function FormattedInput({ value, onValueChange, format, parse, className, ...props }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  // How much of the clean value sits before the caret. A new object per change,
  // so the effect also runs when the clean value did not change.
  const [caret, setCaret] = useState<{ before: number } | null>(null)

  useLayoutEffect(() => {
    const input = ref.current
    if (!caret || !input || document.activeElement !== input) return
    let position = 0
    while (position < input.value.length && countClean(input.value.slice(0, position)) < caret.before) position++
    input.setSelectionRange(position, position)
  }, [caret])

  return (
    <input
      {...props}
      ref={ref}
      value={format(value)}
      autoComplete="off"
      onChange={(e) => {
        const { value: raw, selectionStart } = e.target
        const pasted = (e.nativeEvent as InputEvent).inputType === 'insertFromPaste'
        const next = parse(raw, pasted)
        onValueChange(next)
        // Counted from the right: `parse` may drop characters on the left.
        setCaret({ before: next.length - countClean(raw.slice(selectionStart ?? raw.length)) })
      }}
      className={cn(INPUT_CLASS, 'tabular-nums', className)}
    />
  )
}
