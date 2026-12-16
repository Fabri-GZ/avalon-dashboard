import { LuX as X } from 'react-icons/lu'
import { CheckBox } from '@/components/ui/check-box'
import { FormattedInput } from '@/components/ui/formatted-input'
import { cn } from '@/lib/utils'
import { formatAmountInput, parseAmountInput } from '@/lib/linea-credito/format'
import { OPERATIONS, type Operation } from '@/lib/linea-credito/options'
import {
  findAccount,
  lineCurrency,
  toBillingDraft,
  type LineErrors,
  type OrderCatalog,
  type OrderLine,
} from '@/lib/linea-credito/order'
import { AccountField } from './AccountField'
import { BillingFields } from './BillingFields'
import { Field, FIELD_CLASS, errorProps } from './Field'
import { NewAccountFields } from './NewAccountFields'
import { SelectField } from './SelectField'
import { TextField } from './TextField'

const AMOUNT_LABEL: Record<Operation, string> = {
  carga: 'Monto a cargar',
  alta_y_carga: 'Monto a cargar',
  quita_saldo: 'Monto a quitar',
  traspaso: 'Monto a traspasar',
}

interface Props {
  /** Position in the order, from 1. */
  number: number
  line: OrderLine
  catalog: OrderCatalog
  errors: LineErrors
  focused: boolean
  onFocus: () => void
  onChange: (changes: Partial<OrderLine>) => void
  /** Absent when it is the only line. */
  onRemove?: () => void
}

/** One account of the order: operation, account, amount and billing. */
export function OrderLineCard({ number, line, catalog, errors, focused, onFocus, onChange, onRemove }: Props) {
  const id = `line-${line.key}`
  const account = findAccount(catalog, line.accountId)
  const destination = findAccount(catalog, line.destinationId)
  const isTransfer = line.operation === 'traspaso'
  const currency = lineCurrency(catalog, line)

  function selectAccount(accountId: string | null) {
    const next = findAccount(catalog, accountId)
    const billing = catalog.billingEntities.find((b) => b.id === next?.defaultBillingEntityId)
    onChange({
      accountId,
      // The destination depends on the currency of the source account.
      destinationId: null,
      ...(billing && !line.billing.legalName && { billing: toBillingDraft(billing) }),
    })
  }

  const changeOperation = (operation: Operation) => onChange({ operation, destinationId: null })

  // Goes to the first field of the new account, which takes the place of the search.
  function createAccount() {
    changeOperation('alta_y_carga')
    requestAnimationFrame(() => document.getElementById(`${id}-name`)?.focus())
  }

  const missingAccountHint = (
    <>
      ¿No está tu cuenta? Elegí{' '}
      <button
        type="button"
        onClick={createAccount}
        className="cursor-pointer rounded-sm font-medium text-primary-text underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/30"
      >
        &quot;Alta y carga&quot;
      </button>
    </>
  )

  return (
    <section
      aria-label={`Cuenta ${number}`}
      onFocus={onFocus}
      onMouseDown={onFocus}
      className={cn(
        'flex flex-col gap-[22px] rounded-2xl border bg-card p-4 transition-colors duration-200 sm:p-6',
        focused ? 'border-primary/50' : 'border-border',
      )}
    >
      <div className="flex flex-wrap items-center gap-3.5">
        <span className="font-unbounded text-sm font-bold text-muted-foreground">
          {String(number).padStart(2, '0')}
        </span>
        <div
          role="group"
          aria-label="Operación"
          className="flex flex-wrap gap-0.5 rounded-[10px] border border-border bg-background p-[3px] max-sm:hidden"
        >
          {OPERATIONS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={line.operation === value}
              onClick={() => changeOperation(value)}
              className={cn(
                'cursor-pointer rounded-[7px] px-3 py-[7px] text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/30',
                line.operation === value
                  ? 'bg-primary font-semibold text-primary-foreground'
                  : 'font-medium text-muted-foreground hover:text-accent-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Quitar la cuenta ${number}`}
            className="ml-auto flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-primary/30"
          >
            <X className="size-[18px]" />
          </button>
        )}
      </div>

      {/* On a phone the four tabs do not fit in one row. */}
      <div className="sm:hidden">
        <SelectField
          id={`${id}-operation`}
          label="Operación"
          value={line.operation}
          onValueChange={(value) => changeOperation(value as Operation)}
          groups={[{ options: OPERATIONS }]}
        />
      </div>

      {line.operation === 'alta_y_carga' ? (
        <NewAccountFields
          idPrefix={id}
          value={line.newAccount}
          onChange={(changes) => onChange({ newAccount: { ...line.newAccount, ...changes } })}
          errors={errors}
        />
      ) : (
        <div className={cn('grid grid-cols-1 gap-4', isTransfer && 'sm:grid-cols-2')}>
          <AccountField
            id={`${id}-account`}
            label={isTransfer ? 'Desde' : 'Cuenta'}
            accounts={catalog.accounts}
            selected={account}
            onSelect={selectAccount}
            footer={missingAccountHint}
            error={errors.account}
          />
          {isTransfer && (
            <AccountField
              id={`${id}-destination`}
              label="Hacia"
              accounts={catalog.accounts.filter(
                (a) => a.id !== line.accountId && (!account || a.currency === account.currency),
              )}
              selected={destination}
              onSelect={(destinationId) => onChange({ destinationId })}
              footer={account ? `Solo cuentas en ${account.currency}` : missingAccountHint}
              error={errors.destination}
            />
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Field id={`${id}-amount`} label={AMOUNT_LABEL[line.operation]} error={errors.amount}>
          <div className="relative">
            <FormattedInput
              id={`${id}-amount`}
              value={line.amount}
              onValueChange={(amount) => onChange({ amount })}
              format={formatAmountInput}
              parse={parseAmountInput}
              inputMode="decimal"
              placeholder="0"
              {...errorProps(`${id}-amount`, errors.amount)}
              className={cn(FIELD_CLASS, 'pr-14 text-lg font-semibold max-sm:text-lg', errors.amount && 'border-destructive')}
            />
            <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[13px] text-muted-foreground">
              {currency}
            </span>
          </div>
        </Field>
        <TextField
          id={`${id}-detail`}
          label="Detalle (opcional)"
          placeholder="Ej: campaña Hot Sale, arrancar el lunes"
          maxLength={2000}
          value={line.detail}
          onValueChange={(detail) => onChange({ detail })}
        />
      </div>

      {line.operation !== 'alta_y_carga' && account && (
        <label className="-mt-1.5 flex w-fit cursor-pointer items-center gap-2.5 text-sm text-foreground/80">
          <CheckBox
            checked={line.removeBusinessManager}
            onCheckedChange={(removeBusinessManager) => onChange({ removeBusinessManager })}
          />
          Eliminar el BM / BC de esta cuenta
        </label>
      )}

      <BillingFields
        idPrefix={id}
        catalog={catalog}
        value={line.billing}
        onChange={(billing) => onChange({ billing })}
        errors={errors}
      />
    </section>
  )
}
