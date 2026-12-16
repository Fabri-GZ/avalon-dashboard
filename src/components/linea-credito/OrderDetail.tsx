import { PlatformLogo } from '@/components/ui/platform-logo'
import { cn } from '@/lib/utils'
import { formatOrderDate } from '@/lib/linea-credito/format'
import { OPERATION_LABEL } from '@/lib/linea-credito/options'
import { formatSignedAmount } from '@/lib/linea-credito/order'
import { ORDER_STATUS, type OrderStatus, type SentOrder } from '@/lib/linea-credito/orders'
import { MovementTitle } from './MovementTitle'

/** Lines, notes and states of an order. */
export function OrderDetail({ id, order }: { id: string; order: SentOrder }) {
  return (
    <div
      id={id}
      role="region"
      aria-label={`Detalle del pedido del ${formatOrderDate(order.sentAt)}`}
      className="flex flex-col gap-6 px-4 pt-1 pb-6 lg:flex-row lg:gap-8 lg:px-5"
    >
      <div className="min-w-0 flex-1">
        <ul className="flex flex-col gap-2">
          {order.items.map((item) => {
            const extra = [item.detail, item.removeBusinessManager && 'eliminar BM'].filter(Boolean).join(' · ')
            return (
              <li
                key={item.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-lg bg-secondary p-3 text-[13px] lg:grid-cols-[110px_minmax(0,1.2fr)_150px_minmax(0,1fr)]"
              >
                <span className="max-lg:col-span-2 max-lg:text-muted-foreground">{OPERATION_LABEL[item.operation]}</span>
                <span className="flex min-w-0 items-center gap-2 font-medium">
                  <PlatformLogo platform={item.platform} />
                  <span className="min-w-0 break-words">
                    <MovementTitle
                      operation={item.operation}
                      accountName={item.accountName}
                      destinationName={item.destinationName}
                    />
                  </span>
                </span>
                <span className="text-right font-semibold tabular-nums">
                  {formatSignedAmount(item)}{' '}
                  <span className="text-xs font-medium text-muted-foreground">{item.currency}</span>
                </span>
                <span className="min-w-0 break-words text-muted-foreground max-lg:col-span-2 lg:pl-2">
                  {item.billingName}
                </span>
                {extra && <span className="col-span-full break-words text-muted-foreground">{extra}</span>}
              </li>
            )
          })}
        </ul>
        {order.notes && (
          <p className="mt-3 whitespace-pre-line break-words text-[13px]">
            <span className="text-muted-foreground">Notas:</span> {order.notes}
          </p>
        )}
      </div>
      <OrderStates order={order} />
    </div>
  )
}

const STEPS: OrderStatus[] = ['pagado', 'cargado']

/**
 * What already happened and what is left. Only the first state has a date: the
 * database does not keep when an order was paid or loaded yet.
 */
function OrderStates({ order }: { order: SentOrder }) {
  const states =
    order.status === 'cancelado'
      ? [{ ...ORDER_STATUS.cancelado, done: true }]
      : STEPS.map((step, i) => ({ ...ORDER_STATUS[step], done: i <= STEPS.indexOf(order.status) }))

  return (
    <ol aria-label="Estados del pedido" className="flex flex-col gap-3.5 text-[13px] lg:w-[220px] lg:shrink-0 lg:pt-1">
      <li className="flex items-center gap-2.5">
        <Dot color="var(--muted-foreground)" />
        <span className="flex-1">Enviado</span>
        <span className="tabular-nums text-muted-foreground">{formatOrderDate(order.sentAt)}</span>
      </li>
      {states.map(({ label, token, done }) => (
        <li key={label} className={cn('flex items-center gap-2.5', !done && 'text-muted-foreground')}>
          <Dot color={done ? token : undefined} />
          <span className="flex-1">{label}</span>
          {!done && <span>pendiente</span>}
        </li>
      ))}
    </ol>
  )
}

/** Filled when it happened, outlined when it did not. */
function Dot({ color }: { color?: string }) {
  return (
    <span
      aria-hidden
      className={cn('size-2 shrink-0 rounded-full', !color && 'border border-muted-foreground')}
      style={{ backgroundColor: color }}
    />
  )
}
