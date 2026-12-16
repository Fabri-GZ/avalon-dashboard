import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import type { Option } from '@/lib/linea-credito/options'
import { Field, FIELD_CLASS, errorProps } from './Field'

interface Props {
  id: string
  label: string
  value: string
  onValueChange: (value: string) => void
  /** Groups without a label render as a flat list. */
  groups: { label?: string; options: Option[] }[]
  /** Text of the chosen option. Defaults to its label. */
  valueLabel?: string
  placeholder?: string
  disabled?: boolean
  error?: string
}

/** Form select with the look of `PlatformSwitch`. */
export function SelectField({
  id,
  label,
  value,
  onValueChange,
  groups,
  valueLabel,
  placeholder,
  disabled,
  error,
}: Props) {
  const selected = groups.flatMap((g) => g.options).find((o) => o.value === value)

  return (
    <Field id={id} label={label} error={error}>
      <Select value={value} onValueChange={onValueChange} disabled={disabled}>
        <SelectTrigger
          id={id}
          {...errorProps(id, error)}
          className={cn(
            'w-full cursor-pointer border-border shadow-none transition-colors duration-150 ease-in data-[size=default]:h-12',
            FIELD_CLASS,
            'disabled:opacity-70 *:data-[slot=select-value]:block *:data-[slot=select-value]:truncate',
            'hover:bg-primary/5 focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/30 data-[state=open]:bg-primary/5 dark:bg-secondary/70 dark:hover:bg-primary/10 dark:data-[state=open]:bg-primary/10',
            '[&>svg]:transition-transform [&>svg]:duration-150 data-[state=open]:[&>svg]:rotate-180',
            error && 'border-destructive',
          )}
        >
          {/* Never undefined: Radix would render the option text here too, and
              React rejects both when a value is set from outside. */}
          <SelectValue placeholder={placeholder}>{valueLabel ?? selected?.label ?? null}</SelectValue>
        </SelectTrigger>
        <SelectContent position="popper" align="start" className="max-h-[300px] border-border">
          {groups.map((group, i) => (
            <SelectGroup key={group.label ?? i}>
              {group.label && (
                <SelectLabel className="text-[11px] font-semibold uppercase tracking-wide">{group.label}</SelectLabel>
              )}
              {group.options.map((option) => (
                <SelectItem
                  key={option.value}
                  value={option.value}
                  className="cursor-pointer rounded-md py-2 text-[13px] font-medium transition-colors duration-150 ease-in focus:bg-primary/5 focus:text-foreground data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground"
                >
                  {option.label}
                  {option.hint && <span className="text-xs tabular-nums text-muted-foreground">{option.hint}</span>}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}
