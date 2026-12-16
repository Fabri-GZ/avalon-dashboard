import { cn } from '@/lib/utils'

/**
 * Size and background of the order form inputs, on top of `INPUT_CLASS`. The
 * scroll margin keeps a field reached with Tab above the fixed bottom bar. On
 * phones the text is 16px: below that, iOS zooms in when the field is focused.
 */
export const FIELD_CLASS =
  'h-12 scroll-mb-32 rounded-[10px] bg-input px-3.5 text-[15px] font-medium max-sm:text-base placeholder:text-muted-foreground dark:bg-secondary/70'

export const FIELD_LABEL_CLASS = 'mb-2 block text-xs font-medium text-muted-foreground'

interface Props {
  id: string
  label: string
  error?: string
  className?: string
  children: React.ReactNode
}

/** Label, control and error. The control gets `id` and points to `errorId(id)`. */
export function Field({ id, label, error, className, children }: Props) {
  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={id} className={FIELD_LABEL_CLASS}>
        {label}
      </label>
      {children}
      {error && (
        <p id={errorId(id)} className="mt-1.5 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

export const errorId = (id: string) => `${id}-error`

/** ARIA and border of a control with an error. */
export function errorProps(id: string, error?: string) {
  return error ? { 'aria-invalid': true, 'aria-describedby': errorId(id) } : {}
}
