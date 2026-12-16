import { createClient } from '@/app/utils/supabase/server'
import { OrdersView } from '@/components/linea-credito/OrdersView'
import { isOrderStatus, type SentOrder } from '@/lib/linea-credito/orders'

const MAX_ORDERS = 200

interface PageProps {
  searchParams: Promise<{ estado?: string | string[] }>
}

// Server Component: the route guard is the middleware (ROUTE_SECTION_MAP →
// LINEA_CREDITO) and RLS limits every query to the rows of the client.
export default async function MisPedidosPage({ searchParams }: PageProps) {
  const [supabase, { estado }] = await Promise.all([createClient(), searchParams])

  const [ordersRes, accountsRes, billingRes] = await Promise.all([
    supabase
      .from('lc_orders')
      .select(
        'id, status, notes, created_at, lc_order_items(id, operation, lc_ad_account_id, destination_lc_ad_account_id, new_account, amount, currency, detail, billing_entity_id, remove_business_manager)',
      )
      .order('created_at', { ascending: false })
      .limit(MAX_ORDERS),
    // Archived ones included: old orders still name them.
    supabase.from('lc_ad_accounts').select('id, name, platform'),
    supabase.from('lc_billing_entities').select('id, legal_name'),
  ])

  // An empty list would tell the client they have no orders: show the error page.
  const error = ordersRes.error ?? accountsRes.error ?? billingRes.error
  if (error) throw new Error(`[linea-credito] ${error.message}`)

  const accounts = new Map((accountsRes.data ?? []).map((a) => [a.id, a]))
  const billingNames = new Map((billingRes.data ?? []).map((b) => [b.id, b.legal_name]))

  const orders: SentOrder[] = (ordersRes.data ?? []).map((order) => ({
    id: order.id,
    status: order.status,
    sentAt: order.created_at,
    notes: order.notes,
    items: order.lc_order_items.map((item) => {
      const account = item.new_account ?? accounts.get(item.lc_ad_account_id)
      return {
        id: item.id,
        operation: item.operation,
        accountName: account?.name ?? '',
        platform: account?.platform ?? 'meta',
        destinationName: accounts.get(item.destination_lc_ad_account_id)?.name ?? null,
        billingName: billingNames.get(item.billing_entity_id) ?? '',
        amount: Number(item.amount),
        currency: item.currency,
        detail: item.detail,
        removeBusinessManager: item.remove_business_manager,
      }
    }),
  }))

  return (
    <OrdersView
      orders={orders}
      initialStatus={isOrderStatus(estado) ? estado : null}
      limitReached={orders.length === MAX_ORDERS}
    />
  )
}
