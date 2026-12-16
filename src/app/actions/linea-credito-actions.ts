'use server'

import { createClient } from '@/app/utils/supabase/server'
import type { OrderItemInput } from '@/lib/linea-credito/order'

export type SubmitOrderError = 'unavailable' | 'unknown'

interface SubmitOrderResult {
  success: boolean
  /** Set on success. */
  sentAt?: string
  error?: SubmitOrderError
}

/**
 * Sends an order with the session of the client. `lc_submit_order` owns every
 * rule (role, ownership, currency, CUIT) and writes the whole order or nothing.
 */
export async function submitOrderAction(items: OrderItemInput[], notes: string): Promise<SubmitOrderResult> {
  const supabase = await createClient()

  const { data: orderId, error } = await supabase.rpc('lc_submit_order', { p_items: items, p_notes: notes })
  if (error || !orderId) {
    console.error('[linea-credito/submit]', error?.code, error?.message)
    const unavailable = /archived|unknown account|both accounts/.test(error?.message ?? '')
    return { success: false, error: unavailable ? 'unavailable' : 'unknown' }
  }

  // The order is already saved: failing to read its date must not look like an error.
  const { data: order } = await supabase.from('lc_orders').select('created_at').eq('id', orderId).maybeSingle()
  return { success: true, sentAt: order?.created_at ?? new Date().toISOString() }
}
