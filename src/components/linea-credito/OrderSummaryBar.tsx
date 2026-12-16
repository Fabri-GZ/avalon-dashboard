import { Button } from '@/components/ui/button'
import { formatAmountWithSymbol } from '@/lib/linea-credito/format'
import type { OrderTotal } from '@/lib/linea-credito/order'

interface Props {
  lineCount: number
  totals: OrderTotal[]
  /** Lines with errors, once the user tried to continue. */
  linesWithErrors: number
  reviewing: boolean
  sending: boolean
  onBack: () => void
  onContinue: () => void
}

/** Fixed footer of the form: what moves in the order and the next step. */
export function OrderSummaryBar({
  lineCount,
  totals,
  linesWithErrors,
  reviewing,
  sending,
  onBack,
  onContinue,
}: Props) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border bg-card px-4 py-4 lg:-mx-12 lg:px-12">
      <span className="text-sm text-muted-foreground">{lineCount === 1 ? '1 cuenta' : `${lineCount} cuentas`}</span>
      <dl aria-label="Totales del pedido" className="flex gap-x-6 gap-y-1 max-sm:w-full max-sm:flex-col sm:divide-x sm:divide-border">
        {totals.map(({ label, amounts }) => (
          <div key={label} className="max-sm:flex max-sm:items-baseline max-sm:justify-between max-sm:gap-4 sm:pr-6 sm:last:pr-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="flex flex-wrap gap-x-4 text-base font-semibold tabular-nums max-sm:justify-end">
              {(amounts.length > 0 ? amounts : [{ currency: 'ARS', amount: 0 }]).map(({ currency, amount }) => (
                <span key={currency}>
                  {formatAmountWithSymbol(amount, currency)}{' '}
                  <span className="text-xs font-medium text-muted-foreground">{currency}</span>
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <span role="status" className="text-[13px] text-destructive empty:hidden">
        {linesWithErrors > 0 &&
          (linesWithErrors === 1 ? '1 cuenta para corregir' : `${linesWithErrors} cuentas para corregir`)}
      </span>
      <div className="ml-auto flex gap-3 max-sm:w-full">
        {reviewing && (
          <Button
            type="button"
            variant="outline"
            className="h-12 rounded-lg border-border px-[18px] text-[13px] max-sm:flex-1"
            disabled={sending}
            onClick={onBack}
          >
            Volver a editar
          </Button>
        )}
        <Button
          type="button"
          className="h-12 rounded-xl px-6 font-semibold max-sm:flex-1"
          disabled={sending}
          onClick={onContinue}
        >
          {!reviewing ? 'Revisar y enviar' : sending ? 'Enviando…' : 'Enviar pedido'}
        </Button>
      </div>
    </div>
  )
}
