'use server'

import { revalidatePath } from 'next/cache'
import { requireReportsAccess } from '@/lib/reportes/auth'
import { postToN8nForJson } from '@/lib/reportes/dispatch'
import { hasPrimaryConversion, parseConversionConfig, type GoogleConversionAction } from '@/lib/paid-media/conversions'
import type { ConversionActionResultsConfig } from '@/lib/reportes/types'

// Google conversion actions for the account sheet (S5) and the Reportes
// "no primary conversion" modal (S3). The listing goes through an n8n webhook
// that holds the Google Ads credentials; the shared secret never leaves the
// server. Same role gate as the report actions (admin_global, paid_media).

export type GoogleConversionsErrorCode = 'not_configured' | 'google_error' | 'invalid_account' | 'unauthorized' | 'network'

export type ListGoogleConversionsResult =
  | {
      ok: true
      actions: GoogleConversionAction[]
      /** What the account has saved today; the Clientes list does not load it. */
      current: ConversionActionResultsConfig | null
    }
  | { ok: false; code: GoogleConversionsErrorCode; message: string }

export type SaveGoogleConversionsResult =
  | { ok: true }
  | { ok: false; code: 'unauthorized' | 'invalid_account' | 'invalid_value' | 'db_error'; message: string }

const CONVERSIONS_URL_ENV = 'N8N_REPORTES_GOOGLE_CONVERSIONS_WEBHOOK_URL'

function fail(code: GoogleConversionsErrorCode, message: string): ListGoogleConversionsResult {
  return { ok: false, code, message }
}

function parseActions(body: unknown): GoogleConversionAction[] | null {
  if (!body || typeof body !== 'object') return null
  const list = (body as { actions?: unknown }).actions
  if (!Array.isArray(list)) return null
  const actions: GoogleConversionAction[] = []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const a = item as Record<string, unknown>
    if (typeof a.resourceName !== 'string' || typeof a.name !== 'string') continue
    actions.push({
      resourceName: a.resourceName,
      name: a.name,
      category: typeof a.category === 'string' ? a.category : 'DEFAULT',
      primaryForGoal: a.primaryForGoal === true,
    })
  }
  return actions
}

export async function listGoogleConversionsAction(accountId: string): Promise<ListGoogleConversionsResult> {
  if (typeof accountId !== 'string' || !/^[0-9]{10}$/.test(accountId)) {
    return fail('invalid_account', 'La cuenta no es una cuenta de Google válida.')
  }

  const access = await requireReportsAccess()
  if (!access.ok) return fail('unauthorized', 'No tenés permisos para ver las conversiones.')

  const { data: account, error } = await access.supabase
    .from('ad_accounts')
    .select('id, platform, results_config')
    .eq('id', accountId)
    .is('deleted_at', null)
    .maybeSingle()

  if (error) {
    console.error('[google-conversions] account query error:', error)
    return fail('network', 'No se pudo leer la cuenta. Probá de nuevo.')
  }
  if (!account || account.platform !== 'google') {
    return fail('invalid_account', 'La cuenta no existe o no es de Google.')
  }

  const current = hasPrimaryConversion(account.results_config)
    ? (account.results_config as ConversionActionResultsConfig)
    : null

  // Fails closed: without the URL nothing is sent (the secret check lives in
  // `postToN8nForJson`).
  const url = process.env[CONVERSIONS_URL_ENV]
  if (!url) {
    console.error(`[google-conversions] ${CONVERSIONS_URL_ENV} is not set`)
    return fail('not_configured', 'La lista de conversiones de Google todavía no está configurada.')
  }

  const res = await postToN8nForJson(url, { accountId })
  if (res.ok === false) {
    return res.reason === 'not_configured'
      ? fail('not_configured', 'La lista de conversiones de Google todavía no está configurada.')
      : fail('network', 'No se pudo conectar con Google Ads. Probá de nuevo.')
  }

  if (res.status === 400) return fail('invalid_account', 'Google no reconoce el ID de esta cuenta.')
  if (res.status === 401) {
    console.error('[google-conversions] n8n rejected the webhook secret')
    return fail('not_configured', 'La lista de conversiones de Google todavía no está configurada.')
  }
  if (res.status < 200 || res.status >= 300) {
    console.error('[google-conversions] n8n answered', res.status)
    return fail('google_error', 'Google Ads no devolvió las conversiones de esta cuenta.')
  }

  const actions = parseActions(res.body)
  if (!actions) return fail('google_error', 'Google Ads devolvió una respuesta que no se entiende.')

  return { ok: true, actions, current }
}

/**
 * Writes only `results_config` of one Google account (the Reportes modal's
 * "Guardar y generar"). The account sheet saves it together with the rest of
 * the form through `updateAccountAction`; both validate with
 * `parseConversionConfig`. Goes through the RLS user client.
 */
export async function saveGoogleConversionsAction(
  accountId: string,
  config: ConversionActionResultsConfig | null,
): Promise<SaveGoogleConversionsResult> {
  if (typeof accountId !== 'string' || !/^[0-9]{10}$/.test(accountId)) {
    return { ok: false, code: 'invalid_account', message: 'La cuenta no es una cuenta de Google válida.' }
  }

  let value: ConversionActionResultsConfig | null = null
  if (config !== null) {
    const parsed = parseConversionConfig(config, accountId)
    if (!parsed.ok) return { ok: false, code: 'invalid_value', message: 'La conversión elegida no es válida.' }
    value = parsed.value
  }

  const access = await requireReportsAccess()
  if (!access.ok) return { ok: false, code: 'unauthorized', message: 'No tenés permisos para guardar conversiones.' }

  const { data, error } = await access.supabase
    .from('ad_accounts')
    .update({ results_config: value })
    .eq('id', accountId)
    .eq('platform', 'google')
    .is('deleted_at', null)
    .select('id')

  if (error) {
    console.error('[google-conversions] save error:', error)
    if (error.code === '23514') {
      return { ok: false, code: 'invalid_value', message: 'La base todavía no acepta este formato de conversiones.' }
    }
    if (error.code === '42501') {
      return { ok: false, code: 'unauthorized', message: 'No tenés permisos para guardar conversiones.' }
    }
    return { ok: false, code: 'db_error', message: 'No se pudo guardar la conversión. Probá de nuevo.' }
  }
  if (!data || data.length === 0) {
    return { ok: false, code: 'invalid_account', message: 'La cuenta no existe o no es de Google.' }
  }

  revalidatePath('/dashboard/reportes')
  revalidatePath('/dashboard/paid-media/clientes')
  return { ok: true }
}
