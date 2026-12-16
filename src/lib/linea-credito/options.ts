// Fixed lists of the Línea de Crédito order form. The values match the CHECK
// constraints of the lc_* tables.

export interface Option<V extends string = string> {
  value: V
  label: string
  /** Secondary text shown next to the label in the list. */
  hint?: string
}

export type Operation = 'carga' | 'quita_saldo' | 'traspaso' | 'alta_y_carga'
export type Platform = 'meta' | 'tiktok'
export type VatCondition = 'responsable_inscripto' | 'monotributista' | 'exento' | 'consumidor_final'

export const OPERATIONS: Option<Operation>[] = [
  { value: 'carga', label: 'Carga' },
  { value: 'quita_saldo', label: 'Quita de saldo' },
  { value: 'traspaso', label: 'Traspaso' },
  { value: 'alta_y_carga', label: 'Alta y carga' },
]

export const OPERATION_LABEL = Object.fromEntries(OPERATIONS.map((o) => [o.value, o.label])) as Record<Operation, string>

export const PLATFORMS: Option<Platform>[] = [
  { value: 'meta', label: 'Meta' },
  { value: 'tiktok', label: 'TikTok' },
]

export const PLATFORM_LABEL = Object.fromEntries(PLATFORMS.map((p) => [p.value, p.label])) as Record<Platform, string>

export const CURRENCIES: Option[] = [
  { value: 'ARS', label: 'ARS', hint: 'Peso argentino' },
  { value: 'USD', label: 'USD', hint: 'Dólar' },
  { value: 'EUR', label: 'EUR', hint: 'Euro' },
]

export const VAT_CONDITIONS: Option<VatCondition>[] = [
  { value: 'responsable_inscripto', label: 'Responsable inscripto' },
  { value: 'monotributista', label: 'Monotributista' },
  { value: 'exento', label: 'Exento' },
  { value: 'consumidor_final', label: 'Consumidor final' },
]

// Provisional: the real list comes from Eros.
export const TIKTOK_CATEGORIES: Option[] = [
  'Indumentaria',
  'Belleza',
  'Alimentos y bebidas',
  'Tecnología',
  'Servicios',
].map((label) => ({ value: label, label }))

export const DEFAULT_TIMEZONE = 'America/Argentina/Buenos_Aires'

// Stored as IANA names. The hint shows both offsets where the clock changes.
export const TIMEZONE_GROUPS: { label: string; options: Option[] }[] = [
  { label: 'Argentina', options: [{ value: DEFAULT_TIMEZONE, label: 'Buenos Aires', hint: 'GMT-3' }] },
  { label: 'Uruguay', options: [{ value: 'America/Montevideo', label: 'Montevideo', hint: 'GMT-3' }] },
  { label: 'Brasil', options: [{ value: 'America/Sao_Paulo', label: 'São Paulo', hint: 'GMT-3' }] },
  { label: 'Chile', options: [{ value: 'America/Santiago', label: 'Santiago', hint: 'GMT-3 / -4' }] },
  {
    label: 'Colombia, Perú y México',
    options: [
      { value: 'America/Bogota', label: 'Bogotá', hint: 'GMT-5' },
      { value: 'America/Lima', label: 'Lima', hint: 'GMT-5' },
      { value: 'America/Mexico_City', label: 'Ciudad de México', hint: 'GMT-6' },
    ],
  },
  {
    label: 'Estados Unidos',
    options: [
      { value: 'America/New_York', label: 'Nueva York · Miami', hint: 'GMT-5 / -4' },
      { value: 'America/Chicago', label: 'Chicago', hint: 'GMT-6 / -5' },
      { value: 'America/Denver', label: 'Denver', hint: 'GMT-7 / -6' },
      { value: 'America/Phoenix', label: 'Phoenix', hint: 'GMT-7' },
      { value: 'America/Los_Angeles', label: 'Los Ángeles', hint: 'GMT-8 / -7' },
    ],
  },
  {
    label: 'España',
    options: [
      { value: 'Europe/Madrid', label: 'Madrid · Barcelona', hint: 'GMT+1 / +2' },
      { value: 'Atlantic/Canary', label: 'Canarias', hint: 'GMT+0 / +1' },
    ],
  },
  { label: 'Emiratos Árabes', options: [{ value: 'Asia/Dubai', label: 'Dubái', hint: 'GMT+4' }] },
]

const TIMEZONES = TIMEZONE_GROUPS.flatMap((g) => g.options)

/** "Buenos Aires (GMT-3)". A zone outside the list shows its IANA name. */
export function timezoneLabel(timezone: string): string {
  const option = TIMEZONES.find((t) => t.value === timezone)
  return option ? `${option.label} (${option.hint})` : timezone
}

/** "GMT-3". A zone outside the list shows its IANA name. */
export function timezoneOffset(timezone: string): string {
  return TIMEZONES.find((t) => t.value === timezone)?.hint ?? timezone
}
