'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { LuPlus as Plus } from 'react-icons/lu'
import { submitOrderAction, type SubmitOrderError } from '@/app/actions/linea-credito-actions'
import { Textarea } from '@/components/ui/textarea'
import { useDashboardData } from '@/contexts/DashboardDataContext'
import { useDashboardUI } from '@/contexts/DashboardUIContext'
import { replaceSearchParam } from '@/lib/url'
import { cn } from '@/lib/utils'
import { clearOrderDraft, isEmptyDraft, readOrderDraft, saveOrderDraft } from '@/lib/linea-credito/draft'
import { numberToAmount } from '@/lib/linea-credito/format'
import type { Operation } from '@/lib/linea-credito/options'
import type { OrderInProgress } from '@/lib/linea-credito/orders'
import {
  createLine,
  orderTotals,
  toMovement,
  toOrderItem,
  validateLine,
  type OrderCatalog,
  type OrderLine,
} from '@/lib/linea-credito/order'
import { FIELD_LABEL_CLASS } from './Field'
import { LeaveOrderModal, type LeaveReason } from './LeaveOrderModal'
import { OrderContextPanel } from './OrderContextPanel'
import { OrderInProgressCard } from './OrderInProgressCard'
import { OrderLineCard } from './OrderLineCard'
import { OrderReview } from './OrderReview'
import { OrderSent } from './OrderSent'
import { OrderSummaryBar } from './OrderSummaryBar'

const MAX_LINES = 50

const ERROR_MESSAGE: Record<SubmitOrderError, string> = {
  unavailable: 'Una de las cuentas o razones sociales ya no está disponible. Volvé a editar y elegí otra.',
  unknown: 'No pudimos enviar el pedido. Probá de nuevo.',
}

interface Props {
  catalog: OrderCatalog
  /** Tab of the first card, from `?operacion=`. An unsent order wins over it. */
  initialOperation: Operation
  /** The latest order still not loaded, if any. */
  orderInProgress: OrderInProgress | null
}

