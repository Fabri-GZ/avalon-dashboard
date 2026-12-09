import { cookies } from 'next/headers'
import { createClient } from '@/app/utils/supabase/server'
import { ReportesView } from '@/components/reportes/ReportesView'
import { PLATFORM_COOKIE, resolvePlatform } from '@/lib/paid-media/platform'
import { hasPrimaryConversion } from '@/lib/paid-media/conversions'
import type { ClientRecipients, Report } from '@/lib/reportes/types'

// Server Component: el guard de ruta lo hace el middleware (ROUTE_SECTION_MAP →
// REPORTES). Acá cargamos las cuentas (picker) y el historial; RLS deja ver
// ad_accounts, reports (con sus renders/deliveries embebidos) y client_paid_media
// al rol paid_media (+ admin).
interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export default async function ReportesPage({ searchParams }: PageProps) {
  const [supabase, params, cookieStore] = await Promise.all([createClient(), searchParams, cookies()])
  // PlatformSwitch: `?platform=` wins, then the `pm_platform` cookie, then
  // Meta. Both are whitelisted to meta/google by `resolvePlatform`.
  const rawPlatform = Array.isArray(params.platform) ? params.platform[0] : params.platform
  const platform = resolvePlatform(rawPlatform, cookieStore.get(PLATFORM_COOKIE)?.value)

  const [accountsRes, historyRes, recipientsRes] = await Promise.all([
    supabase
      .from('ad_accounts')
      .select('id, name, business_name, platform, client_id, client_name, results_config')
      .is('deleted_at', null)
      .order('name'),
    supabase
      .from('reports')
      .select(
        'id, account_id, account_name, period_year, period_month, report_type, version, status, report_url, error, created_at, updated_at, report_renders(id, status, report_url, pdf_url, public_id, created_at, report_deliveries(id, status))',
      )
      .order('created_at', { ascending: false })
      .limit(100),
    // Fixed send recipients (D6): one small query, joined to accounts in memory.
    supabase
      .from('client_paid_media')
      .select('client_id, report_email, report_cc_emails, clients!inner(company_name)')
      .is('deleted_at', null),
  ])

  if (recipientsRes.error) {
    console.error('[reportes] recipients query error:', recipientsRes.error)
  }

  const recipients: Record<string, ClientRecipients> = {}
  for (const row of (recipientsRes.data ?? []) as unknown as {
    client_id: string
    report_email: string | null
    report_cc_emails: string[] | null
    clients: { company_name: string }
  }[]) {
    recipients[row.client_id] = {
      name: row.clients.company_name,
      reportEmail: row.report_email,
      ccEmails: row.report_cc_emails ?? [],
    }
  }

  return (
    <ReportesView
      // Only the boolean reaches the client: Generar asks for a primary
      // conversion on Google accounts without one (S3).
      accounts={(accountsRes.data ?? []).map(({ results_config, ...a }) => ({
        ...a,
        hasPrimaryConversion: hasPrimaryConversion(results_config),
      }))}
      initialHistory={(historyRes.data ?? []) as unknown as Report[]}
      recipients={recipients}
      recipientsError={Boolean(recipientsRes.error)}
      initialPlatform={platform}
    />
  )
}
