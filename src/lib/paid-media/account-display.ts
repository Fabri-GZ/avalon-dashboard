import type { AdAccountRow, Platform } from './types'

// Google customer ids are stored as 10 bare digits; people read them as
// 123-456-7890, the way Google Ads shows them. Other ids are shown as stored.
export function formatAccountId(id: string, platform: Platform): string {
  if (platform === 'google' && /^\d{10}$/.test(id)) return `${id.slice(0, 3)}-${id.slice(3, 6)}-${id.slice(6)}`
  return id
}

// Report name of a Google account's primary conversion, or null when the
// account has none (traffic-only report) or is not a Google conversion config.
export function googlePrimaryLabel(account: Pick<AdAccountRow, 'results_config'>): string | null {
  const config = account.results_config
  if (!config || config.mode !== 'conversion_action') return null
  return config.labels?.[config.primaryIndicator] ?? 'Elegida'
}
