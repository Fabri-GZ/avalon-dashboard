'use client'

import { useState } from 'react'
import Link from 'next/link'
import { LuPlus as Plus } from 'react-icons/lu'
import { Button } from '@/components/ui/button'
import { NEW_ORDER_HREF } from '@/lib/linea-credito/routes'
import { ORDER_STATUS, ORDER_STATUSES, type OrderStatus, type SentOrder } from '@/lib/linea-credito/orders'
import { replaceSearchParam } from '@/lib/url'
import { cn } from '@/lib/utils'
import { ORDER_ROW_GRID, OrderRow } from './OrderRow'

interface Props {
  orders: SentOrder[]
  /** From `?estado=`; null shows all. */
  initialStatus: OrderStatus | null
  limitReached: boolean
}

/** "Mis pedidos": the orders of the client, filtered by status. */
export function OrdersView({ orders, initialStatus, limitReached }: Props) {
  const [status, setStatus] = useState(initialStatus)
  const [openId, setOpenId] = useState<string | null>(null)
  const visible = status ? orders.filter((o) => o.status === status) : orders

  function filterBy(next: OrderStatus | null) {
    setStatus(next)
    replaceSearchParam('estado', next)
  }

  return (
    <div className="flex flex-col gap-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* On smaller screens the bar of the dashboard already says it. */}
        <h1 className="text-[28px] font-bold tracking-[-0.02em] max-lg:hidden">Mis pedidos</h1>
        <Button asChild className="h-11 rounded-[10px] px-[18px] font-semibold max-sm:w-full">
          <Link href={NEW_ORDER_HREF}>
            <Plus className="size-4" />
            Nuevo pedido
          </Link>
        </Button>
      </div>

      {orders.length === 0 ? (
        <p className="rounded-xl border border-border bg-card px-5 py-12 text-center text-sm text-muted-foreground">
          Todavía no hiciste pedidos. Cuando envíes el primero, vas a ver acá en qué estado está.
        </p>
      ) : (
        <>
          <div role="group" aria-label="Estado" className="flex flex-wrap gap-2">
            {[null, ...ORDER_STATUSES].map((option) => (
              <button
                key={option ?? 'all'}
                type="button"
                aria-pressed={status === option}
                onClick={() => filterBy(option)}
                className={cn(
                  'h-9 cursor-pointer rounded-full border px-3.5 text-[13px] font-medium tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/30',
                  status === option
                    ? 'border-primary bg-accent text-accent-foreground'
                    : 'border-border text-muted-foreground hover:bg-primary/5 hover:text-foreground',
                )}
              >
                {option ? ORDER_STATUS[option].label : 'Todos'} ·{' '}
                {option ? orders.filter((o) => o.status === option).length : orders.length}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div
              aria-hidden
              className={cn(
                ORDER_ROW_GRID,
                'hidden border-b border-border px-5 py-3 text-xs font-medium text-muted-foreground lg:grid',
              )}
            >
              <span>Pedido</span>
              <span>Líneas</span>
              <span>Cuentas</span>
              <span>A cargar</span>
              <span>Estado</span>
            </div>
            {visible.length > 0 ? (
              <ul aria-label="Pedidos" className="divide-y divide-border">
                {visible.map((order) => (
                  <OrderRow
                    key={order.id}
                    order={order}
                    open={order.id === openId}
                    onToggle={() => setOpenId(order.id === openId ? null : order.id)}
                  />
                ))}
              </ul>
            ) : (
              <p className="px-5 py-12 text-center text-sm text-muted-foreground">
                No tenés pedidos en este estado.
              </p>
            )}
          </div>

          {limitReached && (
            <p className="text-xs text-muted-foreground">Ves los últimos {orders.length} pedidos.</p>
          )}
        </>
      )}
    </div>
  )
}
