import type { ConversionActionResultsConfig } from '@/lib/reportes/types'

// A Google Ads conversion action as the n8n listing webhook returns it.
// `category` is the Google enum (CONTACT, SUBMIT_LEAD_FORM, PURCHASE, ...).
export interface GoogleConversionAction {
  resourceName: string
  name: string
  category: string
  primaryForGoal: boolean
}

export const MAX_SECONDARY_CONVERSIONS = 3
export const MAX_CONVERSION_LABEL_LENGTH = 80

// Report wording per Google category: what the client reads in the report.
const CATEGORY_REPORT_LABEL: Record<string, string> = {
  CONTACT: 'Contactos',
  SUBMIT_LEAD_FORM: 'Formularios enviados',
  PHONE_CALL_LEAD: 'Llamadas',
  PURCHASE: 'Compras',
  PAGE_VIEW: 'Visitas a la página',
  SIGNUP: 'Registros',
  BOOK_APPOINTMENT: 'Turnos reservados',
  REQUEST_QUOTE: 'Pedidos de presupuesto',
  GET_DIRECTIONS: 'Pedidos de cómo llegar',
  OUTBOUND_CLICK: 'Clics salientes',
  ADD_TO_CART: 'Agregados al carrito',
  BEGIN_CHECKOUT: 'Inicios de compra',
  DOWNLOAD: 'Descargas',
}

// Short category name for the dropdown's second line.
const CATEGORY_NAME: Record<string, string> = {
  CONTACT: 'Contacto',
  SUBMIT_LEAD_FORM: 'Formulario',
  PHONE_CALL_LEAD: 'Llamada',
  PURCHASE: 'Compra',
  PAGE_VIEW: 'Vista de página',
  SIGNUP: 'Registro',
  BOOK_APPOINTMENT: 'Turno',
  REQUEST_QUOTE: 'Presupuesto',
  GET_DIRECTIONS: 'Cómo llegar',
  OUTBOUND_CLICK: 'Clic saliente',
  ADD_TO_CART: 'Carrito',
  BEGIN_CHECKOUT: 'Inicio de compra',
  DOWNLOAD: 'Descarga',
  DEFAULT: 'Otra',
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function conversionCategoryName(category: string): string {
  return CATEGORY_NAME[category] ?? 'Otra'
}

/**
 * Suggested report name for a conversion action. The action's own name wins
 * when it says what it is (agencies name them "Boton Whatsapp", "Llamada desde
 * anuncio"), then the Google category, then the name itself with its first
 * letter uppercased. Pure: used by the account sheet and the Reportes modal.
 */
export function defaultConversionLabel(action: Pick<GoogleConversionAction, 'name' | 'category'>): string {
  const name = fold(action.name)
  if (name.includes('whatsapp')) {
    return name.includes('producto') ? 'Consultas por WhatsApp desde producto' : 'Consultas por WhatsApp'
  }
  if (name.includes('llamada')) return 'Llamadas desde anuncios'
  if (name.includes('formulario')) return 'Formularios enviados'
  if (name.includes('mail')) return 'Clics en el mail'

  const byCategory = CATEGORY_REPORT_LABEL[action.category]
  if (byCategory) return byCategory

  const trimmed = action.name.trim()
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
}

const RESOURCE_NAME = /^customers\/([0-9]+)\/conversionActions\/[0-9]+$/

/**
 * Server-side validation of a Google `results_config` before it is written.
 * Rebuilds the object from the allowed keys only, so nothing extra reaches the
 * DB. Every indicator must be a conversion action of this same account, and
 * each one shown in the report needs its label (1 to 80 characters).
 */
export function parseConversionConfig(
  raw: unknown,
  accountId: string,
): { ok: true; value: ConversionActionResultsConfig } | { ok: false } {
  if (!raw || typeof raw !== 'object') return { ok: false }
  const input = raw as Record<string, unknown>
  if (input.mode !== 'conversion_action') return { ok: false }

  const ofAccount = (v: unknown): v is string =>
    typeof v === 'string' && RESOURCE_NAME.exec(v)?.[1] === accountId

  const primary = input.primaryIndicator
  if (!ofAccount(primary)) return { ok: false }

  const secondaries = input.secondaryIndicators ?? []
  if (!Array.isArray(secondaries) || secondaries.length > MAX_SECONDARY_CONVERSIONS) return { ok: false }
  if (!secondaries.every(ofAccount)) return { ok: false }
  if (new Set(secondaries).size !== secondaries.length || secondaries.includes(primary)) return { ok: false }

  const rawLabels = input.labels
  if (!rawLabels || typeof rawLabels !== 'object' || Array.isArray(rawLabels)) return { ok: false }
  const labels: Record<string, string> = {}
  for (const key of [primary, ...secondaries]) {
    const label = (rawLabels as Record<string, unknown>)[key]
    if (typeof label !== 'string') return { ok: false }
    const clean = label.trim()
    if (!clean || clean.length > MAX_CONVERSION_LABEL_LENGTH) return { ok: false }
    labels[key] = clean
  }

  return { ok: true, value: { mode: 'conversion_action', primaryIndicator: primary, secondaryIndicators: secondaries, labels } }
}

/** True when a stored `results_config` already names a Google primary conversion. */
export function hasPrimaryConversion(config: unknown): boolean {
  if (!config || typeof config !== 'object') return false
  const c = config as Record<string, unknown>
  return c.mode === 'conversion_action' && typeof c.primaryIndicator === 'string' && c.primaryIndicator !== ''
}
