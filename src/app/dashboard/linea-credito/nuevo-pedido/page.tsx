import { createClient } from '@/app/utils/supabase/server'
import { OrderView } from '@/components/linea-credito/OrderView'
import { OPERATIONS } from '@/lib/linea-credito/options'
import type { BillingEntity, LcAccount } from '@/lib/linea-credito/order'

const LOADS_PER_ACCOUNT = 3

// Server Component: the route guard is the middleware (ROUTE_SECTION_MAP →
// LINEA_CREDITO) and RLS limits every query to the rows of the client.
interface PageProps {
  searchParams: Promise<{ operacion?: string | string[] }>
}

export default async function NuevoPedidoPage({ searchParams }: PageProps) {
  const [supabase, { operacion }] = await Promise.all([createClient(), searchParams])
  const initialOperation = OPERATIONS.find((o) => o.value === operacion)?.value ?? 'carga'

  const [accountsRes, billingRes, loadsRes, pendingRes] = await Promise.all([
    supabase
      .from('lc_ad_accounts')
      .select('id, platform, external_account_id, name, business_manager_id, timezone, currency, default_billing_entity_id')
      .is('archived_at', null)
      .order('name'),
    supabase
      .from('lc_billing_entities')
      .select('id, legal_name, cuit, vat_condition')
      .is('archived_at', null)
      .order('legal_name'),
    supabase
      .from('lc_order_items')
      .select('lc_ad_account_id, amount, created_at, lc_orders!inner(status)')
      .eq('operation', 'carga')
      .neq('lc_orders.status', 'cancelado')
      .order('created_at', { ascending: false })
      .limit(500),
    supabase
      .from('lc_orders')
      .select('created_at, status')
      .in('status', ['pendiente', 'pagado'])
      .order('created_at', { ascending: false })
      .limit(1),
  ])

  // An empty list would tell the client they have no accounts: show the error page.
  const error = accountsRes.error ?? billingRes.error ?? loadsRes.error ?? pendingRes.error
  if (error) throw new Error(`[linea-credito] ${error.message}`)

  const [pending] = pendingRes.data ?? []

  const loads = new Map<string, LcAccount['lastLoads']>()
  for (const item of loadsRes.data ?? []) {
    const accountLoads = loads.get(item.lc_ad_account_id) ?? []
    if (accountLoads.length < LOADS_PER_ACCOUNT) {
      loads.set(item.lc_ad_account_id, [...accountLoads, { date: item.created_at, amount: Number(item.amount) }])
    }
  }

  const accounts: LcAccount[] = (accountsRes.data ?? []).map((a) => ({
    id: a.id,
    platform: a.platform,
    externalId: a.external_account_id,
    name: a.name,
    businessManagerId: a.business_manager_id,
    timezone: a.timezone,
    currency: a.currency,
    defaultBillingEntityId: a.default_billing_entity_id,
    lastLoads: loads.get(a.id) ?? [],
  }))
  const billingEntities: BillingEntity[] = (billingRes.data ?? []).map((b) => ({
    id: b.id,
    legalName: b.legal_name,
    cuit: b.cuit,
    vatCondition: b.vat_condition,
  }))

  return (
    <OrderView
      catalog={{ accounts, billingEntities }}
      initialOperation={initialOperation}
      orderInProgress={pending ? { sentAt: pending.created_at, status: pending.status } : null}
    />
  )
}
