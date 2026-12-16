// Orders already sent, as "Mis pedidos" shows them.

import type { Movement } from './order'
import type { Platform } from './options'

export type OrderStatus = 'pendiente' | 'pagado' | 'cargado' | 'cancelado'

/** Label and color of each state, in the order they happen. */
export const ORDER_STATUS: Record<OrderStatus, { label: string; token: string }> = {
  pendiente: { label: 'Pendiente', token: 'var(--status-pending)' },
  pagado: { label: 'Pagado', token: 'var(--status-draft)' },
  cargado: { label: 'Cargado', token: 'var(--status-done)' },
  cancelado: { label: 'Cancelado', token: 'var(--status-error)' },
}

export const ORDER_STATUSES = Object.keys(ORDER_STATUS) as OrderStatus[]

export function isOrderStatus(value: unknown): value is OrderStatus {
  return ORDER_STATUSES.includes(value as OrderStatus)
}

export interface SentOrderItem extends Movement {
  id: string
  /** Account of the line; on an alta, the one to create. */
  accountName: string
  platform: Platform
  /** Traspaso only. */
  destinationName: string | null
  billingName: string
  detail: string | null
  removeBusinessManager: boolean
}

export interface SentOrder {
  id: string
  status: OrderStatus
  sentAt: string
  notes: string | null
  items: SentOrderItem[]
}

/** The unfinished order shown while loading a new one. */
export interface OrderInProgress {
  sentAt: string
  status: OrderStatus
}
