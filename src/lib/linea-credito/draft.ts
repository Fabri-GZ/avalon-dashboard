// Unsent order, kept in sessionStorage: it survives a refresh or going back and
// disappears with the tab. Not localStorage, since it holds CUITs and amounts.

import { createLine, findAccount, type OrderCatalog, type OrderLine } from './order'

export interface OrderDraft {
  lines: OrderLine[]
  focusedKey: number
  notes: string
}

// One per user: two people may use the same tab.
const storageKey = (userId: string) => `avalon_lc_order_draft_${userId}`

/** An order nobody typed anything into. The chosen tab alone does not count. */
export function isEmptyDraft({ lines, notes }: OrderDraft): boolean {
  if (lines.length !== 1 || notes.trim()) return false
  const [line] = lines
  return JSON.stringify(line) === JSON.stringify({ ...createLine(line.key), operation: line.operation })
}

export function saveOrderDraft(userId: string, draft: OrderDraft) {
  try {
    if (isEmptyDraft(draft)) sessionStorage.removeItem(storageKey(userId))
    else sessionStorage.setItem(storageKey(userId), JSON.stringify(draft))
  } catch {
    // Storage blocked or full: the form works the same, without a draft.
  }
}

export function clearOrderDraft(userId: string) {
  try {
    sessionStorage.removeItem(storageKey(userId))
  } catch {
    // Same as above.
  }
}

/** The saved draft, without the accounts that are no longer available. */
export function readOrderDraft(userId: string, catalog: OrderCatalog): OrderDraft | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(storageKey(userId)) ?? 'null') as OrderDraft | null
    if (!draft?.lines.length) return null
    return {
      ...draft,
      lines: draft.lines.map((line) => ({
        ...line,
        accountId: findAccount(catalog, line.accountId)?.id ?? null,
        destinationId: findAccount(catalog, line.destinationId)?.id ?? null,
      })),
    }
  } catch {
    return null
  }
}
