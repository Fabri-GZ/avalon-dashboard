// State and rules of the order form, without UI: one draft line per account.

import { foldText } from '@/lib/utils'
import { amountToNumber, formatAmountWithSymbol } from './format'
import { DEFAULT_TIMEZONE, type Operation, type Platform, type VatCondition } from './options'

export interface LcAccount {
  id: string
  platform: Platform
  externalId: string
  name: string
  businessManagerId: string | null
  timezone: string
  currency: string
  defaultBillingEntityId: string | null
  /** Latest loads, newest first. */
  lastLoads: { date: string; amount: number }[]
}

export interface BillingEntity {
  id: string
  legalName: string
  cuit: string
  vatCondition: VatCondition
}

export interface NewAccountDraft {
  platform: Platform
  name: string
  currency: string
  timezone: string
  businessManagerId: string
  category: string
  email: string
  website: string
}

export interface BillingDraft {
  legalName: string
  cuit: string
  vatCondition: VatCondition | ''
}

export interface OrderLine {
  key: number
  operation: Operation
  accountId: string | null
  /** Traspaso only. */
  destinationId: string | null
  /** Clean value of the amount input, see `parseAmountInput`. */
  amount: string
  detail: string
  removeBusinessManager: boolean
  newAccount: NewAccountDraft
  billing: BillingDraft
}

export function createLine(key: number): OrderLine {
  return {
    key,
    operation: 'carga',
    accountId: null,
    destinationId: null,
    amount: '',
    detail: '',
    removeBusinessManager: false,
    newAccount: {
      platform: 'meta',
      name: '',
      currency: 'ARS',
      timezone: DEFAULT_TIMEZONE,
      businessManagerId: '',
      category: '',
      email: '',
      website: '',
    },
    billing: { legalName: '', cuit: '', vatCondition: '' },
  }
}

export interface OrderCatalog {
  accounts: LcAccount[]
  billingEntities: BillingEntity[]
}

export function findAccount(catalog: OrderCatalog, id: string | null): LcAccount | undefined {
  return catalog.accounts.find((a) => a.id === id)
}

/** The saved entity the typed name refers to, if any. */
export function findSavedBilling(catalog: OrderCatalog, billing: BillingDraft): BillingEntity | undefined {
  const name = foldText(billing.legalName)
  return name ? catalog.billingEntities.find((b) => foldText(b.legalName) === name) : undefined
}

export function toBillingDraft({ legalName, cuit, vatCondition }: BillingEntity): BillingDraft {
  return { legalName, cuit, vatCondition }
}

export function lineCurrency(catalog: OrderCatalog, line: OrderLine): string {
  if (line.operation === 'alta_y_carga') return line.newAccount.currency
  return findAccount(catalog, line.accountId)?.currency ?? ''
}

export type LineField =
  | 'account'
  | 'destination'
  | 'name'
  | 'category'
  | 'email'
  | 'website'
  | 'amount'
  | 'legalName'
  | 'cuit'
  | 'vatCondition'

export type LineErrors = Partial<Record<LineField, string>>

export function validateLine(catalog: OrderCatalog, line: OrderLine): LineErrors {
  const errors: LineErrors = {}

  if (line.operation === 'alta_y_carga') {
    const { platform, name, category, email, website } = line.newAccount
    if (!name.trim()) errors.name = 'Ingresá el nombre de la cuenta'
    if (platform === 'tiktok') {
      if (!category) errors.category = 'Elegí una categoría'
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = 'Ingresá un mail válido'
      if (!website.trim()) errors.website = 'Ingresá la web de la marca'
    }
  } else {
    if (!line.accountId) errors.account = 'Elegí una cuenta'
    if (line.operation === 'traspaso' && !line.destinationId) errors.destination = 'Elegí una cuenta'
  }

  if (!(amountToNumber(line.amount) > 0)) errors.amount = 'Ingresá un monto mayor a 0'

  if (!line.billing.legalName.trim()) errors.legalName = 'Ingresá la razón social'
  if (line.billing.cuit.length !== 11) errors.cuit = 'El CUIT debe tener 11 números'
  if (!line.billing.vatCondition) errors.vatCondition = 'Elegí la condición frente al IVA'

  return errors
}

