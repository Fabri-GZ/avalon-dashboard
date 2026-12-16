import { LuChevronDown as ChevronDown } from 'react-icons/lu'
import { StatusChip } from '@/components/ui/status-chip'
import { formatAmountWithSymbol, formatOrderDate } from '@/lib/linea-credito/format'
import { orderTotals } from '@/lib/linea-credito/order'
import { ORDER_STATUS, type SentOrder } from '@/lib/linea-credito/orders'
import { cn } from '@/lib/utils'
import { OrderDetail } from './OrderDetail'

/** Columns shared by the header and the rows. */
export const ORDER_ROW_GRID =
  'lg:grid-cols-[130px_64px_minmax(0,1.4fr)_minmax(0,1fr)_120px_20px] lg:items-center lg:gap-4'

const VISIBLE_ACCOUNTS = 2

interface Props {
  order: SentOrder
  open: boolean
  onToggle: () => void
}

/** One order; it opens its detail in place. */
export function OrderRow({ order, open, onToggle }: Props) {
  const status = ORDER_STATUS[order.status]
  const detailId = `order-${order.id}`
  const accounts = [...new Set(order.items.map((i) => i.accountName))]
  // The column is "A cargar". An order without loads says what it moves instead.
  const [toLoad, ...others] = orderTotals(order.items)
  const amounts =
    toLoad.amounts.length > 0
      ? toLoad.amounts.map((a) => ({ ...a, prefix: '' }))
      : others.flatMap(({ label, amounts }) => amounts.map((a) => ({ ...a, prefix: `${label} ` })))

  return (
    <li className={cn(open && 'bg-secondary/40')}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailId}
        onClick={onToggle}
        className={cn(
          ORDER_ROW_GRID,
          // On a phone: date and status on top, then accounts and amounts.
          'grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto_20px] items-center gap-x-3 gap-y-1.5 px-4 py-4 text-left text-sm outline-none transition-colors duration-150 ease-in hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/30 lg:px-5',
        )}
      >
        <span className="font-semibold tabular-nums">{formatOrderDate(order.sentAt)}</span>
        <span className="hidden tabular-nums lg:block">{order.items.length}</span>
        <span className="truncate text-foreground/80 max-lg:order-1 max-lg:col-span-3">
          {accounts.slice(0, VISIBLE_ACCOUNTS).join(', ')}
          {accounts.length > VISIBLE_ACCOUNTS && (
            <span className="text-muted-foreground"> +{accounts.length - VISIBLE_ACCOUNTS}</span>
          )}
        </span>
        <span className="flex flex-wrap gap-x-3 tabular-nums max-lg:order-2 max-lg:col-span-3">
          {amounts.map(({ prefix, currency, amount }) => (
            <span key={prefix + currency}>
              <span className="text-muted-foreground">{prefix}</span>
              {formatAmountWithSymbol(amount, currency)}{' '}
              <span className="text-xs text-muted-foreground">{currency}</span>
            </span>
          ))}
        </span>
        <span>
          <StatusChip label={status.label} token={status.token} />
        </span>
        <ChevronDown
          aria-hidden
          className={cn('size-4 text-muted-foreground transition-transform duration-150', open && 'rotate-180')}
        />
      </button>
      {open && <OrderDetail id={detailId} order={order} />}
    </li>
  )
}
