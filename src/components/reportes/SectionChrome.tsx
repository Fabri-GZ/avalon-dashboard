import type { ReactNode } from 'react'
import { LuPencil } from 'react-icons/lu'

// Shared chrome of the draft editor sections: the number column and the status chips.

const CHIP = 'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold'

export function IaChip() {
  return <span className={`${CHIP} bg-accent text-violet-700 dark:text-violet-300`}>IA</span>
}

export function EditedChip() {
  return (
    <span className={`${CHIP} bg-orange-100 text-orange-800 dark:bg-orange-400/15 dark:text-orange-300`}>Editado</span>
  )
}

export function ManualChip() {
  return (
    <span className={`${CHIP} bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300`}>
      <LuPencil className="size-3" aria-hidden /> Manual
    </span>
  )
}

/** A section with its position ("01") in a left column; without a number it spans the full width. */
export function NumberedSection({ number, children }: { number?: string; children: ReactNode }) {
  if (!number) return <section>{children}</section>
  return (
    <section className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2 sm:grid-cols-[3.5rem_minmax(0,1fr)]">
      <span aria-hidden className="pt-1.5 font-unbounded text-[13px] text-muted-foreground/80">
        {number}
      </span>
      {children}
    </section>
  )
}