/** What an order moves in one account, typed in the form or already saved. */
export interface Movement {
  operation: Operation
  currency: string
  amount: number
}

export function toMovement(catalog: OrderCatalog, line: OrderLine): Movement {
  return { operation: line.operation, currency: lineCurrency(catalog, line), amount: amountToNumber(line.amount) }
}

// A traspaso moves money between two accounts of the client: nothing comes in or out.
const SIGN: Record<Operation, string> = { carga: '+', alta_y_carga: '+', quita_saldo: '−', traspaso: '' }

/** "+$1.500", "−$1.500". Show the currency next to it. */
export function formatSignedAmount({ operation, currency, amount }: Movement): string {
  return `${SIGN[operation]}${formatAmountWithSymbol(amount, currency)}`
}

export interface OrderTotal {
  label: string
  amounts: { currency: string; amount: number }[]
}

const TOTALS: { label: string; operations: Operation[] }[] = [
  { label: 'A cargar', operations: ['carga', 'alta_y_carga'] },
  { label: 'A quitar', operations: ['quita_saldo'] },
  { label: 'A transferir', operations: ['traspaso'] },
]

/** Totals per kind of movement and currency. Only "A cargar" shows without amounts. */
export function orderTotals(movements: Movement[]): OrderTotal[] {
  return TOTALS.map(({ label, operations }) => {
    // Added in cents: decimals such as 0.1 + 0.2 are not exact.
    const cents = new Map<string, number>()
    for (const { operation, currency, amount } of movements) {
      if (!operations.includes(operation) || !currency || !(amount > 0)) continue
      cents.set(currency, (cents.get(currency) ?? 0) + Math.round(amount * 100))
    }
    const amounts = Array.from(cents, ([currency, total]) => ({ currency, amount: total / 100 })).sort((a, b) =>
      a.currency.localeCompare(b.currency),
    )
    return { label, amounts }
  }).filter(({ label, amounts }) => amounts.length > 0 || label === 'A cargar')
}

/** One element of `p_items` in the `lc_submit_order` RPC. */
export interface OrderItemInput {
  operation: Operation
  lc_ad_account_id: string | null
  destination_lc_ad_account_id: string | null
  new_account: Record<string, string> | null
  amount: number
  detail: string
  remove_business_manager: boolean
  billing_entity_id: string | null
  billing_entity: { legal_name: string; cuit: string; vat_condition: string } | null
}

/** Only for a line without errors. The currency is not sent: the RPC takes it from the account. */
export function toOrderItem(catalog: OrderCatalog, line: OrderLine): OrderItemInput {
  const isNew = line.operation === 'alta_y_carga'
  const { newAccount, billing } = line
  const saved = findSavedBilling(catalog, billing)
  return {
    operation: line.operation,
    lc_ad_account_id: isNew ? null : line.accountId,
    destination_lc_ad_account_id: line.operation === 'traspaso' ? line.destinationId : null,
    new_account: isNew
      ? {
          platform: newAccount.platform,
          name: newAccount.name.trim(),
          currency: newAccount.currency,
          timezone: newAccount.timezone,
          ...(newAccount.businessManagerId && { business_manager_id: newAccount.businessManagerId }),
          ...(newAccount.platform === 'tiktok' && {
            tiktok_category: newAccount.category,
            tiktok_email: newAccount.email.trim(),
            tiktok_website: newAccount.website.trim(),
          }),
        }
      : null,
    amount: amountToNumber(line.amount),
    detail: line.detail,
    remove_business_manager: !isNew && line.removeBusinessManager,
    billing_entity_id: saved?.id ?? null,
    billing_entity: saved
      ? null
      : { legal_name: billing.legalName.trim(), cuit: billing.cuit, vat_condition: billing.vatCondition },
  }
}
