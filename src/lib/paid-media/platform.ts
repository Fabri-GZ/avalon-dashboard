// Shared Meta/Google platform choice for Reportes and Clientes (PlatformSwitch).
// Pure module: imported by the server pages (to read the cookie on first
// render) and by the client switch (to write it), so it must stay free of
// `next/headers` and of browser globals at module scope.
//
// Precedence on the server: `?platform=` in the URL wins, then the cookie,
// then `meta`. Both inputs are untrusted, so anything outside the whitelist
// means "default", never an empty list.

export type SwitchPlatform = 'meta' | 'google'

export const SWITCH_PLATFORMS: readonly SwitchPlatform[] = ['meta', 'google']

export const DEFAULT_PLATFORM: SwitchPlatform = 'meta'

export const PLATFORM_COOKIE = 'pm_platform'

// Both screens live under `/dashboard`, so one cookie path covers them.
const PLATFORM_COOKIE_PATH = '/dashboard'
const PLATFORM_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

export const SWITCH_PLATFORM_LABEL: Record<SwitchPlatform, string> = {
  meta: 'Meta Ads',
  google: 'Google Ads',
}

export type PlatformCounts = Record<SwitchPlatform, number>

export function isSwitchPlatform(value: unknown): value is SwitchPlatform {
  return typeof value === 'string' && (SWITCH_PLATFORMS as readonly string[]).includes(value)
}

export function resolvePlatform(param: string | null | undefined, cookie: string | null | undefined): SwitchPlatform {
  const fromParam = param?.trim()
  if (isSwitchPlatform(fromParam)) return fromParam
  const fromCookie = cookie?.trim()
  if (isSwitchPlatform(fromCookie)) return fromCookie
  return DEFAULT_PLATFORM
}

/** Value for `document.cookie`; the platform is whitelisted, never raw input. */
export function platformCookie(platform: SwitchPlatform): string {
  return `${PLATFORM_COOKIE}=${platform}; Path=${PLATFORM_COOKIE_PATH}; Max-Age=${PLATFORM_COOKIE_MAX_AGE}; SameSite=Lax`
}

/** Account count per switch platform, over the unfiltered account list. */
export function countByPlatform(accounts: { platform: string }[]): PlatformCounts {
  const counts: PlatformCounts = { meta: 0, google: 0 }
  for (const account of accounts) {
    if (isSwitchPlatform(account.platform)) counts[account.platform] += 1
  }
  return counts
}
