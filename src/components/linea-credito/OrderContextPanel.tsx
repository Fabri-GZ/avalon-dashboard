import { Button } from '@/components/ui/button'
import { formatDay, formatMoney } from '@/lib/linea-credito/format'
import { PLATFORM_LABEL, timezoneOffset } from '@/lib/linea-credito/options'
import { findAccount, type OrderCatalog, type OrderLine } from '@/lib/linea-credito/order'
import { PlatformTile } from './PlatformTile'

const NEXT_STEPS = ['Enviás el pedido', 'Te pasamos los datos de pago', 'Cargamos el saldo y te avisamos']

interface Props {
  catalog: OrderCatalog
  /** The focused line; null while reviewing. */
  line: OrderLine | null
  number: number
  onRepeatAmount: (amount: number) => void
}

/** Context of the line being edited: its account, help for an alta, or what comes next. */
export function OrderContextPanel({ catalog, line, number, onRepeatAmount }: Props) {
  if (line?.operation === 'alta_y_carga') {
    return (
      <PanelCard className="gap-3 text-[13px] leading-relaxed">
        <h2 className={TITLE_CLASS}>Cuenta nueva</h2>
        <p>La damos de alta y le cargamos el monto en este mismo pedido.</p>
        <p className="text-muted-foreground">
          Meta pide nombre, divisa y zona horaria. TikTok además pide categoría, mail y web. Si tenés el ID del BM o BC,
          sumalo.
        </p>
        <p className="text-muted-foreground">
          La divisa y la zona horaria no se pueden cambiar después de crear la cuenta.
        </p>
      </PanelCard>
    )
  }

  const account = line ? findAccount(catalog, line.accountId) : undefined
  if (!account) {
    return (
      <PanelCard className="gap-4">
        <h2 className={TITLE_CLASS}>Cómo sigue</h2>
        <ol className="flex flex-col gap-3.5 text-[13px]">
          {NEXT_STEPS.map((step, i) => (
            <li key={step} className="flex items-center gap-3">
              <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-accent text-xs tabular-nums text-primary-text">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </PanelCard>
    )
  }

  const billing = catalog.billingEntities.find((b) => b.id === account.defaultBillingEntityId)
  const details = [
    ['ID', account.externalId],
    ['Divisa', account.currency],
    ['Zona horaria', timezoneOffset(account.timezone)],
    ['BM / BC', account.businessManagerId],
    ['Factura', billing?.legalName],
  ].filter(([, value]) => value)
  const lastLoad = account.lastLoads[0]

  return (
    <PanelCard className="gap-[18px]">
      <p className="text-xs text-muted-foreground">Cuenta {String(number).padStart(2, '0')}</p>
      <div className="flex items-center gap-3">
        <PlatformTile platform={account.platform} />
        <div className="min-w-0">
          <h2 className="font-poppins break-words text-base font-semibold">{account.name}</h2>
          <p className="text-xs text-muted-foreground">{PLATFORM_LABEL[account.platform]}</p>
        </div>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
        {details.map(([term, value]) => (
          <div key={term} className="contents">
            <dt className="text-muted-foreground">{term}</dt>
            <dd className="min-w-0 break-words text-right tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-2.5 border-t border-border pt-4">
        <p className="text-xs text-muted-foreground">Últimas cargas</p>
        {account.lastLoads.map((load, i) => (
          <p key={i} className="flex justify-between text-[13px] tabular-nums">
            <span className="text-muted-foreground">{formatDay(load.date)}</span>
            {formatMoney(load.amount, account.currency)}
          </p>
        ))}
        {lastLoad ? (
          <Button
            type="button"
            variant="outline"
            className="mt-1 h-10 border-border text-[13px] text-primary-text hover:text-primary-text"
            onClick={() => onRepeatAmount(lastLoad.amount)}
          >
            Repetir {formatMoney(lastLoad.amount, account.currency)}
          </Button>
        ) : (
          <p className="text-[13px] text-muted-foreground">Sin cargas todavía</p>
        )}
      </div>
    </PanelCard>
  )
}

const TITLE_CLASS = 'font-poppins text-[15px] font-semibold'

function PanelCard({ className, children }: { className: string; children: React.ReactNode }) {
  return <div className={`flex flex-col rounded-2xl border border-border bg-card p-[22px] ${className}`}>{children}</div>
}