/** "Nuevo pedido": one card per account, a review on the same page and the thank-you. */
export function OrderView({ catalog, initialOperation, orderInProgress }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const { userId } = useDashboardData()
  const { setLeaveGuard } = useDashboardUI()
  // Safe to read while rendering: the shell mounts its pages in the browser only,
  // after loading the profile, so there is no server HTML to differ from.
  const [draft] = useState(() => readOrderDraft(userId, catalog))
  const topRef = useRef<HTMLDivElement>(null)
  const [lines, setLines] = useState<OrderLine[]>(
    draft?.lines ?? [{ ...createLine(1), operation: initialOperation }],
  )
  const [focusedKey, setFocusedKey] = useState(draft?.focusedKey ?? 1)
  const [notes, setNotes] = useState(draft?.notes ?? '')
  const [reviewing, setReviewing] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const [error, setError] = useState<SubmitOrderError | null>(null)
  const [sentAt, setSentAt] = useState<string | null>(null)
  const [leaving, setLeaving] = useState<{ reason: LeaveReason; proceed: () => void } | null>(null)
  const [sending, startSending] = useTransition()

  const errors = lines.map((line) => validateLine(catalog, line))
  const linesWithErrors = errors.filter((e) => Object.keys(e).length > 0).length
  const focusedIndex = Math.max(0, lines.findIndex((l) => l.key === focusedKey))
  const focusedLine = lines[focusedIndex]

  // The address names the tab of the focused card.
  const { operation } = focusedLine
  useEffect(() => {
    replaceSearchParam('operacion', operation === 'carga' ? null : operation)
  }, [operation])

  function startOver() {
    setLines([createLine(1)])
    setFocusedKey(1)
    setNotes('')
    setReviewing(false)
    setShowErrors(false)
    setSentAt(null)
    // Brings the billing entities and loads of the order just sent.
    router.refresh()
  }

  const sent = sentAt !== null
  useEffect(() => {
    if (!sent) saveOrderDraft(userId, { lines, focusedKey, notes })
  }, [sent, userId, lines, focusedKey, notes])

  const unsent = !sent && !isEmptyDraft({ lines, focusedKey, notes })
  useEffect(() => {
    setLeaveGuard((destination, proceed) => {
      const restart = destination === pathname
      // "Nuevo pedido" in the menu while already here: there is nowhere to go.
      const next = restart ? startOver : proceed
      if (!unsent) next()
      else setLeaving({ reason: restart ? 'restart' : destination === '/login' ? 'logout' : 'section', proceed: next })
    })
    return () => setLeaveGuard(null)
  })

  const changeLine = (key: number, changes: Partial<OrderLine>) =>
    setLines((current) => current.map((l) => (l.key === key ? { ...l, ...changes } : l)))

  function addLine() {
    const key = Math.max(...lines.map((l) => l.key)) + 1
    setLines([...lines, createLine(key)])
    setFocusedKey(key)
  }

  function goTo(review: boolean) {
    setReviewing(review)
    setError(null)
    topRef.current?.scrollIntoView({ block: 'start' })
  }

  function onContinue() {
    if (!reviewing) {
      setShowErrors(true)
      if (linesWithErrors === 0) goTo(true)
      return
    }
    setError(null)
    startSending(async () => {
      try {
        const result = await submitOrderAction(
          lines.map((line) => toOrderItem(catalog, line)),
          notes,
        )
        if (result.success && result.sentAt) {
          // Here and not in an effect: the user may have left while it was being sent.
          clearOrderDraft(userId)
          setSentAt(result.sentAt)
        } else setError(result.error ?? 'unknown')
      } catch {
        // The request itself failed (no connection): nothing typed is lost.
        setError('unknown')
      }
    })
  }

  if (sentAt) return <OrderSent sentAt={sentAt} onNewOrder={startOver} />

  return (
    <div ref={topRef} className="flex flex-1 scroll-mt-28 flex-col">
      <div className="mb-7">
        {/* While editing, the bar of the dashboard already says it on smaller screens. */}
        <h1 className={cn('text-2xl font-bold tracking-[-0.02em] lg:text-[28px]', !reviewing && 'max-lg:hidden')}>
          {reviewing ? 'Revisá tu pedido' : 'Nuevo pedido'}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {reviewing
            ? 'Si está todo bien, envialo. Todavía podés volver y cambiar algo.'
            : 'Una tarjeta por cuenta. El equipo de Avalon lo revisa y te avisa cuando está cargado.'}
        </p>
      </div>

      {error && (
        <p role="alert" className="mb-5 max-w-[820px] rounded-lg bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
          {ERROR_MESSAGE[error]}
        </p>
      )}

      <div className="flex flex-col gap-8 xl:flex-row xl:items-start">
        <div className="flex min-w-0 max-w-[820px] flex-1 flex-col gap-5">
          {reviewing ? (
            <OrderReview catalog={catalog} lines={lines} notes={notes} />
          ) : (
            <>
              {lines.map((line, i) => (
                <OrderLineCard
                  key={line.key}
                  number={i + 1}
                  line={line}
                  catalog={catalog}
                  errors={showErrors ? errors[i] : {}}
                  focused={line.key === focusedLine.key}
                  onFocus={() => setFocusedKey(line.key)}
                  onChange={(changes) => changeLine(line.key, changes)}
                  onRemove={
                    lines.length > 1 ? () => setLines((current) => current.filter((l) => l.key !== line.key)) : undefined
                  }
                />
              ))}
              {lines.length < MAX_LINES && (
                <button
                  type="button"
                  onClick={addLine}
                  className="inline-flex h-12 cursor-pointer items-center gap-2 self-start rounded-xl border border-dashed border-muted-foreground/40 px-[18px] text-sm font-medium text-primary-text outline-none transition-colors hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary/30"
                >
                  <Plus className="size-4" />
                  Agregar otra cuenta
                </button>
              )}
              <div className="mt-3 max-w-[640px]">
                <label htmlFor="order-notes" className={FIELD_LABEL_CLASS}>
                  Notas para el equipo (opcional)
                </label>
                <Textarea
                  id="order-notes"
                  rows={3}
                  maxLength={2000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="resize-y rounded-[10px] max-sm:text-base bg-input px-3.5 py-3 dark:bg-secondary/70"
                />
              </div>
            </>
          )}
        </div>

        <aside className="w-full max-w-[820px] xl:sticky xl:top-6 xl:w-[340px] xl:shrink-0">
          {/* Below the form on smaller screens: the title separates it from the notes. */}
          <h2 className="mb-5 border-t border-border pt-8 font-poppins text-lg font-semibold xl:hidden">Resumen</h2>
          <OrderContextPanel
            catalog={catalog}
            line={reviewing ? null : focusedLine}
            number={focusedIndex + 1}
            onRepeatAmount={(amount) => changeLine(focusedLine.key, { amount: numberToAmount(amount) })}
          />
          {orderInProgress && <OrderInProgressCard order={orderInProgress} />}
        </aside>
      </div>

      <div className="flex-1" />

      <OrderSummaryBar
        lineCount={lines.length}
        totals={orderTotals(lines.map((line) => toMovement(catalog, line)))}
        linesWithErrors={!reviewing && showErrors ? linesWithErrors : 0}
        reviewing={reviewing}
        sending={sending}
        onBack={() => goTo(false)}
        onContinue={onContinue}
      />

      {leaving && (
        <LeaveOrderModal
          reason={leaving.reason}
          onCancel={() => setLeaving(null)}
          onConfirm={() => {
            setLeaving(null)
            leaving.proceed()
          }}
        />
      )}
    </div>
  )
}
