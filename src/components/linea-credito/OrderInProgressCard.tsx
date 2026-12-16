import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { StatusChip } from '@/components/ui/status-chip'
import { useDashboardUI } from '@/contexts/DashboardUIContext'
import { formatOrderDate } from '@/lib/linea-credito/format'
import { ORDER_STATUS, type OrderInProgress } from '@/lib/linea-credito/orders'
import { MY_ORDERS_HREF } from '@/lib/linea-credito/routes'

/** Link to "Mis pedidos" with the latest order still not loaded. */
export function OrderInProgressCard({ order }: { order: OrderInProgress }) {
  const router = useRouter()
  const { confirmLeave } = useDashboardUI()
  const { label, token } = ORDER_STATUS[order.status]

  return (
    <Link
      href={MY_ORDERS_HREF}
      onNavigate={(e) => {
        e.preventDefault()
        confirmLeave(MY_ORDERS_HREF, () => router.push(MY_ORDERS_HREF))
      }}
      className="mt-4 flex items-center gap-3 rounded-2xl border border-border bg-card px-[22px] py-4 outline-none transition-colors hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary/30"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted-foreground">Pedido en curso</span>
        <span className="mt-0.5 block text-sm font-semibold tabular-nums">{formatOrderDate(order.sentAt)}</span>
      </span>
      <StatusChip label={label} token={token} />
    </Link>
  )
}
