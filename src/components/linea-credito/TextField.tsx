import { INPUT_CLASS } from '@/components/ui/form-styles'
import { cn } from '@/lib/utils'
import { Field, FIELD_CLASS, errorProps } from './Field'

interface Props extends Omit<React.ComponentProps<'input'>, 'onChange' | 'id' | 'value'> {
  id: string
  label: string
  value: string
  onValueChange: (value: string) => void
  error?: string
  /** Classes of the whole field; `className` goes to the input. */
  fieldClassName?: string
}

export function TextField({ id, label, value, onValueChange, error, className, fieldClassName, ...props }: Props) {
  return (
    <Field id={id} label={label} error={error} className={fieldClassName}>
      <input
        {...props}
        id={id}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        autoComplete="off"
        {...errorProps(id, error)}
        className={cn(INPUT_CLASS, FIELD_CLASS, error && 'border-destructive', className)}
      />
    </Field>
  )
}
