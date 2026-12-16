import { formatThousandsInput } from '@/lib/paid-media/format'

const MAX_INTEGER_DIGITS = 12

/**
 * Typed or pasted text -> "1500,5" (no thousands separators, comma for the
 * decimals). Reading a decimal separator as a thousands one would multiply the
 * amount by 100, so each case has its own rule:
 *
 * - Typed: the dots already in the text are thousands separators. The comma
 *   starts the decimals; without one, a dot just typed at the end does.
 * - Pasted as the whole value: "1.500.000" and "1,500" are whole amounts because
 *   they group by three. In any other case the last separator starts the decimals.
 */
export function parseAmountInput(raw: string, pasted: boolean): string {
  const text = raw.replace(/[^\d.,]/g, '')
  let decimalAt = text.indexOf(',')
  if (decimalAt === -1 && text.endsWith('.')) decimalAt = text.length - 1
  if (pasted) {
    decimalAt = /^\d{1,3}([.,]\d{3})+$/.test(text) ? -1 : Math.max(text.lastIndexOf('.'), text.lastIndexOf(','))
  }

  const integer = decimalAt === -1 ? text : text.slice(0, decimalAt)
  const digits = integer.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, MAX_INTEGER_DIGITS)
  if (decimalAt === -1 || digits === '') return digits
  return `${digits},${text.slice(decimalAt + 1).replace(/\D/g, '').slice(0, 2)}`
}

/** "1500,5" -> "1.500,5" */
export function formatAmountInput(value: string): string {
  const [integer, decimals] = value.split(',')
  const thousands = formatThousandsInput(integer)
  return decimals === undefined ? thousands : `${thousands},${decimals}`
}

/** "1500,5" -> 1500.5. Empty -> 0. */
export function amountToNumber(value: string): number {
  return Number(value.replace(',', '.'))
}

/** 1500.5, "ARS" -> "ARS 1.500,50". Whole amounts carry no decimals. */
export function formatMoney(amount: number, currency: string): string {
  const decimals = Number.isInteger(amount) ? 0 : 2
  const number = amount.toLocaleString('es-AR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
  return `${currency} ${number}`
}

export function parseCuitInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 11)
}

/** "30123456789" -> "30-12345678-9", also while it is being typed. */
export function formatCuit(digits: string): string {
  return [digits.slice(0, 2), digits.slice(2, 10), digits.slice(10)].filter(Boolean).join('-')
}
